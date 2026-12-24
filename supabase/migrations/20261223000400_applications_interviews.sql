-- Backend step 5: applications and interviews.
--
-- * Applications: `withdrawn` status, status history, add-from-link fields, follow-up
--   reminders, and notifications when someone other than the seeker moves an application.
-- * Agosto applications: seekers may only edit their own notes or withdraw; `hired` is set
--   only by api.admin_mark_as_hired (so a placement always exists).
-- * Interviews: validated against their application, overlap check, notifications to the
--   seeker and (by candidate code only) to the employer, and api.employer_interviews.
-- * api.cron_send_reminders: run by the server cron route (service role only).

-- ---------------------------------------------------------------------------
-- Applications
-- ---------------------------------------------------------------------------
alter table public.applications drop constraint applications_status_check;
alter table public.applications
  add constraint applications_status_check
    check (status in ('applied', 'reviewing', 'interview', 'offer', 'hired', 'declined', 'withdrawn')),
  add column status_changed_at timestamptz not null default now(),
  add column job_description text check (job_description is null or char_length(job_description) <= 20000),
  add constraint applications_notes_length check (notes is null or char_length(notes) <= 10000),
  add constraint applications_job_url_length check (job_url is null or char_length(job_url) <= 2000);

update public.applications set status_changed_at = coalesce(updated_at, applied_at, now());

create index applications_seeker_status_idx on public.applications (seeker_id, status);

-- Seekers can add an outside application at any stage of their own tracker;
-- applications to Agosto job orders still start at `applied`.
drop policy applications_insert on public.applications;
create policy applications_insert on public.applications
  for insert to authenticated
  with check (
    (select private.is_staff())
    or (
      seeker_id = (select auth.uid())
      and (select private.current_app_role()) = 'seeker'
      and (status = 'applied' or job_order_id is null)
      and (
        job_order_id is null
        or exists (
          select 1 from public.job_matches jm
           where jm.seeker_id = (select auth.uid())
             and jm.job_order_id = applications.job_order_id
        )
      )
    )
  );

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

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.status_changed_at := now();
  end if;

  if not (select private.is_api_caller()) then
    return new;
  end if;

  -- Hiring into an Agosto job order must go through api.admin_mark_as_hired.
  if new.job_order_id is not null
     and new.status = 'hired'
     and (tg_op = 'INSERT' or old.status is distinct from 'hired') then
    raise exception 'Use Mark as hired to hire a candidate' using errcode = '42501';
  end if;

  if (select private.is_staff()) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.job_match_id is not null and not exists (
      select 1 from public.job_matches jm
       where jm.id = new.job_match_id
         and jm.seeker_id = new.seeker_id
         and jm.job_order_id is not distinct from coalesce(new.job_order_id, jm.job_order_id)
    ) then
      raise exception 'That job match is not yours' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.seeker_id is distinct from old.seeker_id
     or new.job_order_id is distinct from old.job_order_id
     or new.job_match_id is distinct from old.job_match_id then
    raise exception 'Application ownership and job links cannot be changed' using errcode = '42501';
  end if;

  if old.job_order_id is not null then
    if (to_jsonb(new) - array['notes', 'status', 'status_changed_at', 'updated_at'])
       is distinct from
       (to_jsonb(old) - array['notes', 'status', 'status_changed_at', 'updated_at']) then
      raise exception 'Only your notes can be edited on an Agosto application' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if new.status <> 'withdrawn' then
        raise exception 'Only staff can change the status of an application to an Agosto job order'
          using errcode = '42501';
      end if;
      if old.status in ('hired', 'declined') then
        raise exception 'This application is already closed' using errcode = '22023';
      end if;
    end if;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Status history (written only by trigger)
-- ---------------------------------------------------------------------------
create table public.application_status_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);

create index application_status_history_application_idx on public.application_status_history (application_id, changed_at);
create index application_status_history_seeker_idx on public.application_status_history (seeker_id);
create index application_status_history_changed_by_idx on public.application_status_history (changed_by);

