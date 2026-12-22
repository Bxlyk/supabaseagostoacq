-- Phase 1 / migration 4: staffing core.
--   numeric pay (replaces free-text salary), job order pipeline, openings filled,
--   candidate codes + redacted resume, candidate_reviews linked to applications,
--   interviews, placements, placement_status_history, timesheets, invoices tied to
--   job orders / placements, staff-only application notes, FK indexes.
-- All affected tables were empty when this was written (see audit), so NOT NULL
-- additions and column drops carry no data risk.

-- ---------------------------------------------------------------------------
-- job_orders: numeric pay, openings, pipeline
-- ---------------------------------------------------------------------------
alter table public.job_orders rename column headcount to openings;
alter table public.job_orders drop column salary_range;

alter table public.job_orders
  add column pay_min numeric(12, 2),
  add column pay_max numeric(12, 2),
  add column pay_period text,
  add column openings_filled integer not null default 0;

alter table public.job_orders alter column openings set not null;
alter table public.job_orders alter column openings set default 1;

alter table public.job_orders
  add constraint job_orders_openings_check check (openings >= 1),
  add constraint job_orders_openings_filled_check check (openings_filled >= 0 and openings_filled <= openings),
  add constraint job_orders_pay_period_check check (pay_period is null or pay_period in ('hour', 'week', 'month', 'year')),
  add constraint job_orders_pay_range_check check (pay_min is null or pay_max is null or pay_min <= pay_max),
  add constraint job_orders_pay_nonneg_check check ((pay_min is null or pay_min >= 0) and (pay_max is null or pay_max >= 0));

alter table public.job_orders drop constraint job_orders_job_type_check;
alter table public.job_orders
  add constraint job_orders_job_type_check
  check (job_type in ('Full-time', 'Part-time', 'Contract', 'Temp', 'Temp-to-hire'));

-- E2 pipeline: Received -> Sourcing -> Interviewing -> Filled (plus Closed / Cancelled).
alter table public.job_orders drop constraint job_orders_status_check;
alter table public.job_orders alter column status set default 'received';
alter table public.job_orders
  add constraint job_orders_status_check
  check (status in ('received', 'sourcing', 'interviewing', 'filled', 'closed', 'cancelled'));

-- ---------------------------------------------------------------------------
-- Salary as numbers on job_matches and seeker_profiles
-- ---------------------------------------------------------------------------
alter table public.job_matches drop column salary_range;
alter table public.job_matches
  add column salary_min numeric(12, 2),
  add column salary_max numeric(12, 2),
  add constraint job_matches_salary_range_check check (salary_min is null or salary_max is null or salary_min <= salary_max);

alter table public.seeker_profiles drop column desired_salary;
alter table public.seeker_profiles
  add column desired_salary_min numeric(12, 2),
  add column desired_salary_max numeric(12, 2),
  add constraint seeker_profiles_salary_range_check
    check (desired_salary_min is null or desired_salary_max is null or desired_salary_min <= desired_salary_max);

-- ---------------------------------------------------------------------------
-- Candidate code (what employers see instead of a name) + redacted resume
-- ---------------------------------------------------------------------------
create sequence public.candidate_code_seq start with 1000 increment by 1;
grant usage on sequence public.candidate_code_seq to authenticated;

alter table public.seeker_profiles
  add column candidate_code text not null default ('C-' || nextval('public.candidate_code_seq'::regclass)::text),
  add column redacted_resume_text text,
  add constraint seeker_profiles_candidate_code_key unique (candidate_code);

