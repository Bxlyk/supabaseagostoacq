-- Backend step 7: employer backend.
--
-- * New job order -> recruiter (or admins) notified; employers can cancel their own.
-- * Employer read API: dashboard, job orders with pipeline counts, next candidate
--   (one at a time), timesheets. All by candidate code only.
-- * Timesheets: staff submit, the employer approves or rejects, staff bill approved weeks
--   into one invoice per client.
-- * Invoices: employers see only sent invoices; staff send drafts; a guard refuses
--   invoices that name a candidate or carry their contact details.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function private.notify_staff_for_client(p_client_id uuid, p_title text, p_body text, p_type text, p_link text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, title, body, type, link)
  select p.id, p_title, p_body, p_type, p_link
    from public.profiles p
   where p.id = (select cp.assigned_staff_id from public.client_profiles cp where cp.id = p_client_id)
      or (
        (select cp.assigned_staff_id from public.client_profiles cp where cp.id = p_client_id) is null
        and p.role = 'admin'
      );
$$;

revoke execute on function private.notify_staff_for_client(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function private.company_name(p_client_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(cp.company_name), ''), 'An employer') from public.client_profiles cp where cp.id = p_client_id;
$$;

revoke execute on function private.company_name(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Job orders
-- ---------------------------------------------------------------------------
alter table public.job_orders
  add column cancelled_reason text check (cancelled_reason is null or char_length(cancelled_reason) <= 1000),
  add column status_changed_at timestamptz not null default now(),
  add constraint job_orders_title_length check (char_length(title) between 2 and 200),
  add constraint job_orders_text_length check (
    (description is null or char_length(description) <= 20000)
    and (requirements is null or char_length(requirements) <= 20000)
    and (location is null or char_length(location) <= 200)
  ),
  add constraint job_orders_required_skills_max check (cardinality(required_skills) <= 40);

update public.job_orders set status_changed_at = coalesce(updated_at, created_at, now());

create or replace function private.on_job_order_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select private.current_app_role()) = 'client' then
      perform private.notify_staff_for_client(
        new.client_id,
        'New job order',
        private.company_name(new.client_id) || ' submitted ' || new.title || ' (' || new.openings || ' opening' || case when new.openings = 1 then '' else 's' end || ').',
        'action',
        '/staff/job-orders/' || new.id
      );
    end if;
    return new;
  end if;

  if new.status is distinct from old.status and (select private.current_app_role()) is distinct from 'client' then
    insert into public.notifications (user_id, title, body, type, link)
    values (
      new.client_id,
      'Job order update',
      new.title || ': ' || initcap(new.status) || '.',
      'info',
      '/employer/jobs/' || new.id
    );
  end if;
  return new;
end;
$$;

revoke execute on function private.on_job_order_change() from public, anon, authenticated;

create trigger on_job_order_change
  after insert or update of status on public.job_orders
  for each row execute function private.on_job_order_change();

create or replace function private.stamp_job_order_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.status_changed_at := now();
  end if;
  return new;
end;
$$;

create trigger stamp_job_order_status
  before update of status on public.job_orders
  for each row execute function private.stamp_job_order_status();

