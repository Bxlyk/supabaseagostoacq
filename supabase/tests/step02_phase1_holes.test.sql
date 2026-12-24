-- Backend step 2: seekers cannot set their own scores; applications only link own matches;
-- only seekers upload resumes.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a2000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's2a@test.dev', '{"role":"seeker","full_name":"Step Two A"}', now(), now()),
  ('a2000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's2b@test.dev', '{"role":"seeker","full_name":"Step Two B"}', now(), now()),
  ('a2000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's2c@test.dev', '{"role":"client","full_name":"Step Two Client","company_name":"S2 Co"}', now(), now());

insert into public.job_orders (id, client_id, title, job_type) values
  ('a2000000-0000-0000-0000-0000000000a1', 'a2000000-0000-0000-0000-000000000003', 'S2 Analyst', 'Full-time');
insert into public.job_matches (id, seeker_id, job_order_id, job_title, company, match_percentage) values
  ('a2000000-0000-0000-0000-0000000000b1', 'a2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-0000000000a1', 'S2 Analyst', 'S2 Co', 70);
insert into public.assessments (id, seeker_id, type, responses, completed_at, score) values
  ('a2000000-0000-0000-0000-0000000000c1', 'a2000000-0000-0000-0000-000000000001', 'skills', '{}', now(), 55);

set local role authenticated;
set local request.jwt.claims = '{"sub":"a2000000-0000-0000-0000-000000000001","role":"authenticated"}';

select throws_ok($$ update public.seeker_profiles set ai_resume_score = 99 where id = 'a2000000-0000-0000-0000-000000000001' $$, '42501', null, 'seeker cannot set their own resume score');
select throws_ok($$ update public.seeker_profiles set ai_resume_grade = 'A+' where id = 'a2000000-0000-0000-0000-000000000001' $$, '42501', null, 'seeker cannot set their own resume grade');
select throws_ok($$ update public.seeker_profiles set ai_resume_feedback = '{"ok":true}' where id = 'a2000000-0000-0000-0000-000000000001' $$, '42501', null, 'seeker cannot set their own resume feedback');
select lives_ok($$ update public.seeker_profiles set desired_title = 'Analyst' where id = 'a2000000-0000-0000-0000-000000000001' $$, 'seeker can still edit their own profile fields');

select throws_ok($$ insert into public.assessments (seeker_id, type, score) values ('a2000000-0000-0000-0000-000000000001', 'skills', 100) $$, '42501', null, 'seeker cannot start an assessment with a score');
select throws_ok($$ insert into public.assessments (seeker_id, type, ai_feedback) values ('a2000000-0000-0000-0000-000000000001', 'skills', 'great') $$, '42501', null, 'seeker cannot write AI feedback');
select throws_ok($$ insert into public.assessments (seeker_id, type, responses) values ('a2000000-0000-0000-0000-000000000001', 'problem_solving', '{"q1":"a"}') $$, '42501', null, 'seekers start assessments only through api.start_assessment (step 6)');
select throws_ok($$ update public.assessments set score = 100 where seeker_id = 'a2000000-0000-0000-0000-000000000001' $$, '42501', null, 'seeker cannot set their own assessment score');
select throws_ok($$ update public.assessments set completed_at = now() where seeker_id = 'a2000000-0000-0000-0000-000000000001' $$, '42501', null, 'seeker cannot mark an assessment completed');
select throws_ok($$ update public.assessments set responses = '{"q1":"b"}' where seeker_id = 'a2000000-0000-0000-0000-000000000001' and type = 'problem_solving' $$, '42501', null, 'seekers save responses only through api.save_assessment_responses (step 6)');
select throws_ok($$ update public.assessments set responses = '{"q1":"c"}' where id = 'a2000000-0000-0000-0000-0000000000c1' $$, '42501', null, 'responses are frozen after completion');

select throws_ok($$ insert into public.applications (seeker_id, job_match_id, job_title, company) values ('a2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-0000000000b1', 'S2 Analyst', 'S2 Co') $$, '42501', null, 'seeker cannot link an application to another seeker''s match');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a2000000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$ insert into public.applications (seeker_id, job_match_id, job_order_id, job_title, company) values ('a2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-0000000000b1', 'a2000000-0000-0000-0000-0000000000a1', 'S2 Analyst', 'S2 Co') $$, 'seeker can apply through their own match');
select lives_ok($$ insert into storage.objects (bucket_id, name, owner) values ('resumes', 'a2000000-0000-0000-0000-000000000002/resume.pdf', 'a2000000-0000-0000-0000-000000000002') $$, 'seeker can upload a resume into their own folder');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner) values ('resumes', 'a2000000-0000-0000-0000-000000000001/resume.pdf', 'a2000000-0000-0000-0000-000000000002') $$, '42501', null, 'seeker cannot upload into another seeker''s folder');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a2000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$ insert into storage.objects (bucket_id, name, owner) values ('resumes', 'a2000000-0000-0000-0000-000000000003/x.pdf', 'a2000000-0000-0000-0000-000000000003') $$, '42501', null, 'employers cannot upload into the resumes bucket');
select is((select count(*)::int from storage.objects where bucket_id = 'resumes'), 0, 'employers cannot list resume files');
reset role;

set local role service_role;
select lives_ok($$ update public.seeker_profiles set ai_resume_score = 72, ai_resume_grade = 'B' where id = 'a2000000-0000-0000-0000-000000000001' $$, 'the server (service role) can write resume scores');
select lives_ok($$ update public.assessments set score = 80, ai_feedback = 'Solid', completed_at = now() where seeker_id = 'a2000000-0000-0000-0000-000000000001' and type = 'problem_solving' $$, 'the server (service role) can score an assessment');
reset role;

select * from finish();
rollback;
