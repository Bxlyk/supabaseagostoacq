# Backend sign-off

Checked 2026-12-28 on branch `backend-closeout` against live project `atqucgseyjmyeudvaxlm`.

The backend the screens call is in place: schema, RLS, `api` functions, server actions, reporting views, and tests. Step 13 stays partial. Production site URL, custom SMTP, leaked-password protection, and the reminder schedule are still waiting.

## Checks

| Check | Result |
| --- | --- |
| Live migrations | All 24 files in `supabase/migrations/` are applied, through `20261228201440` |
| `pnpm db:test:remote` | 601/601 pgTAP, nothing pending |
| `supabase config diff` | No differences. Local Auth matches live for the settings the CLI compares |
| Security advisors | 35 `authenticated_security_definer_function_executable` on `api.*` (accepted pattern; each function checks the caller). 1 `auth_leaked_password_protection` |
| Performance advisors at warn | None |
| `pnpm typecheck` | Pass |
| `pnpm lint` | 0 errors, 8 existing `<img>` warnings |
| `pnpm build` | Pass |
| `pnpm test:e2e` | 8/8. Employer smoke confirms candidate codes and no demo names or emails |
| `GET /api/cron/reminders` with no secret | 401 `Unauthorized` |
| Sign-up with a 7-character password | Rejected: "Use at least 8 characters for your password." |

Demo seed after the apply: 17 `@demo.agostoacq.test` users and 2 real users. Real accounts were left in place.

## Security rules

| Rule | Where it is enforced | Test |
| --- | --- | --- |
| Employers never receive candidate names or contact details | Clients have no select on seeker `profiles`, `seeker_profiles`, `applications`, or `candidate_reviews`. They read candidates through `api.employer_review_queue`, `api.employer_next_candidate`, `api.employer_placements`, `api.employer_interviews`, and `api.employer_timesheets`, which return `candidate_code` only. Redacted resume path is `api.employer_redacted_resume_path`. Invoice text that contains a linked candidate's name, email, or phone is refused. | `phase1_security.test.sql`, `step07_employer_backend.test.sql`. Employer e2e checks the queue shows `C-` codes and hides demo names and `@demo.agostoacq.test` |
| Locked $1 rewrite text stays on the server until paid or included | Text lives in `private.rewrite_texts`. `public.rewrite_purchases` has no text column. `api.get_rewrite` returns text only for `paid` or `included`. `api.server_mark_rewrite_paid` is service-role only. Stripe is not wired yet. | `step10_plans_usage_rewrites.test.sql`: pending text is refused for the seeker and for staff; after the payment function, the owner can read it |
| Seekers cannot set their own scores | Resume score columns and assessment scores are written by server actions and service-role functions | `step02_phase1_holes.test.sql`, `step03_resumes.test.sql`, `step06_assessments.test.sql` |

## Brief requirements

