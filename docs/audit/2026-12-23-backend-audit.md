# Backend audit: 2026-12-23

Step 1 of [backend-plan.md](../product/backend-plan.md). Read-only audit of the live project **Agosto ACQ** (`atqucgseyjmyeudvaxlm`, Postgres 17). Raw catalog output is in [`schema-snapshot-2026-12-23/`](./schema-snapshot-2026-12-23). Nothing on the live project was changed.

## Snapshot summary

| Item | Live state |
| --- | --- |
| Migrations | 12 applied, matching the 12 files in `supabase/migrations/` (`20261221000000` to `20261221001100`) |
| Tables | 18 in `public`, all with RLS on; 1 view (`thread_unread_counts`, security invoker) |
| Reporting | 4 admin-only views in `reporting` |
| API functions | 10 `SECURITY DEFINER` functions in `api`, all with `search_path = ''`, executable by `authenticated` only |
| Grants | `anon` has no table grants anywhere; no policy targets `public` or `anon` |
| Storage | `resumes` (private), `resumes-redacted` (private, staff only), `avatars` (public); 13 policies; 0 objects stored |
| Realtime | `messages`, `message_threads`, `notifications` in `supabase_realtime` |
| Extensions | `pgcrypto`, `uuid-ossp`, `pg_stat_statements`, `supabase_vault` (no `pg_cron`, no `pg_net`) |
| Data | 19 users: 12 demo seekers, 4 demo employers, 1 demo staff, 1 dev admin, 1 real seeker. Demo job orders, applications, reviews, interviews, placements, invoices, chat |

### Auth settings (unchanged since Dec 21)

| Setting | Value | Problem |
| --- | --- | --- |
| `site_url` | `http://localhost:3000` | Confirmation and reset emails link to localhost |
| Redirect allow list | `http://localhost:3000/auth/callback` | No production URL |
| Email sender | Supabase default (no custom SMTP) | Limited to **2 emails per hour**; not for real users |
| Minimum password length | 6 | Weak |
| Required characters | none | |
| Leaked password check (HIBP) | off | Advisor warning |
| Email confirmation | required (`mailer_autoconfirm = false`) | Good |
| Secure email change | on | Good |
| Refresh token rotation | on | Good |

### Advisors

- Security: 10 × `authenticated_security_definer_function_executable` on `api.*` (accepted, see decisions log), 1 × `auth_leaked_password_protection`.
- Performance: 10 × `unused_index` (INFO). Expected at this data size; keep them, they back foreign keys and report filters.

### Test runs

| Check | Result |
| --- | --- |
| `pnpm db:test:remote` | **Failed at first**, then **110 / 110 pass** after fixes below |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | Pass (7 existing lint warnings, all `<img>`) |
| `pnpm test:e2e` | 7 / 7 pass (after installing the Playwright browser on this machine) |

`pnpm db:test:remote` failed because the demo seed added real rows: several assertions (placement-fee invoice amount, history counts, report counts) assumed the test fixtures were the only data. The script also hid the error and printed nothing. Fixed in this step:

- Those assertions are now scoped to the fixture ids.
- The runner (`scripts/db_test_remote.py`) prints database errors, exits non-zero on any `not ok`, plans once across all test files, and **replays migrations that are in the repo but not yet applied on the remote** inside the rolled-back block. So new migrations can be tested against the live data without changing it.
- `scripts/db_types_pending.py` (`pnpm db:types:pending`) generates `database.types.ts` for the repo's schema, including pending migrations. Its output was checked to be type-identical to `supabase gen types` for the current live schema.

## Specific checks

| Check | Finding | Status |
| --- | --- | --- |
| Can a seeker set their own `ai_resume_score` / `grade` / `feedback`? | **Yes.** `authenticated` holds INSERT and UPDATE column grants on all three, and `seeker_profiles_update_own` allows the row | **Broken** |
| Can a seeker set their own assessment score? | **Yes.** Full UPDATE grant on `assessments` and `assessments_update_own` covers `score`, `ai_feedback`, `completed_at`. INSERT also accepts a preset score | **Broken** |
| Resume upload, text extraction, scoring server-side | Bucket and storage policies exist. No upload handler, no extraction, no scoring anywhere in `app/` or `lib/` | **Missing** |
| Job matches generated anywhere | No. `job_matches` is insert-only for staff; no generator, no server code. Live table is empty | **Missing** |
| Notification events | `handle_new_message` (new message both ways), `staff_submit_candidate` (candidate ready, to employer), `employer_submit_review` (decision, to staff/admin), `admin_mark_as_hired` (hire, to employer). Nothing for interviews, application status, job order received, reminders, timesheets, invoices | **Partial** |
| Reporting views vs brief | Hiring and placements (partial: no time-to-fill per client, no submitted→interviewed conversion by month), job orders (yes). Employers, job seekers, AI tools, revenue, chat: none | **Partial** |
| Auth settings | See table above | **Needs Rob** |

