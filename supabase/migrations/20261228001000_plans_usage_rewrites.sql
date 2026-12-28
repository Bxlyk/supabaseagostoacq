-- Backend step 10: plans, AI usage and the $1 rewrite lock.
--
-- Schema and lock only. No Stripe calls. A purchase becomes `paid` only through
-- api.server_mark_rewrite_paid, which the future webhook will call with the service role.
-- The unlocked rewrite text lives in private.rewrite_texts. api.get_rewrite returns it
-- only when the caller owns the purchase and its status is `paid` or `included`.
--
-- Provisional free-plan limits (change the rows in plan_limits; no code change):
--   free: 3 resume scores, 10 match refreshes, 5 rewrites, 3 cover letters,
--         10 outreach drafts, 1 mock interview per Central-time month.
--   premium and coaching: no monthly cap. Premium and coaching also skip the $1 lock.
-- Free rewrite count follows the plans mockup ("5 of 5 free rewrites used") until
-- Bria decides otherwise.

-- ---------------------------------------------------------------------------
-- Catalog of monthly limits
-- ---------------------------------------------------------------------------
create table public.plan_limits (
  plan text not null check (plan in ('free', 'premium', 'coaching')),
  tool text not null check (tool in ('resume_score', 'job_match', 'rewrite', 'cover_letter', 'outreach', 'mock_interview')),
  monthly_limit integer check (monthly_limit is null or monthly_limit >= 0),
  primary key (plan, tool)
);

alter table public.plan_limits enable row level security;
revoke all on public.plan_limits from anon, authenticated;
grant select on public.plan_limits to authenticated;

create policy plan_limits_select on public.plan_limits
  for select to authenticated using (true);

insert into public.plan_limits (plan, tool, monthly_limit) values
  ('free', 'resume_score', 3),
  ('free', 'job_match', 10),
  ('free', 'rewrite', 5),
  ('free', 'cover_letter', 3),
  ('free', 'outreach', 10),
  ('free', 'mock_interview', 1),
  ('premium', 'resume_score', null),
  ('premium', 'job_match', null),
  ('premium', 'rewrite', null),
  ('premium', 'cover_letter', null),
  ('premium', 'outreach', null),
  ('premium', 'mock_interview', null),
  ('coaching', 'resume_score', null),
  ('coaching', 'job_match', null),
  ('coaching', 'rewrite', null),
  ('coaching', 'cover_letter', null),
  ('coaching', 'outreach', null),
  ('coaching', 'mock_interview', null);

-- ---------------------------------------------------------------------------
-- One subscription per seeker. Plan and status are server-written.
-- ---------------------------------------------------------------------------
create table public.subscriptions (
  seeker_id uuid primary key references public.profiles (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'premium', 'coaching')),
  status text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'canceled')),
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_end timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at
  before update on public.subscriptions
  for each row execute function public.handle_updated_at();

alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

create policy subscriptions_select on public.subscriptions
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

create or replace function private.ensure_free_subscription()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.subscriptions (seeker_id) values (new.id)
  on conflict (seeker_id) do nothing;
  return new;
end;
$$;

revoke execute on function private.ensure_free_subscription() from public, anon, authenticated;

create trigger ensure_free_subscription
  after insert on public.seeker_profiles
  for each row execute function private.ensure_free_subscription();

insert into public.subscriptions (seeker_id)
select s.id from public.seeker_profiles s
on conflict (seeker_id) do nothing;

-- ---------------------------------------------------------------------------
-- Usage counters. Seekers can read their own; only the server increments them.
-- ---------------------------------------------------------------------------
create table public.ai_usage (
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  tool text not null check (tool in ('resume_score', 'job_match', 'rewrite', 'cover_letter', 'outreach', 'mock_interview')),
  period_start date not null,
  used_count integer not null default 0 check (used_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (seeker_id, tool, period_start)
);

create table public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  tool text not null check (tool in ('resume_score', 'job_match', 'rewrite', 'cover_letter', 'outreach', 'mock_interview')),
  period_start date not null,
  created_at timestamptz not null default now()
);

