# Backend progress

Running log for [backend-plan.md](backend-plan.md). Update after every step so the run can be resumed.

## How migrations are verified without touching live

- `pnpm db:test:remote` replays every migration in `supabase/migrations/` that the live project has not applied yet, then runs all `supabase/tests/*.test.sql`, inside a PL/pgSQL block that is always rolled back. Live data is read, nothing is kept.
- `pnpm db:types:pending` generates `lib/supabase/database.types.ts` the same way, so app code typechecks against pending tables.
- **After Rob applies the pending migrations**, run `pnpm db:types` (official generator) and `pnpm seed:demo`.

## Done

| Step | Commit | Notes |
| --- | --- | --- |
| 1. Backend audit | `f2e5291` | [audit](../audit/2026-12-23-backend-audit.md); test runner fixed; 110/110 pgTAP, 7/7 e2e |
| 2. Close Phase 1 holes | `860be2a` | Scores server-only, assessment self-scoring blocked, own-match check, seeker-only resume uploads. 129/129 pgTAP (11 of the new tests fail on live without the migration) |
| 3. Resume backend | `7e79774` | `resumes` + `resume_scores`, primary sync, server extraction (PDF/DOCX/TXT) and scoring through the AI placeholder, redacted file for employers. 171/171 pgTAP, 7/7 e2e |
| 4. Job matching backend | `dabb6c5` | `job_orders.required_skills`; matches are server-written (upsert keeps favorite/hide); listing closes with the job order; `api.seeker_apply_to_match` (idempotent, notifies the recruiter); `applications.source`; outside-jobs interface `lib/jobs` (placeholder returns nothing); `lib/matching/generate.ts`; actions in `lib/actions/jobs.ts`. 203/203 pgTAP, 7/7 e2e |
| 5. Applications and interviews | `955e925` | `withdrawn` status, `application_status_history` (trigger-written), add-from-link fields, `application_reminders` (auto follow-up a week after an outside apply), seekers limited to notes / withdraw on Agosto applications, `hired` only via Mark as hired, seeker status notifications, interview validation (ids from the application, no past times, no overlaps), interview notifications (employer by candidate code), `api.employer_interviews`, `api.cron_send_reminders` + `/api/cron/reminders`. Actions in `lib/actions/applications.ts`. 263/263 pgTAP, 7/7 e2e |
| 6. Assessments | `0648e38` | Question bank with answer keys in `private.assessment_questions` (15 starter questions), `api.start_assessment` / `assessment_questions` / `save_assessment_responses` / `submit_assessment`; multiple choice scored in the database, written answers graded by the server (AI interface) via service-role-only functions; retake after 7 days; staff bank and detail functions. Actions in `lib/actions/assessments.ts`. 305/305 pgTAP, 7/7 e2e |
| 7. Employer backend | `c37623e` | New job order notifies the client's recruiter; status changes notify the employer; `api.employer_job_orders` (pipeline counts), `employer_dashboard`, `employer_next_candidate` (one at a time), `employer_cancel_job_order`, `employer_timesheets`, `employer_review_timesheet`; staff submit/approve timesheets, `api.staff_bill_timesheets` (one invoice per client); employers see invoices only once sent; invoice identity guard (no candidate name, email or phone). Actions in `lib/actions/employer.ts`. 369/369 pgTAP, 7/7 e2e |
| 8. Messaging and notifications | `06ed481` | `notifications.event` / `entity_id` / `read_at` filled by one trigger for every source; `notification_preferences` (muted events are not stored; email choices saved for later); thread reply tracking (`awaiting_reply`, `owner_waiting_since`, `message_response_times`), staff reply auto-assigns, assignee must be staff; `api.staff_inbox`, `api.my_unread_counts`, `api.mark_notifications_read`; realtime publication tested. Actions in `lib/actions/messages.ts`. 413/413 pgTAP, 7/7 e2e |
| 9. Seeker tools | step 9 commit | `search_plans` (one per seeker, default six-step checklist, stage moves forward on first resume and on application status; `api.ensure_my_search_plan`, `api.my_search_progress`), `cover_letters`, `networking_contacts`, `outreach_messages` (marking sent stamps the contact and sets a 7-day follow-up), `interview_sessions` + `interview_session_answers` (questions, scores and feedback server-only; answers lock once graded or finished), `resume_shares` (random 48-character token, 30-day default, 180-day max, revoke) + `resume_share_comments` (posted only through `api.server_add_resume_share_comment`, 50 per link per day), `learning_content` + `learning_progress`. Staff can read seeker tools; employers see none. Actions in `lib/actions/seeker-tools.ts` (AI through the placeholder), public share reader in `lib/resume/share.ts`. 490/490 pgTAP, 7/7 e2e |
| 10. Plans, usage, rewrite lock | `3590703` | `subscriptions` (free on seeker sign-up), `plan_limits`, `ai_usage` + events, `api.server_consume_ai_usage`, `rewrite_purchases` with text in `private.rewrite_texts`, `api.get_rewrite` (paid or included only), `api.server_mark_rewrite_paid` for the future webhook, coaching packages and session requests. Existing AI actions count usage first. Actions in `lib/actions/plans.ts`. 538/538 pgTAP, 7/7 e2e |
| 11. Admin reporting | `4cf925d` | Admin-only views for employers, seekers, AI usage, limit hits, resume score change, rewrites, subscriptions, coaching, invoices, revenue and chat, plus `reporting.kpis(from, to)`. Detail views are the click-through lists. MRR stays null until a price exists. Rewrite text is not in any report. 564/564 pgTAP |
| 12. Staff tools and users | step 12 commit | Task assignee and link checks, done timestamp, assignment notification (`/staff/tasks/<id>`), `role_changes` audit log, last-admin protection on `api.admin_set_user_role`. Actions in `lib/actions/staff.ts`. 584/584 pgTAP |
| Hiring report closeout | branch `backend-closeout` | `reporting.time_to_fill_by_client`, monthly funnel with submitted/interviewed/hired counts and conversion, plus submitted and interviewed click-through lists. Cancelled interviews are excluded. Admin only. 601/601 pgTAP in the rolled-back run |

