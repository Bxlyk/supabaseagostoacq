-- Backend step 2: close the Phase 1 holes found in docs/audit/2026-12-23-backend-audit.md.
--
--   1. Seekers could write their own ai_resume_score / grade / feedback.
--   2. Seekers could write their own assessment score and AI feedback.
--   3. A seeker could link an application to another seeker's job match.
--   4. Any signed-in user could upload into the resumes bucket.
--
-- Scores, grades and AI feedback are written only by the server (service role).

-- ---------------------------------------------------------------------------
-- 1. seeker_profiles: AI score columns are server-only
-- ---------------------------------------------------------------------------
revoke insert (ai_resume_score, ai_resume_grade, ai_resume_feedback)
  on public.seeker_profiles from authenticated;
revoke update (ai_resume_score, ai_resume_grade, ai_resume_feedback)
  on public.seeker_profiles from authenticated;

-- ---------------------------------------------------------------------------
-- 2. assessments: seekers start one and write responses; nothing else
-- ---------------------------------------------------------------------------
revoke insert, update on public.assessments from authenticated;
grant insert (seeker_id, type, responses) on public.assessments to authenticated;
grant update (responses) on public.assessments to authenticated;

-- Responses are frozen once the assessment is completed.
create or replace function private.guard_assessments()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (select private.is_api_caller()) then
    return new;
  end if;

  if old.completed_at is not null then
    raise exception 'This assessment is already completed' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger guard_assessments
  before update on public.assessments
  for each row execute function private.guard_assessments();

-- ---------------------------------------------------------------------------
-- 3. applications: a seeker may only link their own job match
-- ---------------------------------------------------------------------------
create or replace function private.guard_applications()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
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

-- ---------------------------------------------------------------------------
-- 4. storage: only seekers upload resumes
-- ---------------------------------------------------------------------------
drop policy resumes_insert_own on storage.objects;
create policy resumes_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.current_app_role()) = 'seeker'
  );

drop policy resumes_update_own on storage.objects;
create policy resumes_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.current_app_role()) = 'seeker'
  );