-- Employers edit only while `received` (update policy); the recruiter comes from the client profile.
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
    new.assigned_staff_id := (select cp.assigned_staff_id from public.client_profiles cp where cp.id = new.client_id);
    new.cancelled_reason := null;
    return new;
  end if;

  if new.client_id is distinct from old.client_id
     or new.status is distinct from old.status
     or new.assigned_staff_id is distinct from old.assigned_staff_id
     or new.openings_filled is distinct from old.openings_filled
     or new.cancelled_reason is distinct from old.cancelled_reason then
    raise exception 'Employers cannot change the owner, status, assignment or openings filled'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create or replace function api.employer_cancel_job_order(p_job_order_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.job_orders%rowtype;
begin
  if (select private.current_app_role()) is distinct from 'client' then
    raise exception 'Only employers can cancel their job orders' using errcode = '42501';
  end if;
  select * into v_job from public.job_orders
   where id = p_job_order_id and client_id = (select auth.uid())
   for update;
  if not found then
    raise exception 'Job order not found' using errcode = '42501';
  end if;
  if v_job.status not in ('received', 'sourcing', 'interviewing') then
    raise exception 'This job order is already closed' using errcode = '22023';
  end if;

  update public.job_orders
     set status = 'cancelled', cancelled_reason = left(nullif(btrim(p_reason), ''), 1000)
   where id = v_job.id;

  perform private.notify_staff_for_client(
    v_job.client_id,
    'Job order cancelled',
    private.company_name(v_job.client_id) || ' cancelled ' || v_job.title || coalesce(': ' || left(nullif(btrim(p_reason), ''), 200), '.'),
    'warning',
    '/staff/job-orders/' || v_job.id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Employer read API (candidate codes only)
-- ---------------------------------------------------------------------------
create or replace function api.employer_job_orders()
returns table (
  job_order_id uuid,
  title text,
  job_type text,
  location text,
  status text,
  openings integer,
  openings_filled integer,
  pay_min numeric,
  pay_max numeric,
  pay_period text,
  start_date date,
  urgency text,
  created_at timestamptz,
  status_changed_at timestamptz,
  candidates_waiting integer,
  candidates_submitted integer,
  candidates_approved integer,
  interviews_upcoming integer,
  hires integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    jo.id, jo.title, jo.job_type, jo.location, jo.status, jo.openings, jo.openings_filled,
    jo.pay_min, jo.pay_max, jo.pay_period, jo.start_date, jo.urgency, jo.created_at, jo.status_changed_at,
    (select count(*)::int from public.candidate_reviews cr where cr.job_order_id = jo.id and cr.decision = 'pending'),
    (select count(*)::int from public.candidate_reviews cr where cr.job_order_id = jo.id and cr.decision <> 'withdrawn'),
    (select count(*)::int from public.candidate_reviews cr where cr.job_order_id = jo.id and cr.decision = 'yes'),
    (select count(*)::int from public.interviews i where i.job_order_id = jo.id and i.status = 'scheduled' and i.scheduled_at >= now()),
    (select count(*)::int from public.placements pl where pl.job_order_id = jo.id)
  from public.job_orders jo
  where jo.client_id = (select auth.uid())
    and (select private.current_app_role()) = 'client'
  order by (jo.status in ('received', 'sourcing', 'interviewing')) desc, jo.created_at desc;
$$;

create or replace function api.employer_dashboard()
returns table (
  open_roles integer,
  openings_remaining integer,
  candidates_waiting integer,
  interviews_upcoming integer,
  active_placements integer,
  unpaid_total numeric,
  overdue_count integer,
  next_invoice_id uuid,
  next_invoice_number text,
  next_invoice_amount numeric,
  next_invoice_due date,
  timesheets_to_approve integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select (select auth.uid()) as uid
     where (select private.current_app_role()) = 'client'
  ), next_inv as (
    select i.id, i.invoice_number, i.amount, i.due_date
      from public.invoices i, me
     where i.client_id = me.uid and i.status in ('sent', 'overdue')
     order by i.due_date nulls last, i.created_at
     limit 1
  )
  select
    (select count(*)::int from public.job_orders jo where jo.client_id = me.uid and jo.status in ('received', 'sourcing', 'interviewing')),
    (select coalesce(sum(jo.openings - jo.openings_filled), 0)::int from public.job_orders jo where jo.client_id = me.uid and jo.status in ('received', 'sourcing', 'interviewing')),
    (select count(*)::int from public.candidate_reviews cr join public.job_orders jo on jo.id = cr.job_order_id where jo.client_id = me.uid and cr.decision = 'pending'),
    (select count(*)::int from public.interviews i where i.client_id = me.uid and i.status = 'scheduled' and i.scheduled_at >= now()),
    (select count(*)::int from public.placements pl where pl.client_id = me.uid and pl.status in ('started', 'converted')),
    (select coalesce(sum(i.amount), 0) from public.invoices i where i.client_id = me.uid and i.status in ('sent', 'overdue')),
    (select count(*)::int from public.invoices i where i.client_id = me.uid and i.status = 'overdue'),
    (select id from next_inv),
    (select invoice_number from next_inv),
    (select amount from next_inv),
    (select due_date from next_inv),
    (select count(*)::int from public.timesheets t join public.placements pl on pl.id = t.placement_id where pl.client_id = me.uid and t.status = 'submitted')
  from me;
$$;

-- One candidate at a time (E4): the oldest pending review, plus how many remain.
create or replace function api.employer_next_candidate(p_job_order_id uuid default null)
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
  has_redacted_file boolean,
  submitted_at timestamptz,
  remaining integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with pending as (
    select cr.*
      from public.candidate_reviews cr
      join public.job_orders jo on jo.id = cr.job_order_id
     where jo.client_id = (select auth.uid())
       and (select private.current_app_role()) = 'client'
       and cr.decision = 'pending'
       and (p_job_order_id is null or cr.job_order_id = p_job_order_id)
  )
  select
    cr.id, jo.id, jo.title, sp.candidate_code,
    jm.match_percentage, jm.qualification_tag, jm.must_have_hits, jm.missing_keywords,
    cr.recruiter_note, sp.redacted_resume_text, sp.redacted_resume_path is not null,
    cr.created_at,
    (select count(*)::int from pending)
  from pending cr
  join public.job_orders jo on jo.id = cr.job_order_id
  join public.seeker_profiles sp on sp.id = cr.seeker_id
  left join lateral (
    select m.match_percentage, m.qualification_tag, m.must_have_hits, m.missing_keywords
      from public.job_matches m
     where m.seeker_id = cr.seeker_id and m.job_order_id = cr.job_order_id
     order by m.created_at desc
     limit 1
  ) jm on true
  order by cr.created_at, cr.id
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Timesheets
-- ---------------------------------------------------------------------------
alter table public.timesheets
  add column client_note text check (client_note is null or char_length(client_note) <= 1000),
  add column submitted_at timestamptz,
  add constraint timesheets_notes_length check (notes is null or char_length(notes) <= 2000);

-- Staff write timesheets and may approve on the employer's behalf; hours lock once approved,
-- and only api.staff_bill_timesheets marks them billed.
create or replace function private.guard_timesheets()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select pl.billing_type from public.placements pl where pl.id = new.placement_id) is distinct from 'timesheet' then
      raise exception 'This placement is billed by placement fee, not timesheets' using errcode = '22023';
    end if;
    if new.status not in ('draft', 'submitted') and (select private.is_api_caller()) then
      raise exception 'New timesheets start as draft or submitted' using errcode = '22023';
    end if;
  else
    if new.placement_id is distinct from old.placement_id or new.week_start is distinct from old.week_start then
      raise exception 'A timesheet cannot be moved to another placement or week' using errcode = '42501';
    end if;
    if (select private.is_api_caller()) then
      if old.status in ('approved', 'billed') and new.hours is distinct from old.hours then
        raise exception 'Approved timesheets cannot be changed' using errcode = '22023';
      end if;
      if new.status is distinct from old.status and (new.status = 'billed' or old.status = 'billed') then
        raise exception 'Timesheets are billed through Bill timesheets' using errcode = '42501';
      end if;
      if new.status = 'approved' and old.status is distinct from 'approved' then
        new.approved_at := now();
        new.approved_by := (select auth.uid());
      end if;
      if new.invoice_id is distinct from old.invoice_id then
        raise exception 'Timesheets are billed through Bill timesheets' using errcode = '42501';
      end if;
    end if;
  end if;

  if new.status = 'submitted' and (tg_op = 'INSERT' or old.status is distinct from 'submitted') then
    new.submitted_at := now();
    new.submitted_by := coalesce(new.submitted_by, (select auth.uid()));
  end if;
  return new;
end;
$$;

create trigger guard_timesheets
  before insert or update on public.timesheets
  for each row execute function private.guard_timesheets();

create or replace function private.on_timesheet_submitted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client uuid;
  v_code text;
  v_title text;
begin
  if new.status = 'submitted' and (tg_op = 'INSERT' or old.status is distinct from 'submitted') then
    select pl.client_id, sp.candidate_code, jo.title into v_client, v_code, v_title
      from public.placements pl
      join public.seeker_profiles sp on sp.id = pl.seeker_id
      join public.job_orders jo on jo.id = pl.job_order_id
     where pl.id = new.placement_id;
    insert into public.notifications (user_id, title, body, type, link)
    values (v_client, 'Timesheet to approve',
            v_code || ' · ' || v_title || ' · week of ' || to_char(new.week_start, 'Mon FMDD') || ': ' || new.hours || ' hours.',
            'action', '/employer/timesheets');
  end if;
  return new;
end;
$$;

revoke execute on function private.on_timesheet_submitted() from public, anon, authenticated;

create trigger on_timesheet_submitted
  after insert or update of status on public.timesheets
  for each row execute function private.on_timesheet_submitted();

create or replace function api.employer_timesheets(p_status text default null)
returns table (
  timesheet_id uuid,
  placement_id uuid,
  job_order_id uuid,
  job_title text,
  candidate_code text,
  week_start date,
  hours numeric,
  status text,
  notes text,
  client_note text,
  submitted_at timestamptz,
  approved_at timestamptz,
  invoice_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, pl.id, jo.id, jo.title, sp.candidate_code, t.week_start, t.hours, t.status, t.notes, t.client_note,
         t.submitted_at, t.approved_at, t.invoice_id
    from public.timesheets t
    join public.placements pl on pl.id = t.placement_id
    join public.job_orders jo on jo.id = pl.job_order_id
    join public.seeker_profiles sp on sp.id = pl.seeker_id
   where pl.client_id = (select auth.uid())
     and (select private.current_app_role()) = 'client'
     and t.status <> 'draft'
     and (p_status is null or t.status = p_status)
   order by t.week_start desc, sp.candidate_code;
$$;

create or replace function api.employer_review_timesheet(p_timesheet_id uuid, p_decision text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.timesheets%rowtype;
  v_client uuid;
  v_code text;
begin
  if (select private.current_app_role()) is distinct from 'client' then
    raise exception 'Only employers can approve timesheets' using errcode = '42501';
  end if;
  if p_decision not in ('approve', 'reject') then
    raise exception 'Decision must be approve or reject' using errcode = '22023';
  end if;

  select t.* into v_t
    from public.timesheets t
    join public.placements pl on pl.id = t.placement_id
   where t.id = p_timesheet_id and pl.client_id = (select auth.uid())
   for update of t;
  if not found then
    raise exception 'Timesheet not found' using errcode = '42501';
  end if;
  if v_t.status <> 'submitted' then
    raise exception 'This timesheet is not waiting for approval' using errcode = '22023';
  end if;
  if p_decision = 'reject' and nullif(btrim(p_note), '') is null then
    raise exception 'Add a note so Bria knows what to fix' using errcode = '22023';
  end if;

  update public.timesheets
     set status = case p_decision when 'approve' then 'approved' else 'rejected' end,
         approved_by = case p_decision when 'approve' then (select auth.uid()) end,
         approved_at = case p_decision when 'approve' then now() end,
         client_note = left(nullif(btrim(p_note), ''), 1000)
   where id = v_t.id;

  select pl.client_id, sp.candidate_code into v_client, v_code
    from public.placements pl join public.seeker_profiles sp on sp.id = pl.seeker_id
   where pl.id = v_t.placement_id;
  perform private.notify_staff_for_client(
    v_client,
    case p_decision when 'approve' then 'Timesheet approved' else 'Timesheet rejected' end,
    v_code || ' · week of ' || to_char(v_t.week_start, 'Mon FMDD') || coalesce(': ' || left(nullif(btrim(p_note), ''), 200), '.'),
    case p_decision when 'approve' then 'success' else 'warning' end,
    '/staff/timesheets'
  );
end;
$$;

-- Staff: one invoice for every approved, unbilled week of a client (up to p_through).
create or replace function api.staff_bill_timesheets(p_client_id uuid, p_through date default null, p_due_days integer default 14)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lines jsonb;
  v_total numeric;
  v_missing text;
  v_invoice uuid;
  v_ids uuid[];
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  if p_due_days is null or p_due_days not between 0 and 120 then
    raise exception 'Payment terms must be 0 to 120 days' using errcode = '22023';
  end if;

  select string_agg(distinct sp.candidate_code, ', ') into v_missing
    from public.timesheets t
    join public.placements pl on pl.id = t.placement_id
    join public.seeker_profiles sp on sp.id = pl.seeker_id
   where pl.client_id = p_client_id and t.status = 'approved' and t.invoice_id is null
     and (p_through is null or t.week_start <= p_through)
     and pl.bill_rate is null;
  if v_missing is not null then
    raise exception 'Set a bill rate first for %', v_missing using errcode = '22023';
  end if;

  select array_agg(t.id order by t.week_start, sp.candidate_code),
         jsonb_agg(jsonb_build_object(
           'description', jo.title || ' · week of ' || to_char(t.week_start, 'YYYY-MM-DD'),
           'candidate_code', sp.candidate_code,
           'timesheet_id', t.id,
           'quantity', t.hours,
           'unit_price', pl.bill_rate,
           'amount', round(t.hours * pl.bill_rate, 2)
         ) order by t.week_start, sp.candidate_code),
         sum(round(t.hours * pl.bill_rate, 2))
    into v_ids, v_lines, v_total
    from public.timesheets t
    join public.placements pl on pl.id = t.placement_id
    join public.job_orders jo on jo.id = pl.job_order_id
    join public.seeker_profiles sp on sp.id = pl.seeker_id
   where pl.client_id = p_client_id and t.status = 'approved' and t.invoice_id is null
     and (p_through is null or t.week_start <= p_through);

  if v_ids is null then
    raise exception 'No approved timesheets to bill' using errcode = '22023';
  end if;

  insert into public.invoices (client_id, created_by, description, amount, status, due_date, line_items, invoice_type)
  values (p_client_id, (select auth.uid()), 'Timesheet billing (' || cardinality(v_ids) || ' week' || case when cardinality(v_ids) = 1 then '' else 's' end || ')',
          v_total, 'draft', current_date + p_due_days, v_lines, 'timesheet')
  returning id into v_invoice;

  update public.timesheets set status = 'billed', invoice_id = v_invoice where id = any (v_ids);
  return v_invoice;
end;
$$;

-- ---------------------------------------------------------------------------
-- Invoices
-- ---------------------------------------------------------------------------
-- Employers see an invoice once it is sent.
drop policy invoices_select on public.invoices;
create policy invoices_select on public.invoices
  for select to authenticated
  using ((client_id = (select auth.uid()) and status <> 'draft') or (select private.is_staff()));

-- Staff create invoices directly; the number trigger needs the sequence.
grant usage on sequence public.invoice_number_seq to authenticated;

alter table public.invoices
  add column sent_at timestamptz,
  add constraint invoices_amount_nonneg check (amount >= 0),
  add constraint invoices_line_items_array check (line_items is null or jsonb_typeof(line_items) = 'array');

-- Safety net: no invoice may carry the name, email or phone of a candidate linked to that client.
create or replace function private.guard_invoice_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_text text := lower(coalesce(new.description, '') || ' ' || coalesce(new.line_items::text, ''));
  v_digits text := regexp_replace(coalesce(new.description, '') || ' ' || coalesce(new.line_items::text, ''), '\D', '', 'g');
begin
  if exists (
    select 1
      from public.profiles p
     where p.id in (
             select pl.seeker_id from public.placements pl where pl.client_id = new.client_id
             union
             select cr.seeker_id from public.candidate_reviews cr where cr.client_id = new.client_id
           )
       and (
         (char_length(btrim(coalesce(p.full_name, ''))) >= 4 and position(lower(btrim(p.full_name)) in v_text) > 0)
         or (p.email is not null and position(lower(p.email) in v_text) > 0)
         or (char_length(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')) >= 7
             and position(regexp_replace(p.phone, '\D', '', 'g') in v_digits) > 0)
       )
  ) then
    raise exception 'Invoices must identify candidates by code only' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and new.status = 'sent' and old.status = 'draft' and new.sent_at is null then
    new.sent_at := now();
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_invoice_identity() from public, anon, authenticated;

create trigger guard_invoice_identity
  before insert or update of description, line_items, client_id, status on public.invoices
  for each row execute function private.guard_invoice_identity();

create or replace function private.on_invoice_sent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'sent' and (tg_op = 'INSERT' or old.status = 'draft') then
    insert into public.notifications (user_id, title, body, type, link)
    values (new.client_id, 'New invoice ' || new.invoice_number,
            to_char(new.amount, 'FM$999,999,990.00') || coalesce(', due ' || to_char(new.due_date, 'Mon FMDD'), '') || '.',
            'action', '/employer/invoices');
  end if;
  return new;
end;
$$;

revoke execute on function private.on_invoice_sent() from public, anon, authenticated;

create trigger on_invoice_sent
  after insert or update of status on public.invoices
  for each row execute function private.on_invoice_sent();

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke execute on function api.employer_cancel_job_order(uuid, text) from public, anon;
revoke execute on function api.employer_job_orders() from public, anon;
revoke execute on function api.employer_dashboard() from public, anon;
revoke execute on function api.employer_next_candidate(uuid) from public, anon;
revoke execute on function api.employer_timesheets(text) from public, anon;
revoke execute on function api.employer_review_timesheet(uuid, text, text) from public, anon;
revoke execute on function api.staff_bill_timesheets(uuid, date, integer) from public, anon;
grant execute on function api.employer_cancel_job_order(uuid, text) to authenticated;
grant execute on function api.employer_job_orders() to authenticated;
grant execute on function api.employer_dashboard() to authenticated;
grant execute on function api.employer_next_candidate(uuid) to authenticated;
grant execute on function api.employer_timesheets(text) to authenticated;
grant execute on function api.employer_review_timesheet(uuid, text, text) to authenticated;
grant execute on function api.staff_bill_timesheets(uuid, date, integer) to authenticated;
