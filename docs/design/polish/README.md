# Visual polish pass

Branch `polish`. Demo data, signed in with the development role buttons. Phone shots are 390×844; desktop shots are 1440×900.

- Before: [`before/`](before/)
- After: [`after/`](after/)
- Seeker sample vs after: [`compare/`](compare/) (`home`, `jobs`, `resume`, `tracker`, `practice`, `plans`, each as `mobile` and `desktop`)

Samples are Homely Version A in `docs/design/frontend-examples-and-images/`. Screens use live demo data, so names, counts, scores and CTAs follow that data.

## Primary buttons: mint vs ink

The Nov 2026 prototypes use mint primary buttons. The 2026-12-21 decision in [`docs/decisions.md`](../../decisions.md) keeps primary buttons **ink** (`#172023`), with mint reserved for success, match and progress. This pass keeps ink. The home plan-card action is white on ink so it stays readable on the dark card. Mint fills use ink text (`mint-foreground`). Mint text and icons on light surfaces use `mint-ink` (`#067a59`) for contrast.

If Bria prefers the prototype mint CTAs, that is a token change (`--primary`), not a layout change.

## Shared chrome

| Area | What changed | Still off |
| --- | --- | --- |
| Seeker / employer shell | Pill buttons, phone tap targets of at least 44px, extra bottom padding above the bottom nav, wordmark crop, chat button raised on phones | Chat button can still sit over content near the bottom of a phone viewport |
| Staff / admin shell | Wordmark, 44px header controls, account and notification labels | Back office stays desktop-first |
| Type and color | Bricolage headings, Inter body, Geist Mono labels and numbers, ink primary buttons, mint used for success | Primary buttons stay ink, matching the 2026-12-21 decision |
| Accessibility | Visible focus rings, labels on icon buttons, mint contrast, phone inputs and table actions at 44px | Some dense tables still need a sideways swipe on phones |

## Seeker

| Screen | After shots | What changed | Still off |
| --- | --- | --- | --- |
| Home `/app` | `after/seeker/app-*` | Homely search-plan card, 4-up stats, next steps and matches, white CTA on the ink card, AI tool chips in mint-ink | Desktop first viewport ends before the AI tools row. Phone first viewport shows the start of Next steps, and the chat button covers that first card. The plan CTA follows the current stage (`Practice now`). |
| Jobs `/app/jobs` | `after/seeker/app-jobs-*` | Match cards, score rings, skill chips, filters, selected-match panel | First card CTA is **Applied** because the demo seeker already applied. On phones the chat button can cover the dismiss control. |
| Resume `/app/resumes` | `after/seeker/app-resumes-*` | Score ring, section health, preview, export header | The score card fills most of the phone first viewport. The chat button can cover the Skills row. The **Improve a bullet** / $1 lock UI waits for Phase 4, and locked rewrite text stays on the server. |
| Tracker `/app/applications` | `after/seeker/app-applications-*` | Count tiles, search, source chips, kanban | Sample shows a next-interview card. Demo data has none in the first viewport. Phone tracker is a swipe kanban |
| Application detail | `after/seeker/app-applications-detail-*` | History, reminders, notes | No matching before shot; tracker cards open a dialog, and History is inside that dialog |
| Practice hub `/app/practice` | `after/seeker/app-practice-*` | Start card, past sessions, Practice nav pills | Phone nav is a horizontal scroller, so later pills peek (`Cov…`). Demo allowance can read **0 left this month** after the monthly free session is used |
| Interview list `/app/practice/interviews` | `after/seeker/app-practice-interviews-*` | This route redirects to `/app/practice`, so the after shots match the hub | |
| Mock interview | `after/seeker/app-practice-interview-*` | Question card, answer field, voice, Save & next / Get feedback, previous-question feedback, session list | Compare uses the in-progress Inventory Supervisor session. End session, Back and Score this answer stay on the live screen. |
| Plans `/app/plans` | `after/seeker/app-plans-*` | Usage heading, Free / Premium / Pay as you go, coaching above monthly usage | Phone Free card is compact so Premium appears. Premium lists every real limit, so the upgrade button and Pay as you go sit below the first phone viewport. Sample Premium shows three marketing lines |
| Cover letters | `after/seeker/app-cover-letters-*` | Split editor, Practice nav, phone spacing | Practice nav peek on phones. The chat button can cover the letter body. |
| Networking | `after/seeker/app-networking-*` | Contact card, status, follow-up | |
| Assessments | `after/seeker/app-assessments-*` and `app-assessments-detail-*` | Score rings, retake state, one-question attempt | |
| Learning hub | `after/seeker/app-learning-*` and `app-learning-detail-*` | Progress, filters, lesson cards | Chat button can overlap a lesson card on phones |
| Chat `/app/chat` | `after/seeker/app-chat-*` | Thread fills the portal, composer above the bottom nav | Demo thread still contains a leftover `Following up 1798659580665` message |
| Settings `/app/settings` | `after/seeker/app-settings-*` | Profile header, candidate-code note, 44px fields | |

