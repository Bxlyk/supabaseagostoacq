-- Backend step 8: messaging and notifications.
--
-- * notifications.event + entity_id, filled by one before-insert trigger for every
--   notification source (existing functions keep working), plus private.notify for new code.
-- * notification_preferences: a user can mute events; muted notifications are not stored.
-- * Threads: reply tracking (awaiting reply, waiting since, response times for reports),
--   assignee must be staff, message length limits.
-- * api.staff_inbox, api.my_unread_counts, api.mark_notifications_read.

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
alter table public.notifications
  add column event text not null default 'general',
  add column entity_id uuid,
  add column read_at timestamptz,
  add constraint notifications_event_check check (event in (
    'general', 'message', 'application_status', 'applicant', 'interview', 'candidate_ready',
    'review_decision', 'hire', 'job_order', 'timesheet', 'invoice', 'reminder', 'assessment'
  )),
  add constraint notifications_text_length check (char_length(title) <= 200 and (body is null or char_length(body) <= 1000));

create index notifications_user_unread_idx on public.notifications (user_id, created_at desc) where not is_read;
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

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
    else 'general'
  end;
$$;

revoke execute on function private.notification_event(text) from public, anon;
grant execute on function private.notification_event(text) to authenticated, service_role;

update public.notifications
   set event = private.notification_event(title),
       entity_id = (substring(link from '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'))::uuid,
       read_at = case when is_read then created_at end;

create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  muted_events text[] not null default '{}',
  email_events text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_preferences_events check (
    muted_events <@ array['general', 'message', 'application_status', 'applicant', 'interview', 'candidate_ready',
                          'review_decision', 'hire', 'job_order', 'timesheet', 'invoice', 'reminder', 'assessment']
    and email_events <@ array['general', 'message', 'application_status', 'applicant', 'interview', 'candidate_ready',
                              'review_decision', 'hire', 'job_order', 'timesheet', 'invoice', 'reminder', 'assessment']
  )
);

create trigger set_updated_at
  before update on public.notification_preferences
  for each row execute function public.handle_updated_at();

alter table public.notification_preferences enable row level security;
revoke all on public.notification_preferences from anon, authenticated;
grant select on public.notification_preferences to authenticated;
grant insert (user_id, muted_events, email_events) on public.notification_preferences to authenticated;
-- user_id is included so upserts work; the policy still pins it to the caller.
grant update (user_id, muted_events, email_events) on public.notification_preferences to authenticated;

create policy notification_preferences_select on public.notification_preferences
  for select to authenticated using (user_id = (select auth.uid()));
create policy notification_preferences_insert on public.notification_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy notification_preferences_update on public.notification_preferences
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Every notification passes through here: classify, link the entity, honor mutes.
create or replace function private.prepare_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.event is null or new.event = 'general' then
    new.event := private.notification_event(new.title);
  end if;
  if new.entity_id is null and new.link is not null then
    new.entity_id := (substring(new.link from '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'))::uuid;
  end if;
  new.title := left(new.title, 200);
  new.body := left(new.body, 1000);
  if exists (
    select 1 from public.notification_preferences np
     where np.user_id = new.user_id and new.event = any (np.muted_events)
  ) then
    return null;
  end if;
  return new;
end;
$$;

revoke execute on function private.prepare_notification() from public, anon, authenticated;

create trigger prepare_notification
  before insert on public.notifications
  for each row execute function private.prepare_notification();

create or replace function private.stamp_notification_read()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_read and not coalesce(old.is_read, false) then
    new.read_at := now();
  elsif not new.is_read then
    new.read_at := null;
  end if;
  return new;
end;
$$;

create trigger stamp_notification_read
  before update of is_read on public.notifications
  for each row execute function private.stamp_notification_read();

-- For new code: one call with an explicit event.
create or replace function private.notify(
  p_user_id uuid,
  p_event text,
  p_title text,
  p_body text,
  p_type text default 'info',
  p_link text default null,
  p_entity_id uuid default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, event, title, body, type, link, entity_id)
  values (p_user_id, p_event, p_title, p_body, p_type, p_link, p_entity_id);
$$;

revoke execute on function private.notify(uuid, text, text, text, text, text, uuid) from public, anon, authenticated;

