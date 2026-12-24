-- Backend step 6: assessments.
--
-- * Question bank and answer keys live in `private` (no API access). Seekers see
--   questions only through api.assessment_questions, which never returns answers.
-- * Seekers no longer write `assessments` directly: api.start_assessment,
--   api.save_assessment_responses and api.submit_assessment.
-- * Multiple-choice is scored in the database at submit. Open answers are graded by the
--   server (AI interface) and recorded with service-role-only functions.
-- * Staff manage the bank and see full detail through staff-only functions.

-- ---------------------------------------------------------------------------
-- Question bank (private)
-- ---------------------------------------------------------------------------
create table private.assessment_questions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('skills', 'problem_solving', 'critical_thinking')),
  position integer not null default 0,
  kind text not null check (kind in ('multiple_choice', 'open')),
  prompt text not null check (char_length(prompt) between 5 and 2000),
  choices text[] not null default '{}',
  correct_choice integer,
  rubric text check (rubric is null or char_length(rubric) <= 2000),
  points integer not null default 1 check (points between 1 and 10),
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assessment_questions_shape check (
    (kind = 'multiple_choice' and cardinality(choices) between 2 and 6
       and correct_choice is not null and correct_choice between 0 and cardinality(choices) - 1)
    or (kind = 'open' and cardinality(choices) = 0 and correct_choice is null)
  )
);

create index assessment_questions_type_idx on private.assessment_questions (type, is_active, position);

create trigger set_updated_at
  before update on private.assessment_questions
  for each row execute function public.handle_updated_at();

alter table private.assessment_questions enable row level security;
revoke all on private.assessment_questions from public, anon, authenticated;

insert into private.assessment_questions (type, position, kind, prompt, choices, correct_choice, rubric, points) values
  ('skills', 1, 'multiple_choice', 'A shipment arrives with 3 fewer cases than the packing slip lists. What do you do first?',
    array['Sign for it and move on', 'Note the shortage on the receiving document before signing', 'Refuse the whole shipment', 'Call the customer'], 1, null, 1),
  ('skills', 2, 'multiple_choice', 'Which spreadsheet function adds up only the values that meet a condition?',
    array['SUM', 'COUNT', 'SUMIF', 'AVERAGE'], 2, null, 1),
  ('skills', 3, 'multiple_choice', 'A new hire''s I-9 must be completed (Section 2) within how many business days of their start date?',
    array['1', '3', '10', '30'], 1, null, 1),
  ('skills', 4, 'multiple_choice', 'Which is the best way to confirm a patient''s identity before scheduling?',
    array['Ask for their first name', 'Two identifiers, such as full name and date of birth', 'Their phone number only', 'Their insurance company'], 1, null, 1),
  ('skills', 5, 'open', 'Describe a tool or system you use at work and one way you made it work better for your team.',
    '{}', null, 'Names a specific tool; explains a concrete improvement; mentions the result for the team.', 3),

  ('problem_solving', 1, 'multiple_choice', 'Orders are going out late every Monday. What is the best first step?',
    array['Hire more people', 'Look at what is different about Mondays (volume, staffing, cut-off times)', 'Tell customers to order on Tuesday', 'Skip quality checks on Mondays'], 1, null, 1),
  ('problem_solving', 2, 'multiple_choice', 'A task normally takes 4 people 6 hours. How long for 3 people working at the same pace?',
    array['4.5 hours', '6 hours', '8 hours', '9 hours'], 2, null, 1),
  ('problem_solving', 3, 'multiple_choice', 'Two urgent requests arrive from two managers at once. What do you do?',
    array['Do whichever is easier', 'Ask both managers to agree on the priority, then start', 'Ignore both until one follows up', 'Do half of each'], 1, null, 1),
  ('problem_solving', 4, 'multiple_choice', 'Your error rate went from 2% to 5% after a process change. What does this tell you?',
    array['Nothing; errors happen', 'The change likely introduced a problem worth checking', 'Staff are not trying hard enough', 'The old process was worse'], 1, null, 1),
  ('problem_solving', 5, 'open', 'Tell us about a problem at work you solved. What was the problem, what did you try, and what happened?',
    '{}', null, 'Clear problem; steps taken in order; measurable or concrete outcome; what they learned.', 3),

  ('critical_thinking', 1, 'multiple_choice', 'Sales rose the month a new manager started. What is the strongest conclusion?',
    array['The manager caused the increase', 'The increase may be related, but other causes should be checked', 'The manager had nothing to do with it', 'Sales will keep rising'], 1, null, 1),
  ('critical_thinking', 2, 'multiple_choice', 'All team leads finished safety training. Sam finished safety training. What follows?',
    array['Sam is a team lead', 'Sam is not a team lead', 'Sam may or may not be a team lead', 'Team leads are safer'], 2, null, 1),
  ('critical_thinking', 3, 'multiple_choice', 'A survey of 10 customers says everyone loves a product. What is the main weakness?',
    array['The sample is too small to generalize', 'Surveys are always wrong', 'Customers never tell the truth', 'There is no weakness'], 0, null, 1),
  ('critical_thinking', 4, 'multiple_choice', 'Which question best tests a claim that a new scheduler saves time?',
    array['Do people like it?', 'How long did scheduling take before and after, for the same work?', 'Is it expensive?', 'Who made it?'], 1, null, 1),
  ('critical_thinking', 5, 'open', 'Describe a time you changed your mind after looking at new information. What changed it?',
    '{}', null, 'Specific situation; the new information; how they weighed it; the decision that followed.', 3);

