-- Phase 1 / migration 8: storage buckets and policies.
--   resumes           private. Files live under {user_id}/... Owner and staff can read.
--   resumes-redacted  private. Staff only. Employers receive signed URLs from a server
--                     route that first checks the review belongs to their job order.
--   avatars           public read. Owner writes under {user_id}/...

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('resumes', 'resumes', false, 10485760,
   array['application/pdf', 'application/msword',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']),
  ('resumes-redacted', 'resumes-redacted', false, 10485760,
   array['application/pdf', 'text/plain']),
  ('avatars', 'avatars', true, 2097152,
   array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- resumes
create policy resumes_select_own on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resumes_select_staff on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes' and (select private.is_staff()));
create policy resumes_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resumes_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resumes_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- resumes-redacted (staff only; no client policy on purpose)
create policy resumes_redacted_select_staff on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes-redacted' and (select private.is_staff()));
create policy resumes_redacted_insert_staff on storage.objects
  for insert to authenticated
  with check (bucket_id = 'resumes-redacted' and (select private.is_staff()));
create policy resumes_redacted_update_staff on storage.objects
  for update to authenticated
  using (bucket_id = 'resumes-redacted' and (select private.is_staff()))
  with check (bucket_id = 'resumes-redacted' and (select private.is_staff()));
create policy resumes_redacted_delete_staff on storage.objects
  for delete to authenticated
  using (bucket_id = 'resumes-redacted' and (select private.is_staff()));

-- avatars
create policy avatars_select_all on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars');
create policy avatars_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
