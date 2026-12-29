-- Phase 1 security and behavior tests (pgTAP).
-- Run locally: `supabase test db` (needs Docker). Everything rolls back.
--
-- Proves the brief's definition of done for Phase 1:
--   * one user cannot see or change another user's data
--   * nobody can promote themselves to admin
--   * an employer can never retrieve a candidate's name or contact details
--   * Mark as hired updates every linked record in one step

begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- ---------------------------------------------------------------------------
-- Fixtures (as the table owner)
--   1111 Sam Seeker (seeker)      2222 Riley Seeker (seeker)
--   3333 Acme Staffing (client)   4444 Globex (client)
--   5555 staff                    6666 Bria (admin)
--   7777 asks for role 'admin' at sign-up -> must become seeker
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sam.seeker@test.dev',   '{"role":"seeker","full_name":"Sam Seeker"}', now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'riley.seeker@test.dev', '{"role":"seeker","full_name":"Riley Seeker"}', now(), now()),
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@acme.test',         '{"role":"client","full_name":"Alex Acme","company_name":"Acme Staffing"}', now(), now()),
  ('44444444-4444-4444-4444-444444444444', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@globex.test',       '{"role":"client","full_name":"Gina Globex","company_name":"Globex"}', now(), now()),
  ('55555555-5555-5555-5555-555555555555', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff@agosto.test',     '{"full_name":"Stacy Staff"}', now(), now()),
  ('66666666-6666-6666-6666-666666666666', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bria@agosto.test',      '{"full_name":"Bria Agosto"}', now(), now()),
  ('77777777-7777-7777-7777-777777777777', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sneaky@test.dev',       '{"role":"admin","full_name":"Sneaky"}', now(), now());

update public.profiles set role = 'staff' where id = '55555555-5555-5555-5555-555555555555';
update public.profiles set role = 'admin' where id = '66666666-6666-6666-6666-666666666666';
update public.profiles set phone = '(555) 010-1111' where id = '11111111-1111-1111-1111-111111111111';

insert into public.job_orders (id, client_id, title, job_type, pay_min, pay_max, pay_period, openings) values
  ('a0000000-0000-0000-0000-0000000000a1', '33333333-3333-3333-3333-333333333333', 'Operations Analyst', 'Full-time', 60000, 80000, 'year', 1),
  ('a0000000-0000-0000-0000-0000000000a2', '44444444-4444-4444-4444-444444444444', 'Warehouse Lead', 'Temp', 22, 28, 'hour', 2);

insert into public.job_matches (id, seeker_id, job_order_id, job_title, company, match_percentage, qualification_tag, must_have_hits, missing_keywords)
values ('b0000000-0000-0000-0000-0000000000b1', '11111111-1111-1111-1111-111111111111',
        'a0000000-0000-0000-0000-0000000000a1', 'Operations Analyst', 'Acme Staffing', 82, 'Qualified',
        array['SQL', 'Excel'], array['Python']);

insert into public.applications (id, seeker_id, job_order_id, job_match_id, job_title, company, status) values
  ('c0000000-0000-0000-0000-0000000000c1', '11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-0000000000a1', 'b0000000-0000-0000-0000-0000000000b1', 'Operations Analyst', 'Acme Staffing', 'applied'),
  ('c0000000-0000-0000-0000-0000000000c2', '22222222-2222-2222-2222-222222222222', null, null, 'Supply Chain Planner', 'Outside Co', 'applied'),
  ('c0000000-0000-0000-0000-0000000000c3', '22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-0000000000a2', null, 'Warehouse Lead', 'Globex', 'applied');

insert into public.application_staff_notes (application_id, notes)
values ('c0000000-0000-0000-0000-0000000000c1', 'Strong on SQL; reference check pending');

-- Review 1 (Acme x Sam) is pre-created so other employers can be tested against a known id.
insert into public.candidate_reviews (id, job_order_id, seeker_id, client_id, application_id, recruiter_note)
values ('d0000000-0000-0000-0000-0000000000d1', 'a0000000-0000-0000-0000-0000000000a1',
        '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333',
        'c0000000-0000-0000-0000-0000000000c1', 'Strong operations background, hands-on with SQL.');

-- ---------------------------------------------------------------------------
-- Sign-up and schema basics
-- ---------------------------------------------------------------------------
select is((select role from public.profiles where id = '11111111-1111-1111-1111-111111111111'), 'seeker', 'seeker sign-up gets role seeker');
select ok(exists (select 1 from public.seeker_profiles where id = '11111111-1111-1111-1111-111111111111'), 'seeker sign-up creates a seeker_profiles row');
select ok((select candidate_code from public.seeker_profiles where id = '11111111-1111-1111-1111-111111111111') ~ '^C-[0-9]+$', 'seeker gets a candidate code like C-1000');
select is((select role from public.profiles where id = '33333333-3333-3333-3333-333333333333'), 'client', 'employer sign-up gets role client');
select is((select company_name from public.client_profiles where id = '33333333-3333-3333-3333-333333333333'), 'Acme Staffing', 'employer sign-up creates client_profiles with company');
select is((select role from public.profiles where id = '77777777-7777-7777-7777-777777777777'), 'seeker', 'asking for role admin at sign-up is ignored');
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 0, 'RLS is enabled on every public table');
select has_trigger('public', 'seeker_profiles', 'set_updated_at', 'seeker_profiles has an updated_at trigger');
select has_trigger('public', 'client_profiles', 'set_updated_at', 'client_profiles has an updated_at trigger');
select has_trigger('public', 'candidate_reviews', 'set_updated_at', 'candidate_reviews has an updated_at trigger');
select has_trigger('public', 'messages', 'set_updated_at', 'messages has an updated_at trigger');
select is((select count(*)::int from storage.buckets where id in ('resumes', 'resumes-redacted', 'avatars')), 3, 'storage buckets exist');
select throws_ok($$ update public.job_orders set pay_min = 90000, pay_max = 10000
                    where id = 'a0000000-0000-0000-0000-0000000000a1' $$, '23514', null, 'pay_min must not exceed pay_max');
select throws_ok($$ insert into public.candidate_reviews (job_order_id, seeker_id, client_id, application_id)
                    values ('a0000000-0000-0000-0000-0000000000a2', '22222222-2222-2222-2222-222222222222',
                            '33333333-3333-3333-3333-333333333333', 'c0000000-0000-0000-0000-0000000000c3') $$,
                 'P0001', null, 'a review must belong to the employer who owns the job order');

-- ---------------------------------------------------------------------------
-- anon sees nothing
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select count(*) from public.profiles $$, '42501', null, 'anon cannot read profiles');
reset role;

-- ---------------------------------------------------------------------------
-- Seeker 1 (Sam)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok($$ update public.profiles set role = 'admin' where id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'seeker cannot promote themselves to admin');
select throws_ok($$ update public.profiles set email = 'x@x.dev' where id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'seeker cannot change profiles.email');
select lives_ok($$ update public.profiles set full_name = 'Samuel Seeker' where id = '11111111-1111-1111-1111-111111111111' $$, 'seeker can update their own name');
select throws_ok($$ update public.seeker_profiles set candidate_code = 'C-1' where id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'seeker cannot change candidate_code');
select throws_ok($$ update public.seeker_profiles set redacted_resume_text = 'x' where id = '11111111-1111-1111-1111-111111111111' $$, '42501', null, 'seeker cannot write the redacted resume');

select is((select count(*)::int from public.profiles), 1, 'seeker sees only their own profile');
select is((select count(*)::int from public.seeker_profiles where id = '22222222-2222-2222-2222-222222222222'), 0, 'seeker cannot read another seeker profile');
select is((select count(*)::int from public.applications), 1, 'seeker sees only their own applications');
select is((select count(*)::int from public.application_staff_notes), 0, 'seeker cannot read staff notes');
select is((select count(*)::int from public.candidate_reviews), 0, 'seeker cannot read candidate reviews');
select is((select count(*)::int from public.job_orders), 0, 'seeker cannot read job orders directly');
select is((select count(*)::int from api.employer_review_queue()), 0, 'seeker gets nothing from the employer review queue');

select throws_ok($$ update public.applications set status = 'hired' where id = 'c0000000-0000-0000-0000-0000000000c1' $$, '42501', null, 'seeker cannot mark an Agosto application hired');
select throws_ok($$ update public.applications set seeker_id = '22222222-2222-2222-2222-222222222222' where id = 'c0000000-0000-0000-0000-0000000000c1' $$, '42501', null, 'seeker cannot reassign an application');
select lives_ok($$ update public.applications set notes = 'Followed up Monday' where id = 'c0000000-0000-0000-0000-0000000000c1' $$, 'seeker can save their own notes');
select throws_ok($$ insert into public.applications (seeker_id, job_order_id, job_title, company, status)
                    values ('11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-0000000000a2', 'Warehouse Lead', 'Globex', 'applied') $$,
                 '42501', null, 'seeker cannot apply to a job order they have no match for');
select lives_ok($$ insert into public.applications (seeker_id, job_title, company, status)
                   values ('11111111-1111-1111-1111-111111111111', 'Data Analyst', 'Outside Inc', 'applied') $$, 'seeker can track an outside application');
select lives_ok($$ update public.applications set status = 'interview'
                   where seeker_id = '11111111-1111-1111-1111-111111111111' and job_order_id is null $$, 'seeker can move their own outside application');

select throws_ok($$ update public.job_matches set match_percentage = 100 where id = 'b0000000-0000-0000-0000-0000000000b1' $$, '42501', null, 'seeker cannot change a match score');
select lives_ok($$ update public.job_matches set is_favorited = true where id = 'b0000000-0000-0000-0000-0000000000b1' $$, 'seeker can favorite a match');

select throws_ok($$ select api.admin_set_user_role('11111111-1111-1111-1111-111111111111', 'admin') $$, '42501', null, 'seeker cannot call admin_set_user_role');
select throws_ok($$ select api.admin_mark_as_hired('c0000000-0000-0000-0000-0000000000c1', current_date) $$, '42501', null, 'seeker cannot mark as hired');

select lives_ok($$ select api.ensure_my_thread() $$, 'seeker can open a Bria thread');
select lives_ok($$ insert into public.messages (thread_id, sender_id, body)
                   select id, owner_id, 'Hi Bria, can you review my resume?' from public.message_threads
                    where owner_id = '11111111-1111-1111-1111-111111111111' $$, 'seeker can send a message');
select throws_ok($$ update public.messages set body = 'edited' $$, '42501', null, 'messages cannot be edited from the API');
select throws_ok($$ delete from public.messages $$, '42501', null, 'messages cannot be deleted from the API');
reset role;

select is((select count(*)::int from public.notifications where user_id = '66666666-6666-6666-6666-666666666666' and title = 'New message'), 1, 'Bria (admin) is notified of a new seeker message');

-- ---------------------------------------------------------------------------
-- Seeker 2 (Riley) cannot see Sam's data
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.messages), 0, 'seeker cannot read another seeker''s messages');
select is((select count(*)::int from public.message_threads), 0, 'seeker cannot see another seeker''s thread');
select is((select count(*)::int from public.applications where seeker_id = '11111111-1111-1111-1111-111111111111'), 0, 'seeker cannot see another seeker''s applications');
select is((select count(*)::int from public.job_matches), 0, 'seeker cannot see another seeker''s matches');
reset role;