-- ---------------------------------------------------------------------------
-- Assessments: server-scored attempts
-- ---------------------------------------------------------------------------
alter table public.assessments
  add column status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'scored')),
  add column question_ids uuid[] not null default '{}',
  add column started_at timestamptz not null default now(),
  add column submitted_at timestamptz,
  add column scored_at timestamptz,
  add column points integer,
  add column max_points integer,
  add column question_results jsonb,
  add constraint assessments_score_range check (score is null or score between 0 and 100),
  add constraint assessments_responses_object check (responses is null or jsonb_typeof(responses) = 'object');

update public.assessments
   set status = case when completed_at is not null then 'scored' else 'in_progress' end,
       started_at = coalesce(created_at, now()),
       submitted_at = completed_at,
       scored_at = case when score is not null then completed_at end;

alter table public.assessments alter column type set not null;

create index assessments_seeker_type_idx on public.assessments (seeker_id, type, status);
create unique index assessments_one_open_per_type on public.assessments (seeker_id, type) where status = 'in_progress';

-- Seekers go through the api.* functions; staff only read.
revoke insert, update on public.assessments from authenticated;
drop policy if exists assessments_insert_own on public.assessments;
drop policy if exists assessments_update_own on public.assessments;

drop trigger if exists guard_assessments on public.assessments;
drop function if exists private.guard_assessments();

