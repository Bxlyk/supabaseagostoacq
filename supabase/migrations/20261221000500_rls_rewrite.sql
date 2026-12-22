-- Phase 1 / migration 5: row level security rewrite.
--
-- Replaces every policy created in the dashboard. Principles:
--   * policies are `to authenticated`, one per command, with WITH CHECK
--   * staff/admin checks go through private.is_staff() / private.is_admin()
--     wrapped in (select ...) so Postgres evaluates them once per statement
--   * anon gets nothing; authenticated gets only the privileges listed here
--   * employers (role 'client') get NO direct access to anything that identifies a
--     candidate: profiles of seekers, seeker_profiles, applications,
--     candidate_reviews, interviews, placements. They use api.employer_* functions.
--   * staff-vs-owner column differences use guard triggers (staff and owners share
--     the `authenticated` database role, so column grants cannot tell them apart)

-- ---------------------------------------------------------------------------
-- 0. Clean slate for policies and grants
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies where schemaname = 'public'
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end;
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon;

-- New objects must be granted explicitly (nothing is exposed by default).
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon;

grant usage on sequence public.candidate_code_seq to authenticated;

-- ---------------------------------------------------------------------------
-- 1. Guard triggers
-- ---------------------------------------------------------------------------

-- applications: seekers manage their own tracker. For applications to an Agosto
-- job order only staff move the status (a seeker may withdraw). Identity columns
-- are immutable for non-staff.
create or replace function private.guard_applications()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (select private.is_api_caller()) or (select private.is_staff()) then
    return new;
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

create trigger guard_applications
  before insert or update on public.applications
  for each row execute function private.guard_applications();

-- job_matches: seekers may only favorite, hide, or mark applied.
create or replace function private.guard_job_matches()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (select private.is_api_caller()) or (select private.is_staff()) then
    return new;
  end if;

  if (to_jsonb(new) - array['is_favorited', 'is_hidden', 'applied_at', 'updated_at'])
     is distinct from
     (to_jsonb(old) - array['is_favorited', 'is_hidden', 'applied_at', 'updated_at']) then
    raise exception 'Seekers can only favorite, hide, or mark a match as applied' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger guard_job_matches
  before update on public.job_matches
  for each row execute function private.guard_job_matches();

-- job_orders: clients create requests and edit content while still 'received'.
-- Status, staff assignment and openings_filled belong to staff.
create or replace function private.guard_job_orders()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (select private.is_api_caller()) or (select private.is_staff()) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'received';
    new.openings_filled := 0;
    new.assigned_staff_id := null;
    return new;
  end if;

  if new.client_id is distinct from old.client_id
     or new.status is distinct from old.status
     or new.assigned_staff_id is distinct from old.assigned_staff_id
     or new.openings_filled is distinct from old.openings_filled then
    raise exception 'Employers cannot change the owner, status, assignment or openings filled'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger guard_job_orders
  before insert or update on public.job_orders
  for each row execute function private.guard_job_orders();

-- client_profiles: assigned staff member is set by staff.
create or replace function private.guard_client_profiles()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (select private.is_api_caller()) or (select private.is_staff()) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.assigned_staff_id := null;
  elsif new.assigned_staff_id is distinct from old.assigned_staff_id then
    raise exception 'Only staff can assign a staff member' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger guard_client_profiles
  before insert or update on public.client_profiles
  for each row execute function private.guard_client_profiles();

