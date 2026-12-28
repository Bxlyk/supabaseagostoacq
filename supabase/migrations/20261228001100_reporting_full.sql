-- Backend step 11: employer, seeker, AI usage, revenue and chat reports.
--
-- Same rules as the Phase 1 reporting views: security_invoker, and every view
-- also requires private.is_admin(), so staff, seekers and employers get no rows.
-- Detail views are the click-through lists behind the summary numbers.
-- Rewrite text is never selected here.
-- Premium MRR stays null until a subscription price is stored (Phase 4).

-- ---------------------------------------------------------------------------
-- Employers
-- ---------------------------------------------------------------------------
create or replace view reporting.employers_detail
with (security_invoker = true) as
select
  cp.id as client_id,
  cp.company_name,
  p.created_at::date as signed_up_on,
  count(jo.id)::int as job_orders,
  count(jo.id) filter (where jo.status in ('received', 'sourcing', 'interviewing'))::int as open_job_orders,
  count(cr.id)::int as candidates_reviewed,
  count(cr.id) filter (where cr.decision = 'yes')::int as employer_yes,
  count(cr.id) filter (where cr.decision = 'no')::int as employer_no
from public.client_profiles cp
join public.profiles p on p.id = cp.id
left join public.job_orders jo on jo.client_id = cp.id
left join public.candidate_reviews cr on cr.client_id = cp.id and cr.decision in ('yes', 'no')
where (select private.is_admin())
group by cp.id, cp.company_name, p.created_at;

create or replace view reporting.employers_summary
with (security_invoker = true) as
select
  count(*)::int as employers,
  count(*) filter (where job_orders > 0)::int as active_employers,
  count(*) filter (where job_orders = 0)::int as employers_without_job_orders,
  coalesce(sum(employer_yes), 0)::int as employer_yes,
  coalesce(sum(employer_no), 0)::int as employer_no,
  case when coalesce(sum(employer_yes), 0) + coalesce(sum(employer_no), 0) = 0 then null
       else round(100.0 * sum(employer_yes) / (sum(employer_yes) + sum(employer_no)))::int
  end as yes_rate_pct
from reporting.employers_detail;

-- ---------------------------------------------------------------------------
-- Job seekers
-- ---------------------------------------------------------------------------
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
group by sp.id, sp.candidate_code, p.full_name, p.created_at, plan.stage, sub.plan;

create or replace view reporting.seekers_by_stage
with (security_invoker = true) as
select search_stage, count(*)::int as seekers
from reporting.seekers_detail
group by search_stage;

-- ---------------------------------------------------------------------------
-- AI usage
-- ---------------------------------------------------------------------------
create or replace view reporting.ai_usage_detail
with (security_invoker = true) as
select
  e.id as event_id,
  e.seeker_id,
  sp.candidate_code,
  e.tool,
  e.period_start,
  e.created_at
from public.ai_usage_events e
join public.seeker_profiles sp on sp.id = e.seeker_id
where (select private.is_admin());

create or replace view reporting.ai_usage_by_month
with (security_invoker = true) as
select period_start, tool, count(*)::int as uses
from reporting.ai_usage_detail
group by period_start, tool;

-- Seekers on the free plan who have used up a tool's allowance this Central month.
create or replace view reporting.ai_limit_hits
with (security_invoker = true) as
select
  u.seeker_id,
  sp.candidate_code,
  u.tool,
  u.period_start,
  u.used_count,
  lim.monthly_limit
from public.ai_usage u
join public.subscriptions s on s.seeker_id = u.seeker_id
join public.plan_limits lim on lim.plan = 'free' and lim.tool = u.tool
join public.seeker_profiles sp on sp.id = u.seeker_id
where (select private.is_admin())
  and u.period_start = private.usage_period_start()
  and lim.monthly_limit is not null
  and u.used_count >= lim.monthly_limit
  and not (s.status in ('active', 'trialing') and s.plan in ('premium', 'coaching'));

create or replace view reporting.resume_score_changes
with (security_invoker = true) as
select
  scored.seeker_id,
  sp.candidate_code,
  scored.first_score,
  scored.latest_score,
  (scored.latest_score - scored.first_score) as score_change,
  scored.scores
from (
  select
    rs.seeker_id,
    (array_agg(rs.score order by rs.created_at, rs.id))[1] as first_score,
    (array_agg(rs.score order by rs.created_at desc, rs.id desc))[1] as latest_score,
    count(*)::int as scores
  from public.resume_scores rs
  group by rs.seeker_id
) scored
join public.seeker_profiles sp on sp.id = scored.seeker_id
where (select private.is_admin());

