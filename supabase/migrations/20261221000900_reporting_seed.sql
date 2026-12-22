-- Phase 1 / migration 9: reporting schema seed (admin only).
--
-- Reports are database views, so every feature adds its numbers to the same dashboard.
-- Each view runs with the CALLER's rights (security_invoker) and additionally requires
-- private.is_admin(), so staff and clients get zero rows.
-- Phase 2 extends this with employer, seeker, AI usage, revenue and chat reports.

create schema if not exists reporting;
grant usage on schema reporting to authenticated;
revoke all on schema reporting from anon;
alter default privileges in schema reporting revoke all on tables from anon, authenticated;

-- One row per placement (admin sees real names; employers never use this schema).
create or replace view reporting.placements_detail
with (security_invoker = true) as
select
  pl.id as placement_id,
  pl.hire_date,
  date_trunc('month', pl.hire_date)::date as hire_month,
  pl.start_date,
  pl.job_type,
  pl.billing_type,
  pl.status,
  pl.status_date,
  pl.fee_amount,
  pl.bill_rate,
  pl.pay_rate,
  pl.pay_period,
  sp.candidate_code,
  p.full_name as candidate_name,
  cp.company_name as client_company,
  pl.client_id,
  jo.id as job_order_id,
  jo.title as job_title,
  (pl.hire_date - jo.created_at::date) as days_to_fill
from public.placements pl
join public.job_orders jo on jo.id = pl.job_order_id
join public.profiles p on p.id = pl.seeker_id
join public.seeker_profiles sp on sp.id = pl.seeker_id
left join public.client_profiles cp on cp.id = pl.client_id
where (select private.is_admin());

-- Hires, fall-offs, conversions and fees by month and job type.
create or replace view reporting.hires_by_month
with (security_invoker = true) as
select
  pl.hire_month,
  pl.job_type,
  count(*)::int as hires,
  count(*) filter (where pl.status in ('did_not_start', 'left_during_guarantee'))::int as fall_offs,
  count(*) filter (where pl.status = 'converted')::int as conversions,
  coalesce(sum(pl.fee_amount), 0)::numeric(14, 2) as placement_fees,
  round(avg(pl.days_to_fill))::int as avg_days_to_fill
from reporting.placements_detail pl
group by pl.hire_month, pl.job_type;

-- Job orders open / filled / closed, days open, openings filled vs requested.
create or replace view reporting.job_orders_summary
with (security_invoker = true) as
select
  jo.id as job_order_id,
  jo.client_id,
  cp.company_name as client_company,
  jo.title,
  jo.job_type,
  jo.status,
  jo.openings,
  jo.openings_filled,
  jo.created_at::date as opened_on,
  (current_date - jo.created_at::date) as days_open,
  case when jo.status in ('received', 'sourcing', 'interviewing') then 'open'
       when jo.status = 'filled' then 'filled'
       else 'closed' end as bucket
from public.job_orders jo
left join public.client_profiles cp on cp.id = jo.client_id
where (select private.is_admin());

-- Funnel per job order: submitted -> employer yes -> interviews -> hired.
create or replace view reporting.hiring_funnel
with (security_invoker = true) as
select
  jo.id as job_order_id,
  jo.title,
  cp.company_name as client_company,
  count(distinct cr.id)::int as submitted,
  count(distinct cr.id) filter (where cr.decision = 'yes')::int as employer_yes,
  count(distinct cr.id) filter (where cr.decision = 'no')::int as employer_no,
  count(distinct i.id)::int as interviews,
  count(distinct pl.id)::int as hired
from public.job_orders jo
left join public.client_profiles cp on cp.id = jo.client_id
left join public.candidate_reviews cr on cr.job_order_id = jo.id
left join public.interviews i on i.job_order_id = jo.id
left join public.placements pl on pl.job_order_id = jo.id
where (select private.is_admin())
group by jo.id, jo.title, cp.company_name;

grant select on reporting.placements_detail to authenticated;
grant select on reporting.hires_by_month to authenticated;
grant select on reporting.job_orders_summary to authenticated;
grant select on reporting.hiring_funnel to authenticated;