create or replace function api.mark_notifications_read(p_ids uuid[] default null)
returns integer
language sql
security definer
set search_path = ''
as $$
  with updated as (
    update public.notifications
       set is_read = true
     where user_id = (select auth.uid())
       and not coalesce(is_read, false)
       and (p_ids is null or id = any (p_ids))
    returning 1
  )
  select count(*)::int from updated;
$$;

-- ---------------------------------------------------------------------------
-- Threads and messages
-- ---------------------------------------------------------------------------
alter table public.messages
  add constraint messages_body_length check (char_length(btrim(body)) between 1 and 5000);

alter table public.message_threads
  add column last_message_by uuid references public.profiles (id) on delete set null,
  add column awaiting_reply boolean not null default false,
  add column owner_waiting_since timestamptz,
  add column first_staff_reply_at timestamptz;

create index message_threads_awaiting_idx on public.message_threads (owner_waiting_since) where awaiting_reply;
create index message_threads_last_message_by_idx on public.message_threads (last_message_by);

-- One row per answered wait, for "time to first reply" reports.
create table public.message_response_times (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.message_threads (id) on delete cascade,
  waiting_since timestamptz not null,
  replied_at timestamptz not null,
  replied_by uuid references public.profiles (id) on delete set null,
  is_first_reply boolean not null default false
);

create index message_response_times_thread_idx on public.message_response_times (thread_id);
create index message_response_times_replied_at_idx on public.message_response_times (replied_at);
create index message_response_times_replied_by_idx on public.message_response_times (replied_by);

alter table public.message_response_times enable row level security;
revoke all on public.message_response_times from anon, authenticated;
grant select on public.message_response_times to authenticated;
create policy message_response_times_select on public.message_response_times
  for select to authenticated using ((select private.is_staff()));

-- Backfill reply state from existing messages.
with last_msg as (
  select distinct on (m.thread_id) m.thread_id, m.sender_id, m.created_at
    from public.messages m
   order by m.thread_id, m.created_at desc
)
update public.message_threads t
   set last_message_by = lm.sender_id,
       awaiting_reply = (lm.sender_id = t.owner_id),
       owner_waiting_since = case when lm.sender_id = t.owner_id then (
         select min(m.created_at) from public.messages m
          where m.thread_id = t.id and m.sender_id = t.owner_id
            and m.created_at > coalesce((select max(s.created_at) from public.messages s where s.thread_id = t.id and s.sender_id <> t.owner_id), '-infinity')
       ) end,
       first_staff_reply_at = (select min(m.created_at) from public.messages m where m.thread_id = t.id and m.sender_id <> t.owner_id)
  from last_msg lm
 where lm.thread_id = t.id;

create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.message_threads%rowtype;
begin
  select * into t from public.message_threads where id = new.thread_id for update;

  if new.sender_id = t.owner_id then
    update public.message_threads
       set last_message_at = new.created_at,
           last_message_by = new.sender_id,
           awaiting_reply = true,
           owner_waiting_since = coalesce(t.owner_waiting_since, new.created_at)
     where id = t.id;

    insert into public.notifications (user_id, event, title, body, type, link, entity_id)
    select p.id, 'message', 'New message', left(new.body, 140), 'action', '/staff/messages/' || t.id, t.id
      from public.profiles p
     where (t.assigned_staff_id is not null and p.id = t.assigned_staff_id)
        or (t.assigned_staff_id is null and p.role = 'admin');
  else
    if t.awaiting_reply and t.owner_waiting_since is not null then
      insert into public.message_response_times (thread_id, waiting_since, replied_at, replied_by, is_first_reply)
      values (t.id, t.owner_waiting_since, new.created_at, new.sender_id, t.first_staff_reply_at is null);
    end if;

    update public.message_threads
       set last_message_at = new.created_at,
           last_message_by = new.sender_id,
           awaiting_reply = false,
           owner_waiting_since = null,
           first_staff_reply_at = coalesce(t.first_staff_reply_at, new.created_at),
           assigned_staff_id = coalesce(t.assigned_staff_id, new.sender_id)
     where id = t.id;

    insert into public.notifications (user_id, event, title, body, type, link, entity_id)
    values (
      t.owner_id,
      'message',
      'New message from Bria',
      left(new.body, 140),
      'info',
      case t.kind when 'seeker_bria' then '/app/chat' else '/employer/messages' end,
      t.id
    );
  end if;

  return new;
