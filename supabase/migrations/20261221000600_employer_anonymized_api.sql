-- Phase 1 / migration 6: the `api` schema and the anonymized employer functions.
--
-- SECURITY RULE: employers never receive candidate names or contact details.
-- Employers (role 'client') have no table access to seekers, applications or
-- reviews (see the RLS migration). They call these SECURITY DEFINER functions,
-- which check ownership and only ever select non-identifying columns:
--   candidate_code, match %, matching skills / gaps, recruiter note, redacted resume.
-- Never add profiles.full_name / email / phone, seeker_profiles.linkedin_url /
-- resume_url / resume_text, or job_matches fields that echo them, to these results.

create schema if not exists api;
grant usage on schema api to authenticated;
revoke all on schema api from anon;

-- ---------------------------------------------------------------------------
-- Employer: review queue (E1 / E4)
-- ---------------------------------------------------------------------------
create or replace function api.employer_review_queue()
returns table (
  review_id uuid,
  job_order_id uuid,
  job_title text,
  candidate_code text,
  match_percentage integer,
  qualification_tag text,
  matching_skills text[],
  skill_gaps text[],
  recruiter_note text,
  redacted_resume_text text,
  decision text,
  submitted_at timestamptz,
  reviewed_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    cr.id,
    jo.id,
    jo.title,
    sp.candidate_code,
    jm.match_percentage,
    jm.qualification_tag,
    jm.must_have_hits,
    jm.missing_keywords,
    cr.recruiter_note,
    sp.redacted_resume_text,
    cr.decision,
    cr.created_at,
    cr.reviewed_at
  from public.candidate_reviews cr
  join public.job_orders jo on jo.id = cr.job_order_id
  join public.seeker_profiles sp on sp.id = cr.seeker_id
  left join lateral (
    select m.match_percentage, m.qualification_tag, m.must_have_hits, m.missing_keywords
      from public.job_matches m
     where m.seeker_id = cr.seeker_id
       and m.job_order_id = cr.job_order_id
     order by m.created_at desc
     limit 1
  ) jm on true
  where jo.client_id = (select auth.uid())
    and (select private.current_app_role()) = 'client'
  order by (cr.decision = 'pending') desc, cr.created_at;
$$;

-- ---------------------------------------------------------------------------
-- Employer: yes / no with an optional note back to Bria (E4)
-- ---------------------------------------------------------------------------
create or replace function api.employer_submit_review(
  p_review_id uuid,
  p_decision text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_review public.candidate_reviews%rowtype;
  v_code text;
  v_title text;
  v_assigned uuid;
begin
  if (select private.current_app_role()) is distinct from 'client' then
    raise exception 'Only employers can review candidates' using errcode = '42501';
  end if;

  if p_decision not in ('yes', 'no') then
    raise exception 'Decision must be yes or no' using errcode = '22023';
  end if;

  select cr.* into v_review
    from public.candidate_reviews cr
    join public.job_orders jo on jo.id = cr.job_order_id
   where cr.id = p_review_id
     and jo.client_id = (select auth.uid())
   for update of cr;

  if not found then
    raise exception 'Review not found' using errcode = '42501';
  end if;

  if v_review.decision <> 'pending' then
    raise exception 'This candidate has already been reviewed' using errcode = '22023';
  end if;

  update public.candidate_reviews
     set decision = p_decision,
         client_note_to_bria = nullif(btrim(p_note), ''),
         reviewed_at = now()
   where id = p_review_id;

  select sp.candidate_code into v_code from public.seeker_profiles sp where sp.id = v_review.seeker_id;
  select jo.title, jo.assigned_staff_id into v_title, v_assigned
    from public.job_orders jo where jo.id = v_review.job_order_id;

  insert into public.notifications (user_id, title, body, type, link)
  select p.id,
         'Employer reviewed ' || v_code,
         v_code || ' for ' || v_title || ': ' || upper(p_decision),
         case p_decision when 'yes' then 'success' else 'info' end,
         '/staff/reviews/' || p_review_id
    from public.profiles p
   where (v_assigned is not null and p.id = v_assigned)
      or (v_assigned is null and p.role = 'admin');
end;
$$;

-- ---------------------------------------------------------------------------
-- Employer: hires, shown by candidate code only (E1 / E2 / E5)
-- ---------------------------------------------------------------------------
create or replace function api.employer_placements()
returns table (
  placement_id uuid,
  job_order_id uuid,
  job_title text,
  candidate_code text,
  hire_date date,
  start_date date,
  job_type text,
  status text,
  status_date date
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    pl.id,
    jo.id,
    jo.title,
    sp.candidate_code,
    pl.hire_date,
    pl.start_date,
    pl.job_type,
    pl.status,
    pl.status_date
  from public.placements pl
  join public.job_orders jo on jo.id = pl.job_order_id
  join public.seeker_profiles sp on sp.id = pl.seeker_id
  where pl.client_id = (select auth.uid())
    and (select private.current_app_role()) = 'client'
  order by pl.hire_date desc;
$$;

-- ---------------------------------------------------------------------------
-- Staff: submit a candidate to the employer (creates the pending review)
-- ---------------------------------------------------------------------------
create or replace function api.staff_submit_candidate(
  p_application_id uuid,
  p_recruiter_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.applications%rowtype;
  v_client uuid;
  v_title text;
  v_review uuid;
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;

  select * into v_app from public.applications where id = p_application_id for update;
  if not found or v_app.job_order_id is null then
    raise exception 'Application not found or not linked to a job order' using errcode = '22023';
  end if;

  select jo.client_id, jo.title into v_client, v_title
    from public.job_orders jo where jo.id = v_app.job_order_id;

  insert into public.candidate_reviews
    (job_order_id, seeker_id, client_id, application_id, recruiter_note)
  values
    (v_app.job_order_id, v_app.seeker_id, v_client, v_app.id, nullif(btrim(p_recruiter_note), ''))
  returning id into v_review;

  if v_app.status = 'applied' then
    update public.applications set status = 'reviewing' where id = v_app.id;
  end if;

  -- The employer is told a candidate is ready, never who.
  insert into public.notifications (user_id, title, body, type, link)
  values (
    v_client,
    'New candidate ready for review',
    'A candidate is ready for your review for ' || v_title || '.',
    'action',
    '/employer/candidates'
  );

  return v_review;
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff: write the redacted resume an employer will see.
-- Refuses text that still contains the candidate's name, email or phone.
-- ---------------------------------------------------------------------------
create or replace function api.staff_set_redacted_resume(
  p_seeker_id uuid,
  p_text text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_email text;
  v_phone_digits text;
  v_haystack_digits text;
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;

  select btrim(coalesce(p.full_name, '')), lower(coalesce(p.email, '')),
         regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')
    into v_name, v_email, v_phone_digits
    from public.profiles p where p.id = p_seeker_id;

  if not found then
    raise exception 'Seeker not found' using errcode = '22023';
  end if;

  v_haystack_digits := regexp_replace(coalesce(p_text, ''), '\D', '', 'g');

  if length(v_name) >= 3 and p_text ilike '%' || v_name || '%' then
    raise exception 'Redacted resume still contains the candidate name' using errcode = '22023';
  end if;
  if length(v_email) >= 5 and lower(p_text) like '%' || v_email || '%' then
    raise exception 'Redacted resume still contains the candidate email' using errcode = '22023';
  end if;
  if length(v_phone_digits) >= 7 and position(v_phone_digits in v_haystack_digits) > 0 then
    raise exception 'Redacted resume still contains the candidate phone number' using errcode = '22023';
  end if;

  update public.seeker_profiles
     set redacted_resume_text = p_text
   where id = p_seeker_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Chat: make sure my thread exists, mark a thread read
-- ---------------------------------------------------------------------------
create or replace function api.ensure_my_thread()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_id uuid;
begin
  v_kind := case (select private.current_app_role())
    when 'seeker' then 'seeker_bria'
    when 'client' then 'client_bria'
    else null
  end;

  if v_kind is null then
    raise exception 'Only seekers and employers have a Bria thread' using errcode = '42501';
  end if;

  insert into public.message_threads (owner_id, kind)
  values ((select auth.uid()), v_kind)
  on conflict (owner_id, kind) do nothing;

  select id into v_id
    from public.message_threads
   where owner_id = (select auth.uid()) and kind = v_kind;

  return v_id;
end;
$$;

create or replace function api.mark_thread_read(p_thread_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (
    (select private.is_staff())
    or exists (
      select 1 from public.message_threads t
       where t.id = p_thread_id and t.owner_id = (select auth.uid())
    )
  ) then
    raise exception 'Thread not found' using errcode = '42501';
  end if;

  update public.messages
     set is_read = true
   where thread_id = p_thread_id
     and sender_id <> (select auth.uid())
     and not is_read;
end;
$$;

-- ---------------------------------------------------------------------------
-- Execution rights: signed-in users only; each function checks its own role.
-- ---------------------------------------------------------------------------
revoke execute on function api.employer_review_queue() from public, anon;
revoke execute on function api.employer_submit_review(uuid, text, text) from public, anon;
revoke execute on function api.employer_placements() from public, anon;
revoke execute on function api.staff_submit_candidate(uuid, text) from public, anon;
revoke execute on function api.staff_set_redacted_resume(uuid, text) from public, anon;
revoke execute on function api.ensure_my_thread() from public, anon;
revoke execute on function api.mark_thread_read(uuid) from public, anon;

grant execute on function api.employer_review_queue() to authenticated;
grant execute on function api.employer_submit_review(uuid, text, text) to authenticated;
grant execute on function api.employer_placements() to authenticated;
grant execute on function api.staff_submit_candidate(uuid, text) to authenticated;
grant execute on function api.staff_set_redacted_resume(uuid, text) to authenticated;
grant execute on function api.ensure_my_thread() to authenticated;
grant execute on function api.mark_thread_read(uuid) to authenticated;