-- ---------------------------------------------------------------------------
-- Staff
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select ok((select count(*) from public.seeker_profiles) >= 3, 'staff can read seeker profiles');
select is((select count(*)::int from public.application_staff_notes where application_id = 'c0000000-0000-0000-0000-0000000000c1'), 1, 'staff can read staff notes');
select ok((select count(*) from public.messages) >= 1, 'staff can read chat messages');
select lives_ok($$ insert into public.messages (thread_id, sender_id, body)
                   select id, '55555555-5555-5555-5555-555555555555', 'Happy to help, sending notes today.'
                     from public.message_threads where owner_id = '11111111-1111-1111-1111-111111111111' $$, 'staff can reply in a thread');
select throws_ok($$ select api.admin_mark_as_hired('c0000000-0000-0000-0000-0000000000c1', current_date) $$, '42501', null, 'staff (non-admin) cannot mark as hired');

select throws_ok($$ select api.staff_set_redacted_resume('11111111-1111-1111-1111-111111111111', 'Samuel Seeker, operations analyst') $$, '22023', null, 'redacted resume containing the name is refused');
select throws_ok($$ select api.staff_set_redacted_resume('11111111-1111-1111-1111-111111111111', 'Reach me at sam.seeker@test.dev') $$, '22023', null, 'redacted resume containing the email is refused');
select throws_ok($$ select api.staff_set_redacted_resume('11111111-1111-1111-1111-111111111111', 'Call 555 010 1111 anytime') $$, '22023', null, 'redacted resume containing the phone is refused');
select lives_ok($$ select api.staff_set_redacted_resume('11111111-1111-1111-1111-111111111111', 'Operations analyst with 5 years in warehouse operations, strong SQL and Excel.') $$, 'staff can set a clean redacted resume');
select lives_ok($$ select api.staff_submit_candidate('c0000000-0000-0000-0000-0000000000c3', 'Reliable lead, ready to start.') $$, 'staff can submit a candidate to an employer');
select lives_ok($$ select api.staff_set_redacted_resume('22222222-2222-2222-2222-222222222222', 'Warehouse team lead, 3 years supervising shifts.') $$, 'staff can set a second redacted resume');
reset role;