create index ai_usage_events_seeker_period on public.ai_usage_events (seeker_id, period_start);

alter table public.ai_usage enable row level security;
alter table public.ai_usage_events enable row level security;
revoke all on public.ai_usage from anon, authenticated;
revoke all on public.ai_usage_events from anon, authenticated;
grant select on public.ai_usage to authenticated;
grant select on public.ai_usage_events to authenticated;

create policy ai_usage_select on public.ai_usage
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

create policy ai_usage_events_select on public.ai_usage_events
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

create or replace function private.usage_period_start()
returns date
language sql
stable
set search_path = ''
as $$
  select (date_trunc('month', timezone('America/Chicago', now())))::date;
$$;

revoke execute on function private.usage_period_start() from public, anon;
grant execute on function private.usage_period_start() to authenticated, service_role;

create or replace function private.effective_plan(p_seeker_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when s.status in ('active', 'trialing') and s.plan in ('premium', 'coaching') then s.plan
    else 'free'
  end
  from public.subscriptions s
  where s.seeker_id = p_seeker_id;
$$;

revoke execute on function private.effective_plan(uuid) from public, anon, authenticated;

-- Returns used, monthly_limit (null = unlimited) and remaining (null = unlimited).
-- Raises when a capped plan is already at its monthly limit.
create or replace function private.consume_ai_usage(p_seeker_id uuid, p_tool text)
returns table (used integer, monthly_limit integer, remaining integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_limit integer;
  v_period date := private.usage_period_start();
  v_used integer;
begin
  if p_tool is null or p_tool not in ('resume_score', 'job_match', 'rewrite', 'cover_letter', 'outreach', 'mock_interview') then
    raise exception 'Unknown AI tool' using errcode = '22023';
  end if;
  if not exists (select 1 from public.seeker_profiles where id = p_seeker_id) then
    raise exception 'Seeker not found' using errcode = 'P0002';
  end if;

  v_plan := coalesce(private.effective_plan(p_seeker_id), 'free');
  select pl.monthly_limit into v_limit
    from public.plan_limits pl
   where pl.plan = v_plan and pl.tool = p_tool;

  insert into public.ai_usage (seeker_id, tool, period_start, used_count)
  values (p_seeker_id, p_tool, v_period, 0)
  on conflict (seeker_id, tool, period_start) do nothing;

  if v_limit is null then
    update public.ai_usage u
       set used_count = u.used_count + 1, updated_at = now()
     where u.seeker_id = p_seeker_id and u.tool = p_tool and u.period_start = v_period
    returning u.used_count into v_used;
  else
    update public.ai_usage u
       set used_count = u.used_count + 1, updated_at = now()
     where u.seeker_id = p_seeker_id and u.tool = p_tool and u.period_start = v_period
       and u.used_count < v_limit
    returning u.used_count into v_used;
    if v_used is null then
      raise exception 'Monthly limit reached for this tool' using errcode = 'P0001';
    end if;
  end if;

  insert into public.ai_usage_events (seeker_id, tool, period_start)
  values (p_seeker_id, p_tool, v_period);

  used := v_used;
  monthly_limit := v_limit;
  remaining := case when v_limit is null then null else v_limit - v_used end;
  return next;
end;
$$;

revoke execute on function private.consume_ai_usage(uuid, text) from public, anon, authenticated;

create or replace function api.server_consume_ai_usage(p_seeker_id uuid, p_tool text)
returns table (used integer, monthly_limit integer, remaining integer)
language sql
security definer
set search_path = ''
as $$
  select * from private.consume_ai_usage(p_seeker_id, p_tool);
$$;

revoke execute on function api.server_consume_ai_usage(uuid, text) from public, anon, authenticated;
grant execute on function api.server_consume_ai_usage(uuid, text) to service_role;

create or replace function api.my_plan_usage()
returns table (
  plan text,
  status text,
  tool text,
  used integer,
  monthly_limit integer,
  remaining integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_plan text;
  v_status text;
  v_period date := private.usage_period_start();
begin
  if v_uid is null or (select private.current_app_role()) is distinct from 'seeker' then
    raise exception 'Seekers only' using errcode = '42501';
  end if;

  select coalesce(private.effective_plan(v_uid), 'free'), coalesce(s.status, 'active')
    into v_plan, v_status
    from public.subscriptions s
   where s.seeker_id = v_uid;
  if v_plan is null then
    v_plan := 'free';
    v_status := 'active';
  end if;

  return query
    select v_plan, v_status, pl.tool,
           coalesce(u.used_count, 0),
           pl.monthly_limit,
           case when pl.monthly_limit is null then null else greatest(pl.monthly_limit - coalesce(u.used_count, 0), 0) end
      from public.plan_limits pl
      left join public.ai_usage u
        on u.seeker_id = v_uid and u.tool = pl.tool and u.period_start = v_period
     where pl.plan = v_plan
     order by pl.tool;
end;
$$;

revoke execute on function api.my_plan_usage() from public, anon;
grant execute on function api.my_plan_usage() to authenticated;

-- ---------------------------------------------------------------------------
-- Rewrite purchases. The text is not stored on this table.
-- ---------------------------------------------------------------------------
create table public.rewrite_purchases (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  resume_id uuid references public.resumes (id) on delete set null,
  original_bullet text not null check (char_length(btrim(original_bullet)) between 1 and 2000),
  target_title text check (target_title is null or char_length(target_title) <= 200),
  status text not null default 'pending' check (status in ('pending', 'paid', 'included', 'refunded')),
  amount_cents integer not null default 100 check (amount_cents >= 0),
  stripe_payment_intent_id text unique,
  unlocked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rewrite_purchases_unlock_stamp check (
    (status in ('paid', 'included') and unlocked_at is not null)
    or (status in ('pending', 'refunded') and unlocked_at is null)
  )
);

create trigger set_updated_at
  before update on public.rewrite_purchases
  for each row execute function public.handle_updated_at();

create index rewrite_purchases_seeker on public.rewrite_purchases (seeker_id, created_at desc);

alter table public.rewrite_purchases enable row level security;
revoke all on public.rewrite_purchases from anon, authenticated;
grant select on public.rewrite_purchases to authenticated;

create policy rewrite_purchases_select on public.rewrite_purchases
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));

create table private.rewrite_texts (
  purchase_id uuid primary key references public.rewrite_purchases (id) on delete cascade,
  rewrite_text text not null check (char_length(btrim(rewrite_text)) between 1 and 4000),
  rationale text not null default '' check (char_length(rationale) <= 4000),
  created_at timestamptz not null default now()
);

alter table private.rewrite_texts enable row level security;
revoke all on private.rewrite_texts from public, anon, authenticated;

-- Creates the purchase and stores the text. Returns the text only when unlocked.
-- A free seeker who still has rewrite allowance gets status `included`.
-- Once the allowance is used, the row stays `pending` and the text is withheld.
create or replace function api.server_create_rewrite(
  p_seeker_id uuid,
  p_resume_id uuid,
  p_original_bullet text,
  p_target_title text,
  p_rewrite_text text,
  p_rationale text
)
returns table (
  purchase_id uuid,
  locked boolean,
  status text,
  rewrite_text text,
  rationale text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_status text;
  v_amount integer;
  v_id uuid;
  v_unlocked boolean;
begin
  if p_original_bullet is null or char_length(btrim(p_original_bullet)) < 1 then
    raise exception 'Add the bullet to rewrite' using errcode = '22023';
  end if;
  if p_rewrite_text is null or char_length(btrim(p_rewrite_text)) < 1 then
    raise exception 'Rewrite text is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.seeker_profiles where id = p_seeker_id) then
    raise exception 'Seeker not found' using errcode = 'P0002';
  end if;
  if p_resume_id is not null and not exists (
    select 1 from public.resumes r where r.id = p_resume_id and r.seeker_id = p_seeker_id
  ) then
    raise exception 'Resume not found' using errcode = '42501';
  end if;

  v_plan := coalesce(private.effective_plan(p_seeker_id), 'free');
  if v_plan in ('premium', 'coaching') then
    perform private.consume_ai_usage(p_seeker_id, 'rewrite');
    v_status := 'included';
    v_amount := 0;
    v_unlocked := true;
  else
    begin
      perform private.consume_ai_usage(p_seeker_id, 'rewrite');
      v_status := 'included';
      v_amount := 0;
      v_unlocked := true;
    exception
      when sqlstate 'P0001' then
        v_status := 'pending';
        v_amount := 100;
        v_unlocked := false;
    end;
  end if;

  insert into public.rewrite_purchases (
    seeker_id, resume_id, original_bullet, target_title, status, amount_cents, unlocked_at
  ) values (
    p_seeker_id,
    p_resume_id,
    btrim(p_original_bullet),
    nullif(btrim(coalesce(p_target_title, '')), ''),
    v_status,
    v_amount,
    case when v_unlocked then now() else null end
  )
  returning id into v_id;

  insert into private.rewrite_texts (purchase_id, rewrite_text, rationale)
  values (v_id, btrim(p_rewrite_text), coalesce(btrim(p_rationale), ''));

  purchase_id := v_id;
  locked := not v_unlocked;
  status := v_status;
  rewrite_text := case when v_unlocked then btrim(p_rewrite_text) else null end;
  rationale := case when v_unlocked then coalesce(btrim(p_rationale), '') else null end;
  return next;
end;
$$;

revoke execute on function api.server_create_rewrite(uuid, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function api.server_create_rewrite(uuid, uuid, text, text, text, text) to service_role;

-- Owner reads the unlocked text. Pending and refunded purchases never return it.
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

revoke execute on function api.get_rewrite(uuid) from public, anon;
grant execute on function api.get_rewrite(uuid) to authenticated;

-- Future Stripe webhook only. Idempotent for the same payment intent.
create or replace function api.server_mark_rewrite_paid(p_purchase_id uuid, p_payment_intent_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.rewrite_purchases%rowtype;
begin
  if p_payment_intent_id is null or char_length(btrim(p_payment_intent_id)) < 1 then
    raise exception 'Payment id is required' using errcode = '22023';
  end if;

  select * into v_row from public.rewrite_purchases where id = p_purchase_id for update;
  if not found then
    raise exception 'Rewrite not found' using errcode = 'P0002';
  end if;
  if v_row.status = 'paid' and v_row.stripe_payment_intent_id = btrim(p_payment_intent_id) then
    return v_row.status;
  end if;
  if v_row.status is distinct from 'pending' then
    raise exception 'Only a pending rewrite can be marked paid' using errcode = '22023';
  end if;

  update public.rewrite_purchases
     set status = 'paid',
         stripe_payment_intent_id = btrim(p_payment_intent_id),
         unlocked_at = now(),
         amount_cents = 100
   where id = p_purchase_id;

  return 'paid';
end;
$$;

revoke execute on function api.server_mark_rewrite_paid(uuid, text) from public, anon, authenticated;
grant execute on function api.server_mark_rewrite_paid(uuid, text) to service_role;

create or replace function api.server_mark_rewrite_refunded(p_purchase_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  update public.rewrite_purchases
     set status = 'refunded', unlocked_at = null
   where id = p_purchase_id and status = 'paid'
  returning status into v_status;
  if v_status is null then
    raise exception 'Only a paid rewrite can be refunded' using errcode = '22023';
  end if;
  return v_status;
end;
$$;

revoke execute on function api.server_mark_rewrite_refunded(uuid) from public, anon, authenticated;
grant execute on function api.server_mark_rewrite_refunded(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Coaching catalog and session requests. No payment yet.
-- ---------------------------------------------------------------------------
create table public.coaching_packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  price_cents integer not null check (price_cents >= 0),
  session_count integer not null check (session_count between 1 and 50),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at
  before update on public.coaching_packages
  for each row execute function public.handle_updated_at();

alter table public.coaching_packages enable row level security;
revoke all on public.coaching_packages from anon, authenticated;
grant select on public.coaching_packages to authenticated;
grant insert (id, slug, title, description, price_cents, session_count, is_published) on public.coaching_packages to authenticated;
grant update (slug, title, description, price_cents, session_count, is_published) on public.coaching_packages to authenticated;
grant delete on public.coaching_packages to authenticated;

create policy coaching_packages_select on public.coaching_packages
  for select to authenticated
  using (is_published or (select private.is_staff()));
create policy coaching_packages_insert on public.coaching_packages
  for insert to authenticated
  with check ((select private.is_staff()));
create policy coaching_packages_update on public.coaching_packages
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));
create policy coaching_packages_delete on public.coaching_packages
  for delete to authenticated
  using ((select private.is_admin()));

create table public.coaching_sessions (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  package_id uuid references public.coaching_packages (id) on delete set null,
  coach_id uuid references public.profiles (id) on delete set null,
  scheduled_at timestamptz,
  status text not null default 'requested' check (status in ('requested', 'scheduled', 'completed', 'cancelled')),
  seeker_note text check (seeker_note is null or char_length(seeker_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at
  before update on public.coaching_sessions
  for each row execute function public.handle_updated_at();

create index coaching_sessions_seeker on public.coaching_sessions (seeker_id, created_at desc);

alter table public.coaching_sessions enable row level security;
revoke all on public.coaching_sessions from anon, authenticated;
grant select on public.coaching_sessions to authenticated;
grant insert (id, seeker_id, package_id, coach_id, scheduled_at, status, seeker_note) on public.coaching_sessions to authenticated;
grant update (package_id, coach_id, scheduled_at, status, seeker_note) on public.coaching_sessions to authenticated;

create policy coaching_sessions_select on public.coaching_sessions
  for select to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()));
create policy coaching_sessions_insert on public.coaching_sessions
  for insert to authenticated
  with check (
    (seeker_id = (select auth.uid()) and (select private.current_app_role()) = 'seeker')
    or (select private.is_staff())
  );
create policy coaching_sessions_update on public.coaching_sessions
  for update to authenticated
  using (seeker_id = (select auth.uid()) or (select private.is_staff()))
  with check (seeker_id = (select auth.uid()) or (select private.is_staff()));

create or replace function private.guard_coaching_sessions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- SECURITY DEFINER changes current_user, so role checks use the JWT, not is_api_caller().
  v_staff boolean := coalesce((select private.current_app_role()) in ('staff', 'admin'), false);
  v_seeker boolean := (select auth.uid()) is not null and not v_staff;
begin
  if new.coach_id is not null and not exists (
    select 1 from public.profiles p where p.id = new.coach_id and p.role in ('staff', 'admin')
  ) then
    raise exception 'Coach must be staff' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    if v_seeker then
      new.status := 'requested';
      new.coach_id := null;
      new.scheduled_at := null;
    end if;
    if new.package_id is not null and not exists (
      select 1 from public.coaching_packages p
       where p.id = new.package_id and (p.is_published or v_staff or (select auth.uid()) is null)
    ) then
      raise exception 'Package not found' using errcode = '42501';
    end if;
    return new;
  end if;

  if v_seeker then
    if new.seeker_id is distinct from old.seeker_id
       or new.package_id is distinct from old.package_id
       or new.coach_id is distinct from old.coach_id
       or new.scheduled_at is distinct from old.scheduled_at then
      raise exception 'You can only cancel a coaching request' using errcode = '42501';
    end if;
    if new.status is distinct from old.status and new.status is distinct from 'cancelled' then
      raise exception 'You can only cancel a coaching request' using errcode = '42501';
    end if;
    if old.status in ('completed', 'cancelled') and new.status is distinct from old.status then
      raise exception 'This session can no longer be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_coaching_sessions() from public, anon, authenticated;

create trigger guard_coaching_sessions
  before insert or update on public.coaching_sessions
  for each row execute function private.guard_coaching_sessions();
