-- Backend support for the staff and admin screens.
--
-- * Employer-visible free text (recruiter note, interview location, timesheet notes)
--   is refused when it contains the candidate's name, email, phone or LinkedIn.
-- * Candidate submission refuses closed applications and job orders, and reopens a
--   withdrawn review. Closing an application withdraws its pending review.
-- * Hired Agosto applications stay hired; recruiters must be staff.
-- * Staff can open a conversation with a seeker or employer.
-- * Admins can set placement rates after the hire.
-- * Invoice links must belong to the invoice's employer; only admins record payment;
--   cancelling or deleting a timesheet invoice releases its weeks.
-- * Reporting: employer counts no longer multiply, reports count only current seekers
--   and employers, and timesheet billing is reported.

-- ---------------------------------------------------------------------------
-- Candidate identity in employer-visible text
-- ---------------------------------------------------------------------------
create or replace function private.contains_candidate_identity(p_seeker_id uuid, p_text text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_email text;
  v_phone text;
  v_linkedin text;
  v_text text := lower(coalesce(p_text, ''));
begin
  if v_text = '' or p_seeker_id is null then
    return false;
  end if;

  select lower(btrim(coalesce(p.full_name, ''))), lower(coalesce(p.email, '')),
         regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'),
         lower(regexp_replace(coalesce(sp.linkedin_url, ''), '^https?://(www\.)?', '', 'i'))
    into v_name, v_email, v_phone, v_linkedin
    from public.profiles p
    left join public.seeker_profiles sp on sp.id = p.id
   where p.id = p_seeker_id;
  if not found then
    return false;
  end if;

  return (char_length(v_name) >= 4 and position(v_name in v_text) > 0)
      or (char_length(v_email) >= 5 and position(v_email in v_text) > 0)
      or (char_length(v_phone) >= 7 and position(v_phone in regexp_replace(v_text, '\D', '', 'g')) > 0)
      or (char_length(v_linkedin) >= 12 and position(v_linkedin in v_text) > 0);
end;
$$;

revoke execute on function private.contains_candidate_identity(uuid, text) from public, anon, authenticated;

create or replace function private.guard_employer_text_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seeker uuid;
  v_text text;
begin
  case tg_table_name
    when 'candidate_reviews' then
      v_seeker := new.seeker_id;
      v_text := new.recruiter_note;
    when 'interviews' then
      -- Read from the application: the row's own ids may not be filled in yet.
      select a.seeker_id into v_seeker
        from public.applications a
       where a.id = new.application_id and a.job_order_id is not null;
      v_text := new.location_or_link;
    when 'timesheets' then
      v_seeker := (select pl.seeker_id from public.placements pl where pl.id = new.placement_id);
      v_text := new.notes;
    else
      return new;
  end case;

  if private.contains_candidate_identity(v_seeker, v_text) then
    raise exception 'Employers see this text. Remove the candidate''s name and contact details' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_employer_text_identity() from public, anon, authenticated;

create trigger guard_identity_candidate_reviews
  before insert or update of recruiter_note, seeker_id on public.candidate_reviews
  for each row execute function private.guard_employer_text_identity();

create trigger guard_identity_interviews
  before insert or update of location_or_link on public.interviews
  for each row execute function private.guard_employer_text_identity();

create trigger guard_identity_timesheets
  before insert or update of notes on public.timesheets
  for each row execute function private.guard_employer_text_identity();

-- ---------------------------------------------------------------------------
-- Candidate submission
-- ---------------------------------------------------------------------------
create or replace function api.staff_submit_candidate(p_application_id uuid, p_recruiter_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.applications%rowtype;
  v_job public.job_orders%rowtype;
  v_existing public.candidate_reviews%rowtype;
  v_review uuid;
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;

  select * into v_app from public.applications where id = p_application_id for update;
  if not found or v_app.job_order_id is null then
    raise exception 'Application not found or not linked to a job order' using errcode = '22023';
  end if;
  if v_app.status in ('hired', 'declined', 'withdrawn') then
    raise exception 'This application is closed' using errcode = '22023';
  end if;

  select * into v_job from public.job_orders jo where jo.id = v_app.job_order_id;
  if v_job.status in ('filled', 'closed', 'cancelled') then
    raise exception 'This job order is closed' using errcode = '22023';
  end if;

  select * into v_existing from public.candidate_reviews cr where cr.application_id = v_app.id for update;
  if found then
    if v_existing.decision is distinct from 'withdrawn' then
      raise exception 'This candidate was already submitted' using errcode = '22023';
    end if;
    update public.candidate_reviews
       set decision = 'pending',
           recruiter_note = coalesce(nullif(btrim(p_recruiter_note), ''), recruiter_note),
           client_note_to_bria = null,
           reviewed_at = null
     where id = v_existing.id
    returning id into v_review;
  else
    insert into public.candidate_reviews
      (job_order_id, seeker_id, client_id, application_id, recruiter_note)
    values
      (v_app.job_order_id, v_app.seeker_id, v_job.client_id, v_app.id, nullif(btrim(p_recruiter_note), ''))
    returning id into v_review;
  end if;

  if v_app.status = 'applied' then
    update public.applications set status = 'reviewing' where id = v_app.id;
  end if;

  -- The employer is told a candidate is ready, never who.
  insert into public.notifications (user_id, title, body, type, link)
  values (
    v_job.client_id,
    'New candidate ready for review',
    'A candidate is ready for your review for ' || v_job.title || '.',
    'action',
    '/employer/candidates'
  );

  return v_review;
end;
$$;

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
     and cr.decision <> 'withdrawn'
     and jo.client_id = (select auth.uid())
     and (select private.current_app_role()) = 'client';
$$;

-- A closed application leaves the employer's pending queue, whoever closed it.
create or replace function private.withdraw_review_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.job_order_id is not null
     and new.status in ('declined', 'withdrawn')
     and new.status is distinct from old.status then
    update public.candidate_reviews
       set decision = 'withdrawn'
     where application_id = new.id and decision = 'pending';
  end if;
  return new;
end;
$$;

revoke execute on function private.withdraw_review_on_close() from public, anon, authenticated;

create trigger withdraw_review_on_close
  after update of status on public.applications
  for each row execute function private.withdraw_review_on_close();

create or replace function private.keep_hired_application()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select private.is_api_caller())
     and old.job_order_id is not null
     and old.status = 'hired'
     and new.status is distinct from 'hired' then
    raise exception 'This candidate is hired. Change the placement status instead' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke execute on function private.keep_hired_application() from public, anon, authenticated;

create trigger keep_hired_application
  before update of status on public.applications
  for each row execute function private.keep_hired_application();

-- ---------------------------------------------------------------------------
-- Recruiters must be staff; a job order keeps its employer
-- ---------------------------------------------------------------------------
create or replace function private.guard_recruiter_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assigned_staff_id is not null
     and (tg_op = 'INSERT' or new.assigned_staff_id is distinct from old.assigned_staff_id)
     and not exists (select 1 from public.profiles p where p.id = new.assigned_staff_id and p.role in ('staff', 'admin')) then
    -- An employer's new job order inherits the recruiter; a former staff member is dropped.
    if tg_op = 'INSERT' and (select private.current_app_role()) = 'client' then
      new.assigned_staff_id := null;
      return new;
    end if;
    raise exception 'The recruiter must be a staff member' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_recruiter_assignment() from public, anon, authenticated;

create trigger guard_recruiter_assignment
  before insert or update of assigned_staff_id on public.client_profiles
  for each row execute function private.guard_recruiter_assignment();

create trigger guard_recruiter_assignment
  before insert or update of assigned_staff_id on public.job_orders
  for each row execute function private.guard_recruiter_assignment();

create or replace function private.keep_job_order_client()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select private.is_api_caller()) and new.client_id is distinct from old.client_id then
    raise exception 'A job order cannot move to another employer' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function private.keep_job_order_client() from public, anon, authenticated;

