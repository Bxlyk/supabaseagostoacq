-- Backend step 12: task links, assignment notices, role audit, last admin.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('ac000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.twelve@test.dev', '{"role":"seeker","full_name":"Jo Twelve"}', now(), now()),
  ('ac000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@twelve.test', '{"role":"client","full_name":"Twelve HR","company_name":"Twelve Co"}', now(), now()),
  ('ac000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@other12.test', '{"role":"client","full_name":"Other HR","company_name":"Other Twelve"}', now(), now()),
  ('ac000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff12@agosto.test', '{"full_name":"Staff Twelve"}', now(), now()),
  ('ac000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin12@agosto.test', '{"full_name":"Admin Twelve"}', now(), now()),
  ('ac000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin12b@agosto.test', '{"full_name":"Admin Twelve B"}', now(), now());
update public.profiles set role = 'staff' where id = 'ac000000-0000-0000-0000-000000000005';
update public.profiles set role = 'admin' where id in ('ac000000-0000-0000-0000-000000000006', 'ac000000-0000-0000-0000-000000000007');

insert into public.job_orders (id, client_id, title, job_type, openings, status) values
  ('ac000000-0000-0000-0000-0000000000a1', 'ac000000-0000-0000-0000-000000000003', 'Twelve Role', 'Full-time', 1, 'sourcing');

set local role authenticated;
set local request.jwt.claims = '{"sub":"ac000000-0000-0000-0000-000000000005","role":"authenticated"}';
select lives_ok($$ insert into public.tasks (id, assigned_to, related_seeker_id, related_client_id, related_job_order_id, title)
  values ('ac000000-0000-0000-0000-0000000000b1', 'ac000000-0000-0000-0000-000000000005', 'ac000000-0000-0000-0000-000000000001', 'ac000000-0000-0000-0000-000000000003', 'ac000000-0000-0000-0000-0000000000a1', 'Call Jo') $$, 'staff create a linked task');
select throws_ok($$ insert into public.tasks (assigned_to, title) values ('ac000000-0000-0000-0000-000000000001', 'Not staff') $$, '23514', null, 'cannot assign a task to a seeker');
select throws_ok($$ insert into public.tasks (related_seeker_id, title) values ('ac000000-0000-0000-0000-000000000003', 'Wrong person') $$, '23514', null, 'related seeker must be a seeker');
select throws_ok($$ insert into public.tasks (related_client_id, related_job_order_id, title) values ('ac000000-0000-0000-0000-000000000004', 'ac000000-0000-0000-0000-0000000000a1', 'Wrong company') $$, '23514', null, 'job order must belong to the related employer');
select lives_ok($$ update public.tasks set status = 'done' where id = 'ac000000-0000-0000-0000-0000000000b1' $$, 'staff mark the task done');
select ok((select completed_at is not null from public.tasks where id = 'ac000000-0000-0000-0000-0000000000b1'), 'done stamps completed_at');
reset role;

select is((select count(*)::int from public.notifications where user_id = 'ac000000-0000-0000-0000-000000000005' and event = 'task'), 0, 'assigning a task to yourself sends no notice');

set local role authenticated;
set local request.jwt.claims = '{"sub":"ac000000-0000-0000-0000-000000000006","role":"authenticated"}';
select lives_ok($$ insert into public.tasks (assigned_to, title) values ('ac000000-0000-0000-0000-000000000005', 'Review resumes') $$, 'admin assigns a task to staff');
reset role;
select is((select link from public.notifications where user_id = 'ac000000-0000-0000-0000-000000000005' and event = 'task' order by created_at desc limit 1), 
  (select '/staff/tasks/' || id from public.tasks where title = 'Review resumes'),
  'the assignee is notified with the task link');

set local role authenticated;
set local request.jwt.claims = '{"sub":"ac000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ insert into public.tasks (title) values ('Seeker task') $$, '42501', null, 'seekers cannot create tasks');
select is((select count(*)::int from public.role_changes), 0, 'seekers cannot read the role log');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ac000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$ select api.admin_set_user_role('ac000000-0000-0000-0000-000000000001', 'staff') $$, '42501', null, 'staff cannot change roles');
select is((select count(*)::int from public.role_changes), 0, 'staff cannot read the role log');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ac000000-0000-0000-0000-000000000006","role":"authenticated"}';
select lives_ok($$ select api.admin_set_user_role('ac000000-0000-0000-0000-000000000001', 'staff') $$, 'admin promotes a seeker to staff');
select is((select old_role || '>' || new_role from public.role_changes where user_id = 'ac000000-0000-0000-0000-000000000001'), 'seeker>staff', 'the role change is logged');
select is((select changed_by from public.role_changes where user_id = 'ac000000-0000-0000-0000-000000000001'), 'ac000000-0000-0000-0000-000000000006', 'the log records which admin made the change');
select throws_ok($$ select api.admin_set_user_role('ac000000-0000-0000-0000-000000000001', 'owner') $$, '22023', null, 'unknown roles are refused');
select lives_ok($$ select api.admin_set_user_role('ac000000-0000-0000-0000-000000000007', 'staff') $$, 'one of two admins can be demoted');
reset role;

-- After that demotion, admin Twelve is not necessarily the last admin on the live database.
-- Demote every other admin inside this rolled-back test, then the last one must be refused.
update public.profiles set role = 'staff' where role = 'admin' and id <> 'ac000000-0000-0000-0000-000000000006';
set local role authenticated;
set local request.jwt.claims = '{"sub":"ac000000-0000-0000-0000-000000000006","role":"authenticated"}';
select throws_ok($$ select api.admin_set_user_role('ac000000-0000-0000-0000-000000000006', 'staff') $$, '42501', null, 'the last admin cannot be demoted');
select is((select role from public.profiles where id = 'ac000000-0000-0000-0000-000000000006'), 'admin', 'the last admin keeps the role');
reset role;

select * from finish();
rollback;
