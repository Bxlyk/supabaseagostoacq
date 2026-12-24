-- Backend step 8: notification events and mutes, thread reply tracking, inbox and unread counts, realtime.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a8000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jo.eight@test.dev', '{"role":"seeker","full_name":"Jo Eight"}', now(), now()),
  ('a8000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kai.eight@test.dev', '{"role":"seeker","full_name":"Kai Eight"}', now(), now()),
  ('a8000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hr@eight.test', '{"role":"client","full_name":"Eight HR","company_name":"Eight Co"}', now(), now()),
  ('a8000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff8@agosto.test', '{"full_name":"Staff Eight"}', now(), now());
update public.profiles set role = 'staff' where id = 'a8000000-0000-0000-0000-000000000005';

create temp table t8 (k text primary key, v text);
grant all on t8 to authenticated, service_role;

-- Realtime covers chat and notifications
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'), 'messages are in realtime');
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_threads'), 'threads are in realtime');
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'), 'notifications are in realtime');

-- Events and entity ids are derived for every source
insert into public.notifications (user_id, title, body, type, link) values
  ('a8000000-0000-0000-0000-000000000001', 'Application update', 'x', 'info', '/app/applications'),
  ('a8000000-0000-0000-0000-000000000003', 'New candidate ready for review', 'x', 'action', '/employer/candidates'),
  ('a8000000-0000-0000-0000-000000000005', 'New job order', 'x', 'action', '/staff/job-orders/a8000000-0000-0000-0000-0000000000a1');
select is((select event from public.notifications where user_id = 'a8000000-0000-0000-0000-000000000001'), 'application_status', 'status notices are classified');
select is((select event from public.notifications where user_id = 'a8000000-0000-0000-0000-000000000003'), 'candidate_ready', 'candidate-ready notices are classified');
select is((select event || '/' || entity_id from public.notifications where user_id = 'a8000000-0000-0000-0000-000000000005'), 'job_order/a8000000-0000-0000-0000-0000000000a1', 'entity id comes from the link');

-- Mutes
set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ insert into public.notification_preferences (user_id, muted_events) values ('a8000000-0000-0000-0000-000000000001', array['application_status']) $$, 'Jo mutes status updates');
select throws_ok($$ insert into public.notification_preferences (user_id, muted_events) values ('a8000000-0000-0000-0000-000000000002', '{}') $$, '42501', null, 'Jo cannot set Kai''s preferences');
select throws_ok($$ update public.notification_preferences set muted_events = array['nonsense'] $$, '23514', null, 'unknown events are refused');
select lives_ok($$ insert into public.notification_preferences (user_id, muted_events) values ('a8000000-0000-0000-0000-000000000001', array['application_status']) on conflict (user_id) do update set user_id = excluded.user_id, muted_events = excluded.muted_events $$, 'upserting your own preferences works');
select throws_ok($$ update public.notification_preferences set user_id = 'a8000000-0000-0000-0000-000000000002' $$, '42501', null, 'preferences cannot be moved to another user');
select throws_ok($$ insert into public.notifications (user_id, title) values ('a8000000-0000-0000-0000-000000000001', 'Fake') $$, '42501', null, 'users cannot create notifications');
reset role;
insert into public.notifications (user_id, title, body, type) values ('a8000000-0000-0000-0000-000000000001', 'Application update', 'muted', 'info');
select is((select count(*)::int from public.notifications where user_id = 'a8000000-0000-0000-0000-000000000001' and body = 'muted'), 0, 'muted events are not stored');
insert into public.notifications (user_id, title, body, type) values ('a8000000-0000-0000-0000-000000000001', 'Interview scheduled', 'kept', 'action');
select is((select count(*)::int from public.notifications where user_id = 'a8000000-0000-0000-0000-000000000001' and body = 'kept'), 1, 'other events still arrive');

-- Mark read
set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select notifications from api.my_unread_counts()), 2, 'Jo has two unread notifications');
select is(api.mark_notifications_read(array[(select id from public.notifications where body = 'kept')]), 1, 'mark one read');
select ok((select read_at is not null from public.notifications where body = 'kept'), 'read_at is stamped');
select is(api.mark_notifications_read(), 1, 'mark the rest read');
select is((select notifications from api.my_unread_counts()), 0, 'nothing unread');
reset role;
select is((select count(*)::int from public.notifications where user_id = 'a8000000-0000-0000-0000-000000000003' and is_read), 0, 'marking read only touches your own notifications');

