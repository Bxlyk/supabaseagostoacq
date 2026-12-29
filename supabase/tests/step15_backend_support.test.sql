-- Backend support: identity guards, candidate submission, conversations, invoices, reports.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('af000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.fifteen@test.dev', '{"role":"seeker","full_name":"Joanna Fifteen"}', now(), now()),
  ('af000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kai.fifteen@test.dev', '{"role":"seeker","full_name":"Kai Fifteen"}', now(), now()),
  ('af000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@fifteen.test', '{"role":"client","full_name":"Fifteen HR","company_name":"Fifteen Co"}', now(), now()),
  ('af000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@other15.test', '{"role":"client","full_name":"Other HR","company_name":"Other Fifteen"}', now(), now()),
  ('af000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff15@agosto.test', '{"full_name":"Staff Fifteen"}', now(), now()),
  ('af000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin15@agosto.test', '{"full_name":"Admin Fifteen"}', now(), now());
update public.profiles set role = 'staff' where id = 'af000000-0000-0000-0000-000000000005';
update public.profiles set role = 'admin' where id = 'af000000-0000-0000-0000-000000000006';
update public.profiles set phone = '(214) 555-0150' where id = 'af000000-0000-0000-0000-000000000001';

insert into public.job_orders (id, client_id, title, job_type, openings, status) values
  ('af000000-0000-0000-0000-0000000000a1', 'af000000-0000-0000-0000-000000000003', 'Fifteen Picker', 'Temp', 3, 'sourcing'),
  ('af000000-0000-0000-0000-0000000000a2', 'af000000-0000-0000-0000-000000000003', 'Fifteen Clerk', 'Full-time', 1, 'sourcing'),
  ('af000000-0000-0000-0000-0000000000a3', 'af000000-0000-0000-0000-000000000003', 'Fifteen Closed', 'Full-time', 1, 'closed'),
  ('af000000-0000-0000-0000-0000000000a4', 'af000000-0000-0000-0000-000000000004', 'Other Role', 'Full-time', 1, 'sourcing');
insert into public.applications (id, seeker_id, job_order_id, job_title, company, status) values
  ('af000000-0000-0000-0000-0000000000c1', 'af000000-0000-0000-0000-000000000001', 'af000000-0000-0000-0000-0000000000a1', 'Fifteen Picker', 'Fifteen Co', 'applied'),
  ('af000000-0000-0000-0000-0000000000c2', 'af000000-0000-0000-0000-000000000002', 'af000000-0000-0000-0000-0000000000a1', 'Fifteen Picker', 'Fifteen Co', 'applied'),
  ('af000000-0000-0000-0000-0000000000c3', 'af000000-0000-0000-0000-000000000001', 'af000000-0000-0000-0000-0000000000a2', 'Fifteen Clerk', 'Fifteen Co', 'applied'),
  ('af000000-0000-0000-0000-0000000000c4', 'af000000-0000-0000-0000-000000000002', 'af000000-0000-0000-0000-0000000000a3', 'Fifteen Closed', 'Fifteen Co', 'applied');

create temp table t15 (k text primary key, v text);
grant all on t15 to authenticated, service_role;

