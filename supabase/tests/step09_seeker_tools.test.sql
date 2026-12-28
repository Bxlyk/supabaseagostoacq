-- Backend step 9: search plan, cover letters, networking, mock interviews, resume shares, learning hub.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a9000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.nine@test.dev', '{"role":"seeker","full_name":"Jo Nine"}', now(), now()),
  ('a9000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kai.nine@test.dev', '{"role":"seeker","full_name":"Kai Nine"}', now(), now()),
  ('a9000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@nine.test', '{"role":"client","full_name":"Nine HR","company_name":"Nine Co"}', now(), now()),
  ('a9000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff9@agosto.test', '{"full_name":"Staff Nine"}', now(), now());
update public.profiles set role = 'staff' where id = 'a9000000-0000-0000-0000-000000000005';
update public.seeker_profiles set desired_title = 'Data Analyst' where id = 'a9000000-0000-0000-0000-000000000001';

insert into public.job_matches (id, seeker_id, external_id, job_title, company, source, match_percentage) values
  ('a9000000-0000-0000-0000-0000000000b1', 'a9000000-0000-0000-0000-000000000001', 'ext-9-1', 'Nine Analyst', 'Out Co', 'external', 70),
  ('a9000000-0000-0000-0000-0000000000b2', 'a9000000-0000-0000-0000-000000000002', 'ext-9-2', 'Kai Analyst', 'Out Co', 'external', 70);

create temp table t9 (k text primary key, v text);
grant all on t9 to authenticated, service_role;

-- Search plan
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select api.ensure_my_search_plan() $$, 'Jo gets a search plan');
select lives_ok($$ select api.ensure_my_search_plan() $$, 'calling it again is harmless');
select is((select stage || '/' || target_title || '/' || jsonb_array_length(checklist) from public.search_plans), 'target/Data Analyst/6', 'plan starts at target with the profile title and six steps');
select throws_ok($$ insert into public.search_plans (seeker_id) values ('a9000000-0000-0000-0000-000000000002') $$, '42501', null, 'Jo cannot create Kai''s plan');
select throws_ok($$ update public.search_plans set stage = 'nonsense' $$, '23514', null, 'unknown stages are refused');
select throws_ok($$ update public.search_plans set stage_changed_at = now() - interval '1 year' $$, '42501', null, 'stage time is server-stamped');
insert into public.resumes (seeker_id, title) values ('a9000000-0000-0000-0000-000000000001', 'Nine resume');
select is((select stage from public.search_plans), 'resume', 'a first resume moves the plan to resume');
insert into public.applications (seeker_id, job_title, company, status) values ('a9000000-0000-0000-0000-000000000001', 'Somewhere', 'Else', 'interview');
select is((select stage from public.search_plans), 'interview', 'an interview moves the plan to interview');
insert into public.applications (seeker_id, job_title, company, status) values ('a9000000-0000-0000-0000-000000000001', 'Again', 'Else', 'applied');
select is((select stage from public.search_plans), 'interview', 'the plan never moves backwards on its own');
select is((select stage || '/' || applications || '/' || active_applications from api.my_search_progress()), 'interview/2/2', 'progress reports stage and application counts');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$ select api.ensure_my_search_plan() $$, '42501', null, 'employers have no search plan');
select is((select count(*)::int from public.search_plans), 0, 'employers cannot read search plans');
select is((select count(*)::int from api.my_search_progress()), 0, 'employers get no progress');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000005","role":"authenticated"}';
select is((select count(*)::int from public.search_plans where seeker_id = 'a9000000-0000-0000-0000-000000000001'), 1, 'staff can read plans');
reset role;