select is((select status from public.applications where id = 'c0000000-0000-0000-0000-0000000000c3'), 'reviewing', 'submitting a candidate moves the application to reviewing');
select is((select count(*)::int from public.notifications where user_id = '44444444-4444-4444-4444-444444444444' and title = 'New candidate ready for review'), 1, 'employer is told a candidate is ready');
select ok(not exists (select 1 from public.notifications where user_id = '44444444-4444-4444-4444-444444444444' and (body ~* 'riley|seeker' or title ~* 'riley|seeker')), 'that notification does not name the candidate');
select is((select count(*)::int from public.notifications where user_id = '11111111-1111-1111-1111-111111111111' and title = 'New message from Bria'), 1, 'seeker is notified of a staff reply');

-- ---------------------------------------------------------------------------
-- Employer 2 (Globex): sees only their candidate, never Acme's
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is((select count(*)::int from api.employer_review_queue()), 1, 'Globex sees exactly its own submitted candidate');
select is((select count(*)::int from api.employer_review_queue() where job_title = 'Operations Analyst'), 0, 'Globex does not see Acme''s candidate');
select throws_ok($$ select api.employer_submit_review('d0000000-0000-0000-0000-0000000000d1', 'yes', null) $$, '42501', null, 'an employer cannot review another employer''s candidate');
reset role;