-- Staff: submission and identity guards
set local role authenticated;
set local request.jwt.claims = '{"sub":"af000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$ select api.staff_submit_candidate('af000000-0000-0000-0000-0000000000c1', 'Joanna Fifteen is great') $$, '22023', null, 'a recruiter note with the candidate name is refused');
select throws_ok($$ select api.staff_submit_candidate('af000000-0000-0000-0000-0000000000c1', 'Call 214.555.0150') $$, '22023', null, 'a recruiter note with the candidate phone is refused');
select throws_ok($$ select api.staff_submit_candidate('af000000-0000-0000-0000-0000000000c4', 'Ready') $$, '22023', null, 'cannot submit to a closed job order');
select lives_ok($$ select api.staff_submit_candidate('af000000-0000-0000-0000-0000000000c1', 'Reliable picker') $$, 'staff submit with a clean note');
select throws_ok($$ select api.staff_submit_candidate('af000000-0000-0000-0000-0000000000c1') $$, '22023', null, 'cannot submit twice');
select throws_ok($$ update public.candidate_reviews set recruiter_note = 'mail jo.fifteen@test.dev' where application_id = 'af000000-0000-0000-0000-0000000000c1' $$, '22023', null, 'editing a note to add the email is refused');
select lives_ok($$ update public.candidate_reviews set decision = 'withdrawn' where application_id = 'af000000-0000-0000-0000-0000000000c1' $$, 'staff withdraw a review');
select lives_ok($$ select api.staff_submit_candidate('af000000-0000-0000-0000-0000000000c1') $$, 'a withdrawn review can be resubmitted');
select is((select decision || '/' || recruiter_note from public.candidate_reviews where application_id = 'af000000-0000-0000-0000-0000000000c1'), 'pending/Reliable picker', 'resubmission reopens the same review');
select lives_ok($$ select api.staff_submit_candidate('af000000-0000-0000-0000-0000000000c2', 'Quick learner') $$, 'staff submit a second candidate');
select lives_ok($$ select api.staff_submit_candidate('af000000-0000-0000-0000-0000000000c3', 'Detail oriented') $$, 'staff submit a third candidate');
select lives_ok($$ update public.applications set status = 'declined' where id = 'af000000-0000-0000-0000-0000000000c2' $$, 'staff decline an application');
select is((select decision from public.candidate_reviews where application_id = 'af000000-0000-0000-0000-0000000000c2'), 'withdrawn', 'declining withdraws the pending review');
select throws_ok($$ select api.staff_submit_candidate('af000000-0000-0000-0000-0000000000c2') $$, '22023', null, 'a closed application cannot be submitted');

select throws_ok($$ insert into public.interviews (application_id, scheduled_at, format, location_or_link) values ('af000000-0000-0000-0000-0000000000c1', now() + interval '1 day', 'phone', '214-555-0150') $$, '22023', null, 'an interview location with the candidate phone is refused');
select lives_ok($$ insert into public.interviews (application_id, scheduled_at, format, location_or_link) values ('af000000-0000-0000-0000-0000000000c1', now() + interval '1 day', 'onsite', 'Front desk') $$, 'a clean interview location is saved');

select throws_ok($$ update public.job_orders set assigned_staff_id = 'af000000-0000-0000-0000-000000000001' where id = 'af000000-0000-0000-0000-0000000000a1' $$, '22023', null, 'a job order recruiter must be staff');
select throws_ok($$ update public.client_profiles set assigned_staff_id = 'af000000-0000-0000-0000-000000000004' where id = 'af000000-0000-0000-0000-000000000003' $$, '22023', null, 'an employer recruiter must be staff');
select lives_ok($$ update public.client_profiles set assigned_staff_id = 'af000000-0000-0000-0000-000000000005' where id = 'af000000-0000-0000-0000-000000000003' $$, 'staff assign a recruiter');
select throws_ok($$ update public.job_orders set client_id = 'af000000-0000-0000-0000-000000000004' where id = 'af000000-0000-0000-0000-0000000000a2' $$, '42501', null, 'a job order cannot move to another employer');

insert into t15 values ('thread', (select api.staff_ensure_thread('af000000-0000-0000-0000-000000000002')::text));
select is((select api.staff_ensure_thread('af000000-0000-0000-0000-000000000002')::text), (select v from t15 where k = 'thread'), 'opening a conversation twice returns the same thread');
select is((select kind || '/' || assigned_staff_id from public.message_threads where id = (select v::uuid from t15 where k = 'thread')), 'seeker_bria/af000000-0000-0000-0000-000000000005', 'the new thread is assigned to the staff member');
select throws_ok($$ select api.staff_ensure_thread('af000000-0000-0000-0000-000000000006') $$, '22023', null, 'conversations are only with seekers and employers');
reset role;

update public.seeker_profiles set redacted_resume_path = id::text || '/r.pdf' where id = 'af000000-0000-0000-0000-000000000002';
insert into t15 select 'withdrawn', id::text from public.candidate_reviews where application_id = 'af000000-0000-0000-0000-0000000000c2';