-- Cover letters
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ insert into public.cover_letters (seeker_id, title, job_match_id, body, source) values ('a9000000-0000-0000-0000-000000000001', 'For Nine Analyst', 'a9000000-0000-0000-0000-0000000000b1', 'Dear team', 'ai') $$, 'Jo saves a cover letter for her match');
select throws_ok($$ insert into public.cover_letters (seeker_id, title, job_match_id) values ('a9000000-0000-0000-0000-000000000001', 'Sneaky', 'a9000000-0000-0000-0000-0000000000b2') $$, '42501', null, 'cannot link to Kai''s match');
select throws_ok($$ update public.cover_letters set job_match_id = 'a9000000-0000-0000-0000-0000000000b2' $$, '42501', null, 'cannot re-link to Kai''s match');
select throws_ok($$ update public.cover_letters set seeker_id = 'a9000000-0000-0000-0000-000000000002' $$, '42501', null, 'cannot hand a letter to someone else');
select throws_ok($$ update public.cover_letters set tone = 'shouty' $$, '23514', null, 'unknown tones are refused');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.cover_letters), 0, 'Kai cannot read Jo''s letters');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.cover_letters), 0, 'employers cannot read cover letters');
select throws_ok($$ insert into public.cover_letters (seeker_id, title) values ('a9000000-0000-0000-0000-000000000003', 'x') $$, '42501', null, 'employers cannot write cover letters');
reset role;

-- Networking and outreach
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ insert into public.networking_contacts (id, seeker_id, full_name, company, relationship) values ('a9000000-0000-0000-0000-0000000000c1', 'a9000000-0000-0000-0000-000000000001', 'Pat Contact', 'Big Co', 'alumni') $$, 'Jo adds a contact');
select throws_ok($$ insert into public.networking_contacts (seeker_id, full_name, email) values ('a9000000-0000-0000-0000-000000000001', 'Bad', 'not-an-email') $$, '23514', null, 'bad emails are refused');
select throws_ok($$ insert into public.networking_contacts (seeker_id, full_name, linkedin_url) values ('a9000000-0000-0000-0000-000000000001', 'Bad', 'javascript:alert(1)') $$, '23514', null, 'only http links are allowed');
select lives_ok($$ insert into public.outreach_messages (id, seeker_id, contact_id, goal, channel, body) values ('a9000000-0000-0000-0000-0000000000d1', 'a9000000-0000-0000-0000-000000000001', 'a9000000-0000-0000-0000-0000000000c1', 'referral', 'linkedin', 'Hi Pat') $$, 'Jo drafts an outreach message');
select is((select sent_at from public.outreach_messages), null, 'drafts have no sent time');
select lives_ok($$ update public.outreach_messages set status = 'sent' $$, 'Jo marks it sent');
select ok((select sent_at is not null from public.outreach_messages), 'sent time is stamped');
select is((select status || '/' || (last_contacted_at is not null) || '/' || (next_follow_up_at is not null) from public.networking_contacts where id = 'a9000000-0000-0000-0000-0000000000c1'), 'contacted/true/true', 'the contact moves to contacted with a follow-up date');
select is((select outreach_sent || '/' || contacts from api.my_search_progress()), '1/1', 'progress counts outreach');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$ insert into public.outreach_messages (seeker_id, contact_id, goal, channel, body) values ('a9000000-0000-0000-0000-000000000002', 'a9000000-0000-0000-0000-0000000000c1', 'referral', 'email', 'Hi') $$, '42501', null, 'Kai cannot message Jo''s contact');
select is((select count(*)::int from public.networking_contacts), 0, 'Kai cannot read Jo''s contacts');
reset role;

-- Mock interviews
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ insert into public.interview_sessions (id, seeker_id, role_title, job_match_id) values ('a9000000-0000-0000-0000-0000000000e1', 'a9000000-0000-0000-0000-000000000001', 'Data Analyst', 'a9000000-0000-0000-0000-0000000000b1') $$, 'Jo starts a practice session');
select throws_ok($$ insert into public.interview_sessions (seeker_id, role_title, job_match_id) values ('a9000000-0000-0000-0000-000000000001', 'Data Analyst', 'a9000000-0000-0000-0000-0000000000b2') $$, '42501', null, 'cannot practice against Kai''s match');
select throws_ok($$ update public.interview_sessions set overall_score = 100 $$, '42501', null, 'seekers cannot set the session score');
select throws_ok($$ insert into public.interview_session_answers (session_id, seeker_id, position, question) values ('a9000000-0000-0000-0000-0000000000e1', 'a9000000-0000-0000-0000-000000000001', 1, 'Fake question?') $$, '42501', null, 'questions come from the server');
reset role;

