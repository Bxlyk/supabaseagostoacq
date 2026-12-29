-- Date ranges for the summary reports.
-- Each function returns the same columns as its view, limited to p_from through p_to.
-- Same rules as the views: security invoker and admin only.

-- Revenue: each figure uses the date of its detail report.
create or replace function reporting.revenue_summary_between(p_from date, p_to date)
returns setof reporting.revenue_summary
language sql
stable
security invoker
set search_path = ''
as $$
select
  (select count(*)::int from reporting.rewrites_detail where created_on between p_from and p_to and status = 'paid') as rewrites_paid,
  (select coalesce(sum(amount_cents), 0)::int from reporting.rewrites_detail where created_on between p_from and p_to and status = 'paid') as rewrite_revenue_cents,
  (select count(*)::int from reporting.rewrites_detail where created_on between p_from and p_to and status = 'refunded') as rewrites_refunded,
  (select count(*)::int from reporting.subscriptions_detail where started_on between p_from and p_to and plan = 'premium' and status in ('active', 'trialing')) as premium_active,
  (select count(*)::int from reporting.subscriptions_detail where started_on between p_from and p_to and status = 'canceled') as subscriptions_canceled,
  null::integer as premium_mrr_cents,
  (select count(*)::int from reporting.coaching_detail where requested_on between p_from and p_to) as coaching_requests,
  (select coalesce(sum(fee_amount), 0)::numeric(14, 2) from reporting.placements_detail where hire_date between p_from and p_to) as placement_fees,
  (select coalesce(sum(amount), 0)::numeric(14, 2) from reporting.invoices_detail where created_on between p_from and p_to and status in ('sent', 'overdue')) as invoices_outstanding,
  (select coalesce(sum(amount), 0)::numeric(14, 2) from reporting.invoices_detail where created_on between p_from and p_to and status = 'overdue') as invoices_overdue,
  (select coalesce(sum(amount), 0)::numeric(14, 2) from reporting.invoices_detail where created_on between p_from and p_to and status = 'paid') as invoices_paid,
  (select coalesce(sum(amount), 0)::numeric(14, 2) from reporting.invoices_detail
    where created_on between p_from and p_to and invoice_type = 'timesheet' and status in ('sent', 'overdue', 'paid')) as timesheet_billing
where (select private.is_admin());
$$;

revoke execute on function reporting.revenue_summary_between(date, date) from public, anon;
grant execute on function reporting.revenue_summary_between(date, date) to authenticated;

-- Employers who signed up in the range.
create or replace function reporting.employers_summary_between(p_from date, p_to date)
returns setof reporting.employers_summary
language sql
stable
security invoker
set search_path = ''
as $$
select
  count(*)::int as employers,
  count(*) filter (where job_orders > 0)::int as active_employers,
  count(*) filter (where job_orders = 0)::int as employers_without_job_orders,
  coalesce(sum(employer_yes), 0)::int as employer_yes,
  coalesce(sum(employer_no), 0)::int as employer_no,
  case when coalesce(sum(employer_yes), 0) + coalesce(sum(employer_no), 0) = 0 then null
       else round(100.0 * sum(employer_yes) / (sum(employer_yes) + sum(employer_no)))::int
  end as yes_rate_pct
from reporting.employers_detail
where signed_up_on between p_from and p_to
having (select private.is_admin());
$$;

revoke execute on function reporting.employers_summary_between(date, date) from public, anon;
grant execute on function reporting.employers_summary_between(date, date) to authenticated;

-- Conversations started in the range.
create or replace function reporting.chat_summary_between(p_from date, p_to date)
returns setof reporting.chat_summary
language sql
stable
security invoker
set search_path = ''
as $$
select
  count(*) filter (where kind = 'seeker_bria')::int as seeker_conversations,
  count(*) filter (where kind = 'client_bria')::int as employer_conversations,
  count(*) filter (where awaiting_reply)::int as unanswered,
  round(avg(first_reply_minutes))::int as avg_first_reply_minutes
from reporting.chat_detail
where started_on between p_from and p_to
having (select private.is_admin());
$$;

revoke execute on function reporting.chat_summary_between(date, date) from public, anon;
grant execute on function reporting.chat_summary_between(date, date) to authenticated;

-- Job orders with submissions, interviews or hires in the range.
create or replace function reporting.hiring_funnel_between(p_from date, p_to date)
returns setof reporting.hiring_funnel
language sql
stable
security invoker
set search_path = ''
as $$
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
left join public.candidate_reviews cr on cr.job_order_id = jo.id and cr.created_at::date between p_from and p_to
left join public.interviews i on i.job_order_id = jo.id and i.scheduled_at::date between p_from and p_to
left join public.placements pl on pl.job_order_id = jo.id and pl.hire_date between p_from and p_to
where (select private.is_admin())
group by jo.id, jo.title, cp.company_name
having count(cr.id) + count(i.id) + count(pl.id) > 0;
$$;

revoke execute on function reporting.hiring_funnel_between(date, date) from public, anon;
grant execute on function reporting.hiring_funnel_between(date, date) to authenticated;

-- Hires made in the range.
create or replace function reporting.time_to_fill_by_client_between(p_from date, p_to date)
returns setof reporting.time_to_fill_by_client
language sql
stable
security invoker
set search_path = ''
as $$
select
  pl.client_id,
  pl.client_company,
  count(*)::int as hires,
  round(avg(pl.days_to_fill))::int as avg_days_to_fill,
  min(pl.days_to_fill)::int as min_days_to_fill,
  max(pl.days_to_fill)::int as max_days_to_fill
from reporting.placements_detail pl
where pl.hire_date between p_from and p_to
group by pl.client_id, pl.client_company;
$$;

revoke execute on function reporting.time_to_fill_by_client_between(date, date) from public, anon;
grant execute on function reporting.time_to_fill_by_client_between(date, date) to authenticated;

-- Seekers who signed up in the range.
create or replace function reporting.seekers_by_stage_between(p_from date, p_to date)
returns setof reporting.seekers_by_stage
language sql
stable
security invoker
set search_path = ''
as $$
select search_stage, count(*)::int as seekers
from reporting.seekers_detail
where signed_up_on between p_from and p_to
group by search_stage;
$$;

revoke execute on function reporting.seekers_by_stage_between(date, date) from public, anon;
grant execute on function reporting.seekers_by_stage_between(date, date) to authenticated;

-- Scores recorded in the range.
create or replace function reporting.resume_score_changes_between(p_from date, p_to date)
returns setof reporting.resume_score_changes
language sql
stable
security invoker
set search_path = ''
as $$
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
  where rs.created_at::date between p_from and p_to
  group by rs.seeker_id
) scored
join public.seeker_profiles sp on sp.id = scored.seeker_id
where (select private.is_admin());
$$;

revoke execute on function reporting.resume_score_changes_between(date, date) from public, anon;
grant execute on function reporting.resume_score_changes_between(date, date) to authenticated;
