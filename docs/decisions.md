# Decision log

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-21 | Next.js App Router + Tailwind v4 + shadcn/ui (`base-nova`) + Shadcn Space Pro registry | Stack chosen for the project; same recipe as other IW Capital apps |
| 2026-12-21 | `cacheComponents` and `partialPrefetching` turned **off** in `next.config.ts` | Almost every page is authenticated, per-user data; Cache Components forces Suspense around every session read for little benefit here. Revisit for the public marketing pages |
| 2026-12-21 | `proxy.ts` (not `middleware.ts`) for session refresh and role gating | `middleware` is deprecated in this Next.js version |
| 2026-12-21 | Role gating happens in `proxy.ts` **and** each area's layout; RLS is the real boundary | Defense in depth |
| 2026-12-21 | Employer access to candidates only through `api.*` SECURITY DEFINER functions | Brief requires server-side anonymity; views alone are easy to get wrong |
| 2026-12-21 | Status values stay as `text` + CHECK constraints (not Postgres enums) | Matches existing schema; easier to evolve in migrations |
| 2026-12-21 | Phase 4 (payments) deferred until foundation + UI are done | Stated priority |
| 2026-12-21 | Local DB verification via pgTAP files in `supabase/tests/`; run with `supabase test db` when Docker is available | Docker is not installed on this machine yet |
| 2026-12-21 | Primary button color follows the written direction (ink), not the prototypes' mint | See style guide; one-line change if Bria prefers mint |
| 2026-12-21 | Baseline migration reconstructed from the catalog snapshot instead of `db pull`, then recorded with `migration repair` | `db pull` needs Docker |
| 2026-12-21 | Staffing schema (migration 4) runs before the RLS rewrite (migration 5) | Policies reference the new tables and columns, so they must exist first |
| 2026-12-21 | Staff notes live in `application_staff_notes`, not a column on `applications` | RLS hides rows, not columns; seekers can read their own application rows |
| 2026-12-21 | Owner-vs-staff column rules use guard triggers (`private.guard_*`) plus column grants | Staff and owners share the `authenticated` DB role, so grants alone can't tell them apart |
| 2026-12-21 | `api` and `reporting` schemas exposed in PostgREST (`supabase/config.jsonc` → `api.schemas`) | Employer/admin RPCs and admin report views are called from the app |
| 2026-12-21 | Advisor warning `authenticated_security_definer_function_executable` on `api.*` is accepted | These functions are the intended API; each checks the caller's role and ownership inside, proven by `supabase/tests/phase1_security.test.sql` |
| 2026-12-21 | One permissive policy per table per command (migration 10 merged owner/staff pairs with OR) | Advisor `multiple_permissive_policies`; AGENTS.md convention |
| 2026-12-21 | pgTAP suite runs against the linked project in a rolled-back transaction (`pnpm db:test:remote`) | No Docker; nothing is committed |
| 2026-12-21 | Seeker Settings = Space `user-profile-02` layout + `user-profile-01` sections, wired to Supabase (Profile, Security tabs only) | Experience/Notifications tabs have no backing tables yet; demo content would mislead |
| 2026-12-21 | `components/ui/toast.tsx` adds Sonner-style `toast.success/info/error` on the Base UI manager | Space blocks call that API; avoids adding a second toast library |
| 2026-12-21 | Staff/admin use Space Pro `dashboard-shell-13`; seekers/employers keep the mobile-first `AppShell` | Back office is desktop, data-dense work; seeker/employer mockups are mobile-first |
| 2026-12-21 | Back-office home reads base tables, not `reporting` views | Reporting views are admin-only; staff need the same home |
| 2026-12-21 | Back-office "today" and "this week" use America/Chicago | Bria's business time; server (UTC) and browser render identical grids |
| 2026-12-22 | Sign in / sign up use Space Pro `login-11` frame, ribbon in brand colours | Better first impression; demo OTP step dropped (password sign-in) |
| 2026-12-22 | Dev-only "Skip to admin" signs in as `dev-admin@agostoacq.test` via admin magic link | Fast local testing; refused unless `NODE_ENV=development`, button not rendered in production builds |
| 2026-12-22 | `service_role` gets usage on `private` + execute on role helpers (migration 11) | Guard triggers call them; server-side updates failed with "permission denied for schema private" |
| 2026-12-23 | Demo data lives on `@demo.agostoacq.test` accounts, seeded by `pnpm seed:demo` | One Supabase project (prod); every run wipes and rebuilds only demo-domain rows, `pnpm seed:demo:reset` removes them |
| 2026-12-23 | Password reset: `/forgot-password` sends the link, `/auth/callback?next=/reset-password` signs in, `/reset-password` saves | Same reply whether or not the email exists; `next` only accepts known paths (no open redirect) |
| 2026-12-23 | One settings page for staff and admin at `/staff/settings` | Admins can open `/staff`; avoids two copies of the same form |
| 2026-12-23 | Employer review queue lives at `/employer/candidates`; `/employer` redirects there until the C1 dashboard | Matches the link in the "candidate ready" notification |
| 2026-12-23 | Dev sign-in for every role (Space `button-group-01`); staff/employer/seeker reuse demo accounts | One click per role for testing; demo accounts have data; still refused outside `NODE_ENV=development` |
| 2026-12-23 | Playwright smoke tests run against `next dev` on :3100 | Dev buttons only exist in development; tests also assert employers see candidate codes, never names or emails |
| 2026-12-23 | Backend first; front-end screens wait until `docs/product/backend-plan.md` is done | Rob's priority change |
| 2026-12-23 | New migrations are verified against live data inside an always-rolled-back PL/pgSQL block (`pnpm db:test:remote` replays pending migrations); applying them is Rob's call | No Docker; nothing on the live project changes until Rob approves |
| 2026-12-23 | `pnpm db:types:pending` generates types for pending migrations; `pnpm db:types` stays the official generator after apply | App code must typecheck against tables that are not applied yet; generator output was verified type-identical to `supabase gen types` |
| 2026-12-23 | AI scores, grades, feedback and assessment scores are written only by the service role (column grants revoked from `authenticated`) | Brief: scores come from the server, never the browser |
| 2026-12-23 | Only seekers can upload into the `resumes` bucket | Employers and staff have no reason to; staff use `resumes-redacted` |
| 2026-12-23 | One AI interface (`lib/ai`, `getAiProvider()`), deterministic placeholder until a provider and cost cap are chosen | Every AI tool can be built and tested now; switching providers is one file |
| 2026-12-23 | Resumes are versions in `resumes`; `seeker_profiles.resume_*` and `ai_resume_*` mirror the primary resume via trigger | Many versions per seeker (brief) without breaking existing readers of `seeker_profiles` |
| 2026-12-23 | Builder resumes get `resume_text` from their JSON content in the database; uploaded files keep server-extracted text (`unpdf`, `mammoth`) | Text can't drift from content; extraction stays on the server |
| 2026-12-23 | Employers open the redacted file through a signed URL minted by the server after `api.employer_redacted_resume_path` confirms the review is theirs | `resumes-redacted` keeps no client storage policy |
| 2026-12-23 | Job matches are written only by the server (`lib/matching/generate.ts`, service role); seekers can only favorite / hide, and apply through `api.seeker_apply_to_match` | Scores come from the server; applying stays idempotent and notifies the recruiter in one transaction |
| 2026-12-23 | Agosto job orders are listed to seekers while `sourcing` or `interviewing`; matches below 40% are not stored | Staff control when a job goes on the board; keeps the board relevant |
| 2026-12-23 | Outside listings go through one interface (`lib/jobs`, `getJobsProvider()`); placeholder returns no results until a jobs API is chosen | Same pattern as the AI interface |
| 2026-12-23 | Seekers can only edit notes or withdraw on Agosto applications; outside applications move freely. `hired` on an Agosto job order only through `api.admin_mark_as_hired` | Staff own the Agosto pipeline; a hire always creates its placement |
| 2026-12-23 | Status history and notifications come from triggers, not app code | Every path (staff screens, employer yes/no, Mark as hired, seeker withdraw) is covered the same way |
| 2026-12-23 | Outside applications get an automatic follow-up reminder 7 days after applying; reminders and next-day interview notices are sent by `/api/cron/reminders` (service role, `CRON_SECRET`) | No `pg_cron`; one route the scheduler can call |
| 2026-12-23 | Interview times in notifications are shown in Central time | Agosto works in Central time; per-user time zones can come later |
| 2026-12-23 | Assessment questions and answer keys live in `private`; seekers use `api.*` to start, save and submit; multiple choice is scored in SQL, written answers by the server through the AI interface | Answer keys never reach the browser; scores are never written by the seeker |
| 2026-12-23 | One open attempt per assessment type; a new attempt 7 days after the last submit | Stops answer-fishing by retaking; easy to change in `api.start_assessment` |
| 2026-12-23 | Employers see invoices only after staff send them (`draft` stays internal); sending stamps `sent_at` and notifies the employer | Placement-fee invoices are created as drafts by Mark as hired and need a check before the client sees them |
| 2026-12-23 | A database guard refuses any invoice whose text contains the name, email or phone of a candidate linked to that client | Safety net for the anonymity rule on hand-written invoices |
| 2026-12-23 | Timesheets: staff enter and submit, the employer approves or rejects (staff may approve on the employer's behalf), `api.staff_bill_timesheets` bills approved weeks into one invoice per client (net 14 by default) | Matches weekly temp billing; billing can't be faked by editing rows |
| 2026-12-23 | Notification events are derived in one before-insert trigger (from the title when not given) and muted events are dropped there; new code calls `private.notify` with an explicit event | Every existing notification source gets events and mutes without rewriting each function |
| 2026-12-23 | The first staff reply assigns an unassigned thread to the replier; each answered wait is logged in `message_response_times` | Gives an owner for follow-ups and the "time to first reply" report |
| 2026-12-23 | The search plan stage only moves forward automatically (first resume, then application statuses); seekers can still set it by hand | Keeps the home screen honest without undoing a seeker's own choice |
| 2026-12-23 | Resume share links are read and commented on through service-role functions called by the server, never by `anon`; tokens are random 48-character hex, default 30 days, max 180 | Public links without opening any table to anonymous access |
| 2026-12-23 | Mock interview questions, scores and feedback are written only by the server; seekers can write answers until graded or the session ends | Scores and AI feedback are server-written (brief rule) |
| 2026-12-28 | Rewrite text lives in `private.rewrite_texts`; `api.get_rewrite` returns it only for the owner when status is `paid` or `included` | Brief: never send locked text to the browser. `included` covers free allowance, premium and coaching until Stripe exists |
| 2026-12-28 | Free-plan AI limits live in `plan_limits` and are provisional (5 rewrites, matching the plans mockup) | Bria has not decided free rewrites or free-tier caps; changing a row changes the limit |
| 2026-12-28 | A rewrite past the free allowance is still generated and stored, but stays `pending` and the action returns no text | The seeker can pay later without regenerating; the text never leaves the server while locked |
| 2026-12-28 | AI usage is counted in America/Chicago calendar months, before the model runs (rewrites are counted inside `server_create_rewrite`) | Matches Agosto's business time; a failed model call still uses the allowance |
| 2026-12-28 | New reports are `security_invoker` views in `reporting`, filtered with `private.is_admin()`, with a detail view behind each summary | Same pattern as Phase 1; staff and employers get no rows; each number can list its records |
| 2026-12-28 | `reporting.revenue_summary.premium_mrr_cents` stays null until a subscription price is stored | No Stripe prices yet; counting active premium plans is still reported |
| 2026-12-28 | Tasks must be assigned to staff or admin, and links must match the seeker, employer and job order | Stops tasks pointing at the wrong person or company |
| 2026-12-28 | Every role change is logged in `role_changes` (admin read); the last admin cannot be demoted | Role changes stay attributable, and the project cannot lock itself out |
| 2026-12-28 | Frontend starts now, seeker first; employer then staff/admin | User direction after backend steps 1–12 |
| 2026-12-28 | Seeker/employer chrome is a Homely portal shell: `sidebar-04` frame, `sidebar-05` user row, `badge-16` counts, `popover-03` bell, phone bottom bar | Mockups need labeled nav + five tabs; Apple Dock 05 is icon-only so it does not fit |
| 2026-12-28 | Tracker lives at `/app/applications` and resume at `/app/resumes`; `/app/tracker` and `/app/resume` redirect | Matches notification links from the backend |
| 2026-12-28 | Wave 2 screens use Space `careers-page-01` positions, `dropdown-menu-09` filters, `badge-07` Qualified, `empty-state-05`, `kanban-application-03`, `empty-state-07`, `file-upload-09` and `progress-05` | No resume-builder or job-board application block exists; careers marketing chrome stays off the portal |
| 2026-12-28 | Resume builder ships without the $1 rewrite lock; locked rewrite text is never requested from the browser | Lock UI waits for Phase 4 / Wave 6 |
| 2026-12-29 | Resume PDF export is rendered on the server by a small built-in PDF writer (`lib/resume/pdf.ts`) | Downloads a real file without adding a dependency; only the owner can fetch it |
| 2026-12-29 | Mock interview voice answers use browser speech-to-text into the text field | No audio storage; falls back to typing |
| 2026-12-29 | Public resume share `/r/<token>` shows the builder content and any uploaded resume text, matching the current backend | Keeps existing behavior until Rob decides; the share dialog warns that uploaded text may include contact details |
| 2026-12-29 | Plans page shows placeholder prices and disabled checkout; coaching requests are allowed without payment | Payments wait for Phase 4 |
| 2026-12-29 | `backend-support` is merged into `integration`; screens call `lib/actions/*` and `lib/data/*`, and the duplicate frontend loaders and page actions are removed | One implementation per feature |
| 2026-12-29 | Employers get the redacted resume as file bytes through `getRedactedResumeFile`; `getRedactedResumeUrl` is gone | The storage path contains the seeker's account id |
| 2026-12-29 | Deactivation sets `profiles.deactivated_at`; restrictive RLS policies on every public table and storage, `private.current_app_role()` and the `api` functions then refuse the account, and its sessions are deleted | Access is blocked on the server even with a still-valid token |
| 2026-12-29 | Only admins invite staff or change access; nobody can deactivate themselves or the last active admin; changes go to `account_events` (admin read) | Same accountability as role changes |
| 2026-12-29 | Staff invites use Supabase's invite email and land on `/auth/invite`, which accepts the link's fragment session | Default invite emails carry tokens in the URL fragment, which `/auth/callback` cannot read |
| 2026-12-29 | Summary reports get `reporting.<view>_between(from, to)` functions that filter by the same date as their detail reports | Drill-downs from a filtered summary show the matching records |
| 2026-12-29 | A public share link shows its own open comments (name, text, time). Comments written before this change stay private | Reviewers were told only the owner would see those; resolving a comment hides it |
| 2026-12-29 | Premium learning rows are hidden by RLS unless the seeker has an active premium or coaching plan; `api.learning_catalog` lists titles and summaries so locked items still show | The body and URL of premium content never leave the database for free users |
| 2026-12-29 | Screens that depend on an unapplied migration fall back to the old behavior on load and show "This feature is not available yet" when the new action is used | The app keeps working until the migration is applied |
