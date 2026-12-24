-- Backend step 9: seeker tools.
--
-- search_plans, cover_letters, networking_contacts, outreach_messages,
-- interview_sessions + interview_session_answers, resume_shares + resume_share_comments,
-- learning_content + learning_progress.
--
-- Rules: seekers own their rows; links to matches, applications, contacts and resumes must
-- be their own; staff can read (coaching); employers see none of it. AI scores and feedback
-- on mock interviews are server-only. Shared resumes are read and commented on through
-- service-role functions called by the server (no anon access).

-- ---------------------------------------------------------------------------
-- Search plan (one per seeker)
-- ---------------------------------------------------------------------------
create table public.search_plans (
  seeker_id uuid primary key references public.profiles (id) on delete cascade,
  target_title text check (target_title is null or char_length(target_title) <= 200),
  target_location text check (target_location is null or char_length(target_location) <= 200),
  target_salary_min numeric(12, 2) check (target_salary_min is null or target_salary_min >= 0),
  target_date date,
  stage text not null default 'target' check (stage in ('target', 'resume', 'applying', 'interview', 'offer', 'hired')),
  stage_changed_at timestamptz not null default now(),
  checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array' and jsonb_array_length(checklist) <= 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at
  before update on public.search_plans
  for each row execute function public.handle_updated_at();

alter table public.search_plans enable row level security;
revoke all on public.search_plans from anon, authenticated;
grant select on public.search_plans to authenticated;
grant insert (seeker_id, target_title, target_location, target_salary_min, target_date, stage, checklist) on public.search_plans to authenticated;
grant update (target_title, target_location, target_salary_min, target_date, stage, checklist) on public.search_plans to authenticated;

create policy search_plans_select on public.search_plans
  for select to authenticated using (seeker_id = (select auth.uid()) or (select private.is_staff()));
create policy search_plans_insert on public.search_plans
  for insert to authenticated
  with check (seeker_id = (select auth.uid()) and (select private.current_app_role()) = 'seeker');
create policy search_plans_update on public.search_plans
  for update to authenticated
  using (seeker_id = (select auth.uid())) with check (seeker_id = (select auth.uid()));

create or replace function private.search_stage_rank(p_stage text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select array_position(array['target', 'resume', 'applying', 'interview', 'offer', 'hired'], p_stage);
$$;

revoke execute on function private.search_stage_rank(text) from public, anon;
grant execute on function private.search_stage_rank(text) to authenticated, service_role;

create or replace function private.stamp_search_stage()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    new.stage_changed_at := now();
  end if;
  return new;
end;
$$;

create trigger stamp_search_stage
  before insert or update of stage on public.search_plans
  for each row execute function private.stamp_search_stage();

-- Moves a plan forward (never back) when the seeker's activity shows progress.
create or replace function private.advance_search_plan(p_seeker_id uuid, p_stage text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.search_plans
     set stage = p_stage
   where seeker_id = p_seeker_id
     and private.search_stage_rank(stage) < private.search_stage_rank(p_stage);
$$;

revoke execute on function private.advance_search_plan(uuid, text) from public, anon, authenticated;

create or replace function private.on_activity_advance_plan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'resumes' then
    perform private.advance_search_plan(new.seeker_id, 'resume');
  elsif new.status in ('applied', 'reviewing') then
    perform private.advance_search_plan(new.seeker_id, 'applying');
  elsif new.status = 'interview' then
    perform private.advance_search_plan(new.seeker_id, 'interview');
  elsif new.status = 'offer' then
    perform private.advance_search_plan(new.seeker_id, 'offer');
  elsif new.status = 'hired' then
    perform private.advance_search_plan(new.seeker_id, 'hired');
  end if;
  return new;
end;
$$;

revoke execute on function private.on_activity_advance_plan() from public, anon, authenticated;

create trigger advance_search_plan
  after insert or update of status on public.applications
  for each row execute function private.on_activity_advance_plan();

create trigger advance_search_plan
  after insert on public.resumes
  for each row execute function private.on_activity_advance_plan();

-- Creates the caller's plan with the default checklist if missing.
create or replace function api.ensure_my_search_plan()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_stage text;
begin
  if (select private.current_app_role()) is distinct from 'seeker' then
    raise exception 'Only job seekers have a search plan' using errcode = '42501';
  end if;

  select case
           when exists (select 1 from public.applications a where a.seeker_id = v_uid and a.status = 'hired') then 'hired'
           when exists (select 1 from public.applications a where a.seeker_id = v_uid and a.status = 'offer') then 'offer'
           when exists (select 1 from public.applications a where a.seeker_id = v_uid and a.status = 'interview') then 'interview'
           when exists (select 1 from public.applications a where a.seeker_id = v_uid) then 'applying'
           when exists (select 1 from public.resumes r where r.seeker_id = v_uid) then 'resume'
           else 'target'
         end
    into v_stage;

  insert into public.search_plans (seeker_id, target_title, stage, checklist)
  values (
    v_uid,
    (select sp.desired_title from public.seeker_profiles sp where sp.id = v_uid),
    v_stage,
    jsonb_build_array(
      jsonb_build_object('key', 'target_role', 'label', 'Choose your target role', 'stage', 'target', 'done', false),
      jsonb_build_object('key', 'resume_score', 'label', 'Get your resume to a B or better', 'stage', 'resume', 'done', false),
      jsonb_build_object('key', 'apply_five', 'label', 'Apply to five matched jobs', 'stage', 'applying', 'done', false),
      jsonb_build_object('key', 'networking', 'label', 'Reach out to three contacts', 'stage', 'applying', 'done', false),
      jsonb_build_object('key', 'mock_interview', 'label', 'Practice one mock interview', 'stage', 'interview', 'done', false),
      jsonb_build_object('key', 'negotiate', 'label', 'Review your offer with Bria', 'stage', 'offer', 'done', false)
    )
  )
  on conflict (seeker_id) do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cover letters
-- ---------------------------------------------------------------------------
create table public.cover_letters (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  job_match_id uuid references public.job_matches (id) on delete set null,
  application_id uuid references public.applications (id) on delete set null,
  job_title text check (job_title is null or char_length(job_title) <= 200),
  company text check (company is null or char_length(company) <= 200),
  tone text not null default 'professional' check (tone in ('professional', 'warm', 'concise')),
  body text not null default '' check (char_length(body) <= 20000),
  source text not null default 'manual' check (source in ('ai', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index cover_letters_seeker_idx on public.cover_letters (seeker_id, updated_at desc);
create index cover_letters_job_match_idx on public.cover_letters (job_match_id);
create index cover_letters_application_idx on public.cover_letters (application_id);

create trigger set_updated_at
  before update on public.cover_letters
  for each row execute function public.handle_updated_at();

alter table public.cover_letters enable row level security;
revoke all on public.cover_letters from anon, authenticated;
grant select, delete on public.cover_letters to authenticated;
grant insert (id, seeker_id, title, job_match_id, application_id, job_title, company, tone, body, source) on public.cover_letters to authenticated;
grant update (title, job_match_id, application_id, job_title, company, tone, body) on public.cover_letters to authenticated;

create policy cover_letters_select on public.cover_letters
  for select to authenticated using (seeker_id = (select auth.uid()) or (select private.is_staff()));
create policy cover_letters_insert on public.cover_letters
  for insert to authenticated
  with check (
    seeker_id = (select auth.uid())
    and (select private.current_app_role()) = 'seeker'
    and (job_match_id is null or exists (select 1 from public.job_matches m where m.id = job_match_id and m.seeker_id = (select auth.uid())))
    and (application_id is null or exists (select 1 from public.applications a where a.id = application_id and a.seeker_id = (select auth.uid())))
  );
create policy cover_letters_update on public.cover_letters
  for update to authenticated
  using (seeker_id = (select auth.uid()))
  with check (
    seeker_id = (select auth.uid())
    and (job_match_id is null or exists (select 1 from public.job_matches m where m.id = job_match_id and m.seeker_id = (select auth.uid())))
    and (application_id is null or exists (select 1 from public.applications a where a.id = application_id and a.seeker_id = (select auth.uid())))
  );
create policy cover_letters_delete on public.cover_letters
  for delete to authenticated using (seeker_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Networking contacts and outreach messages
-- ---------------------------------------------------------------------------
create table public.networking_contacts (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 200),
  company text check (company is null or char_length(company) <= 200),
  role_title text check (role_title is null or char_length(role_title) <= 200),
  email text check (email is null or (char_length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  linkedin_url text check (linkedin_url is null or (char_length(linkedin_url) <= 500 and linkedin_url ~* '^https?://')),
  relationship text check (relationship is null or relationship in ('alumni', 'former_colleague', 'friend', 'recruiter', 'hiring_manager', 'referral', 'other')),
  status text not null default 'to_contact' check (status in ('to_contact', 'contacted', 'replied', 'meeting', 'referred', 'closed')),
  last_contacted_at timestamptz,
  next_follow_up_at timestamptz,
  notes text check (notes is null or char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index networking_contacts_seeker_idx on public.networking_contacts (seeker_id, status);

create trigger set_updated_at
  before update on public.networking_contacts
  for each row execute function public.handle_updated_at();

alter table public.networking_contacts enable row level security;
revoke all on public.networking_contacts from anon, authenticated;
grant select, delete on public.networking_contacts to authenticated;
grant insert (id, seeker_id, full_name, company, role_title, email, linkedin_url, relationship, status, last_contacted_at, next_follow_up_at, notes)
  on public.networking_contacts to authenticated;
grant update (full_name, company, role_title, email, linkedin_url, relationship, status, last_contacted_at, next_follow_up_at, notes)
  on public.networking_contacts to authenticated;

create policy networking_contacts_select on public.networking_contacts
  for select to authenticated using (seeker_id = (select auth.uid()) or (select private.is_staff()));
create policy networking_contacts_insert on public.networking_contacts
  for insert to authenticated
  with check (seeker_id = (select auth.uid()) and (select private.current_app_role()) = 'seeker');
create policy networking_contacts_update on public.networking_contacts
  for update to authenticated using (seeker_id = (select auth.uid())) with check (seeker_id = (select auth.uid()));
create policy networking_contacts_delete on public.networking_contacts
  for delete to authenticated using (seeker_id = (select auth.uid()));

create table public.outreach_messages (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  contact_id uuid references public.networking_contacts (id) on delete set null,
  goal text not null check (goal in ('referral', 'informational', 'follow_up', 'cold_email', 'thank_you')),
  channel text not null check (channel in ('linkedin', 'email')),
  subject text check (subject is null or char_length(subject) <= 300),
  body text not null check (char_length(body) between 1 and 5000),
  status text not null default 'draft' check (status in ('draft', 'sent')),
  sent_at timestamptz,
  source text not null default 'manual' check (source in ('ai', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index outreach_messages_seeker_idx on public.outreach_messages (seeker_id, created_at desc);
create index outreach_messages_contact_idx on public.outreach_messages (contact_id);

create trigger set_updated_at
  before update on public.outreach_messages
  for each row execute function public.handle_updated_at();

alter table public.outreach_messages enable row level security;
revoke all on public.outreach_messages from anon, authenticated;
grant select, delete on public.outreach_messages to authenticated;
grant insert (id, seeker_id, contact_id, goal, channel, subject, body, status, source) on public.outreach_messages to authenticated;
grant update (contact_id, goal, channel, subject, body, status) on public.outreach_messages to authenticated;

create policy outreach_messages_select on public.outreach_messages
  for select to authenticated using (seeker_id = (select auth.uid()) or (select private.is_staff()));
create policy outreach_messages_insert on public.outreach_messages
  for insert to authenticated
  with check (
    seeker_id = (select auth.uid())
    and (select private.current_app_role()) = 'seeker'
    and (contact_id is null or exists (select 1 from public.networking_contacts c where c.id = contact_id and c.seeker_id = (select auth.uid())))
  );
create policy outreach_messages_update on public.outreach_messages
  for update to authenticated
  using (seeker_id = (select auth.uid()))
  with check (
    seeker_id = (select auth.uid())
    and (contact_id is null or exists (select 1 from public.networking_contacts c where c.id = contact_id and c.seeker_id = (select auth.uid())))
  );
create policy outreach_messages_delete on public.outreach_messages
  for delete to authenticated using (seeker_id = (select auth.uid()));

-- Marking a message sent stamps it and moves the contact along.
create or replace function private.on_outreach_sent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'sent' and (tg_op = 'INSERT' or old.status is distinct from 'sent') then
    new.sent_at := coalesce(new.sent_at, now());
    if new.contact_id is not null then
      update public.networking_contacts
         set last_contacted_at = new.sent_at,
             status = case when status = 'to_contact' then 'contacted' else status end,
             next_follow_up_at = coalesce(next_follow_up_at, new.sent_at + interval '7 days')
       where id = new.contact_id and seeker_id = new.seeker_id;
    end if;
  elsif new.status = 'draft' then
    new.sent_at := null;
  end if;
  return new;
end;
$$;

revoke execute on function private.on_outreach_sent() from public, anon, authenticated;

create trigger on_outreach_sent
  before insert or update of status on public.outreach_messages
  for each row execute function private.on_outreach_sent();

-- ---------------------------------------------------------------------------
-- Mock interviews (scores and feedback are server-only)
-- ---------------------------------------------------------------------------
create table public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  role_title text not null check (char_length(role_title) between 2 and 200),
  job_match_id uuid references public.job_matches (id) on delete set null,
  application_id uuid references public.applications (id) on delete set null,
  mode text not null default 'text' check (mode in ('text', 'voice')),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  overall_score integer check (overall_score is null or overall_score between 0 and 100),
  overall_feedback text,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index interview_sessions_seeker_idx on public.interview_sessions (seeker_id, started_at desc);
create index interview_sessions_job_match_idx on public.interview_sessions (job_match_id);
create index interview_sessions_application_idx on public.interview_sessions (application_id);

create trigger set_updated_at
  before update on public.interview_sessions
  for each row execute function public.handle_updated_at();

create table public.interview_session_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.interview_sessions (id) on delete cascade,
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  position integer not null check (position between 1 and 20),
  question text not null check (char_length(question) between 5 and 1000),
  answer text check (answer is null or char_length(answer) <= 10000),
  answered_at timestamptz,
  score integer check (score is null or score between 0 and 100),
  feedback jsonb,
  graded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint interview_session_answers_position_key unique (session_id, position)
);

create index interview_session_answers_seeker_idx on public.interview_session_answers (seeker_id);

create trigger set_updated_at
  before update on public.interview_session_answers
  for each row execute function public.handle_updated_at();

alter table public.interview_sessions enable row level security;
alter table public.interview_session_answers enable row level security;
revoke all on public.interview_sessions from anon, authenticated;
revoke all on public.interview_session_answers from anon, authenticated;
grant select, delete on public.interview_sessions to authenticated;
grant insert (id, seeker_id, role_title, job_match_id, application_id, mode) on public.interview_sessions to authenticated;
grant select on public.interview_session_answers to authenticated;
grant update (answer) on public.interview_session_answers to authenticated;

create policy interview_sessions_select on public.interview_sessions
  for select to authenticated using (seeker_id = (select auth.uid()) or (select private.is_staff()));
create policy interview_sessions_insert on public.interview_sessions
  for insert to authenticated
  with check (
    seeker_id = (select auth.uid())
    and (select private.current_app_role()) = 'seeker'
    and (job_match_id is null or exists (select 1 from public.job_matches m where m.id = job_match_id and m.seeker_id = (select auth.uid())))
    and (application_id is null or exists (select 1 from public.applications a where a.id = application_id and a.seeker_id = (select auth.uid())))
  );
create policy interview_sessions_delete on public.interview_sessions
  for delete to authenticated using (seeker_id = (select auth.uid()));

create policy interview_session_answers_select on public.interview_session_answers
  for select to authenticated using (seeker_id = (select auth.uid()) or (select private.is_staff()));
create policy interview_session_answers_update on public.interview_session_answers
  for update to authenticated using (seeker_id = (select auth.uid())) with check (seeker_id = (select auth.uid()));

-- Answers are editable until graded and while the session is open.
create or replace function private.guard_interview_answers()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.seeker_id := (select s.seeker_id from public.interview_sessions s where s.id = new.session_id);
    return new;
  end if;
  if (select private.is_api_caller()) then
    if old.graded_at is not null then
      raise exception 'This answer has already been graded' using errcode = '22023';
    end if;
    if (select s.status from public.interview_sessions s where s.id = new.session_id) <> 'in_progress' then
      raise exception 'This practice session is finished' using errcode = '22023';
    end if;
  end if;
  if new.answer is distinct from old.answer then
    new.answered_at := case when nullif(btrim(new.answer), '') is null then null else now() end;
  end if;
  return new;
end;
$$;

create trigger guard_interview_answers
  before insert or update on public.interview_session_answers
  for each row execute function private.guard_interview_answers();

-- ---------------------------------------------------------------------------
-- Resume share links and comments
-- ---------------------------------------------------------------------------
create table public.resume_shares (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  allow_comments boolean not null default true,
  expires_at timestamptz default (now() + interval '30 days'),
  revoked_at timestamptz,
  view_count integer not null default 0,
  last_viewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index resume_shares_resume_idx on public.resume_shares (resume_id);
create index resume_shares_seeker_idx on public.resume_shares (seeker_id);

create trigger set_updated_at
  before update on public.resume_shares
  for each row execute function public.handle_updated_at();

create table public.resume_share_comments (
  id uuid primary key default gen_random_uuid(),
  share_id uuid not null references public.resume_shares (id) on delete cascade,
  seeker_id uuid not null references public.profiles (id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 80),
  body text not null check (char_length(body) between 1 and 2000),
  is_resolved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index resume_share_comments_share_idx on public.resume_share_comments (share_id, created_at);
create index resume_share_comments_seeker_idx on public.resume_share_comments (seeker_id);

create trigger set_updated_at
  before update on public.resume_share_comments
  for each row execute function public.handle_updated_at();

alter table public.resume_shares enable row level security;
alter table public.resume_share_comments enable row level security;
revoke all on public.resume_shares from anon, authenticated;
revoke all on public.resume_share_comments from anon, authenticated;
grant select, delete on public.resume_shares to authenticated;
grant insert (id, resume_id, seeker_id, allow_comments, expires_at) on public.resume_shares to authenticated;
grant update (allow_comments, expires_at, revoked_at) on public.resume_shares to authenticated;
grant select, delete on public.resume_share_comments to authenticated;
grant update (is_resolved) on public.resume_share_comments to authenticated;

create policy resume_shares_select on public.resume_shares
  for select to authenticated using (seeker_id = (select auth.uid()));
create policy resume_shares_insert on public.resume_shares
  for insert to authenticated
  with check (
    seeker_id = (select auth.uid())
    and (select private.current_app_role()) = 'seeker'
    and exists (select 1 from public.resumes r where r.id = resume_id and r.seeker_id = (select auth.uid()))
    and (expires_at is null or expires_at <= now() + interval '180 days')
  );
create policy resume_shares_update on public.resume_shares
  for update to authenticated
  using (seeker_id = (select auth.uid()))
  with check (seeker_id = (select auth.uid()) and (expires_at is null or expires_at <= now() + interval '180 days'));
create policy resume_shares_delete on public.resume_shares
  for delete to authenticated using (seeker_id = (select auth.uid()));

create policy resume_share_comments_select on public.resume_share_comments
  for select to authenticated using (seeker_id = (select auth.uid()));
create policy resume_share_comments_update on public.resume_share_comments
  for update to authenticated using (seeker_id = (select auth.uid())) with check (seeker_id = (select auth.uid()));
create policy resume_share_comments_delete on public.resume_share_comments
  for delete to authenticated using (seeker_id = (select auth.uid()));

-- Server only: open a share link (counts the view). Returns nothing for revoked or expired links.
create or replace function api.server_open_resume_share(p_token text)
returns table (share_id uuid, title text, content jsonb, resume_text text, owner_first_name text, allow_comments boolean, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_share public.resume_shares%rowtype;
begin
  select * into v_share from public.resume_shares s
   where s.token = p_token and s.revoked_at is null and (s.expires_at is null or s.expires_at > now());
  if not found then
    return;
  end if;
  update public.resume_shares set view_count = view_count + 1, last_viewed_at = now() where id = v_share.id;
  return query
    select v_share.id, r.title, r.content, r.resume_text,
           split_part(coalesce(p.full_name, ''), ' ', 1), v_share.allow_comments, v_share.expires_at
      from public.resumes r
      join public.profiles p on p.id = r.seeker_id
     where r.id = v_share.resume_id;
end;
$$;

-- Server only: a reviewer leaves a comment on a share link (rate limited per link).
create or replace function api.server_add_resume_share_comment(p_token text, p_author_name text, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_share public.resume_shares%rowtype;
  v_id uuid;
begin
  select * into v_share from public.resume_shares s
   where s.token = p_token and s.revoked_at is null and (s.expires_at is null or s.expires_at > now());
  if not found then
    raise exception 'This link is no longer active' using errcode = '22023';
  end if;
  if not v_share.allow_comments then
    raise exception 'Comments are turned off for this link' using errcode = '22023';
  end if;
  if (select count(*) from public.resume_share_comments c where c.share_id = v_share.id and c.created_at > now() - interval '1 day') >= 50 then
    raise exception 'Too many comments today on this link' using errcode = '22023';
  end if;

  insert into public.resume_share_comments (share_id, seeker_id, author_name, body)
  values (v_share.id, v_share.seeker_id, btrim(p_author_name), btrim(p_body))
  returning id into v_id;

  insert into public.notifications (user_id, event, title, body, type, link, entity_id)
  values (v_share.seeker_id, 'general', 'New resume comment', left(btrim(p_author_name) || ': ' || btrim(p_body), 200), 'info', '/app/resumes', v_share.resume_id);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Learning hub
-- ---------------------------------------------------------------------------
create table public.learning_content (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  kind text not null check (kind in ('lesson', 'template', 'guide', 'video')),
  title text not null check (char_length(title) between 2 and 200),
  summary text check (summary is null or char_length(summary) <= 1000),
  body text check (body is null or char_length(body) <= 100000),
  url text check (url is null or url ~* '^https?://'),
  tags text[] not null default '{}',
  audience text not null default 'seeker' check (audience in ('seeker', 'client', 'all')),
  is_premium boolean not null default false,
  is_published boolean not null default false,
  published_at timestamptz,
  position integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index learning_content_published_idx on public.learning_content (is_published, audience, position);
create index learning_content_created_by_idx on public.learning_content (created_by);

create trigger set_updated_at
  before update on public.learning_content
  for each row execute function public.handle_updated_at();

alter table public.learning_content enable row level security;
revoke all on public.learning_content from anon, authenticated;
grant select, insert, update, delete on public.learning_content to authenticated;

create policy learning_content_select on public.learning_content
  for select to authenticated
  using (
    (select private.is_staff())
    or (
      is_published
      and (
        audience = 'all'
        or (audience = 'seeker' and (select private.current_app_role()) = 'seeker')
        or (audience = 'client' and (select private.current_app_role()) = 'client')
      )
    )
  );
create policy learning_content_insert on public.learning_content
  for insert to authenticated with check ((select private.is_staff()));
create policy learning_content_update on public.learning_content
  for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy learning_content_delete on public.learning_content
  for delete to authenticated using ((select private.is_admin()));

create or replace function private.stamp_learning_published()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_published and (tg_op = 'INSERT' or not old.is_published) then
    new.published_at := coalesce(new.published_at, now());
  end if;
  if tg_op = 'INSERT' and new.created_by is null then
    new.created_by := (select auth.uid());
  end if;
  return new;
end;
$$;

create trigger stamp_learning_published
  before insert or update of is_published on public.learning_content
  for each row execute function private.stamp_learning_published();

create table public.learning_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  content_id uuid not null references public.learning_content (id) on delete cascade,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, content_id)
);

create index learning_progress_content_idx on public.learning_progress (content_id);

create trigger set_updated_at
  before update on public.learning_progress
  for each row execute function public.handle_updated_at();

alter table public.learning_progress enable row level security;
revoke all on public.learning_progress from anon, authenticated;
grant select, delete on public.learning_progress to authenticated;
grant insert (user_id, content_id, completed_at) on public.learning_progress to authenticated;
grant update (user_id, content_id, completed_at) on public.learning_progress to authenticated;

create policy learning_progress_select on public.learning_progress
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy learning_progress_insert on public.learning_progress
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.learning_content c where c.id = content_id));
create policy learning_progress_update on public.learning_progress
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy learning_progress_delete on public.learning_progress
  for delete to authenticated using (user_id = (select auth.uid()));

-- Live signals for the home screen (stage progress and next steps).
create or replace function api.my_search_progress()
returns table (
  stage text,
  has_target boolean,
  primary_resume_score integer,
  applications integer,
  active_applications integer,
  interviews_upcoming integer,
  offers integer,
  contacts integer,
  outreach_sent integer,
  mock_interviews_completed integer,
  cover_letters integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select p.stage from public.search_plans p where p.seeker_id = me.uid),
    coalesce((select p.target_title is not null from public.search_plans p where p.seeker_id = me.uid), false),
    (select r.ai_score from public.resumes r where r.seeker_id = me.uid and r.is_primary),
    (select count(*)::int from public.applications a where a.seeker_id = me.uid),
    (select count(*)::int from public.applications a where a.seeker_id = me.uid and a.status in ('applied', 'reviewing', 'interview', 'offer')),
    (select count(*)::int from public.interviews i where i.seeker_id = me.uid and i.status = 'scheduled' and i.scheduled_at >= now()),
    (select count(*)::int from public.applications a where a.seeker_id = me.uid and a.status = 'offer'),
    (select count(*)::int from public.networking_contacts c where c.seeker_id = me.uid),
    (select count(*)::int from public.outreach_messages o where o.seeker_id = me.uid and o.status = 'sent'),
    (select count(*)::int from public.interview_sessions s where s.seeker_id = me.uid and s.status = 'completed'),
    (select count(*)::int from public.cover_letters cl where cl.seeker_id = me.uid)
  from (select (select auth.uid()) as uid where (select private.current_app_role()) = 'seeker') me;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke execute on function api.ensure_my_search_plan() from public, anon;
revoke execute on function api.my_search_progress() from public, anon;
grant execute on function api.ensure_my_search_plan() to authenticated;
grant execute on function api.my_search_progress() to authenticated;

revoke execute on function api.server_open_resume_share(text) from public, anon, authenticated;
revoke execute on function api.server_add_resume_share_comment(text, text, text) from public, anon, authenticated;
grant execute on function api.server_open_resume_share(text) to service_role;
grant execute on function api.server_add_resume_share_comment(text, text, text) to service_role;
