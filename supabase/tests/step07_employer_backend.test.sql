-- Backend step 7: employer job orders, dashboard, one-at-a-time review, timesheets, invoices.
-- Every employer-facing result is checked for candidate names and contact details.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a7000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.seven@test.dev', '{"role":"seeker","full_name":"Joanna Seven"}', now(), now()),
  ('a7000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kai.seven@test.dev', '{"role":"seeker","full_name":"Kai Sevenson"}', now(), now()),
  ('a7000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@seven.test', '{"role":"client","full_name":"Seven HR","company_name":"Seven Co"}', now(), now()),
  ('a7000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@other7.test', '{"role":"client","full_name":"Other HR","company_name":"Other Co"}', now(), now()),
  ('a7000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff7@agosto.test', '{"full_name":"Staff Seven"}', now(), now());
update public.profiles set role = 'staff' where id = 'a7000000-0000-0000-0000-000000000005';
update public.profiles set phone = '(214) 555-0177' where id = 'a7000000-0000-0000-0000-000000000001';
update public.client_profiles set assigned_staff_id = 'a7000000-0000-0000-0000-000000000005' where id = 'a7000000-0000-0000-0000-000000000003';

create temp table t7 (k text primary key, v text);
grant all on t7 to authenticated, service_role;

-- Employer submits a job order: forced to received, assigned to their recruiter, recruiter told
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000003","role":"authenticated"}';
select lives_ok($$ insert into public.job_orders (id, client_id, title, job_type, openings, pay_min, pay_max, pay_period, location, required_skills, status)
  values ('a7000000-0000-0000-0000-0000000000a1', 'a7000000-0000-0000-0000-000000000003', 'Seven Picker', 'Temp', 2, 18, 21, 'hour', 'Dallas, TX', array['Forklift'], 'filled') $$, 'employer submits a job order');
select throws_ok($$ insert into public.job_orders (client_id, title, job_type, pay_min, pay_max) values ('a7000000-0000-0000-0000-000000000003', 'Backwards pay', 'Temp', 30, 20) $$, '23514', null, 'pay min must not exceed pay max');
reset role;
select is((select status || '/' || assigned_staff_id from public.job_orders where id = 'a7000000-0000-0000-0000-0000000000a1'), 'received/a7000000-0000-0000-0000-000000000005', 'status forced to received and assigned to the client''s recruiter');
select is((select count(*)::int from public.notifications where user_id = 'a7000000-0000-0000-0000-000000000005' and title = 'New job order' and body like 'Seven Co submitted Seven Picker%'), 1, 'the recruiter is told about the new job order');

-- Staff opens it; the employer is told
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ update public.job_orders set status = 'sourcing' where id = 'a7000000-0000-0000-0000-0000000000a1' $$, 'staff starts sourcing');
reset role;
select is((select count(*)::int from public.notifications where user_id = 'a7000000-0000-0000-0000-000000000003' and title = 'Job order update'), 1, 'the employer is told the status changed');

-- Pipeline: two candidates applied and submitted
insert into public.job_matches (seeker_id, job_order_id, job_title, company, source, match_percentage, must_have_hits) values
  ('a7000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-0000000000a1', 'Seven Picker', 'Seven Co', 'agosto', 88, array['Forklift']),
  ('a7000000-0000-0000-0000-000000000002', 'a7000000-0000-0000-0000-0000000000a1', 'Seven Picker', 'Seven Co', 'agosto', 64, '{}');
insert into public.applications (id, seeker_id, job_order_id, job_title, company, applied_at) values
  ('a7000000-0000-0000-0000-0000000000c1', 'a7000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-0000000000a1', 'Seven Picker', 'Seven Co', now() - interval '2 days'),
  ('a7000000-0000-0000-0000-0000000000c2', 'a7000000-0000-0000-0000-000000000002', 'a7000000-0000-0000-0000-0000000000a1', 'Seven Picker', 'Seven Co', now() - interval '1 day');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ select api.staff_submit_candidate('a7000000-0000-0000-0000-0000000000c1', 'Reliable') $$, 'staff submits Joanna');
select lives_ok($$ select api.staff_submit_candidate('a7000000-0000-0000-0000-0000000000c2', 'Learns fast') $$, 'staff submits Kai');
reset role;
update public.candidate_reviews set created_at = now() + interval '1 minute' where application_id = 'a7000000-0000-0000-0000-0000000000c2';

