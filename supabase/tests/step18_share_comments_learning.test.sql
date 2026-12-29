-- Public share comments and premium learning content.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('b2000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'free18@test.dev', '{"role":"seeker","full_name":"Free Eighteen"}', now(), now()),
  ('b2000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'paid18@test.dev', '{"role":"seeker","full_name":"Paid Eighteen"}', now(), now()),
  ('b2000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr18@test.dev', '{"role":"client","full_name":"Eighteen HR","company_name":"Eighteen Co"}', now(), now()),
  ('b2000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff18@agosto.test', '{"full_name":"Staff Eighteen"}', now(), now());
update public.profiles set role = 'staff' where id = 'b2000000-0000-0000-0000-000000000004';
update public.subscriptions set plan = 'premium', status = 'active' where seeker_id = 'b2000000-0000-0000-0000-000000000002';

insert into public.resumes (id, seeker_id, title) values
  ('b2000000-0000-0000-0000-0000000000b1', 'b2000000-0000-0000-0000-000000000001', 'Eighteen resume');
insert into public.resume_shares (id, resume_id, seeker_id, token) values
  ('b2000000-0000-0000-0000-0000000000f1', 'b2000000-0000-0000-0000-0000000000b1', 'b2000000-0000-0000-0000-000000000001', repeat('a', 48)),
  ('b2000000-0000-0000-0000-0000000000f2', 'b2000000-0000-0000-0000-0000000000b1', 'b2000000-0000-0000-0000-000000000001', repeat('b', 48));
insert into public.resume_share_comments (share_id, seeker_id, author_name, body, is_resolved, visible_on_link) values
  ('b2000000-0000-0000-0000-0000000000f1', 'b2000000-0000-0000-0000-000000000001', 'Old', 'Private note', false, false),
  ('b2000000-0000-0000-0000-0000000000f1', 'b2000000-0000-0000-0000-000000000001', 'Done', 'Resolved note', true, true),
  ('b2000000-0000-0000-0000-0000000000f2', 'b2000000-0000-0000-0000-000000000001', 'Other', 'Other link', false, true);

set local role service_role;
select lives_ok($$ select api.server_add_resume_share_comment(repeat('a', 48), 'Mentor', 'Lead with numbers.') $$, 'a reviewer comments');
select is((select string_agg(author_name || ': ' || body, ',') from api.server_resume_share_comments(repeat('a', 48))), 'Mentor: Lead with numbers.', 'only open comments from this link are listed');
select is((select count(*)::int from api.server_resume_share_comments('nope')), 0, 'unknown tokens list nothing');
reset role;
select is((select array_to_string(proargnames[pronargs + 1:], ',') from pg_proc where oid = 'api.server_resume_share_comments(text)'::regprocedure), 'author_name,body,created_at', 'the reader exposes no ids or owner details');

update public.resume_shares set allow_comments = false where id = 'b2000000-0000-0000-0000-0000000000f1';
update public.resume_shares set revoked_at = now() where id = 'b2000000-0000-0000-0000-0000000000f2';
set local role service_role;
select is((select count(*)::int from api.server_resume_share_comments(repeat('a', 48))), 0, 'turning comments off hides them');
select is((select count(*)::int from api.server_resume_share_comments(repeat('b', 48))), 0, 'revoked links list nothing');
reset role;
update public.resume_shares set allow_comments = true, expires_at = now() - interval '1 day' where id = 'b2000000-0000-0000-0000-0000000000f1';
set local role service_role;
select is((select count(*)::int from api.server_resume_share_comments(repeat('a', 48))), 0, 'expired links list nothing');
reset role;

-- Learning
insert into public.learning_content (id, slug, kind, title, body, audience, is_published, is_premium) values
  ('b2000000-0000-0000-0000-0000000000c1', 'eighteen-free', 'lesson', 'Free lesson', 'Free body', 'seeker', true, false),
  ('b2000000-0000-0000-0000-0000000000c2', 'eighteen-premium', 'lesson', 'Premium lesson', 'Premium body', 'all', true, true),
  ('b2000000-0000-0000-0000-0000000000c3', 'eighteen-draft', 'lesson', 'Draft lesson', 'Draft body', 'seeker', false, false);

set local role authenticated;
set local request.jwt.claims = '{"sub":"b2000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select * from api.server_resume_share_comments(repeat('a', 48)) $$, '42501', null, 'signed-in users cannot call the comment reader');
select is((select string_agg(slug, ',') from public.learning_content where slug like 'eighteen-%'), 'eighteen-free', 'free seekers cannot read premium content');
select is((select string_agg(slug || ':' || is_locked, ',' order by slug) from api.learning_catalog() where slug like 'eighteen-%'), 'eighteen-free:false,eighteen-premium:true', 'the catalog lists premium content as locked');
select is((select count(*)::int from api.learning_catalog('eighteen-draft')), 0, 'drafts stay out of the catalog');
select throws_ok($$ insert into public.learning_progress (user_id, content_id, completed_at) values ('b2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000c2', now()) $$, '42501', null, 'free seekers cannot complete premium content');
select lives_ok($$ insert into public.learning_progress (user_id, content_id, completed_at) values ('b2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-0000000000c1', now()) $$, 'free seekers complete free content');
select throws_ok($$ update public.learning_progress set content_id = 'b2000000-0000-0000-0000-0000000000c2' $$, '42501', null, 'progress cannot move to premium content');

set local request.jwt.claims = '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select body from public.learning_content where slug = 'eighteen-premium'), 'Premium body', 'premium seekers read premium content');
select is((select is_locked from api.learning_catalog('eighteen-premium')), false, 'premium content is unlocked in the catalog');

set local request.jwt.claims = '{"sub":"b2000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.learning_content where slug like 'eighteen-%'), 0, 'employers cannot read premium content');
select is((select string_agg(slug, ',') from api.learning_catalog() where slug like 'eighteen-%'), 'eighteen-premium', 'the employer catalog follows audience');

set local request.jwt.claims = '{"sub":"b2000000-0000-0000-0000-000000000004","role":"authenticated"}';
select is((select count(*)::int from public.learning_content where slug like 'eighteen-%'), 3, 'staff read all content');
reset role;

update public.subscriptions set status = 'canceled' where seeker_id = 'b2000000-0000-0000-0000-000000000002';
set local role authenticated;
set local request.jwt.claims = '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.learning_content where slug = 'eighteen-premium'), 0, 'a cancelled plan loses premium content');
reset role;

select * from finish();
rollback;