-- ---------------------------------------------------------------------------
-- Employer 1 (Acme): no direct access, anonymous queue, yes/no syncs to the application
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is((select count(*)::int from public.profiles where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')), 0, 'employer cannot read seeker profiles rows');
select is((select count(*)::int from public.seeker_profiles), 0, 'employer cannot read seeker_profiles');
select is((select count(*)::int from public.applications), 0, 'employer cannot read applications');
select is((select count(*)::int from public.candidate_reviews), 0, 'employer cannot read candidate_reviews directly');
select is((select count(*)::int from public.interviews), 0, 'employer cannot read interviews directly');
select is((select count(*)::int from public.placements), 0, 'employer cannot read placements directly');
select is((select count(*)::int from public.job_orders), 1, 'employer sees only their own job orders');

select throws_ok($$ update public.job_orders set status = 'filled' where id = 'a0000000-0000-0000-0000-0000000000a1' $$, '42501', null, 'employer cannot change job order status');
select lives_ok($$ insert into public.job_orders (client_id, title, job_type, status, openings, pay_min, pay_max, pay_period)
                   values ('33333333-3333-3333-3333-333333333333', 'Forced Status Test', 'Contract', 'filled', 1, 20, 30, 'hour') $$, 'employer can create a job order');
select is((select status from public.job_orders where title = 'Forced Status Test'), 'received', 'new employer job orders always start as received');
select throws_ok($$ insert into public.candidate_reviews (job_order_id, seeker_id, client_id, application_id)
                    values ('a0000000-0000-0000-0000-0000000000a1', '11111111-1111-1111-1111-111111111111',
                            '33333333-3333-3333-3333-333333333333', 'c0000000-0000-0000-0000-0000000000c1') $$,
                 '42501', null, 'employer cannot write candidate_reviews directly');

select is((select count(*)::int from api.employer_review_queue()), 1, 'employer sees their submitted candidate');
select ok((select candidate_code from api.employer_review_queue() limit 1) ~ '^C-[0-9]+$', 'the candidate appears by code');
select is((select redacted_resume_text from api.employer_review_queue() limit 1), 'Operations analyst with 5 years in warehouse operations, strong SQL and Excel.', 'employer sees the redacted resume');
select ok(not ((select jsonb_agg(to_jsonb(q))::text from api.employer_review_queue() q) ~* 'sam seeker|riley seeker|samuel|test\.dev|\(555\)|555 010|linkedin'),
          'employer queue contains no name, email, phone or LinkedIn');

select lives_ok($$ select api.employer_submit_review('d0000000-0000-0000-0000-0000000000d1', 'yes', 'Please schedule an interview.') $$, 'employer can say yes with a note');
select throws_ok($$ select api.employer_submit_review('d0000000-0000-0000-0000-0000000000d1', 'no', null) $$, '22023', null, 'a decision cannot be changed once recorded');
reset role;

select is((select status from public.applications where id = 'c0000000-0000-0000-0000-0000000000c1'), 'interview', 'employer yes moves the application to interview');
select is((select client_note_to_bria from public.candidate_reviews where id = 'd0000000-0000-0000-0000-0000000000d1'), 'Please schedule an interview.', 'the employer note reaches Bria');
select ok(
  (select pg_get_function_result('api.employer_review_queue()'::regprocedure)) !~* 'full_name|email|phone|linkedin|resume_url|resume_text\b|address',
  'employer_review_queue result columns contain no name or contact fields');
select ok(
  (select pg_get_function_result('api.employer_placements()'::regprocedure)) !~* 'full_name|email|phone|linkedin|resume_url|resume_text\b|address',
  'employer_placements result columns contain no name or contact fields');

-- ---------------------------------------------------------------------------
-- Admin: Mark as hired
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';
select lives_ok($$ select api.admin_mark_as_hired('c0000000-0000-0000-0000-0000000000c1', current_date, current_date + 7, 75000, 'year', 8000, null, 'Great fit') $$, 'admin can mark a candidate as hired');
select throws_ok($$ select api.admin_mark_as_hired('c0000000-0000-0000-0000-0000000000c1', current_date) $$, '22023', null, 'the same candidate cannot be hired twice');
reset role;

select is((select status from public.applications where id = 'c0000000-0000-0000-0000-0000000000c1'), 'hired', 'application is now hired');
select is((select openings_filled from public.job_orders where id = 'a0000000-0000-0000-0000-0000000000a1'), 1, 'job order openings_filled incremented');
select is((select status from public.job_orders where id = 'a0000000-0000-0000-0000-0000000000a1'), 'filled', 'job order is Filled when all openings are taken');
select is((select count(*)::int from public.placements where application_id = 'c0000000-0000-0000-0000-0000000000c1' and status = 'started' and recorded_by = '66666666-6666-6666-6666-666666666666'), 1, 'placement recorded with who recorded it');
select is((select count(*)::int from public.placement_status_history h join public.placements pl on pl.id = h.placement_id where pl.application_id = 'c0000000-0000-0000-0000-0000000000c1'), 1, 'first status history row written');
select is((select amount from public.invoices where invoice_type = 'placement_fee' and client_id = '33333333-3333-3333-3333-333333333333'), 8000::numeric, 'placement-fee invoice created');
select ok((select placement_id from public.invoices where invoice_type = 'placement_fee' and client_id = '33333333-3333-3333-3333-333333333333') is not null and (select job_order_id from public.invoices where invoice_type = 'placement_fee' and client_id = '33333333-3333-3333-3333-333333333333') is not null, 'invoice is tied to the placement and job order');
select ok(not ((select line_items::text || description from public.invoices where invoice_type = 'placement_fee' and client_id = '33333333-3333-3333-3333-333333333333') ~* 'sam|samuel|seeker'), 'invoice names the candidate by code only');
select is((select count(*)::int from public.notifications where user_id = '33333333-3333-3333-3333-333333333333' and title like 'Hire confirmed: C-%'), 1, 'employer is told about the hire by code');

set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*)::int from api.employer_placements()), 1, 'employer sees the hire');
select ok(not ((select jsonb_agg(to_jsonb(p))::text from api.employer_placements() p) ~* 'sam seeker|riley seeker|samuel|test\.dev|\(555\)|555 010'), 'employer placements contain no name or contact details');
select is((select count(*)::int from public.invoices), 0, 'the draft placement-fee invoice stays hidden until staff send it (step 7)');
reset role;
update public.invoices set status = 'sent' where invoice_type = 'placement_fee' and client_id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.invoices), 1, 'employer sees their invoice once sent');
select is((select count(*)::int from reporting.placements_detail), 0, 'employer gets no admin report rows');
reset role;

