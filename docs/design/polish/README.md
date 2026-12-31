# Visual polish pass

Branch `polish-3`. Demo data, signed in with the development role buttons. Phone shots are 390×844; desktop shots are 1440×900.

- Before: [`before/`](before/)
- After: [`after/`](after/)
- Seeker sample vs after: [`compare/`](compare/) (`home`, `jobs`, `resume`, `tracker`, `practice`, `plans`, each as `mobile` and `desktop`)

Samples are Homely Version A in `docs/design/frontend-examples-and-images/`. Screens use live demo data, so names, counts, scores and CTAs follow that data.

## Primary buttons: mint vs ink

The Nov 2026 prototypes use mint primary buttons. The 2026-12-21 decision in [`docs/decisions.md`](../../decisions.md) keeps primary buttons **ink** (`#172023`), with mint reserved for success, match and progress. This pass keeps ink. The home plan-card action is white on ink so it stays readable on the dark card. Mint fills use ink text (`mint-foreground`). Mint text and icons on light surfaces use `mint-ink` (`#067a59`) for contrast.

If Bria prefers the prototype mint CTAs, that is a token change (`--primary`), not a layout change.

## Pass 3

Pass 3 finished the remaining states and polish on `polish-3`.

- Phone header wordmark is a transparent `acq` plus mint leaf, 32px tall, with the `q` unclipped on any background.
- Match and score rings center the percentage label on home, jobs, resume, assessments and practice.
- Practice tool pills stay on one phone row with horizontal scroll and fade edges. The current label scrolls fully into view.
- Every seeker, employer, staff and admin screen has a layout skeleton, a friendly empty state with a next action, and an error boundary with retry. Shared pieces are `EmptyState`, `PortalLoading` and `PortalError`.
- Staff and admin shells collapse to a drawer at 390px. Dense tables switch to cards on phones: job orders, users, invoices and hires.
- Accessibility: skip links, heading order, form labels, icon-button names, mint contrast, 44px phone controls, dialog/sheet focus, and reduced motion.
- Desktop jobs filter pills stay on one row. Home search still goes to `/app/jobs?q=`.
- E2e covers the practice phone row, jobs empty search, staff phone drawer and job-order cards, and admin empty filters.

## Pass 2

Pass 2 closed the remaining visual gaps from the Pass 1 **Still off** column.

- Phone seeker and employer headers show the cropped `acq` wordmark at 32px tall, with no circle crop.
- Chat with Bria sits in the phone header. The floating pill stays on desktop. The phone frame fills the screen and the tab bar sits in that frame, so page content and controls stay above it.
- Practice tool pills wrap, so every label is fully visible.
- Demo seed and e2e tests remove leftover `Following up <timestamp>` and `Checking in <timestamp>` chat lines.
- Employer timesheet history starts above the phone tab bar. Staff invoice KPI amounts stay on one line.
- Desktop seeker home shows Next steps and the first AI tools row in the 1440×900 viewport.
- The resume score card is shorter on phones, so section health is in the first viewport.

## Shared chrome

| Area | What changed | Still off |
| --- | --- | --- |
| Seeker / employer shell | Pill buttons, 44px phone tap targets, 32px phone wordmark, header Chat with Bria, in-flow phone tab bar | |
| Staff / admin shell | Wordmark, 44px header controls, account and notification labels, 390px drawer, stacked headers, densest tables as cards | Remaining mid-density tables can still swipe sideways |
| Type and color | Bricolage headings, Inter body, Geist Mono labels and numbers, ink primary buttons, mint used for success | Primary buttons stay ink, matching the 2026-12-21 decision |
| Accessibility | Skip links, visible focus rings, labels on icon buttons, mint contrast, phone inputs and table actions at 44px, reduced motion | |

## Seeker

| Screen | After shots | What changed | Still off |
| --- | --- | --- | --- |
| Home `/app` | `after/seeker/app-*` | Homely search-plan card, 4-up stats, next steps and matches, AI tools under Next steps on desktop, header chat on phones | The plan CTA follows the current stage (`Practice now`). |
| Jobs `/app/jobs` | `after/seeker/app-jobs-*` | Match cards, score rings, skill chips, filters, selected-match panel | First card CTA is **Applied** because the demo seeker already applied. |
| Resume `/app/resumes` | `after/seeker/app-resumes-*` | Score ring, section health, preview, export header | The **Improve a bullet** / $1 lock UI waits for Phase 4, and locked rewrite text stays on the server. |
| Tracker `/app/applications` | `after/seeker/app-applications-*` | Count tiles, search, source chips, kanban | Sample shows a next-interview card. Demo data has none in the first viewport. Phone tracker is a swipe kanban |
| Application detail | `after/seeker/app-applications-detail-*` | History, reminders, notes | No matching before shot; tracker cards open a dialog, and History is inside that dialog |
| Practice hub `/app/practice` | `after/seeker/app-practice-*` | Start card, past sessions, one-row Practice nav with fade edges | Demo allowance can read **0 left this month** after the monthly free session is used |
| Interview list `/app/practice/interviews` | `after/seeker/app-practice-interviews-*` | This route redirects to `/app/practice`, so the after shots match the hub | |
| Mock interview | `after/seeker/app-practice-interview-*` | Question card, answer field, voice, Save & next / Get feedback, previous-question feedback, session list | Compare uses the in-progress Inventory Supervisor session. End session, Back and Score this answer stay on the live screen. |
| Plans `/app/plans` | `after/seeker/app-plans-*` | Usage heading, Free / Premium / Pay as you go, coaching above monthly usage | Premium lists every real limit, so the upgrade button sits at the phone tab bar and Pay as you go is below the first phone viewport. Sample Premium shows three marketing lines |
| Cover letters | `after/seeker/app-cover-letters-*` | Split editor, one-row Practice nav, phone spacing | |
| Networking | `after/seeker/app-networking-*` | Contact card, status, follow-up | |
| Assessments | `after/seeker/app-assessments-*` and `app-assessments-detail-*` | Score rings, retake state, one-question attempt | |
| Learning hub | `after/seeker/app-learning-*` and `app-learning-detail-*` | Progress, filters, lesson cards | |
| Chat `/app/chat` | `after/seeker/app-chat-*` | Thread fills the portal, composer above the bottom nav | |
| Settings `/app/settings` | `after/seeker/app-settings-*` | Profile header, candidate-code note, 44px fields | |

