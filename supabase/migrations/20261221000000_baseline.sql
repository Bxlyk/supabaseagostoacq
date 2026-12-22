-- Baseline: reconstructed from the live Agosto ACQ catalog on 2026-12-21.
--
-- The schema below already exists in project atqucgseyjmyeudvaxlm (it was built in the
-- Supabase dashboard). This file records it so every later change is a reviewed migration.
-- Because Docker was not available for `supabase db pull`, it was generated from the
-- catalog snapshot in docs/audit/schema-snapshot-2026-12-21/. It is marked as already
-- applied on the remote (`supabase migration repair --status applied`); do NOT re-run it there.
-- It is safe on a fresh local database.

create extension if not exists "uuid-ossp" with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create sequence if not exists public.invoice_number_seq start with 1000 increment by 1;

CREATE OR REPLACE FUNCTION public.generate_invoice_number()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.invoice_number is null or new.invoice_number = '' then
    new.invoice_number := 'INV-' || lpad(nextval('invoice_number_seq')::text, 4, '0');
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  );
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

create table public.profiles (
  id uuid not null,
  email text not null,
  full_name text,
  role text not null default 'seeker'::text,
  avatar_url text,
  phone text,
  location text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint profiles_pkey primary key (id),
  constraint profiles_role_check CHECK ((role = ANY (ARRAY['seeker'::text, 'client'::text, 'staff'::text, 'admin'::text]))),
  constraint profiles_email_key UNIQUE (email),
  constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE
);

create table public.seeker_profiles (
  id uuid not null,
  resume_url text,
  resume_text text,
  skills text[],
  experience_years integer default 0,
  education text,
  linkedin_url text,
  desired_title text,
  desired_salary text,
  job_type_preference text,
  ai_resume_score integer,
  ai_resume_grade text,
  ai_resume_feedback jsonb,
  onboarding_complete boolean default false,
  updated_at timestamptz default now(),
  constraint seeker_profiles_pkey primary key (id),
  constraint seeker_profiles_id_fkey FOREIGN KEY (id) REFERENCES profiles(id) ON DELETE CASCADE
);

create table public.client_profiles (
  id uuid not null,
  company_name text,
  company_size text,
  industry text,
  website text,
  billing_email text,
  assigned_staff_id uuid,
  onboarding_complete boolean default false,
  updated_at timestamptz default now(),
  constraint client_profiles_pkey primary key (id),
  constraint client_profiles_assigned_staff_id_fkey FOREIGN KEY (assigned_staff_id) REFERENCES profiles(id),
  constraint client_profiles_id_fkey FOREIGN KEY (id) REFERENCES profiles(id) ON DELETE CASCADE
);

create table public.job_orders (
  id uuid not null default extensions.uuid_generate_v4(),
  client_id uuid not null,
  assigned_staff_id uuid,
  title text not null,
  headcount integer default 1,
  job_type text,
  location text,
  salary_range text,
  requirements text,
  description text,
  status text default 'pending'::text,
  urgency text default 'normal'::text,
  start_date date,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint job_orders_pkey primary key (id),
  constraint job_orders_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'sourcing'::text, 'candidates_ready'::text, 'in_review'::text, 'filled'::text, 'cancelled'::text]))),
  constraint job_orders_job_type_check CHECK ((job_type = ANY (ARRAY['Full-time'::text, 'Part-time'::text, 'Contract'::text, 'Temp'::text]))),
  constraint job_orders_urgency_check CHECK ((urgency = ANY (ARRAY['low'::text, 'normal'::text, 'urgent'::text]))),
  constraint job_orders_client_id_fkey FOREIGN KEY (client_id) REFERENCES profiles(id) ON DELETE CASCADE,
  constraint job_orders_assigned_staff_id_fkey FOREIGN KEY (assigned_staff_id) REFERENCES profiles(id)
);

