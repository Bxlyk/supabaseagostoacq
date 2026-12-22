# Supabase and repo audit: 2026-12-21

Read-only audit of the live project **Agosto ACQ** (`atqucgseyjmyeudvaxlm`, org "Bria Agosto", Postgres 17, `ACTIVE_HEALTHY`). Raw catalog output is in [`schema-snapshot-2026-12-21/`](./schema-snapshot-2026-12-21). The pre-migration schema is also captured as [`supabase/migrations/20261221000000_baseline.sql`](../../supabase/migrations/20261221000000_baseline.sql).

## What exists

- All 12 tables from the brief exist in `public` (`profiles`, `seeker_profiles`, `job_matches`, `applications`, `assessments`, `client_profiles`, `job_orders`, `candidate_reviews`, `tasks`, `invoices`, `messages`, `notifications`).
- Data: 1 auth user, 1 `profiles` row (role `seeker`). Every other table is empty, so schema changes carry no migration risk.
- Foreign keys are sound; every user reference points to `profiles(id)`, which points to `auth.users`.
- Status values are `text` + CHECK constraints (no enums).
- Triggers: `on_auth_user_created` -> `handle_new_user()`; `set_updated_at` on `applications`, `invoices`, `job_orders`, `profiles`, `tasks`; `set_invoice_number` on `invoices`.
- RLS enabled on all 12 tables.
- **Not present:** storage buckets, edge functions, secrets, views, enums, a migration history (schema was built in the SQL editor).
- Auth: email sign-in only, confirmation required, `site_url = http://localhost:3000`, default SMTP (heavily rate-limited), min password length 6.

## Security problems

1. **Role escalation:** `profiles` update policy has no `WITH CHECK` / column limit, so any user can set `role = 'admin'` on themselves.
2. **Sign-up trigger incomplete:** `handle_new_user()` ignores the chosen role, never creates `seeker_profiles` / `client_profiles`, and is `SECURITY DEFINER` without a pinned `search_path`.
3. **Employer anonymity not enforced:** clients have ALL on `candidate_reviews` (includes `seeker_id`) and can insert reviews for any seeker/job order. Seekers also have ALL on their own reviews and could set `decision = 'yes'`.
4. **Staff-only fields writable:** seekers have ALL on `applications` (can set `status = 'hired'`, edit `staff_notes`); clients have ALL on `job_orders` (can change status and `assigned_staff_id`).
5. **Messages can be rewritten or deleted** by either party (ALL policy).
6. **Policies target `public`** (includes `anon`), and `anon` holds table grants; staff checks repeat a `profiles` subquery.
7. **`updated_at` incomplete:** no trigger on `client_profiles`, `seeker_profiles`; no column at all on `candidate_reviews`, `job_matches`, `assessments`, `messages`.

## Known gaps from the brief: all confirmed

| Gap | Finding |
| --- | --- |
| `messages.thread_id` / `message_threads` | uuid with no FK; no table |
| `candidate_reviews` not linked to `applications` | No `application_id` |
| `interviews`, `placements`, `placement_status_history`, `timesheets` | None exist |
| `invoices` not tied to job orders / placements | Only `client_id`; no type |
| Salary as free text | `job_orders.salary_range`, `job_matches.salary_range`, `seeker_profiles.desired_salary` |

Also: `job_orders.job_type` lacks temp-to-hire; `job_orders.status` does not match E2 (Received, Sourcing, Interviewing, Filled, Closed); no `openings_filled`; no public candidate ID.

## Frontend and repo state (before this work)

- No app code existed. `ACQ/` held only the brief PDF, two logos and two Resume Worded screenshots (now organized under `docs/` and `public/brand/`).
- GitHub repo `Bxlyk/supabaseagostoacq` was empty and **public**.
- Role-by-role: no flow works end to end for any role because no UI exists. Of the brief's checklist, only parts of sign-up row creation and `updated_at` triggers existed, both partial.

## Connections

| Item | State |
| --- | --- |
| GitHub | `gh` authenticated as `Rob-code-94` (repo, workflow, read:org); push access to `Bxlyk/supabaseagostoacq` |
| Supabase | CLI logged in; project linked; read/write via Management API and CLI. Cursor plugin "Local" login fails with `Unrecognized client_id` (optional) |
| Shadcn Space Pro | `@shadcn-space` registry configured in `components.json`; `EMAIL`/`LICENSE_KEY` must be in `.env.local` |
| Notion | Not connected |
| Docker | Not installed (needed for local `supabase test db`) |