| Brief item | Migration | Callable surface | Test |
| --- | --- | --- | --- |
| Sign-up creates `profiles` and the role row; nobody picks staff or admin | `20261221000100_auth_roles_hardening.sql` | Sign-up action in `app/(auth)/actions.ts` | `phase1_security.test.sql` |
| Each role stays in its own area | App layouts and `lib/auth/roles.ts`; RLS is the data boundary | Route gate plus role homes | `tests/e2e/smoke.spec.ts` |
| RLS on, users see only their own rows | `20261221000500_rls_rewrite.sql`, `20261221001000_merge_permissive_policies.sql` | Table policies `to authenticated` | `phase1_security.test.sql` ("RLS is enabled on every public table") |
| `updated_at` on edits | `20261221000200_updated_at_everywhere.sql` | Trigger `set_updated_at` | `has_trigger` checks in the phase 1 suite |
| Resume upload, extraction, server score, versions | `20261223000200_resumes.sql`, `20261223000100_close_phase1_holes.sql` | `uploadResume`, `createResume`, `updateResume`, `setPrimaryResume`, `scoreResume`, `getResumeFileUrl` | `step03_resumes.test.sql` |
| Staff redacted resume for employers | `20261221000600_employer_anonymized_api.sql`, `20261223000200_resumes.sql` | `draftRedactedResume`, `saveRedactedResume`, `getRedactedResumeUrl` | Phase 1 and step 3 tests; phone or name in the redacted text is refused |
| Job matches, favorite, hide, apply | `20261223000300_job_matching.sql` | `refreshMyMatches`, `favoriteMatch`, `hideMatch`, `applyToMatch` (`api.seeker_apply_to_match`) | `step04_job_matching.test.sql` |
| Outside job search | Same step; `lib/jobs` placeholder returns nothing until a jobs API is chosen | `searchOutsideJobs`, `saveOutsideJob` | Step 4 tests cover internal matches; outside provider is the placeholder |
| Applications, notes, withdraw, add from link, reminders | `20261223000400_applications_interviews.sql` | `addApplication`, `addApplicationFromLink`, `moveMyApplication`, `withdrawApplication`, `updateApplicationNotes`, `saveStaffNote`, `addReminder` | `step05_applications_interviews.test.sql` |
| Interview scheduling and reminders | Same migration; `api.cron_send_reminders` | `rescheduleInterview`, `setInterviewOutcome`; cron route `/api/cron/reminders` | Step 5 tests. Cron route returns 401 until `CRON_SECRET` is set |
| Assessments start, save, server score | `20261223000500_assessments.sql` | `startAssessment`, `saveAssessmentAnswers`, `submitAssessment` | `step06_assessments.test.sql` |
| Employer job order, one-at-a-time review, yes/no | `20261221000600_employer_anonymized_api.sql`, `20261223000600_employer_backend.sql` | `submitJobOrder`, `updateJobOrder`, `cancelJobOrder`, `reviewCandidate` | `step07_employer_backend.test.sql` |
| Timesheets and invoices for that employer only; drafts stay hidden | `20261223000600_employer_backend.sql` | `saveTimesheet`, `reviewTimesheet`, `billTimesheets`, `sendInvoice` | Step 7 tests. Employer sees an invoice only after it is sent |
| Messages, threads, unread, notifications | `20261221000300_messaging_threads.sql`, `20261223000700_messaging_notifications.sql` | `sendMessage`, `markThreadRead`, `markNotificationsRead`, `setNotificationPreferences`, `assignThread` | `step08_messaging_notifications.test.sql` |
| Search plan | `20261223000800_seeker_tools.sql` | `ensureSearchPlan`, `updateSearchPlan`, `setChecklistItem` | `step09_seeker_tools.test.sql` |
| Cover letters, networking, outreach | Same migration | `generateCoverLetter`, `saveCoverLetter`, `saveContact`, `generateOutreach`, `markOutreachSent` | Step 9 tests |
| Mock interviews | Same migration | `startMockInterview`, `saveInterviewAnswer`, `finishMockInterview` | Step 9 tests; graded answers stay locked |
| Resume share links and comments | Same migration | `createResumeShare`, `revokeResumeShare`, `commentOnSharedResume`; public reader `lib/resume/share.ts` | Step 9 tests |
| Learning hub | Same migration | `setLessonComplete`, `saveLearningContent` | Step 9 tests |
| Plans, usage limits, coaching requests | `20261228001000_plans_usage_rewrites.sql` | `getMyPlanUsage`, `requestBulletRewrite`, `getRewrite`, `requestCoachingSession`, `scheduleCoachingSession` | `step10_plans_usage_rewrites.test.sql` |
| Mark as hired, placement status history | `20261221000700_mark_as_hired.sql`, `20261221000400_staffing_core.sql` | Admin hire actions; `api.admin_mark_as_hired`, `api.admin_set_placement_status` | `phase1_security.test.sql` |
| Staff tasks and admin role changes | `20261228001200_staff_tools_users.sql` | `createTask`, `updateTaskStatus`, `setUserRole` (`api.admin_set_user_role`) | `step12_staff_tools_users.test.sql` |
| Storage buckets | `20261221000800_storage.sql` | Resume and avatar uploads | Phase 1 bucket check |