create table public.job_matches (
  id uuid not null default extensions.uuid_generate_v4(),
  seeker_id uuid not null,
  job_order_id uuid,
  job_title text not null,
  company text not null,
  location text,
  salary_range text,
  job_type text,
  source text,
  job_url text,
  description_snippet text,
  posted_date timestamptz,
  match_percentage integer,
  qualification_tag text,
  why_qualified text[],
  why_not_qualified text[],
  must_have_hits text[],
  missing_keywords text[],
  is_transferable boolean default false,
  transferable_rationale text,
  is_favorited boolean default false,
  is_hidden boolean default false,
  applied_at timestamptz,
  created_at timestamptz default now(),
  constraint job_matches_pkey primary key (id),
  constraint job_matches_qualification_tag_check CHECK ((qualification_tag = ANY (ARRAY['Qualified'::text, 'Borderline'::text, 'Not yet qualified'::text]))),
  constraint job_matches_match_percentage_check CHECK (((match_percentage >= 0) AND (match_percentage <= 100))),
  constraint job_matches_job_order_id_fkey FOREIGN KEY (job_order_id) REFERENCES job_orders(id) ON DELETE SET NULL,
  constraint job_matches_seeker_id_fkey FOREIGN KEY (seeker_id) REFERENCES profiles(id) ON DELETE CASCADE
);

create table public.applications (
  id uuid not null default extensions.uuid_generate_v4(),
  seeker_id uuid not null,
  job_match_id uuid,
  job_order_id uuid,
  job_title text not null,
  company text not null,
  status text default 'applied'::text,
  applied_at timestamptz default now(),
  notes text,
  staff_notes text,
  updated_at timestamptz default now(),
  constraint applications_pkey primary key (id),
  constraint applications_status_check CHECK ((status = ANY (ARRAY['applied'::text, 'reviewing'::text, 'interview'::text, 'offer'::text, 'hired'::text, 'declined'::text]))),
  constraint applications_seeker_id_fkey FOREIGN KEY (seeker_id) REFERENCES profiles(id) ON DELETE CASCADE,
  constraint applications_job_order_id_fkey FOREIGN KEY (job_order_id) REFERENCES job_orders(id) ON DELETE SET NULL,
  constraint applications_job_match_id_fkey FOREIGN KEY (job_match_id) REFERENCES job_matches(id) ON DELETE SET NULL
);

create table public.assessments (
  id uuid not null default extensions.uuid_generate_v4(),
  seeker_id uuid not null,
  type text,
  score integer,
  ai_feedback text,
  responses jsonb,
  completed_at timestamptz,
  created_at timestamptz default now(),
  constraint assessments_pkey primary key (id),
  constraint assessments_type_check CHECK ((type = ANY (ARRAY['skills'::text, 'problem_solving'::text, 'critical_thinking'::text]))),
  constraint assessments_seeker_id_fkey FOREIGN KEY (seeker_id) REFERENCES profiles(id) ON DELETE CASCADE
);

create table public.candidate_reviews (
  id uuid not null default extensions.uuid_generate_v4(),
  job_order_id uuid not null,
  seeker_id uuid not null,
  client_id uuid not null,
  decision text default 'pending'::text,
  client_notes text,
  reviewed_at timestamptz,
  created_at timestamptz default now(),
  constraint candidate_reviews_pkey primary key (id),
  constraint candidate_reviews_decision_check CHECK ((decision = ANY (ARRAY['yes'::text, 'no'::text, 'pending'::text]))),
  constraint candidate_reviews_job_order_id_seeker_id_key UNIQUE (job_order_id, seeker_id),
  constraint candidate_reviews_seeker_id_fkey FOREIGN KEY (seeker_id) REFERENCES profiles(id) ON DELETE CASCADE,
  constraint candidate_reviews_job_order_id_fkey FOREIGN KEY (job_order_id) REFERENCES job_orders(id) ON DELETE CASCADE,
  constraint candidate_reviews_client_id_fkey FOREIGN KEY (client_id) REFERENCES profiles(id) ON DELETE CASCADE
);

create table public.tasks (
  id uuid not null default extensions.uuid_generate_v4(),
  created_by uuid,
  assigned_to uuid,
  related_job_order_id uuid,
  related_client_id uuid,
  related_seeker_id uuid,
  title text not null,
  description text,
  priority text default 'normal'::text,
  status text default 'pending'::text,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint tasks_pkey primary key (id),
  constraint tasks_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text]))),
  constraint tasks_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'in_progress'::text, 'done'::text, 'cancelled'::text]))),
  constraint tasks_related_seeker_id_fkey FOREIGN KEY (related_seeker_id) REFERENCES profiles(id),
  constraint tasks_related_client_id_fkey FOREIGN KEY (related_client_id) REFERENCES profiles(id),
  constraint tasks_related_job_order_id_fkey FOREIGN KEY (related_job_order_id) REFERENCES job_orders(id) ON DELETE SET NULL,
  constraint tasks_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES profiles(id),
  constraint tasks_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id)
);

