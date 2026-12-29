# Integration progress

Log of merging `backend-support` into `integration` (from `frontend-build`) and connecting the screens.

## Log

- **Merge.** Normal merge commit. `lib/resume/pdf.ts` keeps the backend PDF writer with an optional headline, and `/app/resumes/<id>/pdf` uses `exportResumePdf`. `lib/supabase/proxy.ts` has one public `/r` prefix. The hardened server actions needed no screen changes.
- **Seeker.** Per-answer mock interview scoring, hand-written cover letters linked to a job, hand-written outreach and contact status, share-link expiry and delete, plans from `loadPlans`, `/app/applications/[id]` history, and matching readiness on `/app/jobs`.
- **Employer.** Pages read `lib/data/employer`. The redacted resume comes from `getRedactedResumeFile`. `/employer/settings` saves the company profile.
- **Staff pipeline.** Job order create, edit, assign, cancel and add candidate. Candidate submission, recruiter note edits, withdraw and resubmit. Interview scheduling and edits with format and notes. `/staff/people/[id]` profiles.
- **Inbox and tasks.** Start conversations. Edit, reassign and delete tasks.
- **Billing and placements.** Timesheet decisions and reopen, invoice create, edit, due date, overdue, cancel, admin payment record and delete, placement rates and status, hires through `hireCandidate`.
- **Programs, users and reports.** Coaching outcomes and packages, learning publish and delete, assessment bank, users and role history, reports and CSV through `lib/data/reports.ts` and `lib/actions/exports.ts`.
- **Removed duplicates.** `app/staff/actions.ts`, `app/admin/hires/actions.ts`, `lib/backoffice/application.ts`, `lib/employer/job-order.ts`, `lib/reports/load.ts`, `lib/seeker/learning-data.ts`, `rescheduleInterview` and `getRedactedResumeUrl`.
- **Gaps.** Account access, summary report date ranges, earlier share comments and database-gated premium learning, each wired into its screen.

Left unused on purpose: `getReport`, `listReports`, `getNextCandidate`, `loadEmployerInvoice` and `loadCoverLetter` duplicate loaders the pages already use, and `loadMyRewrites` belongs to Phase 4.

## Waiting for Rob

These migrations are not applied to the live project. They were checked with `pnpm db:test:remote` and `pnpm db:types:pending`.

| Migration | pgTAP test | Until it is applied |
| --- | --- | --- |
| `20261229180000_account_access.sql` | `step16_account_access.test.sql` | Invite staff and Deactivate show "This feature is not available yet." No invite email is sent. |
| `20261229180100_report_date_ranges.sql` | `step17_report_date_ranges.test.sql` | Summary reports show all-time numbers and say that date filtering starts with the next database update. |
| `20261229180200_share_comments_and_premium_learning.sql` | `step18_share_comments_learning.test.sql` | Share comments stay private to the owner, and the learning hub keeps its server-side premium check. |

After applying them, run `pnpm db:types`.

- Staff invites redirect to `/auth/invite`. That URL must be allowed in the Supabase Auth redirect list; Supabase settings were not changed.
- FE-024 and FE-061 stay for Phase 4. No payments or unlocked rewrite path were added.

## Checks

- `pnpm typecheck`, `pnpm lint` (8 existing `<img>` warnings), `pnpm build`
- `pnpm test:backend`: 68 passed
- `pnpm db:test:remote`: 744 passed
- `pnpm seed:demo`, then `pnpm test:e2e`: 40 passed
- Main seeker, employer, staff and admin screens checked at 390 and 1440 pixels
