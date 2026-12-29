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

## Live status

On 2026-12-29, after Rob approved, `20261229180000_account_access.sql`, `20261229180100_report_date_ranges.sql` and `20261229180200_share_comments_and_premium_learning.sql` were applied to the live project. Types were regenerated and `pnpm db:test:remote` passed 744/744. `/auth/invite` on localhost ports 3000 and 3100 was added to the Supabase Auth redirect list.

- FE-024 and FE-061 stay for Phase 4. No payments or unlocked rewrite path were added.

## Checks

- `pnpm typecheck`, `pnpm lint` (8 existing `<img>` warnings), `pnpm build`
- `pnpm test:backend`: 68 passed
- `pnpm db:test:remote`: 744 passed
- `pnpm seed:demo`, then `pnpm test:e2e`: 40 passed
- Main seeker, employer, staff and admin screens checked at 390 and 1440 pixels
