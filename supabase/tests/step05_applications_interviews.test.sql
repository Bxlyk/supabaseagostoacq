-- Backend step 5: application statuses, history, reminders, interviews and their notifications.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a5000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.five@test.dev', '{"role":"seeker","full_name":"Jo Five"}', now(), now()),
  ('a5000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kai.five@test.dev', '{"role":"seeker","full_name":"Kai Five"}', now(), now()),
  ('a5000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@five.test', '{"role":"client","full_name":"Five HR","company_name":"Five Co"}', now(), now()),
  ('a5000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@other5.test', '{"role":"client","full_name":"Other HR","company_name":"Other Co"}', now(), now()),
  ('a5000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff5@agosto.test', '{"full_name":"Staff Five"}', now(), now());
update public.profiles set role = 'staff' where id = 'a5000000-0000-0000-0000-000000000005';

insert into public.job_orders (id, client_id, title, job_type, status, assigned_staff_id) values
  ('a5000000-0000-0000-0000-0000000000a1', 'a5000000-0000-0000-0000-000000000003', 'Five Analyst', 'Full-time', 'sourcing', 'a5000000-0000-0000-0000-000000000005');
insert into public.job_matches (id, seeker_id, job_order_id, job_title, company, source, match_percentage) values
  ('a5000000-0000-0000-0000-0000000000b1', 'a5000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-0000000000a1', 'Five Analyst', 'Five Co', 'agosto', 80),
  ('a5000000-0000-0000-0000-0000000000b2', 'a5000000-0000-0000-0000-000000000002', 'a5000000-0000-0000-0000-0000000000a1', 'Five Analyst', 'Five Co', 'agosto', 70);

-- Seeker Jo applies (Agosto) and adds two outside jobs
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select api.seeker_apply_to_match('a5000000-0000-0000-0000-0000000000b1') $$, 'Jo applies to the Agosto job');
select lives_ok($$ insert into public.applications (id, seeker_id, job_title, company, source, job_url, location, job_description)
  values ('a5000000-0000-0000-0000-0000000000c2', 'a5000000-0000-0000-0000-000000000001', 'Outside Analyst', 'Elsewhere', 'link', 'https://jobs.example.com/1', 'Remote', 'Analyze things') $$,
  'Jo adds an outside job from a link');
select lives_ok($$ insert into public.applications (id, seeker_id, job_title, company, status)
  values ('a5000000-0000-0000-0000-0000000000c3', 'a5000000-0000-0000-0000-000000000001', 'Late Add', 'Somewhere', 'interview') $$,
  'Jo can add an outside job already at the interview stage');
select throws_ok($$ insert into public.applications (seeker_id, job_title, company, job_url) values ('a5000000-0000-0000-0000-000000000001', 'x', 'y', 'javascript:alert(1)') $$,
  '23514', null, 'job links must be http(s)');
select is((select source from public.applications where id = 'a5000000-0000-0000-0000-0000000000c2'), 'link', 'link applications keep their source');
select is((select count(*)::int from public.application_reminders where application_id = 'a5000000-0000-0000-0000-0000000000c2' and status = 'pending'), 1, 'an outside application gets a follow-up reminder');
select ok((select remind_at > now() + interval '6 days' from public.application_reminders where application_id = 'a5000000-0000-0000-0000-0000000000c2'), 'the reminder is about a week out');
select is((select count(*)::int from public.application_reminders r join public.applications a on a.id = r.application_id where a.job_order_id is not null), 0, 'Agosto applications get no automatic reminder');
select is((select count(*)::int from public.application_reminders where application_id = 'a5000000-0000-0000-0000-0000000000c3'), 0, 'no reminder when added past the applied stage');

-- Outside applications: Jo moves them freely; history is recorded
select lives_ok($$ update public.applications set status = 'interview' where id = 'a5000000-0000-0000-0000-0000000000c2' $$, 'Jo moves an outside application');
select lives_ok($$ update public.applications set status = 'offer', notes = 'Great call' where id = 'a5000000-0000-0000-0000-0000000000c2' $$, 'and again with a note');
select is((select string_agg(coalesce(from_status, '-') || '>' || to_status, ',' order by changed_at, to_status) from public.application_status_history where application_id = 'a5000000-0000-0000-0000-0000000000c2'),
  '->applied,applied>interview,interview>offer', 'status history is recorded');
select throws_ok($$ insert into public.application_status_history (application_id, seeker_id, to_status) values ('a5000000-0000-0000-0000-0000000000c2', 'a5000000-0000-0000-0000-000000000001', 'hired') $$,
  '42501', null, 'seekers cannot write status history');