AI tools call `lib/ai` with the placeholder provider. No model vendor is chosen yet. Usage is counted first through `api.server_consume_ai_usage`.

## Reports

Admin-only. Views use `security_invoker` and `private.is_admin()`. Non-admins get no rows. Each summary has a detail list for the records behind it. Date range for the headline numbers is `reporting.kpis(from, to)`. CSV export is a front-end screen and is not built.

| Brief report | Views | Test |
| --- | --- | --- |
| Hires by month, client, job order, job type; fall-offs; conversions; fees | `reporting.placements_detail`, `reporting.hires_by_month` | `phase1_security.test.sql`, `step11_reporting.test.sql` |
| Time to fill by client | `reporting.time_to_fill_by_client`, with `placements_detail` as the list | `step14_reporting_hiring.test.sql` |
| Submitted, interviewed, hired, and conversion by month | `reporting.hiring_funnel_by_month`, `reporting.hiring_submitted_detail`, `reporting.hiring_interviewed_detail`. Counts are activity in that month. Cancelled interviews are excluded. | `step14_reporting_hiring.test.sql` |
| Job orders open, filled, closed; days open; openings | `reporting.job_orders_summary`, `reporting.hiring_funnel` | Phase 1 and step 11 |
| Employers: active, new, no job order yet, yes/no rates | `reporting.employers_summary`, `reporting.employers_detail` | `step11_reporting.test.sql` |
| Seekers: sign-ups, stage, applications, interviews, hires | `reporting.seekers_detail`, `reporting.seekers_by_stage` | Step 11 |
| AI uses, limit hits, resume score change | `reporting.ai_usage_by_month`, `reporting.ai_usage_detail`, `reporting.ai_limit_hits`, `reporting.resume_score_changes` | Step 11 |
| Revenue: rewrites, subscriptions, coaching, placement fees, timesheets, invoices | `reporting.revenue_summary`, `reporting.rewrites_detail`, `reporting.subscriptions_detail`, `reporting.coaching_detail`, `reporting.invoices_detail`. MRR stays null until a price exists. Rewrite text is not in any report. | Step 11 |
| Chat: conversations, unanswered threads, time to first reply | `reporting.chat_summary`, `reporting.chat_detail` | Step 11 |

## Demo seed coverage

`pnpm seed:demo` writes demo rows for the brief tables: profiles, seeker and client profiles, job orders, matches, applications, assessments, reviews, tasks, invoices, messages, threads, interviews, placements, placement history, timesheets, resumes, resume scores, search plans, cover letters, contacts, outreach, mock interviews, resume shares, learning content, subscriptions, rewrite purchases, coaching, notifications, reminders, and status history.

`application_staff_notes` has no demo rows. The phase 1 tests insert their own. `role_changes` has the row created when demo roles are assigned. `plan_limits` is seeded by the step 10 migration.

## Auth as of this check

| Setting | Live |
| --- | --- |
| Site URL | `http://localhost:3100` |
| Redirect allow list | `http://localhost:3000/auth/callback`, the same URL with `?next=/reset-password`, and both of those on port 3100 |
| Minimum password length | 8, matched in sign-up, reset, and settings |
| Email confirmation | Required |
| Secure email change | On |
| Email sender | Supabase default |
| Leaked-password check | Off |

Details: [auth-settings.md](auth-settings.md).

## Still waiting

- Production site URL and the matching redirect URLs
- Custom SMTP sender
- Leaked-password protection (Have I Been Pwned). The CLI config has no key for it
- `CRON_SECRET` and a schedule for `/api/cron/reminders`
- Product decisions: AI provider and cost cap, jobs API, free-tier limits, chat coverage, who coaches, resume-share content, starter assessment questions, whether seekers see the employer company name
- Stripe checkout, webhook, subscription price, and refunds (Phase 4)
- Front-end screens that are not part of this branch, including admin report pages, CSV export, and the public `/r/<token>` page
- Merging `backend-closeout` into `main`
