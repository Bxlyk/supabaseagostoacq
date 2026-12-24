-- Backend step 4: job matching.
--
--   * job_orders.required_skills feeds matching (E3 form "requirements").
--   * job_matches gets keys for upserts (one match per seeker per job order, or per
--     outside listing), the resume it was scored against, and listing_status so a
--     seeker's board hides roles that are filled or closed.
--   * Matches are written only by the server (service role) or staff.
--   * api.seeker_apply_to_match applies in one step: application row, applied_at,
--     and an alert to the job order's recruiter.

alter table public.job_orders
  add column required_skills text[] not null default '{}'
    check (cardinality(required_skills) <= 40);

-- Matching runs on job orders staff have opened for sourcing.
create or replace function private.job_order_is_listed(p_status text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_status in ('sourcing', 'interviewing');
$$;

revoke execute on function private.job_order_is_listed(text) from public, anon;
grant execute on function private.job_order_is_listed(text) to authenticated, service_role;

alter table public.job_matches
  add column external_id text,
  add column resume_id uuid references public.resumes (id) on delete set null,
  add column listing_status text not null default 'open' check (listing_status in ('open', 'closed')),
  add column generated_at timestamptz not null default now(),
  add constraint job_matches_source_check check (source is null or source in ('agosto', 'external')),
  add constraint job_matches_seeker_job_order_key unique (seeker_id, job_order_id),
  add constraint job_matches_seeker_external_key unique (seeker_id, source, external_id),
  add constraint job_matches_origin_check check (job_order_id is not null or external_id is not null or source is null);

create index job_matches_resume_id_idx on public.job_matches (resume_id);
create index job_matches_seeker_board_idx on public.job_matches (seeker_id, listing_status, match_percentage desc);

-- Applications: where an outside job came from (also used by "add from link").
alter table public.applications
  add column source text not null default 'manual' check (source in ('agosto', 'external', 'link', 'manual')),
  add column job_url text check (job_url is null or job_url ~* '^https?://'),
  add column location text;

update public.applications set source = 'agosto' where job_order_id is not null;

-- Applications to an Agosto job order are always source 'agosto'; others never are.
create or replace function private.guard_applications()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.job_order_id is not null then
    new.source := 'agosto';
  elsif new.source = 'agosto' then
    new.source := 'manual';
  end if;

  if not (select private.is_api_caller()) or (select private.is_staff()) then
    return new;
  end if;

  if tg_op = 'INSERT' and new.job_match_id is not null then
    if not exists (
      select 1 from public.job_matches jm
       where jm.id = new.job_match_id
         and jm.seeker_id = new.seeker_id
         and jm.job_order_id is not distinct from coalesce(new.job_order_id, jm.job_order_id)
    ) then
      raise exception 'That job match is not yours' using errcode = '42501';
    end if;
  end if;

  if tg_op = 'UPDATE' then
    if new.seeker_id is distinct from old.seeker_id
       or new.job_order_id is distinct from old.job_order_id
       or new.job_match_id is distinct from old.job_match_id then
      raise exception 'Application ownership and job links cannot be changed' using errcode = '42501';
    end if;

    if new.status is distinct from old.status
       and old.job_order_id is not null
       and new.status <> 'declined' then
      raise exception 'Only staff can change the status of an application to an Agosto job order'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create unique index applications_seeker_job_order_key
  on public.applications (seeker_id, job_order_id) where job_order_id is not null;

-- Keep listing_status in step with the job order.
create or replace function private.sync_match_listing_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    update public.job_matches
       set listing_status = case when private.job_order_is_listed(new.status) then 'open' else 'closed' end
     where job_order_id = new.id;
  end if;
  return new;
end;
$$;

revoke execute on function private.sync_match_listing_status() from public, anon, authenticated;

create trigger sync_match_listing_status
  after update of status on public.job_orders
  for each row execute function private.sync_match_listing_status();

create or replace function private.set_match_listing_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.job_order_id is not null then
    select case when private.job_order_is_listed(jo.status) then 'open' else 'closed' end
      into new.listing_status
      from public.job_orders jo where jo.id = new.job_order_id;
  end if;
  return new;
end;
$$;

revoke execute on function private.set_match_listing_status() from public, anon, authenticated;

create trigger set_match_listing_status
  before insert or update of job_order_id on public.job_matches
  for each row execute function private.set_match_listing_status();

-- Seekers may still only favorite / hide; applied_at is set by api.seeker_apply_to_match.
create or replace function private.guard_job_matches()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (select private.is_api_caller()) or (select private.is_staff()) then
    return new;
  end if;

  if (to_jsonb(new) - array['is_favorited', 'is_hidden', 'updated_at'])
     is distinct from
     (to_jsonb(old) - array['is_favorited', 'is_hidden', 'updated_at']) then
    raise exception 'Seekers can only favorite or hide a match' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Apply from the job board
-- ---------------------------------------------------------------------------
create or replace function api.seeker_apply_to_match(p_match_id uuid, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.job_matches%rowtype;
  v_job public.job_orders%rowtype;
  v_app uuid;
  v_uid uuid := (select auth.uid());
begin
  if (select private.current_app_role()) is distinct from 'seeker' then
    raise exception 'Only job seekers can apply' using errcode = '42501';
  end if;

  select * into v_match from public.job_matches where id = p_match_id and seeker_id = v_uid for update;
  if not found then
    raise exception 'Job not found' using errcode = '42501';
  end if;

  if v_match.job_order_id is not null then
    select a.id into v_app from public.applications a
     where a.seeker_id = v_uid and a.job_order_id = v_match.job_order_id;
    if v_app is not null then
      return v_app;
    end if;

    select * into v_job from public.job_orders where id = v_match.job_order_id;
    if not found or not private.job_order_is_listed(v_job.status) then
      raise exception 'This job is no longer open' using errcode = '22023';
    end if;
  else
    select a.id into v_app from public.applications a
     where a.seeker_id = v_uid and a.job_match_id = v_match.id;
    if v_app is not null then
      return v_app;
    end if;
  end if;

  insert into public.applications (seeker_id, job_match_id, job_order_id, job_title, company, status, notes, source, job_url, location)
  values (
    v_uid, v_match.id, v_match.job_order_id, v_match.job_title, v_match.company, 'applied',
    nullif(btrim(p_note), ''),
    case when v_match.job_order_id is null then 'external' else 'agosto' end,
    v_match.job_url, v_match.location
  )
  returning id into v_app;

  update public.job_matches set applied_at = now() where id = v_match.id;

  if v_match.job_order_id is not null then
    insert into public.notifications (user_id, title, body, type, link)
    select p.id,
           'New applicant',
           'Someone applied to ' || v_job.title || '.',
           'action',
           '/staff/job-orders/' || v_job.id
      from public.profiles p
     where (v_job.assigned_staff_id is not null and p.id = v_job.assigned_staff_id)
        or (v_job.assigned_staff_id is null and p.role = 'admin');
  end if;

  return v_app;
end;
$$;

revoke execute on function api.seeker_apply_to_match(uuid, text) from public, anon;
grant execute on function api.seeker_apply_to_match(uuid, text) to authenticated;