-- Employer read API
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select candidates_waiting || '/' || candidates_submitted || '/' || openings from api.employer_job_orders() where job_order_id = 'a7000000-0000-0000-0000-0000000000a1'), '2/2/2', 'job order list carries pipeline counts');
select is((select open_roles || '/' || candidates_waiting || '/' || openings_remaining from api.employer_dashboard()), '1/2/2', 'dashboard counts');
select is((select remaining from api.employer_next_candidate()), 2, 'two candidates waiting');
insert into t7 values ('first', (select review_id::text from api.employer_next_candidate()));
select ok((select candidate_code like 'C-%' and match_percentage = 88 from api.employer_next_candidate()), 'the oldest submission comes first, by code');
select ok((select row_to_json(n)::text not ilike '%joanna%' and row_to_json(n)::text not ilike '%jo.seven%' from api.employer_next_candidate() n), 'no name or email in the next candidate');
select ok((select string_agg(row_to_json(j)::text, '') not ilike '%joanna%' from api.employer_job_orders() j), 'no name in the job order list');
select lives_ok(format($$ select api.employer_submit_review(%L, 'yes', 'Bring them in') $$, (select v from t7 where k = 'first')), 'employer says yes');
select is((select remaining from api.employer_next_candidate()), 1, 'one left');
select is((select count(*)::int from api.employer_next_candidate('00000000-0000-0000-0000-000000000000')), 0, 'filter by job order');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000004","role":"authenticated"}';
select is((select count(*)::int from api.employer_job_orders()), 0, 'another employer sees no job orders');
select is((select count(*)::int from api.employer_next_candidate()), 0, 'another employer sees no candidates');
select is((select coalesce(candidates_waiting, 0) from api.employer_dashboard()), 0, 'another employer''s dashboard is empty');
select throws_ok($$ select api.employer_cancel_job_order('a7000000-0000-0000-0000-0000000000a1') $$, '42501', null, 'another employer cannot cancel it');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from api.employer_dashboard()), 0, 'seekers get no employer dashboard');
select throws_ok($$ select api.employer_cancel_job_order('a7000000-0000-0000-0000-0000000000a1') $$, '42501', null, 'seekers cannot cancel job orders');
reset role;

-- Hire Joanna on a timesheet placement
update public.profiles set role = 'admin' where id = 'a7000000-0000-0000-0000-000000000005';
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ select api.admin_mark_as_hired('a7000000-0000-0000-0000-0000000000c1', current_date, current_date, 18, 'hour', null, null, 'Temp hire') $$, 'Joanna is hired');
reset role;
update public.placements set bill_rate = null where application_id = 'a7000000-0000-0000-0000-0000000000c1';
insert into t7 values ('pl', (select id::text from public.placements where application_id = 'a7000000-0000-0000-0000-0000000000c1'));

-- Timesheets: staff enter and submit; employer approves or rejects
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok(format($$ insert into public.timesheets (id, placement_id, week_start, hours, status) values
  ('a7000000-0000-0000-0000-0000000000d1', %L, date_trunc('week', current_date)::date - 14, 40, 'submitted'),
  ('a7000000-0000-0000-0000-0000000000d2', %L, date_trunc('week', current_date)::date - 7, 38.5, 'submitted') $$, (select v from t7 where k = 'pl'), (select v from t7 where k = 'pl')), 'staff submit two weeks');
select throws_ok(format($$ insert into public.timesheets (placement_id, week_start, hours, status) values (%L, date_trunc('week', current_date)::date, 40, 'approved') $$, (select v from t7 where k = 'pl')), '22023', null, 'new timesheets cannot start approved');
reset role;
select is((select count(*)::int from public.notifications where user_id = 'a7000000-0000-0000-0000-000000000003' and title = 'Timesheet to approve' and body like 'C-%'), 2, 'the employer is asked to approve, by code');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from api.employer_timesheets('submitted')), 2, 'the employer sees both weeks');
select ok((select string_agg(row_to_json(t)::text, '') not ilike '%joanna%' from api.employer_timesheets() t), 'no name in timesheets');
select is((select timesheets_to_approve from api.employer_dashboard()), 2, 'dashboard shows timesheets to approve');
select is((select count(*)::int from public.timesheets), 0, 'employers still cannot read the timesheets table');
select throws_ok($$ select api.employer_review_timesheet('a7000000-0000-0000-0000-0000000000d2', 'reject') $$, '22023', null, 'rejecting needs a note');
select lives_ok($$ select api.employer_review_timesheet('a7000000-0000-0000-0000-0000000000d1', 'approve') $$, 'employer approves week one');
select lives_ok($$ select api.employer_review_timesheet('a7000000-0000-0000-0000-0000000000d2', 'reject', 'Thursday was a holiday') $$, 'employer rejects week two');
select throws_ok($$ select api.employer_review_timesheet('a7000000-0000-0000-0000-0000000000d1', 'reject', 'x') $$, '22023', null, 'a reviewed timesheet cannot be reviewed again');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000004","role":"authenticated"}';
select is((select count(*)::int from api.employer_timesheets()), 0, 'another employer sees no timesheets');
select throws_ok($$ select api.employer_review_timesheet('a7000000-0000-0000-0000-0000000000d2', 'approve') $$, '42501', null, 'another employer cannot approve');
reset role;
select ok(exists (select 1 from public.notifications where user_id = 'a7000000-0000-0000-0000-000000000005' and title = 'Timesheet rejected' and body like '%holiday%'), 'staff hear about the rejection');