set local role service_role;
insert into public.interview_session_answers (session_id, seeker_id, position, question) values
  ('a9000000-0000-0000-0000-0000000000e1', 'a9000000-0000-0000-0000-000000000002', 1, 'Tell me about yourself.'),
  ('a9000000-0000-0000-0000-0000000000e1', 'a9000000-0000-0000-0000-000000000002', 2, 'Describe a hard problem.');
reset role;
select is((select count(*)::int from public.interview_session_answers where seeker_id = 'a9000000-0000-0000-0000-000000000001'), 2, 'answer rows always belong to the session owner');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ update public.interview_session_answers set answer = 'I analyze data.' where position = 1 $$, 'Jo answers a question');
select ok((select answered_at is not null from public.interview_session_answers where position = 1), 'answer time is stamped');
select throws_ok($$ update public.interview_session_answers set score = 100 $$, '42501', null, 'seekers cannot grade answers');
select throws_ok($$ update public.interview_session_answers set feedback = '{}'::jsonb $$, '42501', null, 'seekers cannot write feedback');
reset role;

set local role service_role;
update public.interview_session_answers set score = 80, feedback = '{"tip":"Add a number"}', graded_at = now() where position = 1;
update public.interview_sessions set status = 'completed', completed_at = now(), overall_score = 80 where id = 'a9000000-0000-0000-0000-0000000000e1';
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ update public.interview_session_answers set answer = 'Changed' where position = 1 $$, '22023', null, 'graded answers are locked');
select throws_ok($$ update public.interview_session_answers set answer = 'Late' where position = 2 $$, '22023', null, 'finished sessions are locked');
select is((select mock_interviews_completed from api.my_search_progress()), 1, 'progress counts completed practice');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.interview_sessions) + (select count(*)::int from public.interview_session_answers), 0, 'employers cannot read practice sessions');
reset role;

-- Resume shares
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok(format($$ insert into public.resume_shares (id, resume_id, seeker_id) values ('a9000000-0000-0000-0000-0000000000f1', %L, 'a9000000-0000-0000-0000-000000000001') $$,
  (select id from public.resumes where title = 'Nine resume')), 'Jo shares her resume');
select ok((select char_length(token) = 48 and expires_at > now() from public.resume_shares), 'share links get a long random token and an expiry');
select throws_ok($$ update public.resume_shares set token = 'guessable' $$, '42501', null, 'tokens cannot be chosen');
select throws_ok($$ update public.resume_shares set view_count = 999 $$, '42501', null, 'view counts are server-only');
select throws_ok($$ update public.resume_shares set expires_at = now() + interval '1 year' $$, '42501', null, 'links cannot last more than 180 days');
select throws_ok($$ insert into public.resume_share_comments (share_id, seeker_id, author_name, body) values ('a9000000-0000-0000-0000-0000000000f1', 'a9000000-0000-0000-0000-000000000001', 'Me', 'Fake praise') $$, '42501', null, 'seekers cannot write comments on their own shares');
select throws_ok($$ select * from api.server_open_resume_share('x') $$, '42501', null, 'signed-in users cannot open share links through the API');
insert into t9 values ('token', (select token from public.resume_shares));
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok(format($$ insert into public.resume_shares (resume_id, seeker_id) values (%L, 'a9000000-0000-0000-0000-000000000002') $$,
  (select id from public.resumes where title = 'Nine resume')), '42501', null, 'Kai cannot share Jo''s resume');
select is((select count(*)::int from public.resume_shares), 0, 'Kai cannot see Jo''s share links');
reset role;