-- ---------------------------------------------------------------------------
-- 2. profiles
--    Everyone: own row. Staff: all rows. Clients never see seeker profiles.
--    Column grants stop role / email edits from the API altogether.
-- ---------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, phone, location) on public.profiles to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_select_staff on public.profiles
  for select to authenticated
  using ((select private.is_staff()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. seeker_profiles
--    candidate_code and redacted_resume_text are not writable from the API;
--    staff set the redacted resume through api.staff_set_redacted_resume().
-- ---------------------------------------------------------------------------
grant select on public.seeker_profiles to authenticated;
grant insert (
  id, resume_url, resume_text, skills, experience_years, education, linkedin_url,
  desired_title, desired_salary_min, desired_salary_max, job_type_preference,
  ai_resume_score, ai_resume_grade, ai_resume_feedback, onboarding_complete
) on public.seeker_profiles to authenticated;
grant update (
  resume_url, resume_text, skills, experience_years, education, linkedin_url,
  desired_title, desired_salary_min, desired_salary_max, job_type_preference,
  ai_resume_score, ai_resume_grade, ai_resume_feedback, onboarding_complete
) on public.seeker_profiles to authenticated;

create policy seeker_profiles_select_own on public.seeker_profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy seeker_profiles_select_staff on public.seeker_profiles
  for select to authenticated
  using ((select private.is_staff()));

create policy seeker_profiles_insert_own on public.seeker_profiles
  for insert to authenticated
  with check (id = (select auth.uid()) and (select private.current_app_role()) = 'seeker');

create policy seeker_profiles_update_own on public.seeker_profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 4. client_profiles
-- ---------------------------------------------------------------------------
grant select, insert, update on public.client_profiles to authenticated;

create policy client_profiles_select_own on public.client_profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy client_profiles_select_staff on public.client_profiles
  for select to authenticated
  using ((select private.is_staff()));

create policy client_profiles_insert_own on public.client_profiles
  for insert to authenticated
  with check (id = (select auth.uid()) and (select private.current_app_role()) = 'client');

create policy client_profiles_update_own on public.client_profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy client_profiles_update_staff on public.client_profiles
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 5. job_orders
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.job_orders to authenticated;

create policy job_orders_select_own on public.job_orders
  for select to authenticated
  using (client_id = (select auth.uid()));

create policy job_orders_select_staff on public.job_orders
  for select to authenticated
  using ((select private.is_staff()));

create policy job_orders_insert_client on public.job_orders
  for insert to authenticated
  with check (client_id = (select auth.uid()) and (select private.current_app_role()) = 'client');

create policy job_orders_insert_staff on public.job_orders
  for insert to authenticated
  with check ((select private.is_staff()));

create policy job_orders_update_client on public.job_orders
  for update to authenticated
  using (client_id = (select auth.uid()) and status = 'received')
  with check (client_id = (select auth.uid()) and status = 'received');

create policy job_orders_update_staff on public.job_orders
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy job_orders_delete_staff on public.job_orders
  for delete to authenticated
  using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 6. job_matches (seeker-facing; generated by staff / server)
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.job_matches to authenticated;

create policy job_matches_select_own on public.job_matches
  for select to authenticated
  using (seeker_id = (select auth.uid()));

create policy job_matches_select_staff on public.job_matches
  for select to authenticated
  using ((select private.is_staff()));

create policy job_matches_insert_staff on public.job_matches
  for insert to authenticated
  with check ((select private.is_staff()));

create policy job_matches_update_own on public.job_matches
  for update to authenticated
  using (seeker_id = (select auth.uid()))
  with check (seeker_id = (select auth.uid()));

create policy job_matches_update_staff on public.job_matches
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy job_matches_delete_staff on public.job_matches
  for delete to authenticated
  using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 7. applications and staff notes
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.applications to authenticated;
grant select, insert, update, delete on public.application_staff_notes to authenticated;

create policy applications_select_own on public.applications
  for select to authenticated
  using (seeker_id = (select auth.uid()));

create policy applications_select_staff on public.applications
  for select to authenticated
  using ((select private.is_staff()));

-- A seeker starts an application as 'applied'. An Agosto job order is only allowed
-- when the seeker actually has a match for it.
create policy applications_insert_own on public.applications
  for insert to authenticated
  with check (
    seeker_id = (select auth.uid())
    and (select private.current_app_role()) = 'seeker'
    and status = 'applied'
    and (
      job_order_id is null
      or exists (
        select 1 from public.job_matches jm
         where jm.seeker_id = (select auth.uid())
           and jm.job_order_id = applications.job_order_id
      )
    )
  );

create policy applications_insert_staff on public.applications
  for insert to authenticated
  with check ((select private.is_staff()));

create policy applications_update_own on public.applications
  for update to authenticated
  using (seeker_id = (select auth.uid()))
  with check (seeker_id = (select auth.uid()));

create policy applications_update_staff on public.applications
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy applications_delete_own on public.applications
  for delete to authenticated
  using (seeker_id = (select auth.uid()) and job_order_id is null);

create policy applications_delete_staff on public.applications
  for delete to authenticated
  using ((select private.is_staff()));

create policy application_staff_notes_select on public.application_staff_notes
  for select to authenticated using ((select private.is_staff()));
create policy application_staff_notes_insert on public.application_staff_notes
  for insert to authenticated with check ((select private.is_staff()));
create policy application_staff_notes_update on public.application_staff_notes
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy application_staff_notes_delete on public.application_staff_notes
  for delete to authenticated using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 8. assessments
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.assessments to authenticated;

create policy assessments_select_own on public.assessments
  for select to authenticated using (seeker_id = (select auth.uid()));
create policy assessments_select_staff on public.assessments
  for select to authenticated using ((select private.is_staff()));
create policy assessments_insert_own on public.assessments
  for insert to authenticated
  with check (seeker_id = (select auth.uid()) and (select private.current_app_role()) = 'seeker');
create policy assessments_update_own on public.assessments
  for update to authenticated
  using (seeker_id = (select auth.uid())) with check (seeker_id = (select auth.uid()));
create policy assessments_delete_staff on public.assessments
  for delete to authenticated using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 9. candidate_reviews: staff only. Employers use api.employer_* functions.
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.candidate_reviews to authenticated;

create policy candidate_reviews_select_staff on public.candidate_reviews
  for select to authenticated using ((select private.is_staff()));
create policy candidate_reviews_insert_staff on public.candidate_reviews
  for insert to authenticated with check ((select private.is_staff()));
create policy candidate_reviews_update_staff on public.candidate_reviews
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy candidate_reviews_delete_staff on public.candidate_reviews
  for delete to authenticated using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 10. interviews, placements, history, timesheets
--     Seekers see their own interviews. Everything else is staff; hires are written
--     by api.admin_mark_as_hired / api.admin_set_placement_status (definer).
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.interviews to authenticated;
grant select on public.placements to authenticated;
grant select on public.placement_status_history to authenticated;
grant select, insert, update on public.timesheets to authenticated;

create policy interviews_select_own on public.interviews
  for select to authenticated using (seeker_id = (select auth.uid()));
create policy interviews_select_staff on public.interviews
  for select to authenticated using ((select private.is_staff()));
create policy interviews_insert_staff on public.interviews
  for insert to authenticated with check ((select private.is_staff()));
create policy interviews_update_staff on public.interviews
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy interviews_delete_staff on public.interviews
  for delete to authenticated using ((select private.is_staff()));

create policy placements_select_staff on public.placements
  for select to authenticated using ((select private.is_staff()));
create policy placement_status_history_select_staff on public.placement_status_history
  for select to authenticated using ((select private.is_staff()));

create policy timesheets_select_staff on public.timesheets
  for select to authenticated using ((select private.is_staff()));
create policy timesheets_insert_staff on public.timesheets
  for insert to authenticated with check ((select private.is_staff()));
create policy timesheets_update_staff on public.timesheets
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 11. tasks (staff tool; an assignee can see and update their own)
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.tasks to authenticated;

create policy tasks_select_staff on public.tasks
  for select to authenticated using ((select private.is_staff()));
create policy tasks_select_assignee on public.tasks
  for select to authenticated using (assigned_to = (select auth.uid()));
create policy tasks_insert_staff on public.tasks
  for insert to authenticated with check ((select private.is_staff()));
create policy tasks_update_staff on public.tasks
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy tasks_update_assignee on public.tasks
  for update to authenticated
  using (assigned_to = (select auth.uid())) with check (assigned_to = (select auth.uid()));
create policy tasks_delete_staff on public.tasks
  for delete to authenticated using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 12. invoices: clients read their own; staff manage; admin deletes.
--     Payment status changes come from the Stripe webhook (service role).
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.invoices to authenticated;

create policy invoices_select_own on public.invoices
  for select to authenticated using (client_id = (select auth.uid()));
create policy invoices_select_staff on public.invoices
  for select to authenticated using ((select private.is_staff()));
create policy invoices_insert_staff on public.invoices
  for insert to authenticated with check ((select private.is_staff()));
create policy invoices_update_staff on public.invoices
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy invoices_delete_admin on public.invoices
  for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 13. message_threads and messages
--     Messages are append-only from the API: no update or delete. Marking read
--     goes through api.mark_thread_read().
-- ---------------------------------------------------------------------------
grant select on public.message_threads to authenticated;
grant insert (owner_id, kind) on public.message_threads to authenticated;
grant update (assigned_staff_id) on public.message_threads to authenticated;
grant select, insert on public.messages to authenticated;
grant select on public.thread_unread_counts to authenticated;

create policy message_threads_select_own on public.message_threads
  for select to authenticated using (owner_id = (select auth.uid()));
create policy message_threads_select_staff on public.message_threads
  for select to authenticated using ((select private.is_staff()));
create policy message_threads_insert_own on public.message_threads
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (
      (kind = 'seeker_bria' and (select private.current_app_role()) = 'seeker')
      or (kind = 'client_bria' and (select private.current_app_role()) = 'client')
    )
  );
create policy message_threads_update_staff on public.message_threads
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

create policy messages_select_participant on public.messages
  for select to authenticated
  using (
    exists (
      select 1 from public.message_threads t
       where t.id = messages.thread_id and t.owner_id = (select auth.uid())
    )
  );
create policy messages_select_staff on public.messages
  for select to authenticated using ((select private.is_staff()));

create policy messages_insert_owner on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.message_threads t
       where t.id = messages.thread_id and t.owner_id = (select auth.uid())
    )
  );
create policy messages_insert_staff on public.messages
  for insert to authenticated
  with check (sender_id = (select auth.uid()) and (select private.is_staff()));

-- ---------------------------------------------------------------------------
-- 14. notifications: read, mark read, dismiss your own. Created by triggers/server.
-- ---------------------------------------------------------------------------
grant select, delete on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;

create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_delete_own on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));
