-- Backend step 10: plans, usage limits, rewrite lock, coaching requests.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('aa000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.ten@test.dev', '{"role":"seeker","full_name":"Jo Ten"}', now(), now()),
  ('aa000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kai.ten@test.dev', '{"role":"seeker","full_name":"Kai Ten"}', now(), now()),
  ('aa000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@ten.test', '{"role":"client","full_name":"Ten HR","company_name":"Ten Co"}', now(), now()),
  ('aa000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff10@agosto.test', '{"full_name":"Staff Ten"}', now(), now());
update public.profiles set role = 'staff' where id = 'aa000000-0000-0000-0000-000000000005';

select is((select plan || '/' || status from public.subscriptions where seeker_id = 'aa000000-0000-0000-0000-000000000001'), 'free/active', 'a new seeker starts on the free plan');
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'rewrite_purchases' and column_name in ('rewrite_text', 'rationale')), 0, 'rewrite_purchases has no unlocked text column');

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select plan from public.subscriptions), 'free', 'Jo reads her own plan');
select throws_ok($$ update public.subscriptions set plan = 'premium' $$, '42501', null, 'Jo cannot upgrade herself');
select throws_ok($$ insert into public.ai_usage (seeker_id, tool, period_start, used_count) values ('aa000000-0000-0000-0000-000000000001', 'rewrite', current_date, 0) $$, '42501', null, 'Jo cannot write her own usage');
select throws_ok($$ select * from private.rewrite_texts $$, '42501', null, 'seekers cannot read the private rewrite table');
select is((select count(*)::int from api.my_plan_usage() where tool = 'rewrite' and monthly_limit = 5 and used = 0), 1, 'usage starts at zero of five free rewrites');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.subscriptions where seeker_id = 'aa000000-0000-0000-0000-000000000001'), 0, 'Kai cannot read Jo''s subscription');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.subscriptions), 0, 'employers see no subscriptions');
select throws_ok($$ select api.my_plan_usage() $$, '42501', null, 'employers have no plan usage');
select is((select count(*)::int from public.rewrite_purchases), 0, 'employers see no rewrite purchases');
reset role;

-- Usage limits
set local role service_role;
select lives_ok($$ select api.server_consume_ai_usage('aa000000-0000-0000-0000-000000000001', 'mock_interview') $$, 'first mock interview is within the free limit');
select throws_ok($$ select api.server_consume_ai_usage('aa000000-0000-0000-0000-000000000001', 'mock_interview') $$, 'P0001', null, 'the second mock interview this month is refused');
select api.server_consume_ai_usage('aa000000-0000-0000-0000-000000000001', 'rewrite') from generate_series(1, 5);
select throws_ok($$ select api.server_consume_ai_usage('aa000000-0000-0000-0000-000000000001', 'rewrite') $$, 'P0001', null, 'the sixth free rewrite is refused');
update public.subscriptions set plan = 'premium' where seeker_id = 'aa000000-0000-0000-0000-000000000002';
select lives_ok($$ select api.server_consume_ai_usage('aa000000-0000-0000-0000-000000000002', 'mock_interview') $$, 'premium has no mock interview cap');
select lives_ok($$ select api.server_consume_ai_usage('aa000000-0000-0000-0000-000000000002', 'mock_interview') $$, 'premium can use the tool again');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select api.server_consume_ai_usage('aa000000-0000-0000-0000-000000000001', 'rewrite') $$, '42501', null, 'seekers cannot call the usage function');
select is((select used from api.my_plan_usage() where tool = 'rewrite'), 5, 'Jo sees five rewrites used');
reset role;

-- Rewrite lock. Jo has used all five free rewrites, so the next one stays pending.
set local role service_role;
insert into public.resumes (id, seeker_id, title) values
  ('aa000000-0000-0000-0000-0000000000a1', 'aa000000-0000-0000-0000-000000000001', 'Jo resume'),
  ('aa000000-0000-0000-0000-0000000000a2', 'aa000000-0000-0000-0000-000000000002', 'Kai resume');
select lives_ok(
  $$ select api.server_create_rewrite(
       'aa000000-0000-0000-0000-000000000001',
       'aa000000-0000-0000-0000-0000000000a1',
       'Helped the team',
       'Data Analyst',
       'Cut weekly reporting time by 30 percent',
       'Adds a measurable result'
     ) $$,
  'a rewrite past the free allowance is stored'
);
select is((select locked from api.server_create_rewrite(
  'aa000000-0000-0000-0000-000000000002',
  'aa000000-0000-0000-0000-0000000000a2',
  'Did analysis',
  null,
  'Built the weekly forecast model',
  'Names the work'
) ), false, 'premium rewrite is unlocked');
select throws_ok(
  $$ select api.server_create_rewrite(
       'aa000000-0000-0000-0000-000000000001',
       'aa000000-0000-0000-0000-0000000000a2',
       'Nope',
       null,
       'Nope',
       ''
     ) $$,
  '42501',
  null,
  'cannot attach Jo''s rewrite to Kai''s resume'
);
reset role;

create temp table t10 (k text primary key, v uuid);
grant all on t10 to authenticated, service_role;
insert into t10 select 'jo-pending', id from public.rewrite_purchases where seeker_id = 'aa000000-0000-0000-0000-000000000001';
insert into t10 select 'kai-included', id from public.rewrite_purchases where seeker_id = 'aa000000-0000-0000-0000-000000000002';

