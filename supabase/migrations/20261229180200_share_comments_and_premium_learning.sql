-- Earlier comments on a public share link, and premium learning gated by RLS.

-- ---------------------------------------------------------------------------
-- Public share comments
-- ---------------------------------------------------------------------------
-- Comments left before this change were promised to be private to the owner.
alter table public.resume_share_comments add column visible_on_link boolean not null default false;
alter table public.resume_share_comments alter column visible_on_link set default true;

-- Server only: unresolved comments left on this one active link.
create or replace function api.server_resume_share_comments(p_token text)
returns table (author_name text, body text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select recent.author_name, recent.body, recent.created_at
    from (
      select c.id, c.author_name, c.body, c.created_at
        from public.resume_shares s
        join public.resume_share_comments c on c.share_id = s.id
       where s.token = p_token
         and s.revoked_at is null
         and (s.expires_at is null or s.expires_at > now())
         and s.allow_comments
         and c.visible_on_link
         and not c.is_resolved
       order by c.created_at desc, c.id
       limit 100
    ) recent
   order by recent.created_at, recent.id;
$$;

revoke execute on function api.server_resume_share_comments(text) from public, anon, authenticated;
grant execute on function api.server_resume_share_comments(text) to service_role;

-- ---------------------------------------------------------------------------
-- Premium learning
-- ---------------------------------------------------------------------------
create or replace function private.has_premium()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select private.current_app_role()) = 'seeker'
      and private.effective_plan((select auth.uid())) in ('premium', 'coaching'),
    false
  );
$$;

revoke execute on function private.has_premium() from public, anon;
grant execute on function private.has_premium() to authenticated, service_role;

alter policy learning_content_select on public.learning_content
  using (
    (select private.is_staff())
    or (
      is_published
      and (
        audience = 'all'
        or (audience = 'seeker' and (select private.current_app_role()) = 'seeker')
        or (audience = 'client' and (select private.current_app_role()) = 'client')
      )
      and (not is_premium or (select private.has_premium()))
    )
  );

alter policy learning_progress_update on public.learning_progress
  with check (user_id = (select auth.uid()) and exists (select 1 from public.learning_content c where c.id = content_id));

-- The hub's list: titles and summaries only, including locked premium items.
create or replace function api.learning_catalog(p_slug text default null)
returns table (
  id uuid,
  slug text,
  kind text,
  title text,
  summary text,
  tags text[],
  is_premium boolean,
  is_locked boolean,
  sort_order integer,
  published_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.slug, c.kind, c.title, c.summary, c.tags, c.is_premium,
         c.is_premium and not me.premium, c.position, c.published_at
    from (select (select private.current_app_role()) as role, (select private.has_premium()) as premium) me
    join public.learning_content c
      on c.is_published and (c.audience = 'all' or c.audience = me.role)
   where me.role in ('seeker', 'client')
     and (p_slug is null or c.slug = p_slug)
   order by c.position, c.title
   limit 500;
$$;

revoke execute on function api.learning_catalog(text) from public, anon;
grant execute on function api.learning_catalog(text) to authenticated;
