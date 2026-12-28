# Agosto ACQ: finish the backend completely

Repo: https://github.com/Bxlyk/supabaseagostoacq
Goal: a complete, tested backend (database, security rules, storage, server-side logic, reporting) for all four roles, so the front end can be wired to it screen by screen. Stripe and real payments stay deferred, but their tables are designed now so nothing earlier conflicts with them.

## Backend already built (from the repo)
- 12 migrations, all saved as files:
  - baseline of the original 12 tables
  - sign-up trigger that creates the profile plus the seeker or client row with the chosen role, and a lock so nobody can change their own role
  - `updated_at` on every table
  - `message_threads` with unread counts, new-message notifications and realtime
  - staffing tables: `interviews`, `placements`, `placement_status_history`, `timesheets`, `application_staff_notes`, candidate codes like `C-2187`, numeric pay min/max, openings filled, temp-to-hire, and reviews linked to applications
  - full RLS rewrite with guard triggers for staff-only fields
  - employer anonymity API (`api.employer_review_queue`, `api.employer_submit_review`, `api.employer_placements`, `api.staff_submit_candidate`, `api.staff_set_redacted_resume`)
  - admin `api.admin_mark_as_hired`, `api.admin_set_placement_status`, `api.admin_set_user_role`
  - storage buckets `resumes`, `resumes-redacted`, `avatars`
  - four reporting views: placements detail, hires by month, job orders summary, hiring funnel
  - policy cleanup and the service-role fix
- pgTAP security suite (`supabase/tests/phase1_security.test.sql`), run with `pnpm db:test:remote`.
- Demo data seed (`pnpm seed:demo` / `pnpm seed:demo:reset`) and dev sign-in for every role.
- Server actions exist for auth, account settings, seeker settings, staff actions and admin hires.

## Backend still missing or unverified
- **Tables from the brief not created yet:** `resumes`, `cover_letters`, `networking_contacts`, `outreach_messages`, `interview_sessions`, `search_plans`, `learning_content`, `coaching_sessions`, `subscriptions`, `ai_usage`, `rewrite_purchases`.
- **Server-side flows with no logic yet:** resume upload with text extraction, AI resume score, job match generation, application status changes and notes, assessments (start, save, score), employer job order submission, notifications for events other than messages and hires.
- **A seeker can write their own resume score.** `seeker_profiles` lets the owner insert and update `ai_resume_score`, `ai_resume_grade` and `ai_resume_feedback`. Scores should only be set by the server.
- **Assessments may have the same problem.** Seekers can update their own `assessments` rows, so check whether they can set their own score.
- **Reports are partial.** Only hiring and job order views exist. Employer, seeker, AI usage, revenue, and chat reports are missing.
- **Auth email setup is unverified since the audit.** On Dec 21 the project used the default rate-limited email sender, had `site_url` set to localhost, and had a minimum password length of 6.
- **The role-by-role audit checklist** from the brief hasn't been recorded as finished.

---

## Paste this into Grok Build to start

```
Change of plan: hyper focus on the backend now and build it out completely. Front-end screens wait until the backend is done. Follow docs/product/backend-plan.md (add the attached plan at that path) and link it from docs/product/work-plan.md.

Session 1 is the backend audit only. Don't change the database yet:
1. Add the plan as docs/product/backend-plan.md.
2. Take a fresh read-only snapshot of the live project (atqucgseyjmyeudvaxlm): tables, columns, constraints, functions, triggers, policies, grants, storage buckets and policies, realtime publication, and auth settings.
3. Run pnpm db:test:remote and report the count and any failures.
4. Walk the brief's Part 1 audit checklist and every "known gap" for each role (seeker, employer, staff, admin). For each item, mark it works, partial, missing or broken, with the evidence (migration, function, test).
5. Check specifically:
   - whether a seeker can set their own ai_resume_score / grade / feedback, or their own assessment score
   - whether resume upload, text extraction and scoring exist anywhere server-side
   - whether job matches are generated anywhere
   - which notification events exist
   - which reporting views exist versus the brief's report list
   - auth settings: site URL, email sender, password rules, email confirmation
6. Write the results to docs/audit/<date>-backend-audit.md, with a proposed list of migrations for sessions 2 onward.
Then stop and show me the audit before writing any migration.
```

---

## The loop for every backend session
1. **Pick the next item** from the order below.
2. **Write the migration** as a new file in `supabase/migrations/`. Never use the dashboard SQL editor.
3. **Secure it in the same migration:** RLS on, policies `to authenticated`, one per command, with `WITH CHECK`, using `private.is_staff()` / `private.is_admin()`. Column grants or guard triggers for fields only staff or the server may set.
4. **Add pgTAP tests** for the new rules: the owner can do what they should, another user can't see or change it, employers never get candidate identity, and seekers can't set their own scores.
5. **Apply it** with your approval, then regenerate types with `pnpm db:types`.
6. **Add the server logic** (server actions or route handlers) that the front end will call, with clear error messages.
7. **Extend the demo seed** so the new tables have demo rows, and keep `pnpm seed:demo:reset` removing them.
8. **Check:** typecheck, lint, build, `pnpm db:test:remote`, `pnpm test:e2e`, and the Supabase advisors for new warnings.
9. **Record:** tick the item, log decisions in `docs/decisions.md`, commit and push.
10. **Report** what changed, the test results, and anything left, then stop for review.