-- ---------------------------------------------------------------------------
-- Revenue (no Stripe yet: paid rewrite rows and invoice status only)
-- ---------------------------------------------------------------------------
create or replace view reporting.rewrites_detail
with (security_invoker = true) as
select
  rp.id as purchase_id,
  rp.seeker_id,
  sp.candidate_code,
  rp.status,
  rp.amount_cents,
  rp.created_at::date as created_on,
  rp.unlocked_at
from public.rewrite_purchases rp
join public.seeker_profiles sp on sp.id = rp.seeker_id
where (select private.is_admin());

create or replace view reporting.subscriptions_detail
with (security_invoker = true) as
select
  s.seeker_id,
  sp.candidate_code,
  s.plan,
  s.status,
  s.created_at::date as started_on,
  s.canceled_at::date as canceled_on,
  s.current_period_end
from public.subscriptions s
join public.seeker_profiles sp on sp.id = s.seeker_id
where (select private.is_admin());

create or replace view reporting.coaching_detail
with (security_invoker = true) as
select
  cs.id as session_id,
  cs.seeker_id,
  sp.candidate_code,
  pkg.slug as package_slug,
  pkg.price_cents,
  cs.status,
  cs.scheduled_at,
  cs.created_at::date as requested_on
from public.coaching_sessions cs
join public.seeker_profiles sp on sp.id = cs.seeker_id
left join public.coaching_packages pkg on pkg.id = cs.package_id
where (select private.is_admin());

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
  inv.created_at::date as created_on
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
  (select coalesce(sum(amount), 0)::numeric(14, 2) from reporting.invoices_detail where status = 'paid') as invoices_paid;

-- ---------------------------------------------------------------------------
-- Chat
-- ---------------------------------------------------------------------------
create or replace view reporting.chat_detail
with (security_invoker = true) as
select
  t.id as thread_id,
  t.kind,
  t.owner_id,
  t.created_at::date as started_on,
  t.awaiting_reply,
  t.assigned_staff_id,
  (
    select round(extract(epoch from (r.replied_at - r.waiting_since)) / 60)::int
      from public.message_response_times r
     where r.thread_id = t.id and r.is_first_reply
     order by r.replied_at
     limit 1
  ) as first_reply_minutes
from public.message_threads t
where (select private.is_admin());

create or replace view reporting.chat_summary
with (security_invoker = true) as
select
  count(*) filter (where kind = 'seeker_bria')::int as seeker_conversations,
  count(*) filter (where kind = 'client_bria')::int as employer_conversations,
  count(*) filter (where awaiting_reply)::int as unanswered,
  round(avg(first_reply_minutes))::int as avg_first_reply_minutes
from reporting.chat_detail;

-- Headline numbers for a date range. Detail views stay the click-through lists.
create or replace function reporting.kpis(p_from date, p_to date)
returns table (
  new_seekers integer,
  new_employers integer,
  hires integer,
  ai_uses integer,
  rewrites_paid integer,
  rewrite_revenue_cents integer,
  unanswered_threads integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select count(*)::int from reporting.seekers_detail s where s.signed_up_on between p_from and p_to),
    (select count(*)::int from reporting.employers_detail e where e.signed_up_on between p_from and p_to),
    (select count(*)::int from reporting.placements_detail pl where pl.hire_date between p_from and p_to),
    (select count(*)::int from reporting.ai_usage_detail u where u.created_at::date between p_from and p_to),
    (select count(*)::int from reporting.rewrites_detail r where r.status = 'paid' and r.created_on between p_from and p_to),
    (select coalesce(sum(r.amount_cents), 0)::int from reporting.rewrites_detail r where r.status = 'paid' and r.created_on between p_from and p_to),
    (select count(*)::int from reporting.chat_detail c where c.awaiting_reply and c.started_on between p_from and p_to)
  where (select private.is_admin());
$$;

revoke execute on function reporting.kpis(date, date) from public, anon;
grant execute on function reporting.kpis(date, date) to authenticated;

grant select on reporting.employers_detail to authenticated;
grant select on reporting.employers_summary to authenticated;
grant select on reporting.seekers_detail to authenticated;
grant select on reporting.seekers_by_stage to authenticated;
grant select on reporting.ai_usage_detail to authenticated;
grant select on reporting.ai_usage_by_month to authenticated;
grant select on reporting.ai_limit_hits to authenticated;
grant select on reporting.resume_score_changes to authenticated;
grant select on reporting.rewrites_detail to authenticated;
grant select on reporting.subscriptions_detail to authenticated;
grant select on reporting.coaching_detail to authenticated;
grant select on reporting.invoices_detail to authenticated;
grant select on reporting.revenue_summary to authenticated;
grant select on reporting.chat_detail to authenticated;
grant select on reporting.chat_summary to authenticated;