-- Employer and seeker cannot use the staff functions
set local role authenticated;
set local request.jwt.claims = '{"sub":"af000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select api.employer_redacted_resume_path((select v::uuid from t15 where k = 'withdrawn'))), null, 'a withdrawn review no longer opens the redacted file');
select throws_ok($$ select api.staff_ensure_thread('af000000-0000-0000-0000-000000000001') $$, '42501', null, 'employers cannot open conversations for others');
select throws_ok($$ select private.contains_candidate_identity('af000000-0000-0000-0000-000000000001', 'x') $$, '42501', null, 'the identity helper is not callable');
select lives_ok($$ select api.employer_submit_review((select review_id from api.employer_next_candidate('af000000-0000-0000-0000-0000000000a1')), 'yes') $$, 'employer says yes');
select lives_ok($$ select api.employer_submit_review((select review_id from api.employer_next_candidate('af000000-0000-0000-0000-0000000000a2')), 'no') $$, 'employer says no');
select is((select count(*)::int from reporting.timesheets_detail), 0, 'employers see no timesheet report');
select is((select count(*)::int from reporting.revenue_summary), 0, 'employers get no revenue row');
reset role;
select is((select decision from public.candidate_reviews where application_id = 'af000000-0000-0000-0000-0000000000c3'), 'no', 'an employer no stays no');

set local role authenticated;
set local request.jwt.claims = '{"sub":"af000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select api.staff_ensure_thread('af000000-0000-0000-0000-000000000002') $$, '42501', null, 'seekers cannot open conversations for others');
reset role;

-- Hire, rates, invoices
set local role authenticated;
set local request.jwt.claims = '{"sub":"af000000-0000-0000-0000-000000000006","role":"authenticated"}';
insert into t15 values ('pl', (select api.admin_mark_as_hired('af000000-0000-0000-0000-0000000000c1', current_date)::text));
select throws_ok($$ update public.applications set status = 'offer' where id = 'af000000-0000-0000-0000-0000000000c1' $$, '22023', null, 'a hired application stays hired');
select throws_ok(format($$ select api.admin_set_placement_rates(%L, -1) $$, (select v from t15 where k = 'pl')), '22023', null, 'negative rates are refused');
select lives_ok(format($$ select api.admin_set_placement_rates(%L, 30, 20, 'hour') $$, (select v from t15 where k = 'pl')), 'admin sets placement rates');
select is((select bill_rate from public.placements where id = (select v::uuid from t15 where k = 'pl')), 30::numeric, 'the bill rate is saved');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"af000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok(format($$ select api.admin_set_placement_rates(%L, 40) $$, (select v from t15 where k = 'pl')), '42501', null, 'staff cannot change placement rates');
select throws_ok(format($$ insert into public.timesheets (placement_id, week_start, hours, status, notes) values (%L, date_trunc('week', current_date)::date, 10, 'submitted', 'Joanna Fifteen worked late') $$, (select v from t15 where k = 'pl')), '22023', null, 'timesheet notes with the candidate name are refused');
select lives_ok(format($$ insert into public.timesheets (id, placement_id, week_start, hours, status, notes) values ('af000000-0000-0000-0000-0000000000d1', %L, date_trunc('week', current_date)::date, 10, 'submitted', 'Two extra hours') $$, (select v from t15 where k = 'pl')), 'clean timesheet notes are saved');
select lives_ok($$ update public.timesheets set status = 'approved' where id = 'af000000-0000-0000-0000-0000000000d1' $$, 'staff approve the week');
insert into t15 values ('inv', (select api.staff_bill_timesheets('af000000-0000-0000-0000-000000000003')::text));
select lives_ok(format($$ update public.invoices set status = 'cancelled' where id = %L $$, (select v from t15 where k = 'inv')), 'staff cancel a timesheet invoice');
select is((select status || '/' || coalesce(invoice_id::text, 'none') from public.timesheets where id = 'af000000-0000-0000-0000-0000000000d1'), 'approved/none', 'cancelling releases the billed week');
select throws_ok(format($$ update public.invoices set status = 'sent' where id = %L $$, (select v from t15 where k = 'inv')), '22023', null, 'a cancelled invoice stays cancelled');
insert into t15 values ('inv2', (select api.staff_bill_timesheets('af000000-0000-0000-0000-000000000003')::text));

