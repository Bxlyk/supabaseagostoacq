-- Backend step 6: assessments are started, answered and submitted through api.*; scores come from the server.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a6000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.six@test.dev', '{"role":"seeker","full_name":"Jo Six"}', now(), now()),
  ('a6000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kai.six@test.dev', '{"role":"seeker","full_name":"Kai Six"}', now(), now()),
  ('a6000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@six.test', '{"role":"client","full_name":"Six HR","company_name":"Six Co"}', now(), now()),
  ('a6000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff6@agosto.test', '{"full_name":"Staff Six"}', now(), now());
update public.profiles set role = 'staff' where id = 'a6000000-0000-0000-0000-000000000005';

create temp table t6 (k text primary key, v text);
grant all on t6 to authenticated, service_role;

select ok(not has_table_privilege('authenticated', 'private.assessment_questions', 'select'), 'the question bank is not readable from the API');
select is((select count(*)::int from private.assessment_questions where type = 'skills' and is_active), 5, 'starter skills questions exist');

-- Jo starts the skills assessment
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ insert into public.assessments (seeker_id, type) values ('a6000000-0000-0000-0000-000000000001', 'skills') $$, '42501', null, 'no direct inserts');
select throws_ok($$ select api.start_assessment('cooking') $$, '22023', null, 'unknown assessment types are refused');
insert into t6 values ('a', api.start_assessment('skills')::text);
select is(api.start_assessment('skills')::text, (select v from t6 where k = 'a'), 'starting again resumes the open attempt');
select is((select count(*)::int from api.assessment_questions((select v::uuid from t6 where k = 'a'))), 5, 'Jo sees her five questions');
select ok((select bool_and(answer is null) from api.assessment_questions((select v::uuid from t6 where k = 'a'))), 'no answers yet');
select throws_ok($$ update public.assessments set score = 100 where seeker_id = 'a6000000-0000-0000-0000-000000000001' $$, '42501', null, 'no direct score writes');

-- Save answers: all multiple choice correct except question 2; open answer written
select throws_ok(format($$ select api.save_assessment_responses(%L, '{"00000000-0000-0000-0000-000000000000": 1}') $$, (select v from t6 where k = 'a')), '22023', null, 'unknown questions are refused');
select throws_ok(format($$ select api.save_assessment_responses(%L, jsonb_build_object(%L, 9)) $$, (select v from t6 where k = 'a'),
  (select question_id::text from api.assessment_questions((select v::uuid from t6 where k = 'a')) where sort_order = 1)), '22023', null, 'out-of-range choices are refused');
select throws_ok(format($$ select api.save_assessment_responses(%L, jsonb_build_object(%L, 'text')) $$, (select v from t6 where k = 'a'),
  (select question_id::text from api.assessment_questions((select v::uuid from t6 where k = 'a')) where sort_order = 1)), '22023', null, 'text answers to multiple choice are refused');
select lives_ok(format($$ select api.save_assessment_responses(%L, %L::jsonb) $$, (select v from t6 where k = 'a'),
  (select jsonb_object_agg(question_id::text, case sort_order when 1 then '1'::jsonb when 2 then '0'::jsonb when 3 then '1'::jsonb when 4 then '1'::jsonb end)
     from api.assessment_questions((select v::uuid from t6 where k = 'a')) where kind = 'multiple_choice')), 'Jo saves her choices');
select lives_ok(format($$ select api.save_assessment_responses(%L, jsonb_build_object(%L, 'I rebuilt our WMS pick paths and cut walking time 20 percent.')) $$, (select v from t6 where k = 'a'),
  (select question_id::text from api.assessment_questions((select v::uuid from t6 where k = 'a')) where kind = 'open')), 'Jo saves her written answer');
select is((select count(*)::int from api.assessment_questions((select v::uuid from t6 where k = 'a')) where answer is not null), 5, 'all answers are saved');
reset role;

-- Kai and the employer cannot see or touch Jo's attempt
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from api.assessment_questions((select v::uuid from t6 where k = 'a'))), 0, 'Kai cannot see Jo''s questions');
select throws_ok(format($$ select api.save_assessment_responses(%L, '{}') $$, (select v from t6 where k = 'a')), '42501', null, 'Kai cannot answer for Jo');
select throws_ok(format($$ select api.submit_assessment(%L) $$, (select v from t6 where k = 'a')), '42501', null, 'Kai cannot submit Jo''s attempt');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$ select api.start_assessment('skills') $$, '42501', null, 'employers cannot take assessments');
select is((select count(*)::int from public.assessments), 0, 'employers cannot read assessments');
select throws_ok($$ select * from api.staff_assessment_questions() $$, '42501', null, 'employers cannot read the answer key');
reset role;

