# Frontend progress

Running log for [frontend-plan.md](frontend-plan.md). Update after every slice.

## How to check

- `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test:backend`
- `pnpm test:e2e` (Playwright on port 3100). Run `pnpm seed:demo` first.
- Browser: phone ~390 and desktop ~1440.

## Live database

Backend migrations through `20261229142550_backend_support.sql` are applied on the live project and demo data is seeded. Three newer migrations wait for Rob; see [integration-progress.md](integration-progress.md). Screens read live tables and `api` functions. A failed load still shows a message instead of a blank page.

## Done

| Slice | Notes |
| --- | --- |
| Wave 1 | Seeker/employer portal shell, notifications, home search plan, Chat with Bria. |
| Wave 2 | Job board on `/app/jobs` from `job_matches` (search, filters, save/hide, apply, tailor). Resume on `/app/resumes`: versions, score rings, section health, upload, builder. Tracker on `/app/applications`: counts, next interview, kanban. Outside job search stays empty until a listings provider exists. |
| Live re-check | Waves 1–2 render live demo data. Resume skills and bullets now accept spaces and new lines while typing; preview shows education. Home shows the interview time and only open listings. The Playwright trace-teardown flake did not recur. |
| FE-025 PDF export | Export PDF on `/app/resumes` saves pending edits and downloads a server-rendered PDF from `/app/resumes/<id>/pdf`, which uses `exportResumePdf` (owner only). |
| FE-030 Mock interview | `/app/practice` hub and `/app/practice/interviews/<id>`: start, save answers, browser voice dictation, finish, server feedback, past sessions. Each answer can be scored on its own and then locks. |
| FE-031 Assessments | `/app/assessments` and `/app/assessments/<id>`: start, resume, save, submit, server score and breakdown. Questions come from `api.assessment_questions`, which has no answer keys. |
| FE-032 Cover letters | `/app/cover-letters`: generate from a match, application or typed job; write by hand and link to a match or application, edit, copy and delete. Linked from the job board and tracker. |
| FE-033 Networking | `/app/networking`: contacts CRUD, status updates, generated or hand-written outreach drafts by goal and channel, edit, mark sent (sets follow-up), delete. |
| FE-040 Employer dashboard | `/employer`: `api.employer_dashboard` KPIs, review shortcut, job order status, next invoice, placements by code, interviews. `/employer/settings` edits the company profile. |
| FE-041 Employer job orders | `/employer/jobs` list with status bar and filters, `/employer/jobs/new` intake with numeric pay, `/employer/jobs/<id>` detail, edit while Received, cancel. |
| FE-042 Candidate review | `/employer/candidates`: one candidate from `api.employer_next_candidate`, role filter, match, skills, gaps, recruiter note, redacted resume text and file (`getRedactedResumeFile`), Yes/No with note, recent decisions. |
| FE-043 Invoices and timesheets | `/employer/invoices`: next due with line items and paginated history, no Pay now. `/employer/timesheets`: approve or reject with a note, Datatable 10 history. |
| FE-044 Messages and interviews | `/employer/messages`: thread with Bria, auto refresh, notification preferences. `/employer/interviews`: Calendar 08 and schedule list by candidate code. |
| FE-050 Staff job orders | `/staff/job-orders` Datatable 10 with filters; `/staff/job-orders/<id>` create, edit, assign a recruiter, cancel with a reason, add candidates, status changes, matching, applicants, top matches, interviews, CSV. |
| FE-051 Pipeline and reviews | `/staff/pipeline` kanban with drag to move, `/staff/pipeline/[id]` and `/staff/reviews/[id]` application detail: submit with recruiter note, edit the note, withdraw or resubmit a review, schedule interview, redacted resume, staff notes, history. |
| FE-052 Interviews | `/staff/interviews` with Calendar 08 and Datatable 10: schedule and edit time, format and candidate notes, completed, no-show and cancel. |
| FE-053 Staff inbox | `/staff/messages` and `/staff/messages/[id]`: waiting and mine filters, replies, read state, Combobox 11 assignment, start a new conversation. |
| FE-054 Billing, tasks, assessments | `/staff/timesheets` (log, submit, approve or reject, reopen, bill, CSV), `/staff/invoices` and `/staff/invoices/[id]` (create, edit drafts, send, due date, overdue, cancel, admin payment record and delete, CSV), `/staff/placements/[id]` (rates and status), `/staff/tasks` and `/staff/tasks/[id]` (create, edit, reassign, delete), `/staff/assessments` question bank and attempt detail with regrade. |
| FE-055 Admin reports | `/admin/reports` covers all seven report areas with date range, click-through to detail records and CSV export at `/admin/reports/csv`, all through `lib/data/reports.ts`. Summary reports follow the date range once its migration is applied. |
| FE-056 User management | `/admin/users` lists accounts, changes roles through `setUserRole` and shows the role change log. Invite staff and deactivate or reactivate accounts, with an access log. `/staff/people/[id]` shows one person's profile. |
| FE-060 Plans and coaching | `/app/plans` shows usage, plan limits with placeholder prices and coaching requests. `/staff/coaching` schedules requests, records outcomes and manages packages. No payments. |
| FE-062 Public resume share | `/r/[token]` public resume with feedback form and a clear inactive-link message. Share link manager on `/app/resumes` with expiry and delete. Earlier comments on the link appear once its migration is applied. |
| FE-063 Learning hub | `/app/learning` and `/app/learning/[slug]` with progress and premium gating. `/staff/learning` edits, publishes and deletes content. |

## Needs backend

Every earlier item is now connected to the backend actions and loaders. See [integration-progress.md](integration-progress.md).

- FE-055 summary date ranges, FE-056 staff invites and deactivation, FE-062 earlier comments and FE-063 database premium gating are built and wait for their migrations to be applied.
- Premium MRR stays empty until Phase 4.

## Next

All planned frontend slices are done and connected. FE-024 and FE-061 wait for Phase 4.