## Employer

Employers still see candidate codes only. After shots of `/employer/candidates` show `C-2537`, with no seeker name, email or phone.

| Screen | After shots | What changed | Still off |
| --- | --- | --- | --- |
| Home `/employer` | `after/client/employer-*` | Ink welcome banner, rounded stat cards, 32px phone wordmark | |
| Jobs `/employer/jobs` | `after/client/employer-jobs-*` | List, filters, status | |
| New job `/employer/jobs/new` | `after/client/employer-jobs-new-*` | Intake fields, 44px controls | |
| Job detail | `after/client/employer-jobs-detail-*` | Progress, role details | |
| Job edit | `after/client/employer-jobs-edit-*` | Same chrome as detail | Demo Forklift Operator is past Received, so `/edit` shows the detail view |
| Candidates `/employer/candidates` | `after/client/employer-candidates-*` | Anonymous card, match, skills, gaps | |
| Invoices `/employer/invoices` | `after/client/employer-invoices-*` | Next due, wrapping line items, table scroll | |
| Timesheets `/employer/timesheets` | `after/client/employer-timesheets-*` | Approval card, swipe hint, first history row above the phone tab bar | |
| Messages `/employer/messages` | `after/client/employer-messages-*` | Thread fills the portal | |
| Interviews `/employer/interviews` | `after/client/employer-interviews-*` | Calendar wrap | |
| Settings `/employer/settings` | `after/client/employer-settings-*` | Company form, 44px fields | |

## Staff

| Screen | After shots | What changed | Still off |
| --- | --- | --- | --- |
| Home `/staff` | `after/staff/staff-*` | Header, pipeline metrics, applicant rows, 390px drawer | |
| Job orders | `after/staff/staff-job-orders-*` and `staff-job-orders-detail-*` | Phone card view, wrapping cells | |
| Pipeline | `after/staff/staff-pipeline-*` and `staff-pipeline-detail-*` | Kanban drag handles at 44px | |
| Reviews | `after/staff/staff-reviews-*` and `staff-reviews-detail-*` | Note wrap | |
| Interviews | `after/staff/staff-interviews-*` | Calendar and table wrap | |
| Messages | `after/staff/staff-messages-*` and `staff-messages-detail-*` | Inbox and thread | |
| Timesheets | `after/staff/staff-timesheets-*` | Ready to bill, swipe hint, first hours row in view | Remaining columns swipe |
| Invoices | `after/staff/staff-invoices-*` | Shorter KPI cards, amounts stay on one line, phone invoice cards | |
| Invoice detail | `after/staff/staff-invoices-detail-*` | Stacked phone layout | No matching before shot |
| Tasks | `after/staff/staff-tasks-*` and `staff-tasks-detail-*` | | |
| Assessments | `after/staff/staff-assessments-*` and `staff-assessments-detail-*` | | |
| Learning | `after/staff/staff-learning-*` | | |
| Coaching | `after/staff/staff-coaching-*` | Note wrap | |
| Settings `/staff/settings` | `after/staff/staff-settings-*` | 44px selects and save | |
| People | `after/staff/staff-people-detail-*` | Phone stack | No matching before shot |
| Placement | `after/staff/staff-placements-detail-*` | Staff can see the placed person’s name | No matching before shot |

## Admin

| Screen | After shots | What changed | Still off |
| --- | --- | --- | --- |
| Home `/admin` | `after/admin/admin-*` | Same back-office home as staff, plus admin search | |
| Reports `/admin/reports` | `after/admin/admin-reports-*` | Area pills, date range, KPI tiles | |
| Users `/admin/users` | `after/admin/admin-users-*` | Email wrap, phone user cards | |
| Hires `/admin/hires` | `after/admin/admin-hires-*` | Back-office page chrome | |
| Placement | `after/admin/admin-placements-detail-*` | | |

## Checks

Pass 3: `pnpm typecheck`, `pnpm lint` (8 existing `<img>` warnings), `pnpm build`, `pnpm test:backend` (68 passed), `PLAYWRIGHT_PORT=3200 pnpm test:e2e` (43 passed, 1 skipped).

Pass 2: `pnpm typecheck`, `pnpm lint` (8 existing `<img>` warnings), `pnpm build`, `pnpm test:backend` (68 passed), `PLAYWRIGHT_PORT=3200 pnpm test:e2e` (40 passed).