select lives_ok($$ update public.applications set status = 'withdrawn' where id = 'a5000000-0000-0000-0000-0000000000c2' $$, 'Jo withdraws an outside application');
select is((select status from public.application_reminders where application_id = 'a5000000-0000-0000-0000-0000000000c2'), 'dismissed', 'withdrawing dismisses open reminders');

-- Reminders: own only, sent_at is server-only
select lives_ok($$ insert into public.application_reminders (application_id, seeker_id, remind_at, note) values ('a5000000-0000-0000-0000-0000000000c3', 'a5000000-0000-0000-0000-000000000001', now() - interval '1 minute', 'Send thank-you') $$, 'Jo adds a reminder');
select throws_ok($$ update public.application_reminders set sent_at = now() where application_id = 'a5000000-0000-0000-0000-0000000000c3' $$, '42501', null, 'seekers cannot set sent_at');

-- Agosto application: notes and withdraw only
select lives_ok($$ update public.applications set notes = 'Prepping' where job_order_id = 'a5000000-0000-0000-0000-0000000000a1' $$, 'Jo edits her notes on the Agosto application');
select throws_ok($$ update public.applications set job_title = 'CEO' where job_order_id = 'a5000000-0000-0000-0000-0000000000a1' $$, '42501', null, 'Jo cannot retitle an Agosto application');
select throws_ok($$ update public.applications set status = 'offer' where job_order_id = 'a5000000-0000-0000-0000-0000000000a1' $$, '42501', null, 'Jo cannot move an Agosto application forward');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$ select api.seeker_apply_to_match('a5000000-0000-0000-0000-0000000000b2') $$, 'Kai applies too');
select is((select count(*)::int from public.application_reminders), 0, 'Kai cannot see Jo''s reminders');
select is((select count(*)::int from public.application_status_history where seeker_id = 'a5000000-0000-0000-0000-000000000001'), 0, 'Kai cannot see Jo''s history');
select throws_ok($$ insert into public.application_reminders (application_id, seeker_id, remind_at) values ('a5000000-0000-0000-0000-0000000000c3', 'a5000000-0000-0000-0000-000000000002', now()) $$, '42501', null, 'Kai cannot add a reminder to Jo''s application');
reset role;

-- Staff moves the Agosto application, submits it, schedules interviews
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ select api.staff_submit_candidate((select id from public.applications where seeker_id = 'a5000000-0000-0000-0000-000000000001' and job_order_id is not null), 'Strong') $$, 'staff submits Jo');
select throws_ok($$ update public.applications set status = 'hired' where seeker_id = 'a5000000-0000-0000-0000-000000000001' and job_order_id is not null $$, '42501', null, 'staff must use Mark as hired');
select throws_ok($$ insert into public.interviews (application_id, scheduled_at, format) values ((select id from public.applications where seeker_id = 'a5000000-0000-0000-0000-000000000001' and job_order_id is not null), now() - interval '1 day', 'video') $$,
  '22023', null, 'interviews cannot be scheduled in the past');
select throws_ok($$ insert into public.interviews (application_id, scheduled_at, format, location_or_link) values ((select id from public.applications where seeker_id = 'a5000000-0000-0000-0000-000000000001' and job_order_id is not null), now() + interval '2 days', 'video', 'javascript:x') $$,
  '22023', null, 'video links must be http(s)');
select lives_ok($$ insert into public.interviews (id, application_id, scheduled_at, duration_minutes, format, location_or_link, seeker_id, client_id)
  values ('a5000000-0000-0000-0000-0000000000d1', (select id from public.applications where seeker_id = 'a5000000-0000-0000-0000-000000000001' and job_order_id is not null),
          now() + interval '20 hours', 45, 'video', 'https://meet.example.com/x', 'a5000000-0000-0000-0000-000000000002', 'a5000000-0000-0000-0000-000000000004') $$,
  'staff schedules Jo''s interview (with wrong seeker / client ids passed)');
select is((select seeker_id::text || '/' || client_id::text || '/' || job_order_id::text from public.interviews where id = 'a5000000-0000-0000-0000-0000000000d1'),
  'a5000000-0000-0000-0000-000000000001/a5000000-0000-0000-0000-000000000003/a5000000-0000-0000-0000-0000000000a1', 'seeker, employer and job order come from the application');
select throws_ok($$ insert into public.interviews (application_id, scheduled_at, duration_minutes, format) values ((select id from public.applications where seeker_id = 'a5000000-0000-0000-0000-000000000001' and job_order_id is not null), now() + interval '20 hours 30 minutes', 30, 'phone') $$,
  '23P01', null, 'overlapping interviews for the same candidate are refused');
reset role;

