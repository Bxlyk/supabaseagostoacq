-- Backend step 4: matches are server-written; favorite / hide / apply; listings close with the job order.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a4000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.four@test.dev', '{"role":"seeker","full_name":"Jo Four"}', now(), now()),
  ('a4000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kai.four@test.dev', '{"role":"seeker","full_name":"Kai Four"}', now(), now()),
  ('a4000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@four.test', '{"role":"client","full_name":"Four HR","company_name":"Four Co"}', now(), now()),
  ('a4000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff4@agosto.test', '{"full_name":"Staff Four"}', now(), now());
update public.profiles set role = 'staff' where id = 'a4000000-0000-0000-0000-000000000005';

insert into public.job_orders (id, client_id, title, job_type, status, assigned_staff_id, required_skills) values
  ('a4000000-0000-0000-0000-0000000000a1', 'a4000000-0000-0000-0000-000000000003', 'Four Analyst', 'Full-time', 'sourcing', 'a4000000-0000-0000-0000-000000000005', array['SQL', 'Excel']),
  ('a4000000-0000-0000-0000-0000000000a2', 'a4000000-0000-0000-0000-000000000003', 'Four Closed', 'Full-time', 'filled', null, '{}');

-- The server writes matches (service role)
set local role service_role;
select lives_ok($$ insert into public.job_matches (id, seeker_id, job_order_id, external_id, job_title, company, source, match_percentage, qualification_tag, must_have_hits, missing_keywords)
  values ('a4000000-0000-0000-0000-0000000000b1', 'a4000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-0000000000a1', null, 'Four Analyst', 'Four Co', 'agosto', 81, 'Qualified', array['SQL'], array['Excel']),
         ('a4000000-0000-0000-0000-0000000000b2', 'a4000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-0000000000a2', null, 'Four Closed', 'Four Co', 'agosto', 60, 'Borderline', '{}', '{}'),
         ('a4000000-0000-0000-0000-0000000000b3', 'a4000000-0000-0000-0000-000000000001', null, 'ext-1', 'Outside Analyst', 'Outside Inc', 'external', 55, 'Borderline', '{}', '{}') $$,
  'the server can write matches');
select lives_ok($$ insert into public.job_matches (seeker_id, job_order_id, job_title, company, source, match_percentage)
  values ('a4000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-0000000000a1', 'Four Analyst', 'Four Co', 'agosto', 90)
  on conflict (seeker_id, job_order_id) do update set match_percentage = excluded.match_percentage $$, 'regenerating a match upserts on (seeker, job order)');
reset role;
select is((select listing_status from public.job_matches where id = 'a4000000-0000-0000-0000-0000000000b2'), 'closed', 'a match for a filled job order starts closed');
select is((select listing_status from public.job_matches where id = 'a4000000-0000-0000-0000-0000000000b1'), 'open', 'a match for a sourcing job order is open');
select is((select match_percentage from public.job_matches where id = 'a4000000-0000-0000-0000-0000000000b1'), 90, 'upsert updated the existing match');
select throws_ok($$ insert into public.job_matches (seeker_id, job_title, company, source) values ('a4000000-0000-0000-0000-000000000001', 'x', 'y', 'external') $$, '23514', null, 'an outside match needs an external id');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ insert into public.job_matches (seeker_id, job_order_id, job_title, company, match_percentage) values ('a4000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-0000000000a1', 'x', 'y', 99) $$, '42501', null, 'seeker cannot create a match');
select throws_ok($$ update public.job_matches set match_percentage = 100 where id = 'a4000000-0000-0000-0000-0000000000b1' $$, '42501', null, 'seeker cannot change a match score');
select throws_ok($$ update public.job_matches set applied_at = now() where id = 'a4000000-0000-0000-0000-0000000000b1' $$, '42501', null, 'seeker cannot fake applied_at');
select lives_ok($$ update public.job_matches set is_favorited = true where id = 'a4000000-0000-0000-0000-0000000000b1' $$, 'seeker can favorite');
select lives_ok($$ update public.job_matches set is_hidden = true where id = 'a4000000-0000-0000-0000-0000000000b3' $$, 'seeker can hide');
select is((select count(*)::int from public.job_orders), 0, 'seekers still cannot read job orders directly');

select throws_ok($$ select api.seeker_apply_to_match('a4000000-0000-0000-0000-0000000000b2') $$, '22023', null, 'cannot apply to a filled job');
select lives_ok($$ select api.seeker_apply_to_match('a4000000-0000-0000-0000-0000000000b1', 'Excited about this one') $$, 'seeker applies from the board');
select is((select count(*)::int from public.applications where job_order_id = 'a4000000-0000-0000-0000-0000000000a1'), 1, 'one application created');
select is(api.seeker_apply_to_match('a4000000-0000-0000-0000-0000000000b1'),
          (select id from public.applications where job_order_id = 'a4000000-0000-0000-0000-0000000000a1'), 'applying twice returns the same application');
select ok((select applied_at is not null from public.job_matches where id = 'a4000000-0000-0000-0000-0000000000b1'), 'the match is marked applied');
select is((select source || '/' || status || '/' || notes from public.applications where job_order_id = 'a4000000-0000-0000-0000-0000000000a1'), 'agosto/applied/Excited about this one', 'application has source, status and the seeker note');
select lives_ok($$ select api.seeker_apply_to_match('a4000000-0000-0000-0000-0000000000b3') $$, 'seeker can apply to an outside match');
select is((select source from public.applications where job_match_id = 'a4000000-0000-0000-0000-0000000000b3'), 'external', 'outside application is labeled external');
select lives_ok($$ insert into public.applications (seeker_id, job_title, company) values ('a4000000-0000-0000-0000-000000000001', 'Typed in', 'Somewhere') $$, 'seeker can still add an outside application by hand');
select is((select source from public.applications where job_title = 'Typed in'), 'manual', 'hand-added applications are labeled manual');
select throws_ok($$ insert into public.applications (seeker_id, job_order_id, job_match_id, job_title, company) values ('a4000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-0000000000a1', 'a4000000-0000-0000-0000-0000000000b1', 'dup', 'dup') $$, '23505', null, 'one application per seeker per job order');
reset role;

select is((select count(*)::int from public.notifications where user_id = 'a4000000-0000-0000-0000-000000000005' and title = 'New applicant'), 1, 'the assigned recruiter is told about the applicant');
select ok(not exists (select 1 from public.notifications where user_id = 'a4000000-0000-0000-0000-000000000003'), 'the employer is not notified at apply time');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$ select api.seeker_apply_to_match('a4000000-0000-0000-0000-0000000000b1') $$, '42501', null, 'seeker cannot apply with another seeker''s match');
select is((select count(*)::int from public.job_matches), 0, 'seeker cannot see another seeker''s matches');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$ select api.seeker_apply_to_match('a4000000-0000-0000-0000-0000000000b1') $$, '42501', null, 'employers cannot apply');
select is((select count(*)::int from public.job_matches), 0, 'employers cannot read matches');
select lives_ok($$ insert into public.job_orders (client_id, title, job_type, required_skills) values ('a4000000-0000-0000-0000-000000000003', 'With skills', 'Contract', array['Forklift', 'OSHA']) $$, 'employers can list required skills on a job order');
reset role;

-- Staff closes the job order: listing closes for seekers
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ update public.job_orders set status = 'closed' where id = 'a4000000-0000-0000-0000-0000000000a1' $$, 'staff closes the job order');
reset role;
select is((select listing_status from public.job_matches where id = 'a4000000-0000-0000-0000-0000000000b1'), 'closed', 'its matches are marked closed');

select * from finish();
rollback;
