-- Backend step 3: resumes.
--
--   resumes          many versions per seeker; structured content (JSON), the uploaded
--                    file, server-extracted text, server-written AI score, and which job
--                    it was tailored for.
--   resume_scores    every score the server writes (for "average resume score change").
--   seeker_profiles  resume_url / resume_text / ai_resume_* now mirror the PRIMARY resume
--                    and are written only by triggers or the server.
--   Redacted copy    staff may attach a redacted file (bucket resumes-redacted) next to
--                    the redacted text; employers get its path only for their own reviews.

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default 'My resume' check (char_length(btrim(title)) between 1 and 120),
  is_primary boolean not null default false,
  source text not null default 'builder' check (source in ('upload', 'builder', 'tailored')),
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  file_path text,
  file_name text,
  file_mime text,
  resume_text text,
  extraction_status text not null default 'none'
    check (extraction_status in ('none', 'pending', 'done', 'failed')),
  extraction_error text,
  tailored_for_job_match_id uuid references public.job_matches (id) on delete set null,
  tailored_for_application_id uuid references public.applications (id) on delete set null,
  tailored_for_title text check (tailored_for_title is null or char_length(tailored_for_title) <= 200),
  ai_score integer check (ai_score is null or (ai_score between 0 and 100)),
  ai_grade text,
  ai_feedback jsonb,
  scored_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resumes_file_path_owner check (file_path is null or file_path like seeker_id::text || '/%')
);

create unique index resumes_one_primary_idx on public.resumes (seeker_id) where is_primary;
create index resumes_seeker_id_created_at_idx on public.resumes (seeker_id, created_at desc);
create index resumes_tailored_for_job_match_id_idx on public.resumes (tailored_for_job_match_id);
create index resumes_tailored_for_application_id_idx on public.resumes (tailored_for_application_id);

create trigger set_updated_at
  before update on public.resumes
  for each row execute function public.handle_updated_at();

alter table public.resumes enable row level security;

create table public.resume_scores (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  score integer not null check (score between 0 and 100),
  grade text,
  created_at timestamptz not null default now()
);

create index resume_scores_resume_id_idx on public.resume_scores (resume_id, created_at);
create index resume_scores_seeker_id_idx on public.resume_scores (seeker_id, created_at);
alter table public.resume_scores enable row level security;

-- ---------------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------------

