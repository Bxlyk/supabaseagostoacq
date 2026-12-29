-- Account access: admin staff invites and account deactivation.
--
-- A deactivated account has no app role, sees no rows in any table or storage bucket,
-- and is refused by the api functions that only checked auth.uid().

alter table public.profiles add column deactivated_at timestamptz;

create or replace function private.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.deactivated_at is null;
$$;

create or replace function private.is_active_account()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.deactivated_at is not null
  );
$$;

revoke execute on function private.is_active_account() from public, anon;
grant execute on function private.is_active_account() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------
create table public.account_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  email text not null,
  event text not null check (event in ('staff_invited', 'deactivated', 'reactivated')),
  reason text check (reason is null or char_length(reason) <= 500),
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index account_events_created_idx on public.account_events (created_at desc);
create index account_events_user_idx on public.account_events (user_id, created_at desc);
create index account_events_changed_by_idx on public.account_events (changed_by);

alter table public.account_events enable row level security;
revoke all on public.account_events from anon, authenticated;
grant select on public.account_events to authenticated;

create policy account_events_select on public.account_events
  for select to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------------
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

  if old.role = 'admin' and old.deactivated_at is null and new.role is distinct from 'admin'
     and (select count(*) from public.profiles where role = 'admin' and deactivated_at is null) <= 1 then
    raise exception 'The last admin cannot be demoted' using errcode = '42501';
  end if;

  if new.deactivated_at is not null and old.deactivated_at is null then
    if new.id = (select auth.uid()) then
      raise exception 'You cannot deactivate your own account' using errcode = '22023';
    end if;
    if old.role = 'admin'
       and (select count(*) from public.profiles where role = 'admin' and deactivated_at is null) <= 1 then
      raise exception 'The last admin cannot be deactivated' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create or replace function api.admin_set_account_active(p_user_id uuid, p_active boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_user public.profiles%rowtype;
begin
  -- One access change at a time, so two admins cannot deactivate each other at once.
  perform pg_advisory_xact_lock(hashtext('api.admin_set_account_active'));

  if not (select private.is_admin()) then
    raise exception 'Only an admin can change account access' using errcode = '42501';
  end if;
  if p_active is null then
    raise exception 'Choose whether the account is active' using errcode = '22023';
  end if;
  if p_user_id = v_me and not p_active then
    raise exception 'You cannot deactivate your own account' using errcode = '22023';
  end if;

  select * into v_user from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User not found' using errcode = '22023';
  end if;
  if p_active = (v_user.deactivated_at is null) then
    raise exception '%', case when p_active then 'This account is already active' else 'This account is already deactivated' end
      using errcode = '22023';
  end if;

  update public.profiles
     set deactivated_at = case when p_active then null else now() end
   where id = p_user_id;

  if not p_active then
    -- End existing sessions so the account is signed out everywhere.
    delete from auth.sessions where user_id = p_user_id;
  end if;

  insert into public.account_events (user_id, email, event, reason, changed_by)
  values (p_user_id, v_user.email, case when p_active then 'reactivated' else 'deactivated' end,
          nullif(left(btrim(coalesce(p_reason, '')), 500), ''), v_me);
end;
$$;

revoke execute on function api.admin_set_account_active(uuid, boolean, text) from public, anon;
grant execute on function api.admin_set_account_active(uuid, boolean, text) to authenticated;

-- Role changes share the same lock, so a demotion cannot race a deactivation.
create or replace function api.admin_set_user_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('api.admin_set_account_active'));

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