end;
$$;

-- Only staff can be assigned a thread.
create or replace function private.guard_message_threads()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assigned_staff_id is not null
     and new.assigned_staff_id is distinct from old.assigned_staff_id
     and not exists (select 1 from public.profiles p where p.id = new.assigned_staff_id and p.role in ('staff', 'admin')) then
    raise exception 'Threads can only be assigned to staff' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_message_threads() from public, anon, authenticated;

create trigger guard_message_threads
  before update of assigned_staff_id on public.message_threads
  for each row execute function private.guard_message_threads();

-- ---------------------------------------------------------------------------
-- Staff inbox and unread counts
-- ---------------------------------------------------------------------------
create or replace function api.staff_inbox(p_only_mine boolean default false, p_awaiting_only boolean default false)
returns table (
  thread_id uuid,
  kind text,
  owner_id uuid,
  owner_label text,
  candidate_code text,
  assigned_staff_id uuid,
  assigned_staff_name text,
  last_message_at timestamptz,
  last_message_preview text,
  last_message_from_owner boolean,
  awaiting_reply boolean,
  owner_waiting_since timestamptz,
  unread_count integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  return query
    select t.id, t.kind, t.owner_id,
           case t.kind when 'client_bria' then coalesce(nullif(btrim(cp.company_name), ''), p.full_name, p.email)
                       else coalesce(p.full_name, p.email) end,
           sp.candidate_code,
           t.assigned_staff_id, sa.full_name,
           t.last_message_at,
           (select left(m.body, 140) from public.messages m where m.thread_id = t.id order by m.created_at desc limit 1),
           t.last_message_by = t.owner_id,
           t.awaiting_reply, t.owner_waiting_since,
           (select count(*)::int from public.messages m where m.thread_id = t.id and m.sender_id = t.owner_id and not coalesce(m.is_read, false))
      from public.message_threads t
      join public.profiles p on p.id = t.owner_id
      left join public.client_profiles cp on cp.id = t.owner_id
      left join public.seeker_profiles sp on sp.id = t.owner_id
      left join public.profiles sa on sa.id = t.assigned_staff_id
     where (not p_only_mine or t.assigned_staff_id = (select auth.uid())
            or (t.assigned_staff_id is null and (select private.is_admin())))
       and (not p_awaiting_only or t.awaiting_reply)
     order by t.awaiting_reply desc, t.owner_waiting_since nulls last, t.last_message_at desc nulls last;
end;
$$;

create or replace function api.my_unread_counts()
returns table (notifications integer, messages integer, awaiting_reply integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.notifications n where n.user_id = (select auth.uid()) and not coalesce(n.is_read, false)),
    case when (select private.is_staff()) then
      (select count(*)::int from public.messages m join public.message_threads t on t.id = m.thread_id
        where m.sender_id = t.owner_id and not coalesce(m.is_read, false)
          and (t.assigned_staff_id = (select auth.uid()) or (t.assigned_staff_id is null and (select private.is_admin()))))
    else
      (select count(*)::int from public.messages m join public.message_threads t on t.id = m.thread_id
        where t.owner_id = (select auth.uid()) and m.sender_id <> t.owner_id and not coalesce(m.is_read, false))
    end,
    case when (select private.is_staff()) then
      (select count(*)::int from public.message_threads t
        where t.awaiting_reply
          and (t.assigned_staff_id = (select auth.uid()) or (t.assigned_staff_id is null and (select private.is_admin()))))
    else 0 end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke execute on function api.mark_notifications_read(uuid[]) from public, anon;
revoke execute on function api.staff_inbox(boolean, boolean) from public, anon;
revoke execute on function api.my_unread_counts() from public, anon;
grant execute on function api.mark_notifications_read(uuid[]) to authenticated;
grant execute on function api.staff_inbox(boolean, boolean) to authenticated;
grant execute on function api.my_unread_counts() to authenticated;