-- Plain text of a structured resume (every string value, arrays in order). Used for
-- matching and scoring builder resumes; uploaded files keep the server-extracted text.
create or replace function private.resume_content_text(p_content jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(string_agg(v #>> '{}', E'\n'), '')
    from jsonb_path_query(coalesce(p_content, '{}'::jsonb), 'strict $.** ? (@.type() == "string")') v;
$$;

revoke execute on function private.resume_content_text(jsonb) from public, anon;
grant execute on function private.resume_content_text(jsonb) to authenticated, service_role;

-- Seekers: own tailoring links only; at most 25 versions; first resume becomes primary.
create or replace function private.guard_resumes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.file_path is null then
    new.resume_text := private.resume_content_text(new.content);
  end if;

  if tg_op = 'INSERT' then
    if not exists (select 1 from public.resumes r where r.seeker_id = new.seeker_id and r.is_primary) then
      new.is_primary := true;
    end if;
  end if;

  if not (select private.is_api_caller()) then
    return new;
  end if;

  if tg_op = 'INSERT'
     and (select count(*) from public.resumes r where r.seeker_id = new.seeker_id) >= 25 then
    raise exception 'You can keep up to 25 resume versions. Delete one first.' using errcode = '54000';
  end if;

  if tg_op = 'UPDATE' and new.seeker_id is distinct from old.seeker_id then
    raise exception 'A resume cannot change owner' using errcode = '42501';
  end if;

  if new.tailored_for_job_match_id is not null and not exists (
    select 1 from public.job_matches jm
     where jm.id = new.tailored_for_job_match_id and jm.seeker_id = new.seeker_id
  ) then
    raise exception 'That job match is not yours' using errcode = '42501';
  end if;

  if new.tailored_for_application_id is not null and not exists (
    select 1 from public.applications a
     where a.id = new.tailored_for_application_id and a.seeker_id = new.seeker_id
  ) then
    raise exception 'That application is not yours' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger guard_resumes
  before insert or update on public.resumes
  for each row execute function private.guard_resumes();

-- Keep seeker_profiles in step with the primary resume, and log every new score.
create or replace function private.sync_primary_resume()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seeker uuid := coalesce(new.seeker_id, old.seeker_id);
  v_next uuid;
begin
  if tg_op in ('INSERT', 'UPDATE')
     and new.ai_score is not null
     and (tg_op = 'INSERT' or new.ai_score is distinct from old.ai_score
          or new.scored_at is distinct from old.scored_at) then
    insert into public.resume_scores (resume_id, seeker_id, score, grade)
    values (new.id, new.seeker_id, new.ai_score, new.ai_grade);
  end if;

  if tg_op = 'DELETE' and old.is_primary then
    select r.id into v_next from public.resumes r
     where r.seeker_id = v_seeker order by r.updated_at desc limit 1;
    if v_next is not null then
      update public.resumes set is_primary = true where id = v_next;
      return old;
    end if;
  end if;

  update public.seeker_profiles sp
     set resume_url = p.file_path,
         resume_text = p.resume_text,
         ai_resume_score = p.ai_score,
         ai_resume_grade = p.ai_grade,
         ai_resume_feedback = p.ai_feedback
    from (select 1) one
    left join lateral (
      select r.* from public.resumes r where r.seeker_id = v_seeker and r.is_primary limit 1
    ) p on true
   where sp.id = v_seeker;

  return coalesce(new, old);
end;
$$;

revoke execute on function private.sync_primary_resume() from public, anon, authenticated;

create trigger sync_primary_resume
  after insert or update or delete on public.resumes
  for each row execute function private.sync_primary_resume();

-- ---------------------------------------------------------------------------
-- Grants and policies
--   Seekers: write title, content and tailoring. File path, extracted text,
--   extraction status and AI score are written only by the server (service role).
--   Staff: read.
-- ---------------------------------------------------------------------------
grant select, delete on public.resumes to authenticated;
grant insert (id, seeker_id, title, source, content, tailored_for_job_match_id, tailored_for_application_id, tailored_for_title)
  on public.resumes to authenticated;
grant update (title, content, tailored_for_job_match_id, tailored_for_application_id, tailored_for_title)
  on public.resumes to authenticated;
grant select on public.resume_scores to authenticated;

create policy resumes_select on public.resumes
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));
create policy resumes_insert on public.resumes
  for insert to authenticated
  with check (seeker_id = (select auth.uid()) and (select private.current_app_role()) = 'seeker');
create policy resumes_update on public.resumes
  for update to authenticated
  using (seeker_id = (select auth.uid()))
  with check (seeker_id = (select auth.uid()));
create policy resumes_delete on public.resumes
  for delete to authenticated
  using (seeker_id = (select auth.uid()));

create policy resume_scores_select on public.resume_scores
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

-- seeker_profiles resume fields now mirror the primary resume.
revoke insert (resume_url, resume_text) on public.seeker_profiles from authenticated;
revoke update (resume_url, resume_text) on public.seeker_profiles from authenticated;

-- ---------------------------------------------------------------------------
-- Primary resume switch (atomic)
-- ---------------------------------------------------------------------------
create or replace function api.set_primary_resume(p_resume_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seeker uuid;
begin
  select r.seeker_id into v_seeker from public.resumes r
   where r.id = p_resume_id and r.seeker_id = (select auth.uid());
  if not found then
    raise exception 'Resume not found' using errcode = '42501';
  end if;

  update public.resumes set is_primary = false where seeker_id = v_seeker and is_primary and id <> p_resume_id;
  update public.resumes set is_primary = true where id = p_resume_id and not is_primary;
end;
$$;

-- ---------------------------------------------------------------------------
-- Redacted copy: optional file next to the redacted text
-- ---------------------------------------------------------------------------
alter table public.seeker_profiles add column redacted_resume_path text;
alter table public.seeker_profiles
  add constraint seeker_profiles_redacted_resume_path_owner
  check (redacted_resume_path is null or redacted_resume_path like id::text || '/%');

drop function api.staff_set_redacted_resume(uuid, text);

-- Refuses text that still contains the candidate's name, email, phone or LinkedIn.
create or replace function api.staff_set_redacted_resume(
  p_seeker_id uuid,
  p_text text,
  p_file_path text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_email text;
  v_phone_digits text;
  v_linkedin text;
  v_haystack_digits text;
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;

  select btrim(coalesce(p.full_name, '')), lower(coalesce(p.email, '')),
         regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'),
         lower(regexp_replace(coalesce(sp.linkedin_url, ''), '^https?://(www\.)?', ''))
    into v_name, v_email, v_phone_digits, v_linkedin
    from public.profiles p
    join public.seeker_profiles sp on sp.id = p.id
   where p.id = p_seeker_id;

  if not found then
    raise exception 'Seeker not found' using errcode = '22023';
  end if;

  if coalesce(btrim(p_text), '') = '' then
    raise exception 'Redacted resume text is required' using errcode = '22023';
  end if;

  v_haystack_digits := regexp_replace(p_text, '\D', '', 'g');

  if length(v_name) >= 3 and p_text ilike '%' || v_name || '%' then
    raise exception 'Redacted resume still contains the candidate name' using errcode = '22023';
  end if;
  if length(v_email) >= 5 and lower(p_text) like '%' || v_email || '%' then
    raise exception 'Redacted resume still contains the candidate email' using errcode = '22023';
  end if;
  if length(v_phone_digits) >= 7 and position(v_phone_digits in v_haystack_digits) > 0 then
    raise exception 'Redacted resume still contains the candidate phone number' using errcode = '22023';
  end if;
  if length(v_linkedin) >= 12 and lower(p_text) like '%' || v_linkedin || '%' then
    raise exception 'Redacted resume still contains the candidate LinkedIn' using errcode = '22023';
  end if;

  if p_file_path is not null and p_file_path not like p_seeker_id::text || '/%' then
    raise exception 'The redacted file must sit in the candidate''s folder' using errcode = '22023';
  end if;
  if p_file_path is not null and not exists (
    select 1 from storage.objects o where o.bucket_id = 'resumes-redacted' and o.name = p_file_path
  ) then
    raise exception 'Upload the redacted file to resumes-redacted first' using errcode = '22023';
  end if;

  update public.seeker_profiles
     set redacted_resume_text = p_text,
         redacted_resume_path = coalesce(p_file_path, redacted_resume_path)
   where id = p_seeker_id;
end;
$$;

-- Employer: storage path of the redacted file for one of their own reviews. The server
-- turns it into a short-lived signed URL with the service role.
create or replace function api.employer_redacted_resume_path(p_review_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select sp.redacted_resume_path
    from public.candidate_reviews cr
    join public.job_orders jo on jo.id = cr.job_order_id
    join public.seeker_profiles sp on sp.id = cr.seeker_id
   where cr.id = p_review_id
     and jo.client_id = (select auth.uid())
     and (select private.current_app_role()) = 'client';
$$;

revoke execute on function api.set_primary_resume(uuid) from public, anon;
revoke execute on function api.staff_set_redacted_resume(uuid, text, text) from public, anon;
revoke execute on function api.employer_redacted_resume_path(uuid) from public, anon;
grant execute on function api.set_primary_resume(uuid) to authenticated;
grant execute on function api.staff_set_redacted_resume(uuid, text, text) to authenticated;
grant execute on function api.employer_redacted_resume_path(uuid) to authenticated;