-- A fall-off reopens the opening and is kept in history.
set local role authenticated;
set local request.jwt.claims = '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';
select lives_ok($$ select api.admin_set_placement_status((select id from public.placements where application_id = 'c0000000-0000-0000-0000-0000000000c1'), 'did_not_start', current_date, 'Took another offer') $$, 'admin can record a fall-off');
select is((select count(*)::int from reporting.placements_detail where job_order_id = 'a0000000-0000-0000-0000-0000000000a1'), 1, 'admin sees placements in the report');
select ok((select sum(fall_offs) from reporting.hires_by_month where hire_month = date_trunc('month', current_date)::date and job_type = 'Full-time') >= 1, 'fall-off shows in hires_by_month');
select is((select hired from reporting.hiring_funnel where job_order_id = 'a0000000-0000-0000-0000-0000000000a1'), 1, 'hiring funnel counts the placement');
reset role;

select is((select openings_filled from public.job_orders where id = 'a0000000-0000-0000-0000-0000000000a1'), 0, 'fall-off reopens the opening');
select is((select status from public.job_orders where id = 'a0000000-0000-0000-0000-0000000000a1'), 'sourcing', 'job order goes back to Sourcing');
select is((select count(*)::int from public.placement_status_history h join public.placements pl on pl.id = h.placement_id where pl.application_id = 'c0000000-0000-0000-0000-0000000000c1'), 2, 'status changes are appended, not overwritten');

-- Staff (non-admin) get no admin reports.
set local role authenticated;
set local request.jwt.claims = '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';
select is((select count(*)::int from reporting.placements_detail), 0, 'staff (non-admin) sees no admin report rows');
reset role;

-- Admin can assign roles.
set local role authenticated;
set local request.jwt.claims = '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';
select lives_ok($$ select api.admin_set_user_role('77777777-7777-7777-7777-777777777777', 'staff') $$, 'admin can promote a user to staff');
reset role;
select is((select role from public.profiles where id = '77777777-7777-7777-7777-777777777777'), 'staff', 'the role change is recorded');

select * from finish();
rollback;