Rules for every session:
- Employers never receive candidate names or contact details, enforced in the database.
- Locked $1 rewrite text stays in the `private` schema until the Stripe webhook marks the purchase paid.
- Scores, grades, AI feedback and usage counts are written only by the server.
- Payments stay deferred. Build the tables and the lock, but no Stripe calls.
- AI calls sit behind one server-side interface with a placeholder implementation until the AI provider and cost cap are decided.
- Outside job listings sit behind one interface that returns nothing until a jobs API is chosen. Internal job orders still produce matches.

---

## Build order

Progress and what is waiting for Rob: [backend-progress.md](backend-progress.md).

- [x] 1. Backend audit ([2026-12-23-backend-audit.md](../audit/2026-12-23-backend-audit.md))
- [x] 2. Close Phase 1 holes
- [x] 3. Resume backend
- [x] 4. Job matching backend
- [x] 5. Applications and interviews backend
- [x] 6. Assessments backend
- [x] 7. Employer backend
- [x] 8. Messaging and notifications backend
- [x] 9. Seeker tools tables
- [x] 10. Plans, usage and the $1 rewrite lock
- [x] 11. Admin reporting backend, plus closeout views for time to fill by client and monthly hiring conversion
- [x] 12. Staff tools and user management
- [ ] 13. Auth and operations settings
- [x] 14. Final backend sign-off ([backend-signoff.md](backend-signoff.md))

### 1. Backend audit
Fresh snapshot, test run, checklist results, proposed migrations. See the paste block.

### 2. Close Phase 1 holes
- Stop seekers writing their own resume score, grade and feedback, and their own assessment scores.
- Finish anything the audit marks partial or broken in sign-up, role landing, RLS, applications, assessments, messages and notifications.
- Record the finished Part 1 checklist in the audit doc.

### 3. Resume backend
- `resumes` table: multiple versions per seeker, structured content, which job it was tailored for.
- Upload to the `resumes` bucket, server-side text extraction, and saving `resume_text`.
- Score, grade and feedback written by the server through the AI placeholder.
- Staff redacted copy flow confirmed end to end (`api.staff_set_redacted_resume`, `resumes-redacted`).

### 4. Job matching backend
- Generate `job_matches` for internal job orders from the seeker's resume and target role: match %, Qualified/Borderline/Not yet, reasons, keyword hits and gaps, transferable skills.
- Favorite, hide and apply, where applying creates the `applications` row.
- Outside listings through the jobs interface placeholder.

### 5. Applications and interviews backend
- Status changes through every status, seeker notes and staff notes.
- Add from link for outside jobs.
- Follow-up reminders.
- Interview scheduling tied to applications, with notifications.

### 6. Assessments backend
Start, save responses, server-side scoring and feedback, and staff visibility.

### 7. Employer backend
- Employer submits a job order with numeric pay.
- Review queue, one-at-a-time review and yes/no through the anonymity API, linked to applications.
- Employer invoices and timesheets readable by that employer only.
- Tests proving no candidate identity reaches employers on any of these.

### 8. Messaging and notifications backend
- Threads for seekers and employers with Bria and staff.
- Unread counts and mark as read.
- Notifications for candidates ready to review, hires, interviews, application status changes and new messages, each linking to the right page.
- Realtime confirmed.

### 9. Seeker tools tables (Phases 2 and 3)
`search_plans` (target role, stage, checklist), `cover_letters`, `networking_contacts`, `outreach_messages`, `interview_sessions`, plus resume share links. Each with RLS and tests. AI generation behind the placeholder.

### 10. Plans, usage and the $1 rewrite lock (schema only)
`subscriptions`, `ai_usage` with server-side limit checks, and `rewrite_purchases` with the rewrite text in `private` and `api.get_rewrite` returning it only when paid. No Stripe until Phase 4.

### 11. Admin reporting backend
Reporting views for employers, seekers, AI usage, revenue and chat, next to the existing hiring and job order views. Admin-only, filterable by date range, each number able to list the records behind it. Tests that report numbers match the records.

### 12. Staff tools and user management
Tasks linked to job orders, clients and seekers. Admin role assignment through `api.admin_set_user_role`, checked and tested.

### 13. Auth and operations settings
Production site URL and redirect URLs, a real email sender for confirmation and password reset, password rules, and confirmation emails. These are dashboard settings, so list exactly what to change and ask before changing them.

Local fixes are applied: site URL `http://localhost:3100`, port 3100 callbacks, and password length 8 in Auth and in the app. Still waiting: production site URL, custom SMTP, and leaked-password protection. See [auth-settings.md](auth-settings.md).

### 14. Final backend sign-off
- Full pgTAP suite green, advisors reviewed, demo seed covers every table.
- A backend checklist doc mapping every brief requirement to its migration, function and test.
- Short summary of anything left for the front end or Phase 4.

---

## Definition of done for the backend
- Every table the brief lists exists, with RLS and tests.
- Every Part 1 checklist item works for each role.
- Security rules proven by tests: no user sees another user's data, employers never get candidate identity, locked rewrite text can't be read before payment, seekers can't set their own scores.
- Every server-side flow the screens need can be called and returns clear errors.
- All database changes are migration files in the repo.
- Reporting views cover every area in the brief.

## Decisions that affect the backend
- AI provider and monthly cost cap.
- Job listings API.
- Free rewrites before the $1 lock, and free-tier limits.
- Chat coverage: Bria only, or staff too.
- Who coaches.
