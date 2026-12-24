-- Backend step 3: resumes, score history, primary sync, redacted file for employers.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a3000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'casey.three@test.dev', '{"role":"seeker","full_name":"Casey Three"}', now(), now()),
  ('a3000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'drew.three@test.dev', '{"role":"seeker","full_name":"Drew Three"}', now(), now()),
  ('a3000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@three.test', '{"role":"client","full_name":"Three HR","company_name":"Three Co"}', now(), now()),
  ('a3000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@other.test', '{"role":"client","full_name":"Other HR","company_name":"Other Co"}', now(), now()),
  ('a3000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff3@agosto.test', '{"full_name":"Staff Three"}', now(), now());
update public.profiles set role = 'staff' where id = 'a3000000-0000-0000-0000-000000000005';
update public.seeker_profiles set linkedin_url = 'https://www.linkedin.com/in/casey-three-123' where id = 'a3000000-0000-0000-0000-000000000001';

-- Seeker 1 builds two resumes
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000001","role":"authenticated"}';

select lives_ok($$ insert into public.resumes (id, seeker_id, title, content) values
  ('a3000000-0000-0000-0000-0000000000e1', 'a3000000-0000-0000-0000-000000000001', 'Operations',
   '{"summary":"Operations lead","experience":[{"title":"Ops Lead","bullets":["Cut costs 12%","Led 8 people"]}],"skills":["SQL","Excel"]}') $$,
  'seeker can create a resume');
select ok((select is_primary from public.resumes where id = 'a3000000-0000-0000-0000-0000000000e1'), 'the first resume becomes primary');
select ok((select resume_text from public.resumes where id = 'a3000000-0000-0000-0000-0000000000e1') ~ 'Cut costs 12%', 'resume text is derived from the structured content');
select lives_ok($$ insert into public.resumes (id, seeker_id, title, content) values
  ('a3000000-0000-0000-0000-0000000000e2', 'a3000000-0000-0000-0000-000000000001', 'Analyst', '{"summary":"Analyst"}') $$,
  'seeker can keep a second version');
select ok(not (select is_primary from public.resumes where id = 'a3000000-0000-0000-0000-0000000000e2'), 'a second resume is not primary');

select throws_ok($$ insert into public.resumes (seeker_id, title, ai_score) values ('a3000000-0000-0000-0000-000000000001', 'Cheat', 100) $$, '42501', null, 'seeker cannot create a resume with a score');
select throws_ok($$ update public.resumes set ai_score = 100 where id = 'a3000000-0000-0000-0000-0000000000e1' $$, '42501', null, 'seeker cannot set a resume score');
select throws_ok($$ update public.resumes set ai_feedback = '{}' where id = 'a3000000-0000-0000-0000-0000000000e1' $$, '42501', null, 'seeker cannot write AI feedback');
select throws_ok($$ update public.resumes set resume_text = 'x' where id = 'a3000000-0000-0000-0000-0000000000e1' $$, '42501', null, 'seeker cannot write the extracted text');
select throws_ok($$ update public.resumes set file_path = 'a3000000-0000-0000-0000-000000000002/x.pdf' where id = 'a3000000-0000-0000-0000-0000000000e1' $$, '42501', null, 'seeker cannot point a resume at another file');
select throws_ok($$ update public.resumes set is_primary = true where id = 'a3000000-0000-0000-0000-0000000000e2' $$, '42501', null, 'primary is switched only through api.set_primary_resume');
select throws_ok($$ update public.seeker_profiles set resume_text = 'x' where id = 'a3000000-0000-0000-0000-000000000001' $$, '42501', null, 'seeker cannot write seeker_profiles.resume_text directly');
select lives_ok($$ update public.resumes set content = '{"summary":"Senior analyst"}' where id = 'a3000000-0000-0000-0000-0000000000e2' $$, 'seeker can edit content');
select lives_ok($$ select api.set_primary_resume('a3000000-0000-0000-0000-0000000000e2') $$, 'seeker can switch the primary resume');
select is((select count(*)::int from public.resumes where seeker_id = 'a3000000-0000-0000-0000-000000000001' and is_primary), 1, 'exactly one primary resume');
select is((select resume_text from public.seeker_profiles where id = 'a3000000-0000-0000-0000-000000000001'), 'Senior analyst', 'seeker_profiles mirrors the primary resume text');
reset role;

-- The server scores a resume
set local role service_role;
select lives_ok($$ update public.resumes set ai_score = 64, ai_grade = 'C', ai_feedback = '{"tips":["Add numbers"]}', scored_at = now() where id = 'a3000000-0000-0000-0000-0000000000e2' $$, 'server writes a score');
select lives_ok($$ update public.resumes set ai_score = 78, ai_grade = 'B', scored_at = now() + interval '1 minute' where id = 'a3000000-0000-0000-0000-0000000000e2' $$, 'server rescores');
reset role;
select is((select count(*)::int from public.resume_scores where resume_id = 'a3000000-0000-0000-0000-0000000000e2'), 2, 'every score is kept in resume_scores');
select is((select ai_resume_score from public.seeker_profiles where id = 'a3000000-0000-0000-0000-000000000001'), 78, 'seeker_profiles shows the primary resume score');

-- Another seeker sees nothing and cannot tailor to someone else's match
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.resumes where seeker_id = 'a3000000-0000-0000-0000-000000000001'), 0, 'seeker cannot see another seeker''s resumes');
select is((select count(*)::int from public.resume_scores where seeker_id = 'a3000000-0000-0000-0000-000000000001'), 0, 'seeker cannot see another seeker''s scores');
select throws_ok($$ select api.set_primary_resume('a3000000-0000-0000-0000-0000000000e1') $$, '42501', null, 'seeker cannot switch another seeker''s primary resume');
select lives_ok($$ delete from public.resumes where id = 'a3000000-0000-0000-0000-0000000000e1' $$, 'delete of another seeker''s resume is a no-op');
reset role;
select is((select count(*)::int from public.resumes where id = 'a3000000-0000-0000-0000-0000000000e1'), 1, 'the other seeker''s resume still exists');

