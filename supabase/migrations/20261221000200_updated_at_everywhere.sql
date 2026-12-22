-- Phase 1 / migration 2: updated_at on every mutable table.
-- Missing: trigger on client_profiles, seeker_profiles; column + trigger on
-- candidate_reviews, job_matches, assessments, messages, notifications.

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

alter table public.candidate_reviews add column if not exists updated_at timestamptz not null default now();
alter table public.job_matches       add column if not exists updated_at timestamptz not null default now();
alter table public.assessments       add column if not exists updated_at timestamptz not null default now();
alter table public.messages          add column if not exists updated_at timestamptz not null default now();
alter table public.notifications     add column if not exists updated_at timestamptz not null default now();

do $$
declare
  t text;
begin
  foreach t in array array[
    'client_profiles', 'seeker_profiles', 'candidate_reviews',
    'job_matches', 'assessments', 'messages', 'notifications'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.handle_updated_at()', t);
  end loop;
end;
$$;
