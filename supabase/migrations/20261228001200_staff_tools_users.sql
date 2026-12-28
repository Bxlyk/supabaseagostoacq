-- Backend step 12: staff tasks and admin role changes.
--
-- Tasks must point at a staff assignee and at a real seeker, employer or job order.
-- Assignees are notified. Role changes are logged, and the last admin cannot be demoted.

-- ---------------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------------
create or replace function private.guard_tasks()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.assigned_to is not null and not exists (
    select 1 from public.profiles p where p.id = new.assigned_to and p.role in ('staff', 'admin')
  ) then
    raise exception 'Tasks can only be assigned to staff' using errcode = '23514';
  end if;

  if new.related_seeker_id is not null and not exists (
    select 1 from public.profiles p where p.id = new.related_seeker_id and p.role = 'seeker'
  ) then
    raise exception 'Related person must be a job seeker' using errcode = '23514';
  end if;

  if new.related_client_id is not null and not exists (
    select 1 from public.profiles p where p.id = new.related_client_id and p.role = 'client'
  ) then
    raise exception 'Related company must be an employer' using errcode = '23514';
  end if;

  if new.related_job_order_id is not null and new.related_client_id is not null and not exists (
    select 1 from public.job_orders jo
     where jo.id = new.related_job_order_id and jo.client_id = new.related_client_id
  ) then
    raise exception 'Job order does not belong to that employer' using errcode = '23514';
  end if;

  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.status is distinct from 'done' then
    new.completed_at := null;
  end if;

  if tg_op = 'INSERT' and new.created_by is null then
    new.created_by := (select auth.uid());
  end if;

  return new;
end;
$$;

revoke execute on function private.guard_tasks() from public, anon, authenticated;

create trigger guard_tasks
  before insert or update on public.tasks
  for each row execute function private.guard_tasks();

create or replace function private.notify_task_assignee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assigned_to is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.assigned_to is not distinct from old.assigned_to then
    return new;
  end if;
  if new.assigned_to is not distinct from (select auth.uid()) then
    return new;
  end if;

  perform private.notify(
    new.assigned_to,
    'task',
    'Task assigned',
    left(new.title, 140),
    'action',
    '/staff/tasks/' || new.id,
    new.id
  );
  return new;
end;
$$;

revoke execute on function private.notify_task_assignee() from public, anon, authenticated;

create trigger notify_task_assignee
  after insert or update of assigned_to on public.tasks
  for each row execute function private.notify_task_assignee();

alter table public.notifications drop constraint notifications_event_check;
alter table public.notifications add constraint notifications_event_check check (event in (
  'general', 'message', 'application_status', 'applicant', 'interview', 'candidate_ready',
  'review_decision', 'hire', 'job_order', 'timesheet', 'invoice', 'reminder', 'assessment', 'task'
));

alter table public.notification_preferences drop constraint notification_preferences_events;
alter table public.notification_preferences add constraint notification_preferences_events check (
  muted_events <@ array['general', 'message', 'application_status', 'applicant', 'interview', 'candidate_ready',
                        'review_decision', 'hire', 'job_order', 'timesheet', 'invoice', 'reminder', 'assessment', 'task']
  and email_events <@ array['general', 'message', 'application_status', 'applicant', 'interview', 'candidate_ready',
                            'review_decision', 'hire', 'job_order', 'timesheet', 'invoice', 'reminder', 'assessment', 'task']
);

create or replace function private.notification_event(p_title text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_title like 'New message%' then 'message'
    when p_title = 'Application update' then 'application_status'
    when p_title in ('New applicant', 'Applicant withdrew') then 'applicant'
    when p_title like 'Interview%' or p_title like 'Upcoming interview%' then 'interview'
    when p_title = 'New candidate ready for review' then 'candidate_ready'
    when p_title like 'Employer reviewed%' then 'review_decision'
    when p_title like 'Hire confirmed%' or p_title = 'Hire recorded' then 'hire'
    when p_title = 'New job order' or p_title like 'Job order%' then 'job_order'
    when p_title like 'Timesheet%' then 'timesheet'
    when p_title like 'New invoice%' or p_title like 'Invoice%' then 'invoice'
    when p_title = 'Follow-up reminder' then 'reminder'
    when p_title = 'Assessment scored' then 'assessment'
    when p_title = 'Task assigned' then 'task'
    else 'general'
  end;
$$;

-- ---------------------------------------------------------------------------
-- Role changes
-- ---------------------------------------------------------------------------
create table public.role_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  old_role text not null,
  new_role text not null,
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index role_changes_user_idx on public.role_changes (user_id, created_at desc);

alter table public.role_changes enable row level security;
revoke all on public.role_changes from anon, authenticated;
grant select on public.role_changes to authenticated;

create policy role_changes_select on public.role_changes
  for select to authenticated
  using ((select private.is_admin()));

create or replace function private.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and (select private.is_api_caller())
     and not (select private.is_admin()) then
    raise exception 'Only an admin can change a role' using errcode = '42501';
  end if;

  if old.role = 'admin' and new.role is distinct from 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'The last admin cannot be demoted' using errcode = '42501';
  end if;

  return new;
end;
$$;

create or replace function private.log_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    insert into public.role_changes (user_id, old_role, new_role, changed_by)
    values (new.id, old.role, new.role, (select auth.uid()));
  end if;
  return new;
end;
$$;

revoke execute on function private.log_role_change() from public, anon, authenticated;

create trigger log_role_change
  after update of role on public.profiles
  for each row execute function private.log_role_change();

create or replace function api.admin_set_user_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'Only an admin can change a role' using errcode = '42501';
  end if;

  if p_role not in ('seeker', 'client', 'staff', 'admin') then
    raise exception 'Unknown role' using errcode = '22023';
  end if;

  update public.profiles set role = p_role where id = p_user_id;
  if not found then
    raise exception 'User not found' using errcode = '22023';
  end if;

  if p_role = 'client' then
    insert into public.client_profiles (id) values (p_user_id) on conflict (id) do nothing;
  elsif p_role = 'seeker' then
    insert into public.seeker_profiles (id) values (p_user_id) on conflict (id) do nothing;
  end if;
end;
$$;