-- Chat: Jo writes twice, staff replies, Jo writes again
set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into t8 values ('jo', api.ensure_my_thread()::text);
select lives_ok(format($$ insert into public.messages (thread_id, sender_id, body) values (%L, 'a8000000-0000-0000-0000-000000000001', 'Hi Bria') $$, (select v from t8 where k = 'jo')), 'Jo writes');
select throws_ok(format($$ insert into public.messages (thread_id, sender_id, body) values (%L, 'a8000000-0000-0000-0000-000000000001', '   ') $$, (select v from t8 where k = 'jo')), '23514', null, 'blank messages are refused');
reset role;
update public.message_threads set owner_waiting_since = now() - interval '2 hours' where id = (select v::uuid from t8 where k = 'jo');
select ok((select awaiting_reply from public.message_threads where id = (select v::uuid from t8 where k = 'jo')), 'the thread is awaiting a reply');
select is((select count(*)::int from public.notifications where event = 'message' and entity_id = (select v::uuid from t8 where k = 'jo')), (select count(*)::int from public.profiles where role = 'admin'), 'unassigned threads alert every admin');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000005","role":"authenticated"}';
select ok((select awaiting_reply and unread_count = 1 and owner_label = 'Jo Eight' from api.staff_inbox() where thread_id = (select v::uuid from t8 where k = 'jo')), 'staff inbox shows Jo waiting with one unread');
select is((select count(*)::int from api.staff_inbox(true)), 0, 'nothing assigned to this staff member yet');
select lives_ok(format($$ insert into public.messages (thread_id, sender_id, body) values (%L, 'a8000000-0000-0000-0000-000000000005', 'Hi Jo, happy to help') $$, (select v from t8 where k = 'jo')), 'staff replies');
select throws_ok(format($$ update public.message_threads set assigned_staff_id = 'a8000000-0000-0000-0000-000000000002' where id = %L $$, (select v from t8 where k = 'jo')), '22023', null, 'threads cannot be assigned to a seeker');
select is((select count(*)::int from api.staff_inbox(true)), 1, 'replying assigns the thread to the replier');
select is((select count(*)::int from api.staff_inbox(false, true) where thread_id = (select v::uuid from t8 where k = 'jo')), 0, 'no longer awaiting a reply');
reset role;
select ok((select is_first_reply and replied_at - waiting_since >= interval '2 hours' from public.message_response_times where thread_id = (select v::uuid from t8 where k = 'jo')), 'the first reply time is recorded');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select messages from api.my_unread_counts()), 1, 'Jo has one unread message');
select is((select count(*)::int from public.message_response_times), 0, 'seekers cannot read response times');
select lives_ok(format($$ select api.mark_thread_read(%L) $$, (select v from t8 where k = 'jo')), 'Jo reads the thread');
select is((select messages from api.my_unread_counts()), 0, 'no unread messages');
select throws_ok($$ select * from api.staff_inbox() $$, '42501', null, 'seekers cannot open the staff inbox');
select lives_ok(format($$ insert into public.messages (thread_id, sender_id, body) values (%L, 'a8000000-0000-0000-0000-000000000001', 'One more thing') $$, (select v from t8 where k = 'jo')), 'Jo writes again');
reset role;
select is((select count(*)::int from public.notifications where user_id = 'a8000000-0000-0000-0000-000000000005' and event = 'message'), 1, 'now only the assigned staff member is alerted');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000005","role":"authenticated"}';
select is((select messages || '/' || awaiting_reply from api.my_unread_counts()), '2/1', 'staff unread messages and threads awaiting reply');
reset role;

-- Kai and the employer cannot see Jo's thread
set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.messages where thread_id = (select v::uuid from t8 where k = 'jo')), 0, 'Kai cannot read Jo''s messages');
select throws_ok(format($$ insert into public.messages (thread_id, sender_id, body) values (%L, 'a8000000-0000-0000-0000-000000000002', 'hi') $$, (select v from t8 where k = 'jo')), '42501', null, 'Kai cannot post in Jo''s thread');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000003","role":"authenticated"}';
insert into t8 values ('emp', api.ensure_my_thread()::text);
select is((select count(*)::int from public.message_threads), 1, 'the employer sees only their own thread');
select lives_ok(format($$ insert into public.messages (thread_id, sender_id, body) values (%L, 'a8000000-0000-0000-0000-000000000003', 'Any updates on the picker role?') $$, (select v from t8 where k = 'emp')), 'the employer writes to Bria');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000005","role":"authenticated"}';
select is((select owner_label from api.staff_inbox() where thread_id = (select v::uuid from t8 where k = 'emp')), 'Eight Co', 'employer threads are labeled by company');
reset role;

select * from finish();
rollback;
