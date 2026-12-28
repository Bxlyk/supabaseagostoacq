-- Backend closeout: hiring reports still missing after step 11.
--
-- Same rules as the other reporting views: security_invoker, and every view
-- also requires private.is_admin(), so staff, seekers and employers get no rows.
-- placements_detail is the click-through list behind time to fill by client.
-- The monthly funnel counts activity in that month, not a single cohort:
-- submitted uses the review created date, interviewed uses the interview date
-- and skips cancelled interviews, hired uses the placement hire date.

-- ---------------------------------------------------------------------------
-- Time to fill by client. placements_detail already lists each hire.
-- ---------------------------------------------------------------------------
create or replace view reporting.time_to_fill_by_client
with (security_invoker = true) as
select
  pl.client_id,
  pl.client_company,
  count(*)::int as hires,
  round(avg(pl.days_to_fill))::int as avg_days_to_fill,
  min(pl.days_to_fill)::int as min_days_to_fill,
  max(pl.days_to_fill)::int as max_days_to_fill
from reporting.placements_detail pl
group by pl.client_id, pl.client_company;

-- ---------------------------------------------------------------------------
-- Click-through lists for the monthly funnel
-- ---------------------------------------------------------------------------
create or replace view reporting.hiring_submitted_detail
with (security_invoker = true) as
select
  cr.id as review_id,
  cr.created_at::date as submitted_on,
  date_trunc('month', cr.created_at)::date as submitted_month,
  cr.client_id,
  cp.company_name as client_company,
  cr.job_order_id,
  jo.title as job_title,
  cr.application_id,
  sp.candidate_code,
  p.full_name as candidate_name,
  cr.decision
from public.candidate_reviews cr
join public.job_orders jo on jo.id = cr.job_order_id
join public.profiles p on p.id = cr.seeker_id
join public.seeker_profiles sp on sp.id = cr.seeker_id
left join public.client_profiles cp on cp.id = cr.client_id
where (select private.is_admin());

create or replace view reporting.hiring_interviewed_detail
with (security_invoker = true) as
select
  i.id as interview_id,
  i.scheduled_at::date as interviewed_on,
  date_trunc('month', i.scheduled_at)::date as interviewed_month,
  i.client_id,
  cp.company_name as client_company,
  i.job_order_id,
  jo.title as job_title,
  i.application_id,
  sp.candidate_code,
  p.full_name as candidate_name,
  i.status
from public.interviews i
join public.profiles p on p.id = i.seeker_id
join public.seeker_profiles sp on sp.id = i.seeker_id
left join public.job_orders jo on jo.id = i.job_order_id
left join public.client_profiles cp on cp.id = i.client_id
where (select private.is_admin())
  and i.status <> 'cancelled';

-- ---------------------------------------------------------------------------
-- Submitted, interviewed and hired by month, with conversion at each step
-- ---------------------------------------------------------------------------
create or replace view reporting.hiring_funnel_by_month
with (security_invoker = true) as
with months as (
  select submitted_month as month from reporting.hiring_submitted_detail
  union
  select interviewed_month from reporting.hiring_interviewed_detail
  union
  select hire_month from reporting.placements_detail
),
submitted as (
  select submitted_month as month, count(*)::int as submitted
  from reporting.hiring_submitted_detail
  group by submitted_month
),
interviewed as (
  select interviewed_month as month, count(distinct application_id)::int as interviewed
  from reporting.hiring_interviewed_detail
  group by interviewed_month
),
hired as (
  select hire_month as month, count(*)::int as hired
  from reporting.placements_detail
  group by hire_month
)
select
  m.month,
  coalesce(s.submitted, 0)::int as submitted,
  coalesce(i.interviewed, 0)::int as interviewed,
  coalesce(h.hired, 0)::int as hired,
  case when coalesce(s.submitted, 0) = 0 then null
       else round(100.0 * coalesce(i.interviewed, 0) / s.submitted)::int
  end as submitted_to_interviewed_pct,
  case when coalesce(i.interviewed, 0) = 0 then null
       else round(100.0 * coalesce(h.hired, 0) / i.interviewed)::int
  end as interviewed_to_hired_pct
from months m
left join submitted s on s.month = m.month
left join interviewed i on i.month = m.month
left join hired h on h.month = m.month
where (select private.is_admin());

grant select on reporting.time_to_fill_by_client to authenticated;
grant select on reporting.hiring_submitted_detail to authenticated;
grant select on reporting.hiring_interviewed_detail to authenticated;
grant select on reporting.hiring_funnel_by_month to authenticated;