-- ---------------------------------------------------------------------------
-- Seeker API
-- ---------------------------------------------------------------------------
create or replace function api.start_assessment(p_type text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_questions uuid[];
begin
  if (select private.current_app_role()) is distinct from 'seeker' then
    raise exception 'Only job seekers can take assessments' using errcode = '42501';
  end if;
  if p_type not in ('skills', 'problem_solving', 'critical_thinking') then
    raise exception 'Unknown assessment' using errcode = '22023';
  end if;

  select id into v_id from public.assessments
   where seeker_id = v_uid and type = p_type and status = 'in_progress';
  if v_id is not null then
    return v_id;
  end if;

  if exists (
    select 1 from public.assessments
     where seeker_id = v_uid and type = p_type and status <> 'in_progress'
       and submitted_at > now() - interval '7 days'
  ) then
    raise exception 'You can retake this assessment 7 days after your last attempt' using errcode = '22023';
  end if;

  select array_agg(q.id order by q.position, q.created_at) into v_questions
    from (select id, position, created_at from private.assessment_questions
           where type = p_type and is_active
           order by position, created_at
           limit 15) q;
  if v_questions is null then
    raise exception 'This assessment has no questions yet' using errcode = '22023';
  end if;

  insert into public.assessments (seeker_id, type, question_ids, responses, status)
  values (v_uid, p_type, v_questions, '{}'::jsonb, 'in_progress')
  returning id into v_id;
  return v_id;
end;
$$;

-- Questions for an attempt, in order, without answers. Owner or staff.
create or replace function api.assessment_questions(p_assessment_id uuid)
returns table (
  question_id uuid,
  sort_order integer,
  kind text,
  prompt text,
  choices text[],
  points integer,
  answer jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, o.ord::int, q.kind, q.prompt, q.choices, q.points, a.responses -> q.id::text
    from public.assessments a
    cross join lateral unnest(a.question_ids) with ordinality as o(qid, ord)
    join private.assessment_questions q on q.id = o.qid
   where a.id = p_assessment_id
     and (a.seeker_id = (select auth.uid()) or (select private.is_staff()))
   order by o.ord;
$$;

-- Validates and merges answers into an in-progress attempt.
create or replace function api.save_assessment_responses(p_assessment_id uuid, p_responses jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a public.assessments%rowtype;
  v_key text;
  v_value jsonb;
  v_q private.assessment_questions%rowtype;
begin
  select * into v_a from public.assessments
   where id = p_assessment_id and seeker_id = (select auth.uid())
   for update;
  if not found then
    raise exception 'Assessment not found' using errcode = '42501';
  end if;
  if v_a.status <> 'in_progress' then
    raise exception 'This assessment is already submitted' using errcode = '22023';
  end if;
  if p_responses is null or jsonb_typeof(p_responses) <> 'object' then
    raise exception 'Answers must be an object keyed by question' using errcode = '22023';
  end if;

  for v_key, v_value in select key, value from jsonb_each(p_responses) loop
    select q.* into v_q from private.assessment_questions q
     where q.id::text = v_key and q.id = any (v_a.question_ids);
    if not found then
      raise exception 'Unknown question in answers' using errcode = '22023';
    end if;
    if v_value = 'null'::jsonb then
      continue;
    end if;
    if v_q.kind = 'multiple_choice' then
      if jsonb_typeof(v_value) <> 'number'
         or (v_value #>> '{}')::numeric <> floor((v_value #>> '{}')::numeric)
         or (v_value #>> '{}')::int not between 0 and cardinality(v_q.choices) - 1 then
        raise exception 'Pick one of the listed answers' using errcode = '22023';
      end if;
    elsif jsonb_typeof(v_value) <> 'string' or char_length(v_value #>> '{}') > 5000 then
      raise exception 'Written answers must be text up to 5000 characters' using errcode = '22023';
    end if;
  end loop;

  update public.assessments
     set responses = jsonb_strip_nulls(coalesce(responses, '{}'::jsonb) || p_responses)
   where id = v_a.id;
end;
$$;

-- Scores multiple-choice now; open answers wait for the server grader.
create or replace function api.submit_assessment(p_assessment_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a public.assessments%rowtype;
  v_points integer := 0;
  v_max integer := 0;
  v_results jsonb := '{}'::jsonb;
  v_has_open boolean := false;
  v_q record;
begin
  select * into v_a from public.assessments
   where id = p_assessment_id and seeker_id = (select auth.uid())
   for update;
  if not found then
    raise exception 'Assessment not found' using errcode = '42501';
  end if;
  if v_a.status <> 'in_progress' then
    raise exception 'This assessment is already submitted' using errcode = '22023';
  end if;

  for v_q in
    select q.*, v_a.responses -> q.id::text as answer
      from private.assessment_questions q
     where q.id = any (v_a.question_ids)
  loop
    v_max := v_max + v_q.points;
    if v_q.kind = 'multiple_choice' then
      if jsonb_typeof(v_q.answer) = 'number' and (v_q.answer #>> '{}')::numeric = v_q.correct_choice then
        v_points := v_points + v_q.points;
        v_results := v_results || jsonb_build_object(v_q.id::text, jsonb_build_object('points', v_q.points, 'max_points', v_q.points));
      else
        v_results := v_results || jsonb_build_object(v_q.id::text, jsonb_build_object('points', 0, 'max_points', v_q.points));
      end if;
    elsif v_q.answer is null or btrim(v_q.answer #>> '{}') = '' then
      v_results := v_results || jsonb_build_object(v_q.id::text, jsonb_build_object('points', 0, 'max_points', v_q.points, 'feedback', 'No answer given.'));
    else
      v_has_open := true;
    end if;
  end loop;

  update public.assessments
     set submitted_at = now(),
         status = case when v_has_open then 'submitted' else 'scored' end,
         points = v_points,
         max_points = v_max,
         question_results = v_results,
         score = case when v_has_open then null else round(100.0 * v_points / greatest(v_max, 1))::int end,
         scored_at = case when v_has_open then null else now() end,
         completed_at = now()
   where id = v_a.id;

  if not v_has_open then
    perform private.notify_assessment_scored(v_a.id);
  end if;

  return case when v_has_open then 'submitted' else 'scored' end;
end;
$$;

create or replace function private.notify_assessment_scored(p_assessment_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, title, body, type, link)
  select a.seeker_id,
         'Assessment scored',
         initcap(replace(a.type, '_', ' ')) || ': ' || a.score || '%.',
         'success',
         '/app/assessments/' || a.id
    from public.assessments a
   where a.id = p_assessment_id;
$$;

revoke execute on function private.notify_assessment_scored(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Server grader (service role only)
-- ---------------------------------------------------------------------------
create or replace function api.server_assessment_open_answers(p_assessment_id uuid)
returns table (question_id uuid, prompt text, rubric text, points integer, answer text)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.prompt, q.rubric, q.points, a.responses ->> q.id::text
    from public.assessments a
    join private.assessment_questions q on q.id = any (a.question_ids)
   where a.id = p_assessment_id
     and a.status = 'submitted'
     and q.kind = 'open'
     and nullif(btrim(a.responses ->> q.id::text), '') is not null;
$$;

-- p_grades: { "<question id>": { "points": n, "feedback": "..." } }
create or replace function api.server_record_assessment_grades(p_assessment_id uuid, p_grades jsonb, p_feedback text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a public.assessments%rowtype;
  v_points integer;
  v_results jsonb;
  v_q record;
  v_given integer;
begin
  select * into v_a from public.assessments where id = p_assessment_id for update;
  if not found or v_a.status <> 'submitted' then
    raise exception 'Assessment is not waiting for grading' using errcode = '22023';
  end if;

  v_points := v_a.points;
  v_results := coalesce(v_a.question_results, '{}'::jsonb);
  for v_q in
    select q.id, q.points from private.assessment_questions q
     where q.id = any (v_a.question_ids) and q.kind = 'open' and not (v_results ? q.id::text)
  loop
    if not (p_grades ? v_q.id::text) then
      raise exception 'Missing a grade for an open question' using errcode = '22023';
    end if;
    v_given := least(greatest(coalesce((p_grades -> v_q.id::text ->> 'points')::int, 0), 0), v_q.points);
    v_points := v_points + v_given;
    v_results := v_results || jsonb_build_object(v_q.id::text, jsonb_build_object(
      'points', v_given,
      'max_points', v_q.points,
      'feedback', left(coalesce(p_grades -> v_q.id::text ->> 'feedback', ''), 2000)));
  end loop;

  update public.assessments
     set points = v_points,
         question_results = v_results,
         score = round(100.0 * v_points / greatest(v_a.max_points, 1))::int,
         ai_feedback = left(nullif(btrim(p_feedback), ''), 4000),
         status = 'scored',
         scored_at = now()
   where id = v_a.id;

  perform private.notify_assessment_scored(v_a.id);
  return round(100.0 * v_points / greatest(v_a.max_points, 1))::int;
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff: question bank and full attempt detail
-- ---------------------------------------------------------------------------
create or replace function api.staff_assessment_questions(p_type text default null)
returns table (
  question_id uuid,
  type text,
  sort_order integer,
  kind text,
  prompt text,
  choices text[],
  correct_choice integer,
  rubric text,
  points integer,
  is_active boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  return query
    select q.id, q.type, q.position, q.kind, q.prompt, q.choices, q.correct_choice, q.rubric, q.points, q.is_active
      from private.assessment_questions q
     where p_type is null or q.type = p_type
     order by q.type, q.position, q.created_at;
end;
$$;

create or replace function api.staff_save_assessment_question(
  p_type text,
  p_position integer,
  p_kind text,
  p_prompt text,
  p_choices text[],
  p_points integer,
  p_is_active boolean,
  p_question_id uuid default null,
  p_correct_choice integer default null,
  p_rubric text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;

  if p_question_id is null then
    insert into private.assessment_questions (type, position, kind, prompt, choices, correct_choice, rubric, points, is_active, created_by)
    values (p_type, coalesce(p_position, 0), p_kind, btrim(p_prompt), coalesce(p_choices, '{}'), p_correct_choice,
            nullif(btrim(p_rubric), ''), coalesce(p_points, 1), coalesce(p_is_active, true), (select auth.uid()))
    returning id into v_id;
  else
    update private.assessment_questions
       set type = p_type, position = coalesce(p_position, 0), kind = p_kind, prompt = btrim(p_prompt),
           choices = coalesce(p_choices, '{}'), correct_choice = p_correct_choice, rubric = nullif(btrim(p_rubric), ''),
           points = coalesce(p_points, 1), is_active = coalesce(p_is_active, true)
     where id = p_question_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Question not found' using errcode = '22023';
    end if;
  end if;
  return v_id;
end;
$$;

-- Full detail of an attempt, including the correct answers.
create or replace function api.staff_assessment_detail(p_assessment_id uuid)
returns table (
  question_id uuid,
  sort_order integer,
  kind text,
  prompt text,
  choices text[],
  correct_choice integer,
  answer jsonb,
  points integer,
  max_points integer,
  feedback text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  return query
    select q.id, o.ord::int, q.kind, q.prompt, q.choices, q.correct_choice,
           a.responses -> q.id::text,
           (a.question_results -> q.id::text ->> 'points')::int,
           q.points,
           a.question_results -> q.id::text ->> 'feedback'
      from public.assessments a
      cross join lateral unnest(a.question_ids) with ordinality as o(qid, ord)
      join private.assessment_questions q on q.id = o.qid
     where a.id = p_assessment_id
     order by o.ord;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke execute on function api.start_assessment(text) from public, anon;
revoke execute on function api.assessment_questions(uuid) from public, anon;
revoke execute on function api.save_assessment_responses(uuid, jsonb) from public, anon;
revoke execute on function api.submit_assessment(uuid) from public, anon;
revoke execute on function api.staff_assessment_questions(text) from public, anon;
revoke execute on function api.staff_save_assessment_question(text, integer, text, text, text[], integer, boolean, uuid, integer, text) from public, anon;
revoke execute on function api.staff_assessment_detail(uuid) from public, anon;
grant execute on function api.start_assessment(text) to authenticated;
grant execute on function api.assessment_questions(uuid) to authenticated;
grant execute on function api.save_assessment_responses(uuid, jsonb) to authenticated;
grant execute on function api.submit_assessment(uuid) to authenticated;
grant execute on function api.staff_assessment_questions(text) to authenticated;
grant execute on function api.staff_save_assessment_question(text, integer, text, text, text[], integer, boolean, uuid, integer, text) to authenticated;
grant execute on function api.staff_assessment_detail(uuid) to authenticated;

revoke execute on function api.server_assessment_open_answers(uuid) from public, anon, authenticated;
revoke execute on function api.server_record_assessment_grades(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function api.server_assessment_open_answers(uuid) to service_role;
grant execute on function api.server_record_assessment_grades(uuid, jsonb, text) to service_role;