-- Jo submits: multiple choice is scored, the open answer waits for the server
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(api.submit_assessment((select v::uuid from t6 where k = 'a')), 'submitted', 'submit returns submitted while an open answer is graded');
select is((select points || '/' || max_points || '/' || status from public.assessments where id = (select v::uuid from t6 where k = 'a')), '3/7/submitted', 'three of four choices right; 7 points possible');
select ok((select score is null from public.assessments where id = (select v::uuid from t6 where k = 'a')), 'no score until the open answer is graded');
select throws_ok(format($$ select api.save_assessment_responses(%L, '{}') $$, (select v from t6 where k = 'a')), '22023', null, 'answers are frozen after submit');
select throws_ok($$ select api.start_assessment('skills') $$, '22023', null, 'retakes wait 7 days');
select throws_ok(format($$ select * from api.server_assessment_open_answers(%L) $$, (select v from t6 where k = 'a')), '42501', null, 'seekers cannot read the grader input');
select throws_ok(format($$ select api.server_record_assessment_grades(%L, '{}', 'x') $$, (select v from t6 where k = 'a')), '42501', null, 'seekers cannot record grades');
reset role;

-- The server grades the open answer
set local role service_role;
select is((select count(*)::int from api.server_assessment_open_answers((select v::uuid from t6 where k = 'a'))), 1, 'the grader gets the one open answer');
select throws_ok(format($$ select api.server_record_assessment_grades(%L, '{}', 'x') $$, (select v from t6 where k = 'a')), '22023', null, 'every open answer needs a grade');
select is(api.server_record_assessment_grades((select v::uuid from t6 where k = 'a'),
  (select jsonb_object_agg(question_id::text, jsonb_build_object('points', 99, 'feedback', 'Specific and measurable.')) from api.server_assessment_open_answers((select v::uuid from t6 where k = 'a'))),
  'Strong practical knowledge.'), 86, 'final score: (3 + 3 capped) / 7 = 86');
reset role;
select is((select status from public.assessments where id = (select v::uuid from t6 where k = 'a')), 'scored', 'the attempt is scored');
select is((select count(*)::int from public.notifications where user_id = 'a6000000-0000-0000-0000-000000000001' and title = 'Assessment scored'), 1, 'Jo is told her score');

-- Jo's results never include the answer key
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000001","role":"authenticated"}';
select ok((select question_results::text not like '%correct%' from public.assessments where id = (select v::uuid from t6 where k = 'a')), 'results carry points and feedback, not answers');
select is((select score from public.assessments where id = (select v::uuid from t6 where k = 'a')), 86, 'Jo sees her score');
reset role;

-- A multiple-choice-only attempt is scored at submit
insert into private.assessment_questions (id, type, position, kind, prompt, choices, correct_choice) values
  ('a6000000-0000-0000-0000-0000000000e1', 'critical_thinking', 0, 'multiple_choice', 'Only question for this test?', array['no', 'yes'], 1);
update private.assessment_questions set is_active = false where type = 'critical_thinking' and id <> 'a6000000-0000-0000-0000-0000000000e1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000002","role":"authenticated"}';
insert into t6 values ('b', api.start_assessment('critical_thinking')::text);
select lives_ok(format($$ select api.save_assessment_responses(%L, '{"a6000000-0000-0000-0000-0000000000e1": 1}') $$, (select v from t6 where k = 'b')), 'Kai answers');
select is(api.submit_assessment((select v::uuid from t6 where k = 'b')), 'scored', 'scored right away');
select is((select score from public.assessments where id = (select v::uuid from t6 where k = 'b')), 100, 'Kai scores 100');
reset role;

-- Staff: bank and detail
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000005","role":"authenticated"}';
select ok((select count(*) from api.staff_assessment_questions('skills')) >= 5, 'staff see the bank with answer keys');
select is((select count(*)::int from api.staff_assessment_detail((select v::uuid from t6 where k = 'a')) where correct_choice is not null), 4, 'staff see the correct answers on Jo''s attempt');
select lives_ok($$ select api.staff_save_assessment_question(p_type => 'skills', p_position => 6, p_kind => 'multiple_choice', p_prompt => 'Which is a safe lifting practice?', p_choices => array['Bend at the waist', 'Lift with your legs'], p_points => 1, p_is_active => true, p_correct_choice => 1) $$, 'staff add a question');
select throws_ok($$ select api.staff_save_assessment_question(p_type => 'skills', p_position => 7, p_kind => 'multiple_choice', p_prompt => 'Broken question here', p_choices => array['Only one'], p_points => 1, p_is_active => true, p_correct_choice => 0) $$, '23514', null, 'questions need at least two choices');
select is((select count(*)::int from public.assessments where seeker_id in ('a6000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000002')), 2, 'staff can read attempts');
reset role;

select * from finish();
rollback;
