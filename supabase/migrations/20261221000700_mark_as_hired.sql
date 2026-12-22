-- Phase 1 / migration 7: admin "Mark as hired", placement status tracking, user roles.
--
-- api.admin_mark_as_hired runs in ONE transaction (a plpgsql function) and:
--   1. creates the placement + its first history row
--   2. sets the application to 'hired'
--   3. increments openings_filled and marks the job order 'filled' when full
--   4. creates the placement-fee invoice (or leaves billing to timesheets for
--      temp / contract / temp-to-hire roles)
--   5. tells the employer by candidate code only (no name or contact details)

create or replace function api.admin_mark_as_hired(
  p_application_id uuid,
  p_hire_date date,
  p_start_date date default null,
  p_pay_rate numeric default null,
  p_pay_period text default null,
  p_fee_amount numeric default null,
  p_bill_rate numeric default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.applications%rowtype;
  v_job public.job_orders%rowtype;
  v_code text;
  v_billing text;
  v_placement uuid;
  v_invoice uuid;
  v_actor uuid := (select auth.uid());
begin
  if not (select private.is_admin()) then
    raise exception 'Only an admin can mark a candidate as hired' using errcode = '42501';
  end if;

  select * into v_app from public.applications where id = p_application_id for update;
  if not found then
    raise exception 'Application not found' using errcode = '22023';
  end if;
  if v_app.job_order_id is null then
    raise exception 'Only applications to an Agosto job order can be marked as hired' using errcode = '22023';
  end if;
  if v_app.status = 'hired' or exists (select 1 from public.placements where application_id = v_app.id) then
    raise exception 'This candidate is already marked as hired' using errcode = '22023';
  end if;

  select * into v_job from public.job_orders where id = v_app.job_order_id for update;
  if v_job.openings_filled >= v_job.openings then
    raise exception 'All openings on this job order are already filled' using errcode = '22023';
  end if;

  select sp.candidate_code into v_code from public.seeker_profiles sp where sp.id = v_app.seeker_id;

  v_billing := case when v_job.job_type in ('Contract', 'Temp', 'Temp-to-hire') then 'timesheet' else 'placement_fee' end;

  insert into public.placements (
    application_id, seeker_id, job_order_id, client_id, hire_date, start_date,
    job_type, billing_type, pay_rate, pay_period, fee_amount, bill_rate,
    status, status_date, recorded_by
  ) values (
    v_app.id, v_app.seeker_id, v_job.id, v_job.client_id, p_hire_date, p_start_date,
    v_job.job_type, v_billing, p_pay_rate, coalesce(p_pay_period, v_job.pay_period), p_fee_amount, p_bill_rate,
    'started', coalesce(p_start_date, p_hire_date), v_actor
  ) returning id into v_placement;

  insert into public.placement_status_history (placement_id, status, status_date, changed_by, note)
  values (v_placement, 'started', coalesce(p_start_date, p_hire_date), v_actor, p_note);

  update public.applications set status = 'hired' where id = v_app.id;

  update public.job_orders
     set openings_filled = openings_filled + 1,
         status = case when openings_filled + 1 >= openings then 'filled' else status end
   where id = v_job.id;

  -- Placement-fee invoice. Line items carry the candidate code, never a name.
  if v_billing = 'placement_fee' and coalesce(p_fee_amount, 0) > 0 then
    insert into public.invoices (
      client_id, created_by, description, amount, status, due_date,
      line_items, job_order_id, placement_id, invoice_type
    ) values (
      v_job.client_id, v_actor,
      'Placement fee: ' || v_job.title || ' (' || v_code || ')',
      p_fee_amount, 'draft', current_date + 30,
      jsonb_build_array(jsonb_build_object(
        'description', 'Placement fee: ' || v_job.title,
        'candidate_code', v_code,
        'quantity', 1,
        'amount', p_fee_amount
      )),
      v_job.id, v_placement, 'placement_fee'
    ) returning id into v_invoice;

    update public.placements set invoice_id = v_invoice where id = v_placement;
  end if;

  insert into public.notifications (user_id, title, body, type, link)
  values (
    v_job.client_id,
    'Hire confirmed: ' || v_code,
    v_code || ' is hired for ' || v_job.title || '.',
    'success',
    '/employer/jobs/' || v_job.id
  );

  return v_placement;
end;
$$;

-- ---------------------------------------------------------------------------
-- Placement status changes: always appended to history, never overwritten.
-- A fall-off (did not start / left during guarantee) reopens the opening.
-- ---------------------------------------------------------------------------
create or replace function api.admin_set_placement_status(
  p_placement_id uuid,
  p_status text,
  p_status_date date default current_date,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pl public.placements%rowtype;
  v_actor uuid := (select auth.uid());
begin
  if not (select private.is_admin()) then
    raise exception 'Only an admin can change a placement status' using errcode = '42501';
  end if;

  if p_status not in ('started', 'did_not_start', 'left_during_guarantee', 'converted', 'ended') then
    raise exception 'Unknown placement status' using errcode = '22023';
  end if;

  select * into v_pl from public.placements where id = p_placement_id for update;
  if not found then
    raise exception 'Placement not found' using errcode = '22023';
  end if;
  if v_pl.status = p_status then
    raise exception 'Placement is already %', p_status using errcode = '22023';
  end if;

  update public.placements
     set status = p_status, status_date = p_status_date
   where id = p_placement_id;

  insert into public.placement_status_history (placement_id, status, status_date, changed_by, note)
  values (p_placement_id, p_status, p_status_date, v_actor, p_note);

  if p_status in ('did_not_start', 'left_during_guarantee')
     and v_pl.status not in ('did_not_start', 'left_during_guarantee') then
    update public.job_orders
       set openings_filled = greatest(openings_filled - 1, 0),
           status = case when status = 'filled' then 'sourcing' else status end
     where id = v_pl.job_order_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: assign staff / admin roles (sign-up can only create seeker or client)
-- ---------------------------------------------------------------------------
create or replace function api.admin_set_user_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'Only an admin can change a role' using errcode = '42501';
  end if;

  if p_role not in ('seeker', 'client', 'staff', 'admin') then
    raise exception 'Unknown role' using errcode = '22023';
  end if;

  update public.profiles set role = p_role where id = p_user_id;
  if not found then
    raise exception 'User not found' using errcode = '22023';
  end if;

  if p_role = 'client' then
    insert into public.client_profiles (id) values (p_user_id) on conflict (id) do nothing;
  elsif p_role = 'seeker' then
    insert into public.seeker_profiles (id) values (p_user_id) on conflict (id) do nothing;
  end if;
end;
$$;

revoke execute on function api.admin_mark_as_hired(uuid, date, date, numeric, text, numeric, numeric, text) from public, anon;
revoke execute on function api.admin_set_placement_status(uuid, text, date, text) from public, anon;
revoke execute on function api.admin_set_user_role(uuid, text) from public, anon;
grant execute on function api.admin_mark_as_hired(uuid, date, date, numeric, text, numeric, numeric, text) to authenticated;
grant execute on function api.admin_set_placement_status(uuid, text, date, text) to authenticated;
grant execute on function api.admin_set_user_role(uuid, text) to authenticated;
