-- Backend closeout: hiring reports match the records behind them.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('ad000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.hire@test.dev', '{"role":"seeker","full_name":"Jo Hire"}', now(), now()),
  ('ad000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@hire.test', '{"role":"client","full_name":"Hire HR","company_name":"Hire Co"}', now(), now()),
  ('ad000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff14@agosto.test', '{"full_name":"Staff Fourteen"}', now(), now()),
  ('ad000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin14@agosto.test', '{"full_name":"Admin Fourteen"}', now(), now());
update public.profiles set role = 'staff' where id = 'ad000000-0000-0000-0000-000000000005';
update public.profiles set role = 'admin' where id = 'ad000000-0000-0000-0000-000000000006';

insert into public.job_orders (id, client_id, title, job_type, openings, status, created_at) values
  ('ad000000-0000-0000-0000-0000000000a1', 'ad000000-0000-0000-0000-000000000003', 'Hire Role', 'Full-time', 1, 'sourcing', now() - interval '10 days');
insert into public.applications (id, seeker_id, job_order_id, job_title, company, status) values
  ('ad000000-0000-0000-0000-0000000000d1', 'ad000000-0000-0000-0000-000000000001', 'ad000000-0000-0000-0000-0000000000a1', 'Hire Role', 'Hire Co', 'interview');
insert into public.candidate_reviews (id, job_order_id, seeker_id, client_id, application_id, decision, created_at) values
  ('ad000000-0000-0000-0000-0000000000e1', 'ad000000-0000-0000-0000-0000000000a1', 'ad000000-0000-0000-0000-000000000001', 'ad000000-0000-0000-0000-000000000003', 'ad000000-0000-0000-0000-0000000000d1', 'yes', now());
insert into public.interviews (id, application_id, job_order_id, seeker_id, client_id, scheduled_at, status) values
  ('ad000000-0000-0000-0000-0000000000f1', 'ad000000-0000-0000-0000-0000000000d1', 'ad000000-0000-0000-0000-0000000000a1', 'ad000000-0000-0000-0000-000000000001', 'ad000000-0000-0000-0000-000000000003', now() + interval '1 day', 'scheduled'),
  ('ad000000-0000-0000-0000-0000000000f2', 'ad000000-0000-0000-0000-0000000000d1', 'ad000000-0000-0000-0000-0000000000a1', 'ad000000-0000-0000-0000-000000000001', 'ad000000-0000-0000-0000-000000000003', now() + interval '2 days', 'cancelled');
insert into public.placements (id, application_id, seeker_id, job_order_id, client_id, hire_date, job_type, billing_type, status) values
  ('ad000000-0000-0000-0000-0000000000b1', 'ad000000-0000-0000-0000-0000000000d1', 'ad000000-0000-0000-0000-000000000001', 'ad000000-0000-0000-0000-0000000000a1', 'ad000000-0000-0000-0000-000000000003', current_date, 'Full-time', 'placement_fee', 'started');

set local role authenticated;
set local request.jwt.claims = '{"sub":"ad000000-0000-0000-0000-000000000006","role":"authenticated"}';
select is((select hires from reporting.time_to_fill_by_client where client_id = 'ad000000-0000-0000-0000-000000000003'), 1, 'client time to fill counts the hire');
select is(
  (select avg_days_to_fill from reporting.time_to_fill_by_client where client_id = 'ad000000-0000-0000-0000-000000000003'),
  (select days_to_fill from reporting.placements_detail where placement_id = 'ad000000-0000-0000-0000-0000000000b1'),
  'client time to fill matches the placement behind it'
);
select ok((select avg_days_to_fill from reporting.time_to_fill_by_client where client_id = 'ad000000-0000-0000-0000-000000000003') >= 9, 'a job opened about ten days ago shows about ten days to fill');
select is((select count(*)::int from reporting.hiring_submitted_detail where review_id = 'ad000000-0000-0000-0000-0000000000e1'), 1, 'submitted detail lists the review');
select is((select count(*)::int from reporting.hiring_interviewed_detail where interview_id = 'ad000000-0000-0000-0000-0000000000f1'), 1, 'interviewed detail lists the scheduled interview');
select is((select count(*)::int from reporting.hiring_interviewed_detail where interview_id = 'ad000000-0000-0000-0000-0000000000f2'), 0, 'cancelled interviews are left out of the interviewed list');
select is(
  (select submitted from reporting.hiring_funnel_by_month where month = date_trunc('month', now())::date),
  (select count(*)::int from reporting.hiring_submitted_detail where submitted_month = date_trunc('month', now())::date),
  'monthly submitted count matches the submitted list'
);
select is(
  (select interviewed from reporting.hiring_funnel_by_month where month = date_trunc('month', now() + interval '1 day')::date),
  (select count(distinct application_id)::int from reporting.hiring_interviewed_detail where interviewed_month = date_trunc('month', now() + interval '1 day')::date),
  'monthly interviewed count matches the interviewed list'
);
select is(
  (select hired from reporting.hiring_funnel_by_month where month = date_trunc('month', current_date)::date),
  (select count(*)::int from reporting.placements_detail where hire_month = date_trunc('month', current_date)::date),
  'monthly hired count matches the placement list'
);
select ok(
  (select submitted_to_interviewed_pct from reporting.hiring_funnel_by_month where month = date_trunc('month', now())::date) is not null
  or (select submitted from reporting.hiring_funnel_by_month where month = date_trunc('month', now())::date) = 0,
  'submitted to interviewed conversion is present when anyone was submitted'
);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ad000000-0000-0000-0000-000000000005","role":"authenticated"}';
select is((select count(*)::int from reporting.time_to_fill_by_client), 0, 'staff sees no client time to fill');
select is((select count(*)::int from reporting.hiring_funnel_by_month), 0, 'staff sees no monthly hiring funnel');
select is((select count(*)::int from reporting.hiring_submitted_detail), 0, 'staff sees no submitted list');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ad000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from reporting.time_to_fill_by_client), 0, 'employer sees no client time to fill');
select is((select count(*)::int from reporting.hiring_interviewed_detail), 0, 'employer sees no interviewed list');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ad000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from reporting.hiring_funnel_by_month), 0, 'seeker sees no monthly hiring funnel');
select is((select count(*)::int from reporting.hiring_submitted_detail), 0, 'seeker sees no submitted list');
reset role;

select * from finish();
rollback;