## Employer

Employers still see candidate codes only. After shots of `/employer/candidates` show `C-2524`, with no seeker name, email or phone.

| Screen | After shots | What changed | Still off |
| --- | --- | --- | --- |
| Home `/employer` | `after/client/employer-*` | Ink welcome banner, rounded stat cards | |
| Jobs `/employer/jobs` | `after/client/employer-jobs-*` | List, filters, status | |
| New job `/employer/jobs/new` | `after/client/employer-jobs-new-*` | Intake fields, 44px controls | |
| Job detail | `after/client/employer-jobs-detail-*` | Progress, role details | |
| Job edit | `after/client/employer-jobs-edit-*` | Same chrome as detail | Demo Forklift Operator is past Received, so `/edit` shows the detail view |
| Candidates `/employer/candidates` | `after/client/employer-candidates-*` | Anonymous card, match, skills, gaps | |
| Invoices `/employer/invoices` | `after/client/employer-invoices-*` | Next due, wrapping line items, table scroll | |
| Timesheets `/employer/timesheets` | `after/client/employer-timesheets-*` | Approval card, swipe hint, shorter phone chrome | First history row can sit under the bottom nav |
| Messages `/employer/messages` | `after/client/employer-messages-*` | Thread fills the portal | |
| Interviews `/employer/interviews` | `after/client/employer-interviews-*` | Calendar wrap | |
| Settings `/employer/settings` | `after/client/employer-settings-*` | Company form, 44px fields | |

## Staff

| Screen | After shots | What changed | Still off |
| --- | --- | --- | --- |
| Home `/staff` | `after/staff/staff-*` | Header, pipeline metrics, applicant rows | Phone layout is a compressed desktop shell |
| Job orders | `after/staff/staff-job-orders-*` and `staff-job-orders-detail-*` | Swipe hint, wrapping cells | Extra columns need a sideways swipe |
| Pipeline | `after/staff/staff-pipeline-*` and `staff-pipeline-detail-*` | Kanban drag handles at 44px | |
| Reviews | `after/staff/staff-reviews-*` and `staff-reviews-detail-*` | Note wrap | |
| Interviews | `after/staff/staff-interviews-*` | Calendar and table wrap | |
| Messages | `after/staff/staff-messages-*` and `staff-messages-detail-*` | Inbox and thread | |
| Timesheets | `after/staff/staff-timesheets-*` | Ready to bill, swipe hint, first hours row in view | Remaining columns swipe |
| Invoices | `after/staff/staff-invoices-*` | Shorter KPI cards, INV-1196 visible on the phone first viewport | Phone KPI amounts wrap (`$16,160`, `$11,600`). Remaining columns swipe. |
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
| Users `/admin/users` | `after/admin/admin-users-*` | Email wrap, swipe hint | Role and access columns swipe on phones |
| Hires `/admin/hires` | `after/admin/admin-hires-*` | Back-office page chrome | |
| Placement | `after/admin/admin-placements-detail-*` | | |

## Checks

After the last layout changes: `pnpm typecheck`, `pnpm lint` (8 existing `<img>` warnings), `pnpm build`, `pnpm test:backend` (68 passed), `PLAYWRIGHT_PORT=3200 pnpm test:e2e` (39 passed, 1 skipped: mock-interview scoring when no ungraded answer remains).