create table public.invoices (
  id uuid not null default extensions.uuid_generate_v4(),
  client_id uuid not null,
  created_by uuid,
  invoice_number text not null,
  description text,
  amount numeric not null,
  status text default 'draft'::text,
  due_date date,
  paid_at timestamptz,
  stripe_payment_intent text,
  line_items jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint invoices_pkey primary key (id),
  constraint invoices_invoice_number_key UNIQUE (invoice_number),
  constraint invoices_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'sent'::text, 'paid'::text, 'overdue'::text, 'cancelled'::text]))),
  constraint invoices_client_id_fkey FOREIGN KEY (client_id) REFERENCES profiles(id) ON DELETE CASCADE,
  constraint invoices_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id)
);

create table public.messages (
  id uuid not null default extensions.uuid_generate_v4(),
  sender_id uuid not null,
  recipient_id uuid,
  thread_id uuid,
  body text not null,
  is_read boolean default false,
  created_at timestamptz default now(),
  constraint messages_pkey primary key (id),
  constraint messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE,
  constraint messages_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES profiles(id) ON DELETE CASCADE
);

create table public.notifications (
  id uuid not null default extensions.uuid_generate_v4(),
  user_id uuid not null,
  title text not null,
  body text,
  type text,
  link text,
  is_read boolean default false,
  created_at timestamptz default now(),
  constraint notifications_pkey primary key (id),
  constraint notifications_type_check CHECK ((type = ANY (ARRAY['info'::text, 'success'::text, 'warning'::text, 'action'::text]))),
  constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);

alter table public.applications enable row level security;
alter table public.assessments enable row level security;
alter table public.candidate_reviews enable row level security;
alter table public.client_profiles enable row level security;
alter table public.invoices enable row level security;
alter table public.job_matches enable row level security;
alter table public.job_orders enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.profiles enable row level security;
alter table public.seeker_profiles enable row level security;
alter table public.tasks enable row level security;

create policy "applications_seeker" on public.applications as permissive for all to public
  using (((auth.uid() = seeker_id) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text])))))));
create policy "assessments_own" on public.assessments as permissive for all to public
  using (((auth.uid() = seeker_id) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text])))))));
create policy "candidate_reviews_access" on public.candidate_reviews as permissive for all to public
  using (((auth.uid() = client_id) OR (auth.uid() = seeker_id) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text])))))));
create policy "client_profiles_own" on public.client_profiles as permissive for all to public
  using ((auth.uid() = id));
create policy "client_profiles_staff" on public.client_profiles as permissive for select to public
  using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text]))))));
create policy "invoices_client" on public.invoices as permissive for select to public
  using (((auth.uid() = client_id) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text])))))));
create policy "invoices_staff_update" on public.invoices as permissive for update to public
  using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text]))))));
create policy "invoices_staff_write" on public.invoices as permissive for insert to public
  with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text]))))));
create policy "job_matches_seeker" on public.job_matches as permissive for all to public
  using (((auth.uid() = seeker_id) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text])))))));
create policy "job_orders_client" on public.job_orders as permissive for all to public
  using (((auth.uid() = client_id) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text])))))));
create policy "messages_access" on public.messages as permissive for all to public
  using (((auth.uid() = sender_id) OR (auth.uid() = recipient_id) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text])))))));
create policy "notifications_own" on public.notifications as permissive for all to public
  using ((auth.uid() = user_id));
create policy "Users can read own profile" on public.profiles as permissive for select to public
  using ((auth.uid() = id));
create policy "Users can update own profile" on public.profiles as permissive for update to public
  using ((auth.uid() = id));
create policy "seeker_profiles_own" on public.seeker_profiles as permissive for all to public
  using ((auth.uid() = id));
create policy "seeker_profiles_staff" on public.seeker_profiles as permissive for select to public
  using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text]))))));
create policy "tasks_access" on public.tasks as permissive for all to public
  using (((auth.uid() = assigned_to) OR (auth.uid() = created_by) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['staff'::text, 'admin'::text])))))));

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER set_invoice_number BEFORE INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION generate_invoice_number();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.job_orders FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
