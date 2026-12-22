-- Phase 1 / migration 10: one policy per table per command.
--
-- Migration 5 split owner and staff access into separate permissive policies.
-- Postgres evaluates every permissive policy for each row, so the advisor flags
-- them. Same rules, merged with OR.

-- profiles
drop policy profiles_select_own on public.profiles;
drop policy profiles_select_staff on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));

-- seeker_profiles
drop policy seeker_profiles_select_own on public.seeker_profiles;
drop policy seeker_profiles_select_staff on public.seeker_profiles;
create policy seeker_profiles_select on public.seeker_profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));

-- client_profiles
drop policy client_profiles_select_own on public.client_profiles;
drop policy client_profiles_select_staff on public.client_profiles;
create policy client_profiles_select on public.client_profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));

drop policy client_profiles_update_own on public.client_profiles;
drop policy client_profiles_update_staff on public.client_profiles;
create policy client_profiles_update on public.client_profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()))
  with check (id = (select auth.uid()) or (select private.is_staff()));

-- job_orders
drop policy job_orders_select_own on public.job_orders;
drop policy job_orders_select_staff on public.job_orders;
create policy job_orders_select on public.job_orders
  for select to authenticated
  using (client_id = (select auth.uid()) or (select private.is_staff()));

drop policy job_orders_insert_client on public.job_orders;
drop policy job_orders_insert_staff on public.job_orders;
create policy job_orders_insert on public.job_orders
  for insert to authenticated
  with check (
    (client_id = (select auth.uid()) and (select private.current_app_role()) = 'client')
    or (select private.is_staff())
  );

drop policy job_orders_update_client on public.job_orders;
drop policy job_orders_update_staff on public.job_orders;
create policy job_orders_update on public.job_orders
  for update to authenticated
  using ((client_id = (select auth.uid()) and status = 'received') or (select private.is_staff()))
  with check ((client_id = (select auth.uid()) and status = 'received') or (select private.is_staff()));

-- job_matches
drop policy job_matches_select_own on public.job_matches;
drop policy job_matches_select_staff on public.job_matches;
create policy job_matches_select on public.job_matches
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

drop policy job_matches_update_own on public.job_matches;
drop policy job_matches_update_staff on public.job_matches;
create policy job_matches_update on public.job_matches
  for update to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()))
  with check (seeker_id = (select auth.uid()) or (select private.is_staff()));

-- applications
drop policy applications_select_own on public.applications;
drop policy applications_select_staff on public.applications;
create policy applications_select on public.applications
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

drop policy applications_insert_own on public.applications;
drop policy applications_insert_staff on public.applications;
create policy applications_insert on public.applications
  for insert to authenticated
  with check (
    (select private.is_staff())
    or (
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
    )
  );

drop policy applications_update_own on public.applications;
drop policy applications_update_staff on public.applications;
create policy applications_update on public.applications
  for update to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()))
  with check (seeker_id = (select auth.uid()) or (select private.is_staff()));

drop policy applications_delete_own on public.applications;
drop policy applications_delete_staff on public.applications;
create policy applications_delete on public.applications
  for delete to authenticated
  using ((seeker_id = (select auth.uid()) and job_order_id is null) or (select private.is_staff()));

-- assessments
drop policy assessments_select_own on public.assessments;
drop policy assessments_select_staff on public.assessments;
create policy assessments_select on public.assessments
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

-- interviews
drop policy interviews_select_own on public.interviews;
drop policy interviews_select_staff on public.interviews;
create policy interviews_select on public.interviews
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

-- tasks
drop policy tasks_select_staff on public.tasks;
drop policy tasks_select_assignee on public.tasks;
create policy tasks_select on public.tasks
  for select to authenticated
  using (assigned_to = (select auth.uid()) or (select private.is_staff()));

drop policy tasks_update_staff on public.tasks;
drop policy tasks_update_assignee on public.tasks;
create policy tasks_update on public.tasks
  for update to authenticated
  using (assigned_to = (select auth.uid()) or (select private.is_staff()))
  with check (assigned_to = (select auth.uid()) or (select private.is_staff()));

-- invoices
drop policy invoices_select_own on public.invoices;
drop policy invoices_select_staff on public.invoices;
create policy invoices_select on public.invoices
  for select to authenticated
  using (client_id = (select auth.uid()) or (select private.is_staff()));

-- message_threads
drop policy message_threads_select_own on public.message_threads;
drop policy message_threads_select_staff on public.message_threads;
create policy message_threads_select on public.message_threads
  for select to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_staff()));

-- messages
drop policy messages_select_participant on public.messages;
drop policy messages_select_staff on public.messages;
create policy messages_select on public.messages
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.message_threads t
       where t.id = messages.thread_id and t.owner_id = (select auth.uid())
    )
  );

drop policy messages_insert_owner on public.messages;
drop policy messages_insert_staff on public.messages;
create policy messages_insert on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (select private.is_staff())
      or exists (
        select 1 from public.message_threads t
         where t.id = messages.thread_id and t.owner_id = (select auth.uid())
      )
    )
  );