select is((select status || '/' || amount_cents from public.rewrite_purchases where id = (select v from t10 where k = 'jo-pending')), 'pending/100', 'Jo''s extra rewrite is pending at $1');
select is((select rewrite_text from private.rewrite_texts where purchase_id = (select v from t10 where k = 'jo-pending')), 'Cut weekly reporting time by 30 percent', 'the locked text is stored privately');

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select status from public.rewrite_purchases where id = (select v from t10 where k = 'jo-pending')), 'pending', 'Jo can see that her purchase is pending');
select throws_ok($$ select api.get_rewrite((select v from t10 where k = 'jo-pending')) $$, '42501', null, 'locked rewrite text is not returned before payment');
select throws_ok($$ update public.rewrite_purchases set status = 'paid', unlocked_at = now() $$, '42501', null, 'Jo cannot mark her own rewrite paid');
select throws_ok($$ select api.get_rewrite((select v from t10 where k = 'kai-included')) $$, '42501', null, 'Jo cannot read Kai''s rewrite');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select rewrite_text from api.get_rewrite((select v from t10 where k = 'kai-included'))), 'Built the weekly forecast model', 'Kai reads her included rewrite');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$ select api.get_rewrite((select v from t10 where k = 'jo-pending')) $$, '42501', null, 'staff also cannot read a locked rewrite');
reset role;

set local role service_role;
select is(api.server_mark_rewrite_paid((select v from t10 where k = 'jo-pending'), 'pi_test_10'), 'paid', 'the webhook path marks a pending rewrite paid');
select is(api.server_mark_rewrite_paid((select v from t10 where k = 'jo-pending'), 'pi_test_10'), 'paid', 'marking the same payment again is harmless');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select rewrite_text from api.get_rewrite((select v from t10 where k = 'jo-pending'))), 'Cut weekly reporting time by 30 percent', 'after payment Jo reads the rewrite');
select throws_ok($$ select api.server_mark_rewrite_paid((select v from t10 where k = 'jo-pending'), 'pi_other') $$, '42501', null, 'seekers cannot call the payment function');
reset role;

set local role service_role;
select is(api.server_mark_rewrite_refunded((select v from t10 where k = 'jo-pending')), 'refunded', 'a paid rewrite can be refunded');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select api.get_rewrite((select v from t10 where k = 'jo-pending')) $$, '42501', null, 'a refund locks the rewrite again');
reset role;

-- Coaching
set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ insert into public.coaching_packages (id, slug, title, price_cents, session_count, is_published) values
  ('aa000000-0000-0000-0000-0000000000c1', 'ten-starter', 'Starter session', 15000, 1, true),
  ('aa000000-0000-0000-0000-0000000000c2', 'ten-draft', 'Draft package', 9000, 1, false) $$, 'staff publish a coaching package');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select string_agg(slug, ',' order by slug) from public.coaching_packages where slug like 'ten-%'), 'ten-starter', 'seekers see published packages only');
select throws_ok($$ insert into public.coaching_packages (slug, title, price_cents, session_count) values ('ten-seeker', 'Mine', 1, 1) $$, '42501', null, 'seekers cannot create packages');
select lives_ok($$ insert into public.coaching_sessions (id, seeker_id, package_id, seeker_note) values ('aa000000-0000-0000-0000-0000000000b1', 'aa000000-0000-0000-0000-000000000001', 'aa000000-0000-0000-0000-0000000000c1', 'Need interview practice') $$, 'Jo requests a session');
select is((select status from public.coaching_sessions where id = 'aa000000-0000-0000-0000-0000000000b1'), 'requested', 'a new request starts as requested');
select throws_ok($$ insert into public.coaching_sessions (seeker_id, package_id) values ('aa000000-0000-0000-0000-000000000001', 'aa000000-0000-0000-0000-0000000000c2') $$, '42501', null, 'cannot request an unpublished package');
select throws_ok($$ update public.coaching_sessions set coach_id = 'aa000000-0000-0000-0000-000000000005' where id = 'aa000000-0000-0000-0000-0000000000b1' $$, '42501', null, 'Jo cannot assign her own coach');
select lives_ok($$ update public.coaching_sessions set status = 'cancelled' where id = 'aa000000-0000-0000-0000-0000000000b1' $$, 'Jo can cancel her request');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.coaching_sessions), 0, 'Kai cannot read Jo''s coaching request');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$ insert into public.coaching_sessions (seeker_id) values ('aa000000-0000-0000-0000-000000000003') $$, '42501', null, 'employers cannot request coaching');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ insert into public.coaching_sessions (seeker_id, package_id, status) values ('aa000000-0000-0000-0000-000000000002', 'aa000000-0000-0000-0000-0000000000c1', 'requested') $$, 'staff can open a request for a seeker');
select throws_ok($$ update public.coaching_sessions set coach_id = 'aa000000-0000-0000-0000-000000000002' where seeker_id = 'aa000000-0000-0000-0000-000000000002' $$, '23514', null, 'a seeker cannot be set as the coach');
select lives_ok($$ update public.coaching_sessions set coach_id = 'aa000000-0000-0000-0000-000000000005', scheduled_at = now() + interval '2 days', status = 'scheduled' where seeker_id = 'aa000000-0000-0000-0000-000000000002' $$, 'staff schedule the session');
reset role;

select * from finish();
rollback;