## Part 1 checklist, by role

Status: **works**, **partial**, **missing**, **broken**. "Server" means database and server actions; there are few screens yet, which is expected under the backend-first plan.

| # | Item | Seeker | Employer | Staff | Admin | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Sign-up creates `profiles` + role row with the right role | works | works | n/a (admin assigns) | n/a | `handle_new_user` (migration 1); tests "seeker sign-up gets role seeker", "asking for role admin at sign-up is ignored" |
| 2 | Each role lands on its own dashboard and can't open others | works | works | works | works | `proxy.ts`, layouts, `lib/auth/roles.ts`; e2e smoke per role |
| 3 | RLS on every table, users see only their own data | **partial** | works | works | works | Migration 5, 10; 110 pgTAP tests. Gaps: seeker can write own scores (#4, #7), seeker can link an application to another seeker's `job_match_id` |
| 4 | Resume upload stores file, extracts text, runs AI score | **missing** (upload, extraction, scoring); score columns writable by seeker = **broken** | n/a | redacted copy: works (`api.staff_set_redacted_resume`), no file flow | n/a | Migration 6, 8 |
| 5 | Job matches generate, display, favorite, hide, apply | **missing** generation; favorite/hide guarded = works; apply = partial (policy allows insert, no atomic apply) | n/a | staff can insert by hand | — | `guard_job_matches`, `applications_insert` |
| 6 | Applications move through every status; both notes save | partial: seeker notes work, outside apps move freely; internal apps only by staff (by design). No status history, no "withdrawn", no status notifications | n/a | works (`application_staff_notes`) | works | `guard_applications`; tests |
| 7 | Assessments start, save responses, score, feedback | **broken** (self-score) / **missing** (start, question bank, scoring) | n/a | read only | read only | Baseline table only |
| 8 | Clients submit a job order, see candidates, record yes/no | n/a | works: insert forced to `received`; anonymous queue; yes/no syncs to application. Missing: per-job pipeline counts, one-at-a-time endpoint, job order notification to staff, skills field | submit candidate works | — | `guard_job_orders`, `api.employer_*`; tests |
| 9 | Invoices send; Stripe webhook marks paid | n/a | read own invoices: works; timesheets not visible to employers; no send flow | create/update: works | delete: works | Phase 4 deferred (Stripe) |
| 10 | Messages and notifications send, display, mark read | works (server) | works (server) | works | works | `api.ensure_my_thread`, `api.mark_thread_read`, trigger; tests. Missing: inbox summary, unread totals, first-reply tracking, `/staff/messages/<id>` route |
| 11 | `updated_at` updates on every edit | works | works | works | works | Migration 2; `has_trigger` tests. `placement_status_history` is append-only by design |

### Known gaps from the brief

| Gap | Status | Evidence |
| --- | --- | --- |
| `messages.thread_id` points to nothing | **Fixed** | `message_threads`, FK, migration 3 |
| Client yes/no doesn't update application | **Fixed** | `sync_review_decision`, test "employer yes moves the application to interview" |
| No interview scheduling table | **Fixed** (table); notifications missing | `interviews`, migration 4 |
| Invoices not tied to job order/placement; no placement record | **Fixed** | migration 4, 7 |
| No timesheet tracking | **Partial**: table exists; no employer view, no approve or billing flow | migration 4 |
| Salary as free text | **Fixed** | `pay_min/max`, `salary_min/max`, `desired_salary_min/max` |
| Seekers have no way to pay | **Missing** (Phase 4); tables planned for step 10 | — |

### Tables from the brief not created yet

`resumes`, `cover_letters`, `networking_contacts`, `outreach_messages`, `interview_sessions`, `search_plans`, `learning_content`, `coaching_sessions`, `subscriptions`, `ai_usage`, `rewrite_purchases`.

## Other findings

1. `applications` INSERT does not check that `job_match_id` belongs to the seeker.
2. `interviews.notes` is readable by the seeker; staff must not put private notes there (use `application_staff_notes`).
3. Invoice `description` / `line_items` are free text written by staff; nothing stops a name being typed in. A guard is proposed (step 7).
4. Any signed-in user (including employers) can upload into their own folder of the `resumes` bucket. Harmless, but upload should be seeker-only.
5. `handle_new_message` links staff to `/staff/messages/<id>`, which has no page yet (front-end item B3).
6. No scheduler exists (`pg_cron` not installed, no Vercel cron), so time-based events (follow-up reminders, overdue invoices) need a cron route plus a schedule Rob approves.

## Step 2 results (closing the Phase 1 holes)

Migration `20261223000100_close_phase1_holes` with `supabase/tests/step02_phase1_holes.test.sql` (19 tests). Run against the live schema **without** the migration, 11 of them fail, confirming each hole exists on live today; with the migration replayed, all pass.

| Hole | Fix |
| --- | --- |
| Seeker writes own `ai_resume_score/grade/feedback` | Column INSERT/UPDATE grants revoked; only the service role writes them |
| Seeker writes own assessment score, feedback, completion | Seekers may insert `seeker_id, type, responses` and update `responses` only; `guard_assessments` freezes responses once completed |
| Application linked to another seeker's match | `guard_applications` checks the match belongs to the seeker (and to the same job order) |
| Non-seekers upload into `resumes` | Insert/update storage policies require role `seeker` |

Updated checklist rows: #3 RLS **works** once applied; #4 score columns **fixed** (upload/extraction/scoring follow in step 3); #7 self-scoring **fixed** (assessment flow follows in step 6).

## Proposed migrations (sessions 2 onward)

| Step | Migration | Contents |
| --- | --- | --- |
| 2 | `20261223000100_close_phase1_holes` | Revoke seeker writes to `ai_resume_*`; assessments column grants (seekers write responses only); `job_match_id` ownership check in `guard_applications`; seeker-only resume uploads |
| 3 | `20261223000200_resumes` | `resumes` (versions, structured JSON, tailored-for), `resume_scores` history, primary-resume sync to `seeker_profiles`, server-only text and score columns |
| 4 | `20261223000300_job_matching` | `job_orders.required_skills`, match uniqueness for upsert, outside-listing keys, `listing_status`, `api.seeker_apply_to_match` |
| 5 | `20261223000400_applications_interviews` | `withdrawn` status, `application_status_history`, add-from-link fields, `application_reminders`, interview validation, interview and status notifications, `api.employer_interviews` |
| 6 | `20261223000500_assessments` | Question bank with answer keys in `private`, `api.start_assessment` / `save_assessment_responses` / `submit_assessment`, server scoring columns |
| 7 | `20261223000600_employer_backend` | Job order received notification, `api.employer_job_orders` / `employer_dashboard` / `employer_next_candidate` / `employer_cancel_job_order`, timesheets for employers (read, approve), timesheet billing, invoice identity guard |
| 8 | `20261223000700_messaging_notifications` | `notifications.event` + `entity_id`, one `private.notify` helper, notification preferences, reply tracking on threads, `api.staff_inbox`, `api.my_unread_counts`, `api.mark_notifications_read` |
| 9 | `20261223000800_seeker_tools` | `search_plans`, `cover_letters`, `networking_contacts`, `outreach_messages`, `interview_sessions` + answers, `resume_shares` + comments, `learning_content` |
| 10 | `20261223000900_plans_usage_rewrites` | `subscriptions`, `plan_limits`, `ai_usage` + events, `private.consume_ai_usage`, `rewrite_purchases` + `private.rewrite_texts`, `api.get_rewrite`, `coaching_packages`, `coaching_sessions` |
| 11 | `20261223001000_reporting_full` | Employer, seeker, AI usage, revenue and chat views, detail views behind each number, `reporting.kpis(from, to)` |
| 12 | `20261223001100_staff_tools_users` | Task validation and assignee guard, task notifications, role-change audit log, last-admin protection |

Migration timestamps may shift if a step needs two files. Each ships with its own pgTAP file in `supabase/tests/`.