-- Staff fix and resubmit week two, approve on the employer's behalf, then bill
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$ update public.timesheets set hours = 50 where id = 'a7000000-0000-0000-0000-0000000000d1' $$, '22023', null, 'approved hours are locked');
select lives_ok($$ update public.timesheets set hours = 32, status = 'submitted' where id = 'a7000000-0000-0000-0000-0000000000d2' $$, 'staff resubmit week two');
select lives_ok($$ update public.timesheets set status = 'approved' where id = 'a7000000-0000-0000-0000-0000000000d2' $$, 'staff approve on the employer''s behalf');
select throws_ok($$ update public.timesheets set status = 'billed' where id = 'a7000000-0000-0000-0000-0000000000d2' $$, '42501', null, 'billing only through Bill timesheets');
select throws_ok($$ select api.staff_bill_timesheets('a7000000-0000-0000-0000-000000000003') $$, '22023', null, 'billing needs a bill rate');
reset role;
update public.placements set bill_rate = 30 where id = (select v::uuid from t7 where k = 'pl');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000005","role":"authenticated"}';
insert into t7 values ('inv', (select api.staff_bill_timesheets('a7000000-0000-0000-0000-000000000003')::text));
select is((select amount from public.invoices where id = (select v::uuid from t7 where k = 'inv')), 2160.00::numeric, 'invoice total is (40 + 32) hours x $30');
select is((select count(*)::int from public.timesheets where invoice_id = (select v::uuid from t7 where k = 'inv') and status = 'billed'), 2, 'both weeks are billed');
select throws_ok($$ select api.staff_bill_timesheets('a7000000-0000-0000-0000-000000000003') $$, '22023', null, 'nothing left to bill');
reset role;

-- Drafts are hidden from the employer until sent
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.invoices where id = (select v::uuid from t7 where k = 'inv')), 0, 'the employer cannot see a draft invoice');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok(format($$ update public.invoices set status = 'sent' where id = %L $$, (select v from t7 where k = 'inv')), 'staff send the invoice');
select throws_ok($$ insert into public.invoices (client_id, description, amount, status) values ('a7000000-0000-0000-0000-000000000003', 'Placement fee for Joanna Seven', 100, 'draft') $$, '42501', 'Invoices must identify candidates by code only', 'an invoice naming the candidate is refused');
select throws_ok($$ insert into public.invoices (client_id, description, amount, line_items) values ('a7000000-0000-0000-0000-000000000003', 'Fee', 100, '[{"description": "contact jo.seven@test.dev"}]') $$, '42501', 'Invoices must identify candidates by code only', 'an invoice with the candidate''s email is refused');
select throws_ok($$ insert into public.invoices (client_id, description, amount) values ('a7000000-0000-0000-0000-000000000003', 'Call 214-555-0177', 100) $$, '42501', 'Invoices must identify candidates by code only', 'an invoice with the candidate''s phone is refused');
select lives_ok($$ insert into public.invoices (client_id, description, amount) values ('a7000000-0000-0000-0000-000000000004', 'Placement fee for Joanna Seven', 100) $$, 'the guard only checks candidates linked to that client');
reset role;
select ok((select sent_at is not null from public.invoices where id = (select v::uuid from t7 where k = 'inv')), 'sent_at is stamped');
select is((select count(*)::int from public.notifications where user_id = 'a7000000-0000-0000-0000-000000000003' and title like 'New invoice INV-%'), 1, 'the employer is told about the invoice');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000003","role":"authenticated"}';
select ok((select line_items::text not ilike '%joanna%' and line_items::text like '%C-%' from public.invoices where id = (select v::uuid from t7 where k = 'inv')), 'invoice lines carry the candidate code only');
select is((select next_invoice_id::text from api.employer_dashboard()), (select v from t7 where k = 'inv'), 'the dashboard shows the next invoice due');
select ok((select unpaid_total >= 2160 from api.employer_dashboard()), 'unpaid total includes it');
reset role;

-- Cancel a fresh job order
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000003","role":"authenticated"}';
select lives_ok($$ insert into public.job_orders (id, client_id, title, job_type) values ('a7000000-0000-0000-0000-0000000000a2', 'a7000000-0000-0000-0000-000000000003', 'Seven Clerk', 'Full-time') $$, 'employer submits another');
select lives_ok($$ select api.employer_cancel_job_order('a7000000-0000-0000-0000-0000000000a2', 'Filled internally') $$, 'and cancels it');
select throws_ok($$ select api.employer_cancel_job_order('a7000000-0000-0000-0000-0000000000a2') $$, '22023', null, 'cannot cancel twice');
update public.job_orders set title = 'Renamed' where id = 'a7000000-0000-0000-0000-0000000000a2';
select is((select count(*)::int from public.job_orders where title = 'Renamed'), 0, 'employers cannot edit a closed job order');
reset role;
select is((select status || '/' || cancelled_reason from public.job_orders where id = 'a7000000-0000-0000-0000-0000000000a2'), 'cancelled/Filled internally', 'cancelled with a reason');
select ok(exists (select 1 from public.notifications where user_id = 'a7000000-0000-0000-0000-000000000005' and title = 'Job order cancelled'), 'the recruiter is told');

select * from finish();
rollback;