-- ---------------------------------------------------------------------------
-- Staff-only application notes. Row-level security cannot hide a column from a
-- seeker who can read their own application row, so staff notes get their own table.
-- ---------------------------------------------------------------------------
create table public.application_staff_notes (
  application_id uuid primary key references public.applications (id) on delete cascade,
  notes text not null default '',
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.application_staff_notes (application_id, notes)
select id, staff_notes from public.applications
 where staff_notes is not null and staff_notes <> '';

alter table public.applications drop column staff_notes;

create trigger set_updated_at
  before update on public.application_staff_notes
  for each row execute function public.handle_updated_at();
alter table public.application_staff_notes enable row level security;

-- ---------------------------------------------------------------------------
-- candidate_reviews: link to applications, recruiter note, yes/no syncs back
-- ---------------------------------------------------------------------------
alter table public.candidate_reviews rename column client_notes to client_note_to_bria;
alter table public.candidate_reviews
  add column application_id uuid not null references public.applications (id) on delete cascade,
  add column recruiter_note text,
  add constraint candidate_reviews_application_id_key unique (application_id);

-- A review must be internally consistent (client owns the job order; the
-- application belongs to that seeker and job order).
create or replace function public.validate_candidate_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.job_orders jo
     where jo.id = new.job_order_id and jo.client_id = new.client_id
  ) then
    raise exception 'candidate_reviews.client_id must own the job order';
  end if;

  if not exists (
    select 1 from public.applications a
     where a.id = new.application_id
       and a.seeker_id = new.seeker_id
       and a.job_order_id = new.job_order_id
  ) then
    raise exception 'candidate_reviews must match its application (seeker and job order)';
  end if;

  return new;
end;
$$;

revoke execute on function public.validate_candidate_review() from public, anon, authenticated;

create trigger validate_candidate_review
  before insert or update of job_order_id, seeker_id, client_id, application_id
  on public.candidate_reviews
  for each row execute function public.validate_candidate_review();

-- Employer "yes" -> application moves to interview; "no" -> declined.
-- Only moves applications that are still applied / reviewing.
create or replace function public.sync_review_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.decision is distinct from old.decision and new.decision in ('yes', 'no') then
    update public.applications
       set status = case new.decision when 'yes' then 'interview' else 'declined' end
     where id = new.application_id
       and status in ('applied', 'reviewing');
  end if;
  return new;
end;
$$;

revoke execute on function public.sync_review_decision() from public, anon, authenticated;

create trigger sync_review_decision
  after update of decision on public.candidate_reviews
  for each row execute function public.sync_review_decision();

-- ---------------------------------------------------------------------------
-- invoices: tie to job orders and placements
-- ---------------------------------------------------------------------------
alter table public.invoices
  add column job_order_id uuid references public.job_orders (id) on delete set null,
  add column invoice_type text not null default 'other'
    check (invoice_type in ('placement_fee', 'timesheet', 'other'));

