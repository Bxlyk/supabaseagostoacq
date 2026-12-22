-- Guard triggers on profiles, seeker_profiles, client_profiles and job_orders call
-- private.is_api_caller() / private.is_staff(). They are meant to let trusted
-- server contexts (service_role) through, but service_role had no usage on the
-- private schema, so any server-side update failed with "permission denied".

grant usage on schema private to service_role;

grant execute on function private.current_app_role() to service_role;
grant execute on function private.is_staff() to service_role;
grant execute on function private.is_admin() to service_role;
grant execute on function private.is_api_caller() to service_role;