select is((select status from public.applications where seeker_id = 'a5000000-0000-0000-0000-000000000001' and job_order_id is not null), 'interview', 'scheduling moves the application to interview');
select is((select count(*)::int from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000001' and title = 'Interview scheduled'), 1, 'Jo is told about the interview');
select is((select count(*)::int from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000001' and title = 'Application update' and body like '%Interview%'), 0, 'no duplicate status notice for the same interview');
select is((select count(*)::int from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000001' and title = 'Application update' and body like '%In review%'), 1, 'Jo is told when staff moves her application to review');
select ok((select bool_and(title like '%C-%' and body not like '%Jo%' and body not like '%jo.five%') from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000003' and title like 'Interview%'), 'the employer notice uses the candidate code only');
select is((select count(*)::int from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000003' and title like 'Interview scheduled%'), 1, 'the employer is told about the interview');
select is((select count(*)::int from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000004'), 0, 'another employer hears nothing');

-- Reschedule, then seeker views
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ update public.interviews set scheduled_at = now() + interval '3 days' where id = 'a5000000-0000-0000-0000-0000000000d1' $$, 'staff reschedules');
select throws_ok($$ update public.interviews set seeker_id = 'a5000000-0000-0000-0000-000000000002' where id = 'a5000000-0000-0000-0000-0000000000d1' $$, '42501', null, 'the interview''s seeker cannot be changed directly');
reset role;
select is((select count(*)::int from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000001' and title = 'Interview rescheduled'), 1, 'Jo is told about the new time');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.interviews), 1, 'Jo sees her interview');
update public.interviews set status = 'cancelled' where id = 'a5000000-0000-0000-0000-0000000000d1';
select is((select count(*)::int from api.employer_interviews()), 0, 'the employer interview list is empty for seekers');
reset role;
select is((select status from public.interviews where id = 'a5000000-0000-0000-0000-0000000000d1'), 'scheduled', 'Jo cannot change her interview');

-- Employer interview list: own job orders, candidate code only
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from api.employer_interviews()), 1, 'the employer sees their interview');
select ok((select candidate_code like 'C-%' from api.employer_interviews()), 'shown by candidate code');
select is((select count(*)::int from public.interviews), 0, 'employers still cannot read the interviews table');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000004","role":"authenticated"}';
select is((select count(*)::int from api.employer_interviews()), 0, 'another employer sees none');
reset role;

-- Jo withdraws from the Agosto job: staff told by code, review leaves the employer's queue
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ select api.staff_submit_candidate((select id from public.applications where seeker_id = 'a5000000-0000-0000-0000-000000000002' and job_order_id is not null)) $$, 'staff submits Kai');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$ update public.applications set status = 'withdrawn' where job_order_id = 'a5000000-0000-0000-0000-0000000000a1' $$, 'Kai withdraws from the Agosto job');
select throws_ok($$ update public.applications set status = 'applied' where job_order_id = 'a5000000-0000-0000-0000-0000000000a1' $$, '42501', null, 'Kai cannot un-withdraw');
reset role;
select is((select decision from public.candidate_reviews cr join public.applications a on a.id = cr.application_id where a.seeker_id = 'a5000000-0000-0000-0000-000000000002'), 'withdrawn', 'the pending review is marked withdrawn');
select ok(exists (select 1 from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000005' and title = 'Applicant withdrew' and body like 'C-%' and body not like '%Kai%'), 'staff is told by candidate code');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from api.employer_review_queue()), 1, 'the withdrawn candidate leaves the employer queue');
reset role;

-- Cron: service role only; sends due follow-ups and next-day interviews once
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$ select api.cron_send_reminders() $$, '42501', null, 'staff cannot run the cron function');
reset role;
-- Ignore reminders that already exist on the live project.
update public.application_reminders set sent_at = now() where sent_at is null and seeker_id::text not like 'a5000000-%';
set local role service_role;
select is((select follow_ups from api.cron_send_reminders(now() + interval '2 days 23 hours')), 1, 'cron sends the due follow-up');
select is((select interviews from api.cron_send_reminders(now() + interval '2 days 23 hours')), 0, 'and nothing twice');
reset role;
select ok(exists (select 1 from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000001' and title = 'Follow-up reminder' and body like 'Send thank-you%'), 'the seeker gets the follow-up');
select ok(exists (select 1 from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000003' and title like 'Upcoming interview: C-%'), 'the employer gets the interview reminder by code');
select ok(exists (select 1 from public.notifications where user_id = 'a5000000-0000-0000-0000-000000000001' and title = 'Interview tomorrow'), 'the seeker gets the interview reminder');

select * from finish();
rollback;