create trigger keep_job_order_client
  before update of client_id on public.job_orders
  for each row execute function private.keep_job_order_client();

-- ---------------------------------------------------------------------------
-- Staff-started conversations
-- ---------------------------------------------------------------------------
create or replace function api.staff_ensure_thread(p_owner_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_id uuid;
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;

  select case p.role when 'seeker' then 'seeker_bria' when 'client' then 'client_bria' end
    into v_kind
    from public.profiles p
   where p.id = p_owner_id;
  if v_kind is null then
    raise exception 'Conversations are with seekers or employers' using errcode = '22023';
  end if;

  insert into public.message_threads (owner_id, kind, assigned_staff_id)
  values (p_owner_id, v_kind, (select auth.uid()))
  on conflict (owner_id, kind) do nothing;

  select t.id into v_id from public.message_threads t where t.owner_id = p_owner_id and t.kind = v_kind;
  return v_id;
end;
$$;

revoke execute on function api.staff_ensure_thread(uuid) from public, anon;
grant execute on function api.staff_ensure_thread(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Placement rates
-- ---------------------------------------------------------------------------
create or replace function api.admin_set_placement_rates(
  p_placement_id uuid,
  p_bill_rate numeric default null,
  p_pay_rate numeric default null,
  p_pay_period text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'Only an admin can change placement rates' using errcode = '42501';
  end if;
  if p_bill_rate is null and p_pay_rate is null and p_pay_period is null then
    raise exception 'Enter a rate to change' using errcode = '22023';
  end if;
  if coalesce(p_bill_rate, 0) < 0 or coalesce(p_pay_rate, 0) < 0 then
    raise exception 'Rates must be positive numbers' using errcode = '22023';
  end if;

  update public.placements
     set bill_rate = coalesce(p_bill_rate, bill_rate),
         pay_rate = coalesce(p_pay_rate, pay_rate),
         pay_period = coalesce(p_pay_period, pay_period)
   where id = p_placement_id;
  if not found then
    raise exception 'Placement not found' using errcode = '22023';
  end if;
end;
$$;

revoke execute on function api.admin_set_placement_rates(uuid, numeric, numeric, text) from public, anon;
grant execute on function api.admin_set_placement_rates(uuid, numeric, numeric, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Invoices
-- ---------------------------------------------------------------------------
create or replace function private.guard_invoice_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'paid' and new.paid_at is null then
    new.paid_at := now();
  end if;

  if not (select private.is_api_caller()) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not exists (select 1 from public.profiles p where p.id = new.client_id and p.role = 'client') then
      raise exception 'Invoices are for employers' using errcode = '22023';
    end if;
    if new.status is distinct from 'draft' then
      raise exception 'New invoices start as drafts' using errcode = '22023';
    end if;
    if new.stripe_payment_intent is not null or new.paid_at is not null then
      raise exception 'Payment details are recorded later' using errcode = '42501';
    end if;
    new.created_by := (select auth.uid());
    new.sent_at := null;
  else
    if new.client_id is distinct from old.client_id or new.invoice_number is distinct from old.invoice_number then
      raise exception 'An invoice keeps its employer and number' using errcode = '42501';
    end if;
    if new.stripe_payment_intent is distinct from old.stripe_payment_intent then
      raise exception 'Payment details are recorded by the payment provider' using errcode = '42501';
    end if;
    if old.status in ('paid', 'cancelled')
       and (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
      raise exception 'Paid and cancelled invoices cannot be changed' using errcode = '22023';
    end if;
    if new.status = 'paid' and old.status is distinct from 'paid' then
      if not (select private.is_admin()) then
        raise exception 'Only an admin can mark an invoice paid' using errcode = '42501';
      end if;
      if old.status = 'draft' then
        raise exception 'Send the invoice before marking it paid' using errcode = '22023';
      end if;
    end if;
    if new.status is distinct from 'paid' and new.paid_at is distinct from old.paid_at then
      raise exception 'Payment details are recorded when the invoice is paid' using errcode = '42501';
    end if;
    if old.status <> 'draft' and new.status = 'draft' then
      raise exception 'A sent invoice cannot go back to draft' using errcode = '22023';
    end if;
    if old.status <> 'draft' and (new.amount is distinct from old.amount or new.line_items is distinct from old.line_items) then
      raise exception 'Only draft invoices can change amounts' using errcode = '22023';
    end if;
  end if;

  if new.job_order_id is not null and not exists (
    select 1 from public.job_orders jo where jo.id = new.job_order_id and jo.client_id = new.client_id
  ) then
    raise exception 'That job order belongs to another employer' using errcode = '22023';
  end if;
  if new.placement_id is not null and not exists (
    select 1 from public.placements pl
     where pl.id = new.placement_id and pl.client_id = new.client_id
       and (new.job_order_id is null or pl.job_order_id = new.job_order_id)
  ) then
    raise exception 'That placement does not match this invoice' using errcode = '22023';
  end if;

  return new;
end;
$$;

revoke execute on function private.guard_invoice_changes() from public, anon, authenticated;

create trigger guard_invoice_changes
  before insert or update on public.invoices
  for each row execute function private.guard_invoice_changes();

create or replace function private.release_invoice_timesheets()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    update public.timesheets set status = 'approved', invoice_id = null
     where invoice_id = old.id and status = 'billed';
    return old;
  end if;
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update public.timesheets set status = 'approved', invoice_id = null
     where invoice_id = new.id and status = 'billed';
  end if;
  return new;
end;
$$;

revoke execute on function private.release_invoice_timesheets() from public, anon, authenticated;

create trigger release_invoice_timesheets
  after update of status on public.invoices
  for each row execute function private.release_invoice_timesheets();

create trigger release_deleted_invoice_timesheets
  before delete on public.invoices
  for each row execute function private.release_invoice_timesheets();

-- ---------------------------------------------------------------------------
-- Reporting
-- ---------------------------------------------------------------------------
create or replace view reporting.employers_detail
with (security_invoker = true) as
select
  cp.id as client_id,
  cp.company_name,
  p.created_at::date as signed_up_on,
  count(distinct jo.id)::int as job_orders,
  count(distinct jo.id) filter (where jo.status in ('received', 'sourcing', 'interviewing'))::int as open_job_orders,
  count(distinct cr.id)::int as candidates_reviewed,
  count(distinct cr.id) filter (where cr.decision = 'yes')::int as employer_yes,
  count(distinct cr.id) filter (where cr.decision = 'no')::int as employer_no
from public.client_profiles cp
join public.profiles p on p.id = cp.id
left join public.job_orders jo on jo.client_id = cp.id
left join public.candidate_reviews cr on cr.client_id = cp.id and cr.decision in ('yes', 'no')
where (select private.is_admin())
  and p.role = 'client'
group by cp.id, cp.company_name, p.created_at;

create or replace view reporting.seekers_detail
with (security_invoker = true) as
select
  sp.id as seeker_id,
  sp.candidate_code,
  p.full_name,
  p.created_at::date as signed_up_on,
  coalesce(plan.stage, 'target') as search_stage,
  sub.plan as billing_plan,
  count(distinct a.id)::int as applications,
  count(distinct a.id) filter (where a.status = 'interview')::int as interviewing,
  count(distinct a.id) filter (where a.status = 'hired' and a.job_order_id is not null)::int as hired_internal,
  count(distinct a.id) filter (where a.status = 'hired' and a.job_order_id is null)::int as hired_outside,
  count(distinct i.id)::int as interviews
from public.seeker_profiles sp
join public.profiles p on p.id = sp.id
left join public.search_plans plan on plan.seeker_id = sp.id
left join public.subscriptions sub on sub.seeker_id = sp.id
left join public.applications a on a.seeker_id = sp.id
left join public.interviews i on i.seeker_id = sp.id
where (select private.is_admin())
  and p.role = 'seeker'
group by sp.id, sp.candidate_code, p.full_name, p.created_at, plan.stage, sub.plan;

create or replace view reporting.invoices_detail
with (security_invoker = true) as
select
  inv.id as invoice_id,
  inv.invoice_number,
  inv.client_id,
  cp.company_name as client_company,
  inv.amount,
  inv.status,
  inv.due_date,
  inv.paid_at,
  inv.created_at::date as created_on,
  inv.invoice_type
from public.invoices inv
left join public.client_profiles cp on cp.id = inv.client_id
where (select private.is_admin());

create or replace view reporting.revenue_summary
with (security_invoker = true) as
select
  (select count(*)::int from reporting.rewrites_detail where status = 'paid') as rewrites_paid,
  (select coalesce(sum(amount_cents), 0)::int from reporting.rewrites_detail where status = 'paid') as rewrite_revenue_cents,
  (select count(*)::int from reporting.rewrites_detail where status = 'refunded') as rewrites_refunded,
  (select count(*)::int from reporting.subscriptions_detail where plan = 'premium' and status in ('active', 'trialing')) as premium_active,
  (select count(*)::int from reporting.subscriptions_detail where status = 'canceled') as subscriptions_canceled,
  null::integer as premium_mrr_cents,
  (select count(*)::int from reporting.coaching_detail) as coaching_requests,
  (select coalesce(sum(fee_amount), 0)::numeric(14, 2) from reporting.placements_detail) as placement_fees,
  (select coalesce(sum(amount), 0)::numeric(14, 2) from reporting.invoices_detail where status in ('sent', 'overdue')) as invoices_outstanding,
  (select coalesce(sum(amount), 0)::numeric(14, 2) from reporting.invoices_detail where status = 'overdue') as invoices_overdue,
  (select coalesce(sum(amount), 0)::numeric(14, 2) from reporting.invoices_detail where status = 'paid') as invoices_paid,
  (select coalesce(sum(amount), 0)::numeric(14, 2) from reporting.invoices_detail
    where invoice_type = 'timesheet' and status in ('sent', 'overdue', 'paid')) as timesheet_billing
where (select private.is_admin());

create or replace view reporting.timesheets_detail
with (security_invoker = true) as
select
  t.id as timesheet_id,
  t.week_start,
  t.hours,
  t.status,
  pl.id as placement_id,
  pl.client_id,
  cp.company_name as client_company,
  pl.job_order_id,
  jo.title as job_title,
  sp.candidate_code,
  p.full_name as candidate_name,
  pl.bill_rate,
  round(t.hours * pl.bill_rate, 2)::numeric(14, 2) as billable_amount,
  t.invoice_id
from public.timesheets t
join public.placements pl on pl.id = t.placement_id
join public.job_orders jo on jo.id = pl.job_order_id
join public.profiles p on p.id = pl.seeker_id
join public.seeker_profiles sp on sp.id = pl.seeker_id
left join public.client_profiles cp on cp.id = pl.client_id
where (select private.is_admin());

grant select on reporting.timesheets_detail to authenticated;