select throws_ok($$ insert into public.invoices (client_id, amount, status) values ('af000000-0000-0000-0000-000000000003', 100, 'sent') $$, '22023', null, 'new invoices start as drafts');
select throws_ok($$ insert into public.invoices (client_id, amount) values ('af000000-0000-0000-0000-000000000001', 100) $$, '22023', null, 'invoices are only for employers');
select throws_ok($$ insert into public.invoices (client_id, amount, job_order_id) values ('af000000-0000-0000-0000-000000000003', 100, 'af000000-0000-0000-0000-0000000000a4') $$, '22023', null, 'an invoice cannot link another employer''s job order');
select lives_ok($$ insert into public.invoices (id, client_id, amount, description, job_order_id) values ('af000000-0000-0000-0000-0000000000e1', 'af000000-0000-0000-0000-000000000003', 100, 'Consulting', 'af000000-0000-0000-0000-0000000000a2') $$, 'staff create a draft invoice');
select is((select created_by from public.invoices where id = 'af000000-0000-0000-0000-0000000000e1'), 'af000000-0000-0000-0000-000000000005'::uuid, 'the creator is recorded');
select lives_ok($$ update public.invoices set amount = 150 where id = 'af000000-0000-0000-0000-0000000000e1' $$, 'a draft amount can change');
select lives_ok($$ update public.invoices set status = 'sent' where id = 'af000000-0000-0000-0000-0000000000e1' $$, 'staff send it');
select throws_ok($$ update public.invoices set amount = 200 where id = 'af000000-0000-0000-0000-0000000000e1' $$, '22023', null, 'a sent invoice keeps its amount');
select throws_ok($$ update public.invoices set status = 'draft' where id = 'af000000-0000-0000-0000-0000000000e1' $$, '22023', null, 'a sent invoice cannot return to draft');
select throws_ok($$ update public.invoices set status = 'paid' where id = 'af000000-0000-0000-0000-0000000000e1' $$, '42501', null, 'staff cannot mark an invoice paid');
select lives_ok($$ update public.invoices set status = 'overdue' where id = 'af000000-0000-0000-0000-0000000000e1' $$, 'staff mark it overdue');
select is((select count(*)::int from reporting.timesheets_detail), 0, 'staff see no timesheet report');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"af000000-0000-0000-0000-000000000006","role":"authenticated"}';
select lives_ok($$ update public.invoices set status = 'paid' where id = 'af000000-0000-0000-0000-0000000000e1' $$, 'admin marks an invoice paid');
select ok((select paid_at is not null from public.invoices where id = 'af000000-0000-0000-0000-0000000000e1'), 'paid_at is stamped');
select throws_ok($$ update public.invoices set status = 'cancelled' where id = 'af000000-0000-0000-0000-0000000000e1' $$, '22023', null, 'a paid invoice stays paid');
select lives_ok(format($$ update public.invoices set status = 'sent' where id = %L $$, (select v from t15 where k = 'inv2')), 'admin sends the timesheet invoice');

select is((select job_orders from reporting.employers_detail where client_id = 'af000000-0000-0000-0000-000000000003'), 3, 'employer job orders are counted once');
select is((select candidates_reviewed from reporting.employers_detail where client_id = 'af000000-0000-0000-0000-000000000003'), 2, 'employer reviews are counted once');
select is((select count(*)::int from reporting.seekers_detail where seeker_id = 'af000000-0000-0000-0000-000000000005'), 0, 'staff promoted from seeker are not in the seeker report');
select is((select billable_amount from reporting.timesheets_detail where timesheet_id = 'af000000-0000-0000-0000-0000000000d1'), 300::numeric(14, 2), 'timesheet report shows hours times bill rate');
select is((select invoice_type from reporting.invoices_detail where invoice_id = (select v::uuid from t15 where k = 'inv2')), 'timesheet', 'invoice report includes the type');
select ok((select timesheet_billing >= 300 from reporting.revenue_summary), 'revenue includes timesheet billing');
select lives_ok(format($$ delete from public.invoices where id = %L $$, (select v from t15 where k = 'inv2')), 'admin deletes a timesheet invoice');
select is((select status from public.timesheets where id = 'af000000-0000-0000-0000-0000000000d1'), 'approved', 'deleting releases the billed week');
reset role;

select * from finish();
rollback;
