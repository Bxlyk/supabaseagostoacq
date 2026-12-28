# Backend progress

Running log for [backend-plan.md](backend-plan.md). Update after every step so the run can be resumed.

## How migrations are verified without touching live

- `pnpm db:test:remote` replays every migration in `supabase/migrations/` that the live project has not applied yet, then runs all `supabase/tests/*.test.sql`, inside a PL/pgSQL block that is always rolled back. Live data is read, nothing is kept.
- `pnpm db:types:pending` generates `lib/supabase/database.types.ts` the same way, so app code typechecks against pending tables.
- After the pending migrations were applied, types were regenerated with the official generator and `pnpm seed:demo` was rebuilt.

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
| Hiring report closeout | `cce5cd4` | `reporting.time_to_fill_by_client`, monthly funnel with submitted/interviewed/hired counts and conversion, plus submitted and interviewed click-through lists. Cancelled interviews are excluded. Admin only. |
| Live apply and demo seed | `764fe5a` | All 24 migrations applied to `atqucgseyjmyeudvaxlm`. Types regenerated from live. Demo seed rebuilt. 17 demo users, 2 real users left in place. |
| Local Auth and sign-off | branch `backend-closeout` | Site URL `http://localhost:3100`, port 3100 callbacks, password length 8. [Sign-off](backend-signoff.md): 601/601 pgTAP, 8/8 e2e. Step 13 stays partial. |

## Waiting for Rob

### Migrations

Every file in `supabase/migrations/` is applied on the live project, including `20261228201440_reporting_hiring.sql`. Employers no longer see draft invoices until staff send them.

### Scheduler to set up

`/api/cron/reminders` sends due follow-up reminders and next-day interview reminders. It needs `CRON_SECRET` set in Vercel (and `.env.local` to try it) and a schedule, for example hourly (`0 * * * *`) in `vercel.ts` / `vercel.json` or any external scheduler that sends `Authorization: Bearer <CRON_SECRET>`. Not added yet: Rob approves the schedule.

### Dashboard / auth settings to change

Listed in [auth-settings.md](auth-settings.md). Local fixes are live: site URL `http://localhost:3100`, redirects for ports 3000 and 3100, password length 8. Still waiting: production site URL, custom SMTP, and leaked-password protection.

### Decisions needed

From the plan: AI provider and monthly cost cap; job listings API; free rewrites before the $1 lock and free-tier limits (step 10 seeded provisional limits in `plan_limits`: free plan 5 rewrites, 3 resume scores, 10 match refreshes, 3 cover letters, 10 outreach drafts, 1 mock interview per Central month; premium and coaching unlimited); chat coverage (Bria only or staff too); who coaches. Coaching package prices are not seeded in the migration; demo seed adds one package. New in step 9: should resume share links show the uploaded resume text (which usually includes the seeker's phone and email) or only the structured builder content? Today they show both, because the seeker chose to share. New in step 6: review the 15 starter assessment questions (`supabase/migrations/20261223000500_assessments.sql`) and the 7-day retake rule. New in step 4: should seekers see the employer's company name on Agosto listings (current behavior) or a generic "Agosto client"?

## Notes for the front end

Notification links point at these routes (most pages are still to be built): seeker `/app/applications`, `/app/chat`, `/app/assessments/<id>`; employer `/employer/candidates`, `/employer/jobs/<id>`, `/employer/interviews`, `/employer/timesheets`, `/employer/invoices`, `/employer/messages`; staff `/staff/job-orders/<id>`, `/staff/reviews/<id>`, `/staff/messages/<id>`, `/staff/timesheets`, `/staff/tasks/<id>`; admin `/admin/hires`. Each notification also carries `event` and `entity_id`, so a screen can route on those instead. Resume comment notices link to `/app/resumes`.

A public resume share page (for example `/r/<token>`) is not built. When it is, add its prefix to `PUBLIC_PREFIXES` in `lib/supabase/proxy.ts`, read it with `openResumeShare` from `lib/resume/share.ts`, and post comments with `commentOnSharedResume`.

## Next

Backend sign-off is in [backend-signoff.md](backend-signoff.md). Production site URL, custom SMTP, leaked-password protection, and the reminder schedule are still waiting. Do not merge `backend-closeout` into `main` until that merge is asked for.