-- Employers see no resumes
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.resumes), 0, 'employer cannot read resumes');
select is((select count(*)::int from public.resume_scores), 0, 'employer cannot read resume scores');
select throws_ok($$ insert into public.resumes (seeker_id, title) values ('a3000000-0000-0000-0000-000000000003', 'x') $$, '42501', null, 'employer cannot create a resume');
reset role;

-- Deleting the primary promotes the next version
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ delete from public.resumes where id = 'a3000000-0000-0000-0000-0000000000e2' $$, 'seeker can delete a resume');
select ok((select is_primary from public.resumes where id = 'a3000000-0000-0000-0000-0000000000e1'), 'the remaining resume becomes primary');
select ok((select resume_text from public.seeker_profiles where id = 'a3000000-0000-0000-0000-000000000001') ~ 'Operations lead', 'seeker_profiles follows the new primary');
reset role;

-- Staff: redacted copy end to end
insert into public.job_orders (id, client_id, title, job_type) values
  ('a3000000-0000-0000-0000-0000000000a1', 'a3000000-0000-0000-0000-000000000003', 'Three Ops', 'Full-time');
insert into public.applications (id, seeker_id, job_order_id, job_title, company) values
  ('a3000000-0000-0000-0000-0000000000c1', 'a3000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-0000000000a1', 'Three Ops', 'Three Co');
insert into storage.objects (bucket_id, name, owner) values
  ('resumes-redacted', 'a3000000-0000-0000-0000-000000000001/redacted.pdf', 'a3000000-0000-0000-0000-000000000005');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000005","role":"authenticated"}';
select ok((select count(*) from public.resumes where seeker_id = 'a3000000-0000-0000-0000-000000000001') = 1, 'staff can read seeker resumes');
select throws_ok($$ select api.staff_set_redacted_resume('a3000000-0000-0000-0000-000000000001', 'See linkedin.com/in/casey-three-123') $$, '22023', null, 'redacted text containing the LinkedIn is refused');
select throws_ok($$ select api.staff_set_redacted_resume('a3000000-0000-0000-0000-000000000001', 'Ops lead', 'a3000000-0000-0000-0000-000000000001/missing.pdf') $$, '22023', null, 'redacted file must exist in resumes-redacted');
select throws_ok($$ select api.staff_set_redacted_resume('a3000000-0000-0000-0000-000000000001', 'Ops lead', 'a3000000-0000-0000-0000-000000000002/redacted.pdf') $$, '22023', null, 'redacted file must sit in the candidate''s folder');
select lives_ok($$ select api.staff_set_redacted_resume('a3000000-0000-0000-0000-000000000001', 'Operations lead, 8 years, SQL and Excel.', 'a3000000-0000-0000-0000-000000000001/redacted.pdf') $$, 'staff can save redacted text and file');
select lives_ok($$ select api.staff_submit_candidate('a3000000-0000-0000-0000-0000000000c1', 'Strong ops') $$, 'staff submits the candidate');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is(api.employer_redacted_resume_path((select review_id from api.employer_review_queue() where job_title = 'Three Ops')),
          'a3000000-0000-0000-0000-000000000001/redacted.pdf', 'employer gets the redacted file path for their own review');
select ok((select redacted_resume_text from api.employer_review_queue() where job_title = 'Three Ops') !~* 'casey|three@|linkedin', 'employer queue shows the redacted text only');
select is((select count(*)::int from storage.objects where bucket_id in ('resumes', 'resumes-redacted')), 0, 'employer cannot list resume files directly');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000004","role":"authenticated"}';
select is(api.employer_redacted_resume_path((select id from public.candidate_reviews where job_order_id = 'a3000000-0000-0000-0000-0000000000a1')),
          null, 'another employer gets nothing');
reset role;

select ok(
  (select pg_get_function_result('api.employer_redacted_resume_path(uuid)'::regprocedure)) = 'text',
  'the employer function returns only a storage path');

select * from finish();
rollback;
