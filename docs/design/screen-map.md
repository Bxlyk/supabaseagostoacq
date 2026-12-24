# Screen map (front-end samples build)

Companion to [`frontend-samples-plan.md`](../product/frontend-samples-plan.md). One row per screen: where it lives, which sample it follows, where its data comes from, and what is missing.

Live database as of 2026-12-23 (checked read-only): Phase 1 migrations are applied; backend steps 2-6 (`20261223000100` to `20261223000500`) are **not**. So `resumes`, `resume_scores`, `application_reminders`, `application_status_history`, `applications.source` / `job_url`, `job_orders.required_skills`, `api.seeker_apply_to_match`, `api.set_primary_resume`, `api.start_assessment`, `api.employer_interviews` and `api.employer_redacted_resume_path` do not exist live yet, and `job_matches` has 0 rows. Screens that read them show an empty state until Rob applies the migrations and re-seeds.

Samples are in `docs/design/frontend-examples-and-images/`. Screenshots of the built screens go in `docs/design/progress/<screen>/` (`pnpm screenshots <screen>`).

## Seeker (`/app`, role `seeker`)

| Screen | Route | Samples (mobile / desktop) | Data source | Exists today | Donor block | Missing |
| --- | --- | --- | --- | --- | --- | --- |
| S1 Shell + nav | layout of `/app/*` | all seeker samples (bottom nav, sidebar, header, chat button) | `profiles`, `notifications`, `message_threads` + `thread_unread_counts` | Generic `AppShell` (sidebar, sign out) | Favorite `Badge 16 - Icon Count Indicator` (bell / chat badge) | `subscriptions`, `ai_usage` for the free-plan card ("5/5 used") |
| S2 Home / search plan | `/app` | `IMG_6103`, `IMG_7203` / `IMG_5752` | `seeker_profiles` (target role, resume score), `applications` (counts, stage), `interviews` (upcoming), `job_matches` (top matches) | Three stat tiles | Favorite `Accordion 10 - Onboarding Checklist` (Next steps) | `search_plans` (stage and weekly goal are derived until it exists) |
| S3 AI job board | `/app/jobs` | `IMG_9396` / `IMG_5492` | `job_matches`; actions `favoriteMatch`, `hideMatch`, `applyToMatch` | No | Favorite `Dropdown Menu 09 - Filters`, `Badge 07 - Success` (Qualified tag) | Live: 0 matches and no `api.seeker_apply_to_match` until steps 3-4 are applied. Tailor resume needs `resumes` |
| S4 Application tracker | `/app/tracker` | `IMG_4375` / `IMG_0676` | `applications`, `interviews`, `application_reminders`; actions in `lib/actions/applications.ts` | No | Space kanban / card block (picked at build time) | Live: `application_reminders`, `applications.source` / `job_url` not applied |
| S5 Resume builder | `/app/resume` | `IMG_8256` / `IMG_1867` | `resumes` (versions, score), fallback `seeker_profiles.ai_resume_*` | No | Space score / tabs block | Live: `resumes` not applied. `rewrite_purchases` (Phase 4). PDF export |
| S6 Chat with Bria | `/app/chat` | chat button on every sample | `message_threads`, `messages`, `api.ensure_my_thread`, `api.mark_thread_read` | No | Space chat block | None for basic chat |
| S7 Mock interview | `/app/practice` | `IMG_0973` / `IMG_1282` | AI interface `interviewQuestions` / `gradeInterviewAnswer` (server) | No | Space stepper / progress block | `interview_sessions` (sessions are not saved; past sessions empty) |
| S8 Plans & coaching | `/app/plans` | `IMG_7847` / `IMG_3762` | None (display only, placeholder prices) | No | Favorite `Card 15 - Spotlight Card` is `(later)`; Space pricing block | `subscriptions`, `ai_usage`, `coaching_sessions` (Phase 4) |

## Employer (`/employer`, role `client`)

Images are not in the repo; built from `docs/brief/brief.md` in the same Homely style. Candidates appear by `candidate_code` only.

| Screen | Route | Data source | Exists today | Donor block | Missing |
| --- | --- | --- | --- | --- | --- |
| E0 Shell | layout of `/employer/*` | `client_profiles`, `notifications`, `message_threads` (`client_bria`) | Generic `AppShell` | Same shell as S1 | None |
| E1 Dashboard | `/employer` | `job_orders` (own, RLS), `api.employer_review_queue`, `api.employer_placements`, `invoices` (own) | Redirects to `/employer/candidates` | Space stats / dashboard block | None |
| E2 Job orders | `/employer/jobs` | `job_orders` (own), `api.employer_placements` | No | Space list + status bar | None |
| E3 New job order | `/employer/jobs/new` | insert into `job_orders` (RLS allows `client_id = me`, status `received`) | No | Space form block | Number pay min/max exist (`pay_min`, `pay_max`, `pay_period`) |
| E4 Candidate review | `/employer/candidates` | `api.employer_review_queue`, `api.employer_submit_review` | Card grid | Space one-at-a-time review card | Redacted resume file link needs `api.employer_redacted_resume_path` (step 3) |
| E5 Invoices | `/employer/invoices` | `invoices` (own), `api.employer_placements` | No | Space invoice / table block | Stripe (Phase 4); `timesheets` client read access |
| E-Messages | `/employer/messages` | same chat as S6 (`client_bria` thread) | No | Same as S6 | None |

## Back office (`/staff`, `/admin`, roles `staff` / `admin`)

Keeps the `dashboard-shell-13` frame.

| Screen | Route | Data source | Exists today | Donor block | Missing |
| --- | --- | --- | --- | --- | --- |
| B1 Job orders + CSV | `/staff/job-orders` | `job_orders`, `client_profiles`; `setJobOrderStatus` | No | Favorite `Datatable 10 - Column Drag and Drop Table` | None |
| B2 Candidate pipeline | `/staff/pipeline` | `applications`, `seeker_profiles`, `profiles`; `setApplicationStatus`, `staff_submit_candidate` | Home "leave requests" only | Space kanban block | Status history (step 5) |
| B3 Chat inbox | `/staff/messages` | `message_threads`, `messages` | No (notification links point here) | Same chat block as S6 | None |
| B4 Interviews calendar | `/staff/interviews` | `interviews` | Home schedule widget | Favorite `Calendar 08 - With Event List` | None |
| B5 Invoices | `/staff/invoices` | `invoices`, `placements` | No | Datatable 10 | Stripe (Phase 4) |
| B6 Reports | `/admin/reports` | `reporting.*` views | No | Space stats / chart block | AI, revenue and chat reports (later phases) |
| B7 User management | `/admin/users` | `profiles`, `api.admin_set_user_role` | No | Datatable 10 | Invite / deactivate users |

## Shell gaps (today vs samples)

- Seeker and employer share a generic `AppShell`: a sidebar that becomes a scrolling pill row on mobile, a header with name and sign out. The samples need a mobile bottom nav, a desktop sidebar with the brand wordmark, free-plan card and user row, a header with bell (unread dot) and avatar, and the floating Chat with Bria button with an unread badge.
- `lib/navigation.ts` lists only built screens; seeker nav needs Home, Jobs, Resume, Tracker, Practice (+ Plans & coaching on desktop), employer nav Home, Jobs, Candidates, Invoices, Messages.
- No `loading.tsx` / `error.tsx` in `/app` or `/employer`.
- The page background in the samples is a soft blue-to-white wash at the top; the app is plain white.