alter table public.application_status_history enable row level security;
revoke all on public.application_status_history from anon, authenticated;
grant select on public.application_status_history to authenticated;

create policy application_status_history_select on public.application_status_history
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

insert into public.application_status_history (application_id, seeker_id, from_status, to_status, changed_at)
select id, seeker_id, null, coalesce(status, 'applied'), coalesce(applied_at, now()) from public.applications;

-- Status labels for notifications.
create or replace function private.application_status_label(p_status text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_status
    when 'applied' then 'Applied'
    when 'reviewing' then 'In review'
    when 'interview' then 'Interview'
    when 'offer' then 'Offer'
    when 'hired' then 'Hired'
    when 'declined' then 'Not selected'
    when 'withdrawn' then 'Withdrawn'
    else p_status
  end;
$$;

revoke execute on function private.application_status_label(text) from public, anon;
grant execute on function private.application_status_label(text) to authenticated, service_role;

create or replace function private.on_application_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_job public.job_orders%rowtype;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;

  insert into public.application_status_history (application_id, seeker_id, from_status, to_status, changed_by)
  values (new.id, new.seeker_id, case when tg_op = 'UPDATE' then old.status end, coalesce(new.status, 'applied'), v_actor);

  if tg_op = 'INSERT' then
    -- Outside jobs the seeker tracks: a follow-up reminder a week after applying.
    if new.job_order_id is null and new.status = 'applied' then
      insert into public.application_reminders (application_id, seeker_id, remind_at, note)
      values (new.id, new.seeker_id, coalesce(new.applied_at, now()) + interval '7 days', 'Follow up on your application');
    end if;
    return new;
  end if;

  -- Close open reminders once an application is finished.
  if new.status in ('hired', 'declined', 'withdrawn') then
    update public.application_reminders
       set status = 'dismissed'
     where application_id = new.id and status = 'pending';
  end if;

  if new.job_order_id is null then
    return new;
  end if;

  if v_actor is distinct from new.seeker_id then
    if current_setting('acq.quiet_status_notice', true) = 'on' then
      return new;
    end if;
    insert into public.notifications (user_id, title, body, type, link)
    values (
      new.seeker_id,
      'Application update',
      new.job_title || ' at ' || new.company || ': ' || private.application_status_label(new.status) || '.',
      case new.status when 'hired' then 'success' when 'offer' then 'success' when 'declined' then 'info' else 'action' end,
      '/app/applications'
    );
  elsif new.status = 'withdrawn' then
    select * into v_job from public.job_orders where id = new.job_order_id;
    insert into public.notifications (user_id, title, body, type, link)
    select p.id,
           'Applicant withdrew',
           (select sp.candidate_code from public.seeker_profiles sp where sp.id = new.seeker_id)
             || ' withdrew from ' || v_job.title || '.',
           'warning',
           '/staff/job-orders/' || v_job.id
      from public.profiles p
     where (v_job.assigned_staff_id is not null and p.id = v_job.assigned_staff_id)
        or (v_job.assigned_staff_id is null and p.role = 'admin');

    update public.candidate_reviews set decision = 'withdrawn'
     where application_id = new.id and decision = 'pending';
  end if;

  return new;
end;
$$;

revoke execute on function private.on_application_status() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Follow-up reminders
-- ---------------------------------------------------------------------------
create table public.application_reminders (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  remind_at timestamptz not null,
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'done', 'dismissed')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index application_reminders_application_idx on public.application_reminders (application_id);
create index application_reminders_seeker_idx on public.application_reminders (seeker_id, remind_at);
create index application_reminders_due_idx on public.application_reminders (remind_at) where status = 'pending' and sent_at is null;

create trigger set_updated_at
  before update on public.application_reminders
  for each row execute function public.handle_updated_at();

alter table public.application_reminders enable row level security;
revoke all on public.application_reminders from anon, authenticated;
grant select, delete on public.application_reminders to authenticated;
grant insert (id, application_id, seeker_id, remind_at, note) on public.application_reminders to authenticated;
grant update (remind_at, note, status) on public.application_reminders to authenticated;

create policy application_reminders_select on public.application_reminders
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

create policy application_reminders_insert on public.application_reminders
  for insert to authenticated
  with check (
    seeker_id = (select auth.uid())
    and exists (select 1 from public.applications a where a.id = application_id and a.seeker_id = (select auth.uid()))
  );

create policy application_reminders_update on public.application_reminders
  for update to authenticated
  using (seeker_id = (select auth.uid()))
  with check (seeker_id = (select auth.uid()));

create policy application_reminders_delete on public.application_reminders
  for delete to authenticated
  using (seeker_id = (select auth.uid()));

-- Moving a reminder re-arms it.
create or replace function private.guard_application_reminders()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.application_id is distinct from old.application_id or new.seeker_id is distinct from old.seeker_id then
      raise exception 'Reminders cannot be moved to another application' using errcode = '42501';
    end if;
    if new.remind_at is distinct from old.remind_at and new.status = 'pending' then
      new.sent_at := null;
    end if;
  end if;
  if (select private.is_api_caller())
     and (select count(*) from public.application_reminders r
           where r.application_id = new.application_id and r.status = 'pending' and r.id <> new.id) >= 10 then
    raise exception 'Up to 10 open reminders per application' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger guard_application_reminders
  before insert or update on public.application_reminders
  for each row execute function private.guard_application_reminders();

create trigger on_application_status
  after insert or update of status on public.applications
  for each row execute function private.on_application_status();

-- ---------------------------------------------------------------------------
-- Candidate reviews: a withdrawn candidate leaves the employer's queue
-- ---------------------------------------------------------------------------
alter table public.candidate_reviews drop constraint candidate_reviews_decision_check;
alter table public.candidate_reviews
  add constraint candidate_reviews_decision_check check (decision in ('yes', 'no', 'pending', 'withdrawn'));

create or replace function api.employer_review_queue()
returns table (
  review_id uuid,
  job_order_id uuid,
  job_title text,
  candidate_code text,
  match_percentage integer,
  qualification_tag text,
  matching_skills text[],
  skill_gaps text[],
  recruiter_note text,
  redacted_resume_text text,
  decision text,
  submitted_at timestamptz,
  reviewed_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    cr.id,
    jo.id,
    jo.title,
    sp.candidate_code,
    jm.match_percentage,
    jm.qualification_tag,
    jm.must_have_hits,
    jm.missing_keywords,
    cr.recruiter_note,
    sp.redacted_resume_text,
    cr.decision,
    cr.created_at,
    cr.reviewed_at
  from public.candidate_reviews cr
  join public.job_orders jo on jo.id = cr.job_order_id
  join public.seeker_profiles sp on sp.id = cr.seeker_id
  left join lateral (
    select m.match_percentage, m.qualification_tag, m.must_have_hits, m.missing_keywords
      from public.job_matches m
     where m.seeker_id = cr.seeker_id
       and m.job_order_id = cr.job_order_id
     order by m.created_at desc
     limit 1
  ) jm on true
  where jo.client_id = (select auth.uid())
    and (select private.current_app_role()) = 'client'
    and cr.decision <> 'withdrawn'
  order by (cr.decision = 'pending') desc, cr.created_at;
$$;

-- ---------------------------------------------------------------------------
-- Interviews
-- ---------------------------------------------------------------------------
comment on column public.interviews.notes is
  'Shown to the candidate. Private recruiter notes belong in application_staff_notes.';

alter table public.interviews
  add column reminder_sent_at timestamptz,
  add constraint interviews_duration_max check (duration_minutes <= 480),
  add constraint interviews_location_length check (location_or_link is null or char_length(location_or_link) <= 500),
  add constraint interviews_notes_length check (notes is null or char_length(notes) <= 5000);

revoke update on public.interviews from authenticated;
grant update (scheduled_at, duration_minutes, format, location_or_link, status, notes) on public.interviews to authenticated;
revoke insert on public.interviews from authenticated;
grant insert (id, application_id, scheduled_at, duration_minutes, format, location_or_link, status, notes, created_by, seeker_id, job_order_id, client_id)
  on public.interviews to authenticated;

-- Seeker, job order and employer always come from the application. Runs as the caller
-- (only staff and the service role can write interviews).
create or replace function private.guard_interviews()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_app public.applications%rowtype;
begin
  if tg_op = 'UPDATE' and new.application_id is distinct from old.application_id then
    raise exception 'An interview cannot be moved to another application' using errcode = '42501';
  end if;

  select * into v_app from public.applications where id = new.application_id;
  if not found then
    raise exception 'Application not found' using errcode = '22023';
  end if;
  if v_app.status in ('hired', 'declined', 'withdrawn') and new.status = 'scheduled'
     and (tg_op = 'INSERT' or new.scheduled_at is distinct from old.scheduled_at or old.status <> 'scheduled') then
    raise exception 'This application is closed' using errcode = '22023';
  end if;

  new.seeker_id := v_app.seeker_id;
  new.job_order_id := v_app.job_order_id;
  new.client_id := (select jo.client_id from public.job_orders jo where jo.id = v_app.job_order_id);
  if tg_op = 'INSERT' and new.created_by is null then
    new.created_by := (select auth.uid());
  end if;

  if new.format = 'video' and new.location_or_link is not null and new.location_or_link !~* '^https?://' then
    raise exception 'A video interview link must start with https://' using errcode = '22023';
  end if;

  if new.status = 'scheduled'
     and (tg_op = 'INSERT' or new.scheduled_at is distinct from old.scheduled_at or old.status <> 'scheduled') then
    if (select private.is_api_caller()) and new.scheduled_at < now() - interval '5 minutes' then
      raise exception 'Pick a time in the future' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.interviews i
       where i.seeker_id = new.seeker_id
         and i.id <> new.id
         and i.status = 'scheduled'
         and tstzrange(i.scheduled_at, i.scheduled_at + make_interval(mins => i.duration_minutes))
             && tstzrange(new.scheduled_at, new.scheduled_at + make_interval(mins => new.duration_minutes))
    ) then
      raise exception 'The candidate already has an interview at that time' using errcode = '23P01';
    end if;
    if tg_op = 'UPDATE' then
      new.reminder_sent_at := null;
    end if;
  end if;

  return new;
end;
$$;


create trigger guard_interviews
  before insert or update on public.interviews
  for each row execute function private.guard_interviews();

-- Times in notifications are shown in Central time (Agosto's business hours).
create or replace function private.format_interview_time(p_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(p_at at time zone 'America/Chicago', 'Dy Mon FMDD, FMHH12:MI AM') || ' CT';
$$;

revoke execute on function private.format_interview_time(timestamptz) from public, anon;
grant execute on function private.format_interview_time(timestamptz) to authenticated, service_role;

create or replace function private.on_interview_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.applications%rowtype;
  v_code text;
  v_title text;
  v_body text;
begin
  select * into v_app from public.applications where id = new.application_id;
  select sp.candidate_code into v_code from public.seeker_profiles sp where sp.id = new.seeker_id;

  if tg_op = 'INSERT' then
    if new.status <> 'scheduled' then
      return new;
    end if;
    v_title := 'Interview scheduled';
    if v_app.status in ('applied', 'reviewing') then
      -- The seeker gets the interview notice below, not a second status notice.
      perform set_config('acq.quiet_status_notice', 'on', true);
      update public.applications set status = 'interview' where id = v_app.id;
      perform set_config('acq.quiet_status_notice', 'off', true);
    end if;
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    v_title := 'Interview cancelled';
  elsif new.status = 'scheduled' and (new.scheduled_at is distinct from old.scheduled_at or old.status <> 'scheduled') then
    v_title := 'Interview rescheduled';
  else
    return new;
  end if;

  v_body := v_app.job_title || ' · ' || private.format_interview_time(new.scheduled_at);

  insert into public.notifications (user_id, title, body, type, link)
  values (new.seeker_id, v_title, v_body || ' (' || v_app.company || ')',
          case v_title when 'Interview cancelled' then 'warning' else 'action' end,
          '/app/applications');

  if new.client_id is not null then
    insert into public.notifications (user_id, title, body, type, link)
    values (new.client_id, v_title || ': ' || v_code, v_code || ' · ' || v_body,
            case v_title when 'Interview cancelled' then 'warning' else 'info' end,
            '/employer/interviews');
  end if;

  return new;
end;
$$;

revoke execute on function private.on_interview_change() from public, anon, authenticated;

create trigger on_interview_change
  after insert or update of status, scheduled_at on public.interviews
  for each row execute function private.on_interview_change();

-- ---------------------------------------------------------------------------
-- Employer: interviews by candidate code only
-- ---------------------------------------------------------------------------
create or replace function api.employer_interviews(p_from timestamptz default null)
returns table (
  interview_id uuid,
  job_order_id uuid,
  job_title text,
  candidate_code text,
  scheduled_at timestamptz,
  duration_minutes integer,
  format text,
  location_or_link text,
  status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, jo.id, jo.title, sp.candidate_code, i.scheduled_at, i.duration_minutes, i.format, i.location_or_link, i.status
    from public.interviews i
    join public.job_orders jo on jo.id = i.job_order_id
    join public.seeker_profiles sp on sp.id = i.seeker_id
   where jo.client_id = (select auth.uid())
     and (select private.current_app_role()) = 'client'
     and (p_from is null or i.scheduled_at >= p_from)
   order by i.scheduled_at;
$$;

revoke execute on function api.employer_interviews(timestamptz) from public, anon;
grant execute on function api.employer_interviews(timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- Cron: due follow-up reminders and next-day interview reminders (service role only)
-- ---------------------------------------------------------------------------
grant usage on schema api to service_role;

create or replace function api.cron_send_reminders(p_now timestamptz default now())
returns table (follow_ups integer, interviews integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_follow_ups integer;
  v_interviews integer;
begin
  with due as (
    update public.application_reminders r
       set sent_at = p_now
      from public.applications a
     where a.id = r.application_id
       and r.status = 'pending'
       and r.sent_at is null
       and r.remind_at <= p_now
    returning r.seeker_id, r.note, a.job_title, a.company
  ), sent as (
    insert into public.notifications (user_id, title, body, type, link)
    select seeker_id,
           'Follow-up reminder',
           coalesce(note, 'Follow up') || ': ' || job_title || ' at ' || company || '.',
           'action',
           '/app/applications'
      from due
    returning 1
  )
  select count(*)::int into v_follow_ups from sent;

  with due as (
    update public.interviews i
       set reminder_sent_at = p_now
     where i.status = 'scheduled'
       and i.reminder_sent_at is null
       and i.scheduled_at > p_now
       and i.scheduled_at <= p_now + interval '24 hours'
    returning i.seeker_id, i.client_id, i.application_id, i.scheduled_at
  ), info as (
    select d.*, a.job_title, a.company, sp.candidate_code
      from due d
      join public.applications a on a.id = d.application_id
      join public.seeker_profiles sp on sp.id = d.seeker_id
  ), sent as (
    insert into public.notifications (user_id, title, body, type, link)
    select seeker_id, 'Interview tomorrow',
           job_title || ' at ' || company || ' · ' || private.format_interview_time(scheduled_at), 'action', '/app/applications'
      from info
    union all
    select client_id, 'Upcoming interview: ' || candidate_code,
           candidate_code || ' · ' || job_title || ' · ' || private.format_interview_time(scheduled_at), 'info', '/employer/interviews'
      from info where client_id is not null
    returning 1
  )
  select count(*)::int into v_interviews from info;

  return query select v_follow_ups, v_interviews;
end;
$$;

revoke execute on function api.cron_send_reminders(timestamptz) from public, anon, authenticated;
grant execute on function api.cron_send_reminders(timestamptz) to service_role;
