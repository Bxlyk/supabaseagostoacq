-- Phase 1 / migration 3: message_threads (fixes the dangling messages.thread_id).
-- One thread per owner per kind: a seeker's chat with Bria, an employer's chat with Bria.
-- Grants and RLS policies are added in the RLS migration.

create table public.message_threads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('seeker_bria', 'client_bria')),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  assigned_staff_id uuid references public.profiles (id) on delete set null,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint message_threads_owner_kind_key unique (owner_id, kind)
);

create index message_threads_assigned_staff_id_idx on public.message_threads (assigned_staff_id);
create index message_threads_last_message_at_idx on public.message_threads (last_message_at desc);

create trigger set_updated_at
  before update on public.message_threads
  for each row execute function public.handle_updated_at();

alter table public.message_threads enable row level security;

-- messages.thread_id was a uuid pointing at nothing (table is empty, so NOT NULL is safe).
alter table public.messages alter column thread_id set not null;
alter table public.messages
  add constraint messages_thread_id_fkey
  foreign key (thread_id) references public.message_threads (id) on delete cascade;

create index messages_thread_id_created_at_idx on public.messages (thread_id, created_at);
create index messages_sender_id_idx on public.messages (sender_id);
create index messages_recipient_id_idx on public.messages (recipient_id);

-- When a message is posted: bump the thread, then alert the other side.
--   owner posts  -> notify the assigned staff member, or every admin (Bria) if none
--   staff posts  -> notify the owner
create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.message_threads%rowtype;
begin
  select * into t from public.message_threads where id = new.thread_id;

  update public.message_threads
     set last_message_at = new.created_at
   where id = t.id;

  if new.sender_id = t.owner_id then
    insert into public.notifications (user_id, title, body, type, link)
    select p.id, 'New message', left(new.body, 140), 'action', '/staff/messages/' || t.id
      from public.profiles p
     where (t.assigned_staff_id is not null and p.id = t.assigned_staff_id)
        or (t.assigned_staff_id is null and p.role = 'admin');
  else
    insert into public.notifications (user_id, title, body, type, link)
    values (
      t.owner_id,
      'New message from Bria',
      left(new.body, 140),
      'info',
      case t.kind when 'seeker_bria' then '/app/chat' else '/employer/messages' end
    );
  end if;

  return new;
end;
$$;

revoke execute on function public.handle_new_message() from public, anon, authenticated;

create trigger on_message_created
  after insert on public.messages
  for each row execute function public.handle_new_message();

-- Unread counts for the badge. Respects RLS of the caller.
create or replace view public.thread_unread_counts
with (security_invoker = true) as
select m.thread_id, count(*)::int as unread_count
  from public.messages m
 where not m.is_read
   and m.sender_id <> (select auth.uid())
 group by m.thread_id;

-- Realtime for chat and the unread badge.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
    alter publication supabase_realtime add table public.message_threads;
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
