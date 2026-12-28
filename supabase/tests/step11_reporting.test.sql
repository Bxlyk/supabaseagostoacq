-- Backend step 11: admin reports match the records behind them.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('ab000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.eleven@test.dev', '{"role":"seeker","full_name":"Jo Eleven"}', now(), now()),
  ('ab000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@eleven.test', '{"role":"client","full_name":"Eleven HR","company_name":"Eleven Co"}', now(), now()),
  ('ab000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lead@eleven.test', '{"role":"client","full_name":"Lead HR","company_name":"Lead Co"}', now(), now()),
  ('ab000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff11@agosto.test', '{"full_name":"Staff Eleven"}', now(), now()),
  ('ab000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin11@agosto.test', '{"full_name":"Admin Eleven"}', now(), now());
update public.profiles set role = 'staff' where id = 'ab000000-0000-0000-0000-000000000005';
update public.profiles set role = 'admin' where id = 'ab000000-0000-0000-0000-000000000006';

insert into public.job_orders (id, client_id, title, job_type, openings, status) values
  ('ab000000-0000-0000-0000-0000000000a1', 'ab000000-0000-0000-0000-000000000003', 'Eleven Role', 'Full-time', 1, 'sourcing');
insert into public.applications (id, seeker_id, job_order_id, job_title, company, status) values
  ('ab000000-0000-0000-0000-0000000000d1', 'ab000000-0000-0000-0000-000000000001', 'ab000000-0000-0000-0000-0000000000a1', 'Eleven Role', 'Eleven Co', 'reviewing');
insert into public.candidate_reviews (job_order_id, seeker_id, client_id, application_id, decision) values
  ('ab000000-0000-0000-0000-0000000000a1', 'ab000000-0000-0000-0000-000000000001', 'ab000000-0000-0000-0000-000000000003', 'ab000000-0000-0000-0000-0000000000d1', 'yes');

set local role service_role;
select api.server_consume_ai_usage('ab000000-0000-0000-0000-000000000001', 'cover_letter');
insert into public.resumes (id, seeker_id, title) values
  ('ab000000-0000-0000-0000-0000000000b1', 'ab000000-0000-0000-0000-000000000001', 'Eleven resume');
insert into public.resume_scores (resume_id, seeker_id, score, grade, created_at) values
  ('ab000000-0000-0000-0000-0000000000b1', 'ab000000-0000-0000-0000-000000000001', 60, 'C', now() - interval '2 days'),
  ('ab000000-0000-0000-0000-0000000000b1', 'ab000000-0000-0000-0000-000000000001', 80, 'B', now());
select api.server_create_rewrite(
  'ab000000-0000-0000-0000-000000000001',
  'ab000000-0000-0000-0000-0000000000b1',
  'Helped',
  'Analyst',
  'SECRET REWRITE TEXT',
  'why'
);
update public.rewrite_purchases
   set status = 'paid', amount_cents = 100, unlocked_at = now(), stripe_payment_intent_id = 'pi_eleven'
 where seeker_id = 'ab000000-0000-0000-0000-000000000001';
insert into public.message_threads (id, owner_id, kind) values
  ('ab000000-0000-0000-0000-0000000000c1', 'ab000000-0000-0000-0000-000000000001', 'seeker_bria');
insert into public.message_response_times (thread_id, waiting_since, replied_at, replied_by, is_first_reply) values
  ('ab000000-0000-0000-0000-0000000000c1', now() - interval '30 minutes', now(), 'ab000000-0000-0000-0000-000000000005', true);
insert into public.invoices (client_id, invoice_number, amount, status, due_date) values
  ('ab000000-0000-0000-0000-000000000003', 'INV-ELEVEN-1', 500, 'overdue', current_date - 3);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ab000000-0000-0000-0000-000000000006","role":"authenticated"}';
select is((select job_orders from reporting.employers_detail where client_id = 'ab000000-0000-0000-0000-000000000003'), 1, 'employer detail counts the job order');
select is((select employer_yes from reporting.employers_detail where client_id = 'ab000000-0000-0000-0000-000000000003'), 1, 'employer detail counts the yes');
select ok((select employers_without_job_orders from reporting.employers_summary) >= 1, 'an employer with no job order is counted as a lead');
select is((select applications from reporting.seekers_detail where seeker_id = 'ab000000-0000-0000-0000-000000000001'), 1, 'seeker detail counts the application');
select is((select score_change from reporting.resume_score_changes where seeker_id = 'ab000000-0000-0000-0000-000000000001'), 20, 'score change is latest minus first');
select is((select uses from reporting.ai_usage_by_month where tool = 'cover_letter' and period_start = private.usage_period_start()), 
  (select count(*)::int from reporting.ai_usage_detail where tool = 'cover_letter' and period_start = private.usage_period_start()),
  'AI monthly uses match the event list');
select is((select count(*)::int from reporting.rewrites_detail where purchase_id in (select id from public.rewrite_purchases where seeker_id = 'ab000000-0000-0000-0000-000000000001')), 1, 'rewrite report lists the purchase');
select ok((select count(*) from information_schema.columns where table_schema = 'reporting' and table_name = 'rewrites_detail' and column_name in ('rewrite_text', 'rationale')) = 0, 'rewrite report has no text columns');
select is((select rewrites_paid from reporting.revenue_summary) >= 1, true, 'revenue counts the paid rewrite');
select ok((select rewrite_revenue_cents from reporting.revenue_summary) >= 100, 'paid rewrite revenue includes the $1');
select is((select premium_mrr_cents from reporting.revenue_summary), null, 'MRR stays empty until a price exists');
select is((select invoices_overdue from reporting.revenue_summary) >= 500, true, 'overdue invoices are totaled');
select is((select first_reply_minutes from reporting.chat_detail where thread_id = 'ab000000-0000-0000-0000-0000000000c1'), 30, 'first reply time is thirty minutes');
select is((select seeker_conversations from reporting.chat_summary) >= 1, true, 'chat summary counts seeker conversations');
select is((select new_seekers from reporting.kpis(current_date, current_date)) >= 1, true, 'kpis count seekers who signed up in the range');
select is((select ai_uses from reporting.kpis(current_date - 1, current_date)) >= 1, true, 'kpis count AI uses in the range');
select is((select rewrites_paid from reporting.kpis(current_date, current_date)) >= 1, true, 'kpis count paid rewrites in the range');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ab000000-0000-0000-0000-000000000005","role":"authenticated"}';
select is((select count(*)::int from reporting.employers_detail), 0, 'staff sees no employer report');
select is((select count(*)::int from reporting.seekers_detail), 0, 'staff sees no seeker report');
select is((select count(*)::int from reporting.rewrites_detail), 0, 'staff sees no rewrite report');
select is((select count(*)::int from reporting.kpis(current_date - 30, current_date)), 0, 'staff gets no kpi row');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ab000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from reporting.employers_detail), 0, 'employer sees no admin employer report');
select is((select count(*)::int from reporting.seekers_detail), 0, 'employer sees no seeker names');
select is((select count(*)::int from reporting.chat_detail), 0, 'employer sees no chat report');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ab000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from reporting.ai_usage_detail), 0, 'seeker sees no AI usage report');
select is((select count(*)::int from reporting.invoices_detail), 0, 'seeker sees no invoice report');
reset role;

select * from finish();
rollback;
