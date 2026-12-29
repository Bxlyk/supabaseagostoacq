-- Account access: staff invites, deactivation and reactivation.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('b0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'seeker16@test.dev', '{"role":"seeker","full_name":"Seeker Sixteen"}', now(), now()),
  ('b0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr16@test.dev', '{"role":"client","full_name":"Sixteen HR","company_name":"Sixteen Co"}', now(), now()),
  ('b0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff16@agosto.test', '{"full_name":"Staff Sixteen"}', now(), now()),
  ('b0000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin16@agosto.test', '{"full_name":"Admin Sixteen"}', now(), now()),
  ('b0000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin16b@agosto.test', '{"full_name":"Admin Sixteen B"}', now(), now()),
  ('b0000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'invite16@agosto.test', '{"full_name":"Invite Sixteen"}', now(), now());
update public.profiles set role = 'staff' where id = 'b0000000-0000-0000-0000-000000000003';
update public.profiles set role = 'admin' where id in ('b0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000005');
update auth.users set invited_at = now() where id = 'b0000000-0000-0000-0000-000000000006';
insert into public.job_orders (id, client_id, title, job_type, openings, status) values
  ('b0000000-0000-0000-0000-0000000000a1', 'b0000000-0000-0000-0000-000000000002', 'Sixteen Picker', 'Temp', 1, 'sourcing');
insert into auth.sessions (id, user_id, created_at, updated_at) values
  ('b0000000-0000-0000-0000-0000000000f1', 'b0000000-0000-0000-0000-000000000001', now(), now());

select has_table('public', 'account_events', 'account events are logged in their own table');
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
              and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname and p.policyname = 'active_account_select')),
          0, 'every public table blocks deactivated accounts');

-- Staff cannot use any of it
set local role authenticated;
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$ select api.admin_set_account_active('b0000000-0000-0000-0000-000000000001', false) $$, '42501', null, 'staff cannot deactivate accounts');
select throws_ok($$ select api.admin_record_staff_invite('b0000000-0000-0000-0000-000000000006') $$, '42501', null, 'staff cannot invite staff');
select throws_ok($$ update public.profiles set deactivated_at = now() where id = 'b0000000-0000-0000-0000-000000000003' $$, '42501', null, 'nobody writes deactivated_at directly');
reset role;

-- Admin
set local role authenticated;
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$ select api.admin_record_staff_invite('b0000000-0000-0000-0000-000000000001') $$, '22023', null, 'an existing seeker is not promoted as an invite');
select lives_ok($$ select api.admin_record_staff_invite('b0000000-0000-0000-0000-000000000006') $$, 'admin records a staff invite');
select is((select role from public.profiles where id = 'b0000000-0000-0000-0000-000000000006'), 'staff', 'the invited account is staff');
select is((select changed_by from public.account_events where user_id = 'b0000000-0000-0000-0000-000000000006' and event = 'staff_invited'), 'b0000000-0000-0000-0000-000000000004', 'the invite is logged');
select throws_ok($$ select api.admin_set_account_active('b0000000-0000-0000-0000-000000000004', false) $$, '22023', null, 'an admin cannot deactivate themselves');
select lives_ok($$ select api.admin_set_account_active('b0000000-0000-0000-0000-000000000001', false, 'Left the program') $$, 'admin deactivates a seeker');
select throws_ok($$ select api.admin_set_account_active('b0000000-0000-0000-0000-000000000001', false) $$, '22023', null, 'an account is deactivated once');
select is((select reason from public.account_events where user_id = 'b0000000-0000-0000-0000-000000000001' and event = 'deactivated'), 'Left the program', 'the deactivation is logged with its reason');
select lives_ok($$ select api.admin_set_account_active('b0000000-0000-0000-0000-000000000002', false) $$, 'admin deactivates an employer');
select lives_ok($$ select api.admin_set_account_active('b0000000-0000-0000-0000-000000000003', false) $$, 'admin deactivates staff');
select lives_ok($$ select api.admin_set_account_active('b0000000-0000-0000-0000-000000000005', false) $$, 'admin deactivates another admin');
reset role;
select is((select count(*)::int from auth.sessions where user_id = 'b0000000-0000-0000-0000-000000000001'), 0, 'deactivation ends existing sessions');

-- Deactivated seeker
set local role authenticated;
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select private.current_app_role()), null, 'a deactivated account has no role');
select is((select count(*)::int from public.profiles), 0, 'a deactivated seeker cannot read their profile');
select is((select count(*)::int from public.seeker_profiles), 0, 'a deactivated seeker cannot read their seeker profile');
select throws_ok($$ select api.set_primary_resume(gen_random_uuid()) $$, '42501', 'This account is deactivated', 'api functions refuse a deactivated seeker');
select throws_ok($$ select * from api.get_rewrite(gen_random_uuid()) $$, '42501', 'This account is deactivated', 'rewrites are refused to a deactivated seeker');
select is((select count(*)::int from api.my_unread_counts()), 0, 'unread counts are hidden from a deactivated seeker');
reset role;

-- Deactivated employer, staff and admin
set local role authenticated;
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.job_orders), 0, 'a deactivated employer cannot read job orders');
select is((select count(*)::int from api.employer_job_orders()), 0, 'employer functions return nothing to a deactivated employer');
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select private.is_staff()), false, 'deactivated staff lose staff access');
select is((select count(*)::int from public.job_orders), 0, 'deactivated staff cannot read job orders');
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$ select api.admin_set_account_active('b0000000-0000-0000-0000-000000000005', true) $$, '42501', null, 'a deactivated admin cannot reactivate themselves');
select is((select count(*)::int from public.account_events), 0, 'a deactivated admin cannot read the log');
reset role;

-- Reactivation
set local role authenticated;
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000004","role":"authenticated"}';
select lives_ok($$ select api.admin_set_account_active('b0000000-0000-0000-0000-000000000001', true) $$, 'admin reactivates a seeker');
select is((select count(*)::int from public.account_events where user_id = 'b0000000-0000-0000-0000-000000000001' and event = 'reactivated'), 1, 'reactivation is logged');
select throws_ok($$ insert into public.account_events (email, event) values ('x@y.z', 'deactivated') $$, '42501', null, 'the log cannot be written directly');
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.profiles), 1, 'a reactivated seeker reads their profile again');
select is((select count(*)::int from public.account_events), 0, 'seekers cannot read the account log');
reset role;

-- Last active admin
update public.profiles set role = 'staff' where role = 'admin' and id not in ('b0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000005');
set local request.jwt.claims = '';
select throws_ok($$ update public.profiles set deactivated_at = now() where id = 'b0000000-0000-0000-0000-000000000004' $$, '42501', null, 'the last active admin cannot be deactivated');
select throws_ok($$ update public.profiles set role = 'staff' where id = 'b0000000-0000-0000-0000-000000000004' $$, '42501', null, 'a deactivated admin does not count toward the last admin');

select * from finish();
rollback;