-- The original trigger function resolved the sequence through the caller's
-- search_path, which fails once search_path is pinned. Qualify it and pin it.
create or replace function public.generate_invoice_number()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.invoice_number is null or new.invoice_number = '' then
    new.invoice_number := 'INV-' || lpad(nextval('public.invoice_number_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- interviews
-- ---------------------------------------------------------------------------
create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  job_order_id uuid references public.job_orders (id) on delete set null,
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid references public.profiles (id) on delete set null,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 30 check (duration_minutes > 0),
  format text not null default 'video' check (format in ('phone', 'video', 'onsite')),
  location_or_link text,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled', 'no_show')),
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index interviews_application_id_idx on public.interviews (application_id);
create index interviews_seeker_id_scheduled_at_idx on public.interviews (seeker_id, scheduled_at);
create index interviews_job_order_id_idx on public.interviews (job_order_id);
create index interviews_client_id_idx on public.interviews (client_id);

create trigger set_updated_at
  before update on public.interviews
  for each row execute function public.handle_updated_at();
alter table public.interviews enable row level security;

-- ---------------------------------------------------------------------------
-- placements, placement_status_history, timesheets
-- ---------------------------------------------------------------------------
create table public.placements (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.applications (id) on delete restrict,
  seeker_id uuid not null references public.profiles (id) on delete restrict,
  job_order_id uuid not null references public.job_orders (id) on delete restrict,
  client_id uuid not null references public.profiles (id) on delete restrict,
  hire_date date not null,
  start_date date,
  job_type text not null check (job_type in ('Full-time', 'Part-time', 'Contract', 'Temp', 'Temp-to-hire')),
  billing_type text not null check (billing_type in ('placement_fee', 'timesheet')),
  pay_rate numeric(12, 2) check (pay_rate is null or pay_rate >= 0),
  pay_period text check (pay_period is null or pay_period in ('hour', 'week', 'month', 'year')),
  fee_amount numeric(12, 2) check (fee_amount is null or fee_amount >= 0),
  bill_rate numeric(12, 2) check (bill_rate is null or bill_rate >= 0),
  status text not null default 'started'
    check (status in ('started', 'did_not_start', 'left_during_guarantee', 'converted', 'ended')),
  status_date date not null default current_date,
  recorded_by uuid references public.profiles (id) on delete set null,
  invoice_id uuid references public.invoices (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index placements_seeker_id_idx on public.placements (seeker_id);
create index placements_job_order_id_idx on public.placements (job_order_id);
create index placements_client_id_idx on public.placements (client_id);
create index placements_hire_date_idx on public.placements (hire_date);
create index placements_recorded_by_idx on public.placements (recorded_by);
create index placements_invoice_id_idx on public.placements (invoice_id);

create trigger set_updated_at
  before update on public.placements
  for each row execute function public.handle_updated_at();
alter table public.placements enable row level security;

alter table public.invoices
  add column placement_id uuid references public.placements (id) on delete set null;

create table public.placement_status_history (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements (id) on delete cascade,
  status text not null
    check (status in ('started', 'did_not_start', 'left_during_guarantee', 'converted', 'ended')),
  status_date date not null default current_date,
  changed_by uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index placement_status_history_placement_id_idx
  on public.placement_status_history (placement_id, created_at);
create index placement_status_history_changed_by_idx on public.placement_status_history (changed_by);
alter table public.placement_status_history enable row level security;

create table public.timesheets (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements (id) on delete cascade,
  week_start date not null,
  hours numeric(6, 2) not null default 0 check (hours >= 0 and hours <= 168),
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'approved', 'rejected', 'billed')),
  notes text,
  submitted_by uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  invoice_id uuid references public.invoices (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint timesheets_placement_week_key unique (placement_id, week_start),
  constraint timesheets_week_start_monday check (extract(isodow from week_start) = 1)
);

create index timesheets_invoice_id_idx on public.timesheets (invoice_id);
create index timesheets_status_idx on public.timesheets (status);

create trigger set_updated_at
  before update on public.timesheets
  for each row execute function public.handle_updated_at();
alter table public.timesheets enable row level security;

-- ---------------------------------------------------------------------------
-- Indexes on existing foreign keys (and common filters)
-- ---------------------------------------------------------------------------
create index applications_seeker_id_idx on public.applications (seeker_id);
create index applications_job_order_id_idx on public.applications (job_order_id);
create index applications_job_match_id_idx on public.applications (job_match_id);
create index applications_status_idx on public.applications (status);
create index assessments_seeker_id_idx on public.assessments (seeker_id);
create index candidate_reviews_client_id_idx on public.candidate_reviews (client_id);
create index candidate_reviews_seeker_id_idx on public.candidate_reviews (seeker_id);
create index candidate_reviews_decision_idx on public.candidate_reviews (decision);
create index client_profiles_assigned_staff_id_idx on public.client_profiles (assigned_staff_id);
create index invoices_client_id_idx on public.invoices (client_id);
create index invoices_created_by_idx on public.invoices (created_by);
create index invoices_job_order_id_idx on public.invoices (job_order_id);
create index invoices_placement_id_idx on public.invoices (placement_id);
create index job_matches_seeker_id_idx on public.job_matches (seeker_id);
create index job_matches_job_order_id_idx on public.job_matches (job_order_id);
create index job_orders_client_id_idx on public.job_orders (client_id);
create index job_orders_assigned_staff_id_idx on public.job_orders (assigned_staff_id);
create index job_orders_status_idx on public.job_orders (status);
create index notifications_user_id_is_read_idx on public.notifications (user_id, is_read);
create index tasks_assigned_to_idx on public.tasks (assigned_to);
create index tasks_created_by_idx on public.tasks (created_by);
create index tasks_related_job_order_id_idx on public.tasks (related_job_order_id);
create index tasks_related_client_id_idx on public.tasks (related_client_id);
create index tasks_related_seeker_id_idx on public.tasks (related_seeker_id);
create index application_staff_notes_updated_by_idx on public.application_staff_notes (updated_by);
create index interviews_created_by_idx on public.interviews (created_by);
create index timesheets_submitted_by_idx on public.timesheets (submitted_by);
create index timesheets_approved_by_idx on public.timesheets (approved_by);