set local role service_role;
select is((select title || '/' || owner_first_name || '/' || allow_comments from api.server_open_resume_share((select v from t9 where k = 'token'))), 'Nine resume/Jo/true', 'the server opens a share by token with first name only');
select is((select count(*)::int from api.server_open_resume_share('not-a-token')), 0, 'unknown tokens open nothing');
select lives_ok($$ select api.server_add_resume_share_comment((select v from t9 where k = 'token'), 'Mentor', 'Lead with numbers.') $$, 'a reviewer leaves a comment');
reset role;
select is((select view_count from public.resume_shares where id = 'a9000000-0000-0000-0000-0000000000f1'), 1, 'opening counts a view');
select is((select count(*)::int from public.notifications where user_id = 'a9000000-0000-0000-0000-000000000001' and title = 'New resume comment'), 1, 'Jo is told about the comment');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select author_name || ': ' || body from public.resume_share_comments), 'Mentor: Lead with numbers.', 'Jo reads the comment');
select lives_ok($$ update public.resume_share_comments set is_resolved = true $$, 'Jo resolves it');
select throws_ok($$ update public.resume_share_comments set body = 'Edited' $$, '42501', null, 'Jo cannot edit a reviewer''s words');
select lives_ok($$ update public.resume_shares set allow_comments = false $$, 'Jo turns comments off');
reset role;

set local role service_role;
select throws_ok($$ select api.server_add_resume_share_comment((select v from t9 where k = 'token'), 'Mentor', 'More') $$, '22023', null, 'comments respect the switch');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ update public.resume_shares set revoked_at = now() $$, 'Jo revokes the link');
reset role;
set local role service_role;
select is((select count(*)::int from api.server_open_resume_share((select v from t9 where k = 'token'))), 0, 'revoked links open nothing');
reset role;

-- Learning hub
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ insert into public.learning_content (id, slug, kind, title, audience, is_published) values
  ('a9000000-0000-0000-0000-0000000000a1', 'nine-resume-basics', 'lesson', 'Resume basics', 'seeker', true),
  ('a9000000-0000-0000-0000-0000000000a2', 'nine-draft', 'guide', 'Draft guide', 'seeker', false),
  ('a9000000-0000-0000-0000-0000000000a3', 'nine-hiring', 'guide', 'Hiring guide', 'client', true) $$, 'staff publish learning content');
select ok((select published_at is not null and created_by = 'a9000000-0000-0000-0000-000000000005' from public.learning_content where slug = 'nine-resume-basics'), 'publish time and author are stamped');
select throws_ok($$ insert into public.learning_content (slug, kind, title) values ('Bad Slug', 'lesson', 'Bad') $$, '23514', null, 'slugs must be url-safe');
delete from public.learning_content where slug = 'nine-draft';
select is((select count(*)::int from public.learning_content where slug = 'nine-draft'), 1, 'only admins delete content');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select string_agg(slug, ',' order by slug) from public.learning_content where slug like 'nine-%'), 'nine-resume-basics', 'seekers see published seeker content only');
select throws_ok($$ insert into public.learning_content (slug, kind, title) values ('nine-seeker', 'lesson', 'Mine') $$, '42501', null, 'seekers cannot publish');
select lives_ok($$ insert into public.learning_progress (user_id, content_id, completed_at) values ('a9000000-0000-0000-0000-000000000001', 'a9000000-0000-0000-0000-0000000000a1', now()) $$, 'Jo completes a lesson');
select throws_ok($$ insert into public.learning_progress (user_id, content_id) values ('a9000000-0000-0000-0000-000000000001', 'a9000000-0000-0000-0000-0000000000a2') $$, '42501', null, 'cannot track unpublished content');
select throws_ok($$ insert into public.learning_progress (user_id, content_id) values ('a9000000-0000-0000-0000-000000000002', 'a9000000-0000-0000-0000-0000000000a1') $$, '42501', null, 'cannot track progress for someone else');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select string_agg(slug, ',' order by slug) from public.learning_content where slug like 'nine-%'), 'nine-hiring', 'employers see employer content only');
reset role;

select * from finish();
rollback;
