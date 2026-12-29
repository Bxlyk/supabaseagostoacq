-- Summary reports limited to a date range.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('b1000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'seeker17@test.dev', '{"role":"seeker","full_name":"Seeker Seventeen"}', now(), now()),
  ('b1000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr17@test.dev', '{"role":"client","full_name":"Seventeen HR","company_name":"Seventeen Co"}', now(), now()),
  ('b1000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff17@agosto.test', '{"full_name":"Staff Seventeen"}', now(), now()),
  ('b1000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin17@agosto.test', '{"full_name":"Admin Seventeen"}', now(), now());
update public.profiles set role = 'staff' where id = 'b1000000-0000-0000-0000-000000000003';
update public.profiles set role = 'admin' where id = 'b1000000-0000-0000-0000-000000000004';
update public.profiles set created_at = '2001-02-10' where id in ('b1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000002');

insert into public.job_orders (id, client_id, title, job_type, openings, status, created_at) values
  ('b1000000-0000-0000-0000-0000000000a1', 'b1000000-0000-0000-0000-000000000002', 'Seventeen Role', 'Full-time', 2, 'sourcing', '2001-02-01');
insert into public.applications (id, seeker_id, job_order_id, job_title, company, status) values
  ('b1000000-0000-0000-0000-0000000000c1', 'b1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-0000000000a1', 'Seventeen Role', 'Seventeen Co', 'reviewing');
insert into public.candidate_reviews (job_order_id, seeker_id, client_id, application_id, decision, created_at) values
  ('b1000000-0000-0000-0000-0000000000a1', 'b1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-0000000000c1', 'yes', '2001-02-12');
insert into public.message_threads (id, owner_id, kind, created_at) values
  ('b1000000-0000-0000-0000-0000000000d1', 'b1000000-0000-0000-0000-000000000001', 'seeker_bria', '2001-02-11');
insert into public.resumes (id, seeker_id, title) values
  ('b1000000-0000-0000-0000-0000000000b1', 'b1000000-0000-0000-0000-000000000001', 'Seventeen resume');
insert into public.resume_scores (resume_id, seeker_id, score, grade, created_at) values
  ('b1000000-0000-0000-0000-0000000000b1', 'b1000000-0000-0000-0000-000000000001', 50, 'D', '2001-01-05'),
  ('b1000000-0000-0000-0000-0000000000b1', 'b1000000-0000-0000-0000-000000000001', 60, 'C', '2001-02-05'),
  ('b1000000-0000-0000-0000-0000000000b1', 'b1000000-0000-0000-0000-000000000001', 80, 'B', '2001-02-20');

set local role authenticated;
set local request.jwt.claims = '{"sub":"b1000000-0000-0000-0000-000000000004","role":"authenticated"}';
select lives_ok($$ select api.admin_mark_as_hired(p_application_id => 'b1000000-0000-0000-0000-0000000000c1', p_hire_date => '2001-02-15', p_fee_amount => 1234) $$, 'admin records a hire in the range');

select is((select placement_fees from reporting.revenue_summary_between('2001-02-01', '2001-02-28')), 1234::numeric(14, 2), 'revenue counts fees in the range');
select is((select placement_fees from reporting.revenue_summary_between('2001-03-01', '2001-03-31')), 0::numeric(14, 2), 'revenue leaves out fees outside the range');
select is((select placement_fees from reporting.revenue_summary_between('1900-01-01', '2999-12-31')), (select placement_fees from reporting.revenue_summary), 'an all-time range matches the revenue view');
select is((select employers from reporting.employers_summary_between('2001-02-01', '2001-02-28')), 1, 'employers are counted by sign-up date');
select is((select employer_yes from reporting.employers_summary_between('2001-02-01', '2001-02-28')), 1, 'employer decisions follow the range');
select is((select seeker_conversations from reporting.chat_summary_between('2001-02-01', '2001-02-28')), 1, 'conversations are counted by start date');
select is((select seeker_conversations from reporting.chat_summary_between('2001-03-01', '2001-03-31')), 0, 'conversations outside the range are left out');
select is((select submitted || '/' || hired from reporting.hiring_funnel_between('2001-02-01', '2001-02-28') where job_order_id = 'b1000000-0000-0000-0000-0000000000a1'), '1/1', 'the funnel counts activity in the range');
select is((select count(*)::int from reporting.hiring_funnel_between('2001-03-01', '2001-03-31')), 0, 'job orders without activity in the range are left out');
select is((select hires from reporting.time_to_fill_by_client_between('2001-02-01', '2001-02-28')), 1, 'time to fill uses hires in the range');
select is((select sum(seekers)::int from reporting.seekers_by_stage_between('2001-02-01', '2001-02-28')), 1, 'seekers by stage uses sign-up dates');
select is((select first_score || '/' || latest_score from reporting.resume_score_changes_between('2001-02-01', '2001-02-28')), '60/80', 'score changes use scores in the range');

set local request.jwt.claims = '{"sub":"b1000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from reporting.revenue_summary_between('1900-01-01', '2999-12-31')), 0, 'staff get no revenue summary');
select is((select count(*)::int from reporting.employers_summary_between('1900-01-01', '2999-12-31')), 0, 'staff get no employer summary');
select is((select count(*)::int from reporting.chat_summary_between('1900-01-01', '2999-12-31')), 0, 'staff get no chat summary');
select is((select count(*)::int from reporting.hiring_funnel_between('1900-01-01', '2999-12-31')), 0, 'staff get no funnel');
select is((select count(*)::int from reporting.time_to_fill_by_client_between('1900-01-01', '2999-12-31')), 0, 'staff get no time to fill');
select is((select count(*)::int from reporting.seekers_by_stage_between('1900-01-01', '2999-12-31')), 0, 'staff get no seeker stages');
select is((select count(*)::int from reporting.resume_score_changes_between('1900-01-01', '2999-12-31')), 0, 'staff get no score changes');
reset role;

select * from finish();
rollback;
