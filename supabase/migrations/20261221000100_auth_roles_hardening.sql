-- Phase 1 / migration 1: role helpers, sign-up trigger, role lock.
--
-- Fixes (see docs/audit/2026-12-21-supabase-audit.md):
--   #1 any user could set role = 'admin' on their own profile
--   #2 handle_new_user ignored the chosen role, created no seeker/client row,
--      and was SECURITY DEFINER without a pinned search_path

-- ---------------------------------------------------------------------------
-- Private schema for helpers. It is NOT exposed through the API.
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid());
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.current_app_role()) in ('staff', 'admin'), false);
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.current_app_role()) = 'admin', false);
$$;

-- True when the statement is running directly as an API role (PostgREST). It is
-- false inside SECURITY DEFINER functions and for the service role / migrations,
-- which lets guard triggers restrict API callers only.
create or replace function private.is_api_caller()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('authenticated', 'anon');
$$;

revoke execute on function private.current_app_role() from public, anon;
revoke execute on function private.is_staff() from public, anon;
revoke execute on function private.is_admin() from public, anon;
revoke execute on function private.is_api_caller() from public, anon;
grant execute on function private.current_app_role() to authenticated;
grant execute on function private.is_staff() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_api_caller() to authenticated;

-- ---------------------------------------------------------------------------
-- Sign-up: create profiles + seeker_profiles / client_profiles with the right role.
-- Only 'seeker' and 'client' can be chosen at sign-up. staff/admin are assigned
-- by an admin (api.admin_set_user_role). Anything else falls back to 'seeker'.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  v_role := case
    when new.raw_user_meta_data ->> 'role' in ('seeker', 'client')
      then new.raw_user_meta_data ->> 'role'
    else 'seeker'
  end;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    v_role
  );

  if v_role = 'client' then
    insert into public.client_profiles (id, company_name)
    values (new.id, nullif(new.raw_user_meta_data ->> 'company_name', ''));
  else
    insert into public.seeker_profiles (id) values (new.id);
  end if;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Keep profiles.email in step with auth.users.email.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

revoke execute on function public.handle_user_email_change() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- Backfill: any profile without its role-specific row (the one pre-existing user).
insert into public.seeker_profiles (id)
select p.id from public.profiles p
where p.role = 'seeker'
  and not exists (select 1 from public.seeker_profiles s where s.id = p.id);

insert into public.client_profiles (id)
select p.id from public.profiles p
where p.role = 'client'
  and not exists (select 1 from public.client_profiles c where c.id = p.id);

-- ---------------------------------------------------------------------------
-- Role lock: only an admin (or a trusted server context) may change a role.
-- RLS/column grants in the RLS migration also stop API callers from touching
-- role and email; this trigger is the second line of defense.
-- ---------------------------------------------------------------------------
create or replace function private.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and (select private.is_api_caller())
     and not (select private.is_admin()) then
    raise exception 'Only an admin can change a role' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row
  execute function private.protect_profile_role();