-- Promotes a freshly invited account to staff and logs the invite.
create or replace function api.admin_record_staff_invite(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user public.profiles%rowtype;
begin
  if not (select private.is_admin()) then
    raise exception 'Only an admin can invite staff' using errcode = '42501';
  end if;

  select * into v_user from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User not found' using errcode = '22023';
  end if;
  if v_user.role <> 'seeker' or v_user.deactivated_at is not null
     or not exists (select 1 from auth.users u where u.id = p_user_id and u.invited_at is not null and u.last_sign_in_at is null) then
    raise exception 'Only a newly invited account can be made staff this way' using errcode = '22023';
  end if;

  update public.profiles set role = 'staff' where id = p_user_id;
  insert into public.account_events (user_id, email, event, changed_by)
  values (p_user_id, v_user.email, 'staff_invited', (select auth.uid()));
end;
$$;

revoke execute on function api.admin_record_staff_invite(uuid) from public, anon;
grant execute on function api.admin_record_staff_invite(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Block deactivated accounts on every table and on storage
-- ---------------------------------------------------------------------------
do $$
declare
  t record;
begin
  for t in
    select n.nspname as s, c.relname as r
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where c.relkind in ('r', 'p') and c.relrowsecurity
       and (n.nspname = 'public' or (n.nspname = 'storage' and c.relname = 'objects'))
  loop
    execute format('create policy active_account_select on %I.%I as restrictive for select to authenticated using ((select private.is_active_account()))', t.s, t.r);
    execute format('create policy active_account_insert on %I.%I as restrictive for insert to authenticated with check ((select private.is_active_account()))', t.s, t.r);
    execute format('create policy active_account_update on %I.%I as restrictive for update to authenticated using ((select private.is_active_account())) with check ((select private.is_active_account()))', t.s, t.r);
    execute format('create policy active_account_delete on %I.%I as restrictive for delete to authenticated using ((select private.is_active_account()))', t.s, t.r);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- api functions that only checked auth.uid()
-- ---------------------------------------------------------------------------
create or replace function api.get_rewrite(p_purchase_id uuid)
returns table (purchase_id uuid, rewrite_text text, rationale text, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.rewrite_purchases%rowtype;
begin
  if not (select private.is_active_account()) then
    raise exception 'This account is deactivated' using errcode = '42501';
  end if;

  if v_uid is null then
    raise exception 'Sign in again' using errcode = '42501';
  end if;

  select * into v_row from public.rewrite_purchases where id = p_purchase_id;
  if not found or v_row.seeker_id is distinct from v_uid then
    raise exception 'Rewrite not found' using errcode = '42501';
  end if;
  if v_row.status not in ('paid', 'included') then
    raise exception 'This rewrite is locked until payment is confirmed' using errcode = '42501';
  end if;

  return query
    select v_row.id, t.rewrite_text, t.rationale, v_row.status
      from private.rewrite_texts t
     where t.purchase_id = v_row.id;
end;
$$;

create or replace function api.mark_thread_read(p_thread_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_active_account()) then
    raise exception 'This account is deactivated' using errcode = '42501';
  end if;

  if not (
    (select private.is_staff())
    or exists (
      select 1 from public.message_threads t
       where t.id = p_thread_id and t.owner_id = (select auth.uid())
    )
  ) then
    raise exception 'Thread not found' using errcode = '42501';
  end if;

  update public.messages
     set is_read = true
   where thread_id = p_thread_id
     and sender_id <> (select auth.uid())
     and not is_read;
end;
$$;

create or replace function api.save_assessment_responses(p_assessment_id uuid, p_responses jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a public.assessments%rowtype;
  v_key text;
  v_value jsonb;
  v_q private.assessment_questions%rowtype;
begin
  if not (select private.is_active_account()) then
    raise exception 'This account is deactivated' using errcode = '42501';
  end if;

  select * into v_a from public.assessments
   where id = p_assessment_id and seeker_id = (select auth.uid())
   for update;
  if not found then
    raise exception 'Assessment not found' using errcode = '42501';
  end if;
  if v_a.status <> 'in_progress' then
    raise exception 'This assessment is already submitted' using errcode = '22023';
  end if;
  if p_responses is null or jsonb_typeof(p_responses) <> 'object' then
    raise exception 'Answers must be an object keyed by question' using errcode = '22023';
  end if;

  for v_key, v_value in select key, value from jsonb_each(p_responses) loop
    select q.* into v_q from private.assessment_questions q
     where q.id::text = v_key and q.id = any (v_a.question_ids);
    if not found then
      raise exception 'Unknown question in answers' using errcode = '22023';
    end if;
    if v_value = 'null'::jsonb then
      continue;
    end if;
    if v_q.kind = 'multiple_choice' then
      if jsonb_typeof(v_value) <> 'number'
         or (v_value #>> '{}')::numeric <> floor((v_value #>> '{}')::numeric)
         or (v_value #>> '{}')::int not between 0 and cardinality(v_q.choices) - 1 then
        raise exception 'Pick one of the listed answers' using errcode = '22023';
      end if;
    elsif jsonb_typeof(v_value) <> 'string' or char_length(v_value #>> '{}') > 5000 then
      raise exception 'Written answers must be text up to 5000 characters' using errcode = '22023';
    end if;
  end loop;

  update public.assessments
     set responses = jsonb_strip_nulls(coalesce(responses, '{}'::jsonb) || p_responses)
   where id = v_a.id;
end;
$$;

create or replace function api.set_primary_resume(p_resume_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seeker uuid;
begin
  if not (select private.is_active_account()) then
    raise exception 'This account is deactivated' using errcode = '42501';
  end if;

  select r.seeker_id into v_seeker from public.resumes r
   where r.id = p_resume_id and r.seeker_id = (select auth.uid());
  if not found then
    raise exception 'Resume not found' using errcode = '42501';
  end if;

  update public.resumes set is_primary = false where seeker_id = v_seeker and is_primary and id <> p_resume_id;
  update public.resumes set is_primary = true where id = p_resume_id and not is_primary;
end;
$$;

create or replace function api.submit_assessment(p_assessment_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a public.assessments%rowtype;
  v_points integer := 0;
  v_max integer := 0;
  v_results jsonb := '{}'::jsonb;
  v_has_open boolean := false;
  v_q record;
begin
  if not (select private.is_active_account()) then
    raise exception 'This account is deactivated' using errcode = '42501';
  end if;

  select * into v_a from public.assessments
   where id = p_assessment_id and seeker_id = (select auth.uid())
   for update;
  if not found then
    raise exception 'Assessment not found' using errcode = '42501';
  end if;
  if v_a.status <> 'in_progress' then
    raise exception 'This assessment is already submitted' using errcode = '22023';
  end if;

  for v_q in
    select q.*, v_a.responses -> q.id::text as answer
      from private.assessment_questions q
     where q.id = any (v_a.question_ids)
  loop
    v_max := v_max + v_q.points;
    if v_q.kind = 'multiple_choice' then
      if jsonb_typeof(v_q.answer) = 'number' and (v_q.answer #>> '{}')::numeric = v_q.correct_choice then
        v_points := v_points + v_q.points;
        v_results := v_results || jsonb_build_object(v_q.id::text, jsonb_build_object('points', v_q.points, 'max_points', v_q.points));
      else
        v_results := v_results || jsonb_build_object(v_q.id::text, jsonb_build_object('points', 0, 'max_points', v_q.points));
      end if;
    elsif v_q.answer is null or btrim(v_q.answer #>> '{}') = '' then
      v_results := v_results || jsonb_build_object(v_q.id::text, jsonb_build_object('points', 0, 'max_points', v_q.points, 'feedback', 'No answer given.'));
    else
      v_has_open := true;
    end if;
  end loop;

  update public.assessments
     set submitted_at = now(),
         status = case when v_has_open then 'submitted' else 'scored' end,
         points = v_points,
         max_points = v_max,
         question_results = v_results,
         score = case when v_has_open then null else round(100.0 * v_points / greatest(v_max, 1))::int end,
         scored_at = case when v_has_open then null else now() end,
         completed_at = now()
   where id = v_a.id;

  if not v_has_open then
    perform private.notify_assessment_scored(v_a.id);
  end if;

  return case when v_has_open then 'submitted' else 'scored' end;
end;
$$;

create or replace function api.assessment_questions(p_assessment_id uuid)
returns table (
  question_id uuid,
  sort_order integer,
  kind text,
  prompt text,
  choices text[],
  points integer,
  answer jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, o.ord::int, q.kind, q.prompt, q.choices, q.points, a.responses -> q.id::text
    from public.assessments a
    cross join lateral unnest(a.question_ids) with ordinality as o(qid, ord)
    join private.assessment_questions q on q.id = o.qid
   where a.id = p_assessment_id
     and (select private.is_active_account())
     and (a.seeker_id = (select auth.uid()) or (select private.is_staff()))
   order by o.ord;
$$;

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
       and (select private.is_active_account())
       and not coalesce(is_read, false)
       and (p_ids is null or id = any (p_ids))
    returning 1
  )
  select count(*)::int from updated;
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
    else 0 end
  where (select private.is_active_account());
$$;