## Waiting for Rob

### Migrations ready to apply (in order)

Apply with `supabase db push` (or `supabase migration up --linked`), then `pnpm db:types` and `pnpm seed:demo`.

| Migration | Step | Risk |
| --- | --- | --- |
| `20261223000100_close_phase1_holes.sql` | 2 | Low: grants, one trigger, two storage policies. No data changes |
| `20261223000200_resumes.sql` | 3 | Low: new tables; replaces `api.staff_set_redacted_resume` with a 3-argument version (old 2-argument calls still work) |
| `20261223000300_job_matching.sql` | 4 | Low: new columns and constraints on `job_matches` / `applications`. Backfills `applications.source = 'agosto'` where a job order is set. Adds unique (seeker, job order) on matches and applications; if live data had duplicates the migration would fail (none found in the rolled-back run) |
| `20261223000400_applications_interviews.sql` | 5 | Low-medium: replaces the `applications` and `candidate_reviews` status checks (adds `withdrawn`), backfills `status_changed_at` and one history row per existing application, narrows `interviews` insert/update to column grants, grants `api` schema usage to `service_role`. New triggers send notifications on status and interview changes |
| `20261223000500_assessments.sql` | 6 | Low: no live assessment rows. Seekers lose direct insert/update on `assessments` (all through `api.*`); `type` becomes required; seeds 15 starter questions that Rob or Bria should review |
| `20261223000600_employer_backend.sql` | 7 | Medium: employers stop seeing **draft** invoices (live has placement-fee drafts from Mark as hired; staff must send them); new invoice guard refuses any invoice text containing a linked candidate's name, email or phone; grants `invoice_number_seq` to `authenticated` (staff inserts were failing). New notification triggers on job orders, timesheets and invoices |
| `20261223000700_messaging_notifications.sql` | 8 | Low: backfills `event` / `entity_id` on existing notifications and reply state on existing threads; replaces `handle_new_message` (same alerts plus reply tracking) |
| `20261223000800_seeker_tools.sql` | 9 | Low: new tables only, plus two triggers that move a seeker's plan stage forward on resume insert and application status change (no effect until plans exist) |
| `20261228001000_plans_usage_rewrites.sql` | 10 | Low: new tables; backfills a free subscription for every existing seeker. No Stripe. Rewrite text is stored only in `private` |
| `20261228001100_reporting_full.sql` | 11 | Low: new admin-only views and `reporting.kpis`. No table changes |
| `20261228001200_staff_tools_users.sql` | 12 | Low: task triggers, notification event `task`, role-change log, last-admin check. Existing tasks that already break the new link rules would block later updates of those rows |
| `20261228201440_reporting_hiring.sql` | closeout | Low: new admin-only hiring views. No table changes |

### Scheduler to set up

`/api/cron/reminders` sends due follow-up reminders and next-day interview reminders. It needs `CRON_SECRET` set in Vercel (and `.env.local` to try it) and a schedule, for example hourly (`0 * * * *`) in `vercel.ts` / `vercel.json` or any external scheduler that sends `Authorization: Bearer <CRON_SECRET>`. Not added yet: Rob approves the schedule.

### Dashboard / auth settings to change

Listed in [auth-settings.md](auth-settings.md). Live still uses `http://localhost:3000`, the default email sender, password length 6, and leaked-password check off. Nothing was changed.

### Decisions needed

From the plan: AI provider and monthly cost cap; job listings API; free rewrites before the $1 lock and free-tier limits (step 10 seeded provisional limits in `plan_limits`: free plan 5 rewrites, 3 resume scores, 10 match refreshes, 3 cover letters, 10 outreach drafts, 1 mock interview per Central month; premium and coaching unlimited); chat coverage (Bria only or staff too); who coaches. Coaching package prices are not seeded in the migration; demo seed adds one package. New in step 9: should resume share links show the uploaded resume text (which usually includes the seeker's phone and email) or only the structured builder content? Today they show both, because the seeker chose to share. New in step 6: review the 15 starter assessment questions (`supabase/migrations/20261223000500_assessments.sql`) and the 7-day retake rule. New in step 4: should seekers see the employer's company name on Agosto listings (current behavior) or a generic "Agosto client"?

## Notes for the front end

Notification links point at these routes (most pages are still to be built): seeker `/app/applications`, `/app/chat`, `/app/assessments/<id>`; employer `/employer/candidates`, `/employer/jobs/<id>`, `/employer/interviews`, `/employer/timesheets`, `/employer/invoices`, `/employer/messages`; staff `/staff/job-orders/<id>`, `/staff/reviews/<id>`, `/staff/messages/<id>`, `/staff/timesheets`, `/staff/tasks/<id>`; admin `/admin/hires`. Each notification also carries `event` and `entity_id`, so a screen can route on those instead. Resume comment notices link to `/app/resumes`.

A public resume share page (for example `/r/<token>`) is not built. When it is, add its prefix to `PUBLIC_PREFIXES` in `lib/supabase/proxy.ts`, read it with `openResumeShare` from `lib/resume/share.ts`, and post comments with `commentOnSharedResume`.

## Next

Apply the approved local Auth fixes, then finish the backend sign-off on branch `backend-closeout`. Production site URL, custom SMTP, and the reminder schedule are still waiting.
