# Shadcn Space components

Mirror of the **Components** list in the project tracker (Notion):
<https://app.notion.com/p/41a275066c178170b615f585c0a90679>

The Notion page also holds Work Items and Hours. It was not readable when this file was written (Notion sign-in pending), so only the two known entries are listed. Update this file when the tracker is synced.

## Install

Registry `@shadcn-space` is configured in [`components.json`](../../components.json) and reads `${EMAIL}` and `${LICENSE_KEY}` from the environment (`.env.local`, never committed).

```bash
set -a && source .env.local && set +a
yes n | npx shadcn@latest add @shadcn-space/user-profile-01
```

Answer **n** to any prompt that would overwrite `components/ui/*`. Never print or commit the license. Installed blocks are promoted into `components/space/`.

## Components

| Block | Where it is used | Status |
| --- | --- | --- |
| `user-profile-01` | Seeker Settings: section header, field and footer pieces (`shared.tsx`) | Installed 2026-12-21, in `components/space/user-profile-01/` |
| `user-profile-02` | Seeker Settings: page layout, identity sidebar, chip input | Installed 2026-12-21, in `components/space/user-profile-02/` |
| `login-11` (Pro) | Sign in and sign up frame: ribbon background, showcase panel with mascot, form panel | Installed and promoted 2026-12-22, in `components/space/login-11/` |
| `dashboard-shell-13` (Pro) | Staff and admin back office: sidebar, header, home bento on `/staff` and `/admin` | Installed and promoted 2026-12-21, in `components/space/dashboard-shell-13/` |
| `sidebar-04` (Pro) | Seeker/employer desktop sidebar chrome | Installed 2026-12-28; donor in `components/space/sidebar-04/`, promoted into `portal-shell` |
| `sidebar-05` (Pro) | User footer row pattern | Installed 2026-12-28; donor in `components/space/sidebar-05/` |
| `badge-16` | Unread counts on bell and Chat with Bria | Installed 2026-12-28; donor in `components/space/badge-16/` |
| `popover-03` | Notifications popover | Installed 2026-12-28; donor in `components/space/popover-03/` |
| `accordion-10` | Seeker home next-steps checklist | Installed 2026-12-28; donor in `components/space/accordion-10/` |
| `chat-application-01` | Chat with Bria thread and composer | Installed 2026-12-28; donor in `components/space/chat-application-01/` |
| `careers-page-01` (Pro) | Seeker job board role cards, search, department pills, detail and apply dialogs | Installed 2026-12-28; positions promoted into `components/space/seeker-jobs/` |
| `dropdown-menu-09` | Job board Filters | Installed 2026-12-28; donor in `components/space/dropdown-menu-09/` |
| `badge-07` | Qualified tag on the job board | Installed 2026-12-28; donor in `components/space/badge-07/` |
| `empty-state-05` (Pro) | Job board search with no matches | Installed 2026-12-28; donor in `components/space/empty-state-05/` |
| `empty-state-07` | First resume upload dropzone | Installed 2026-12-28; donor in `components/space/empty-state-07/` |
| `file-upload-09` | Compact resume upload row | Installed 2026-12-28; donor in `components/space/file-upload-09/` |
| `progress-05` | Match % and resume score rings | Installed 2026-12-28; donor in `components/space/progress-05/` |
| `kanban-application-03` (Pro) | Application tracker board, search, filters, add dialog | Installed 2026-12-28; donor in `components/space/kanban-application-03/` |
| `forms-06` (Pro) | Mock interview and assessment question flow | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/forms-06/` |
| `empty-state-03` (Pro) | Empty states across new screens | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/empty-state-03/` |
| `dialog-block-08` (Pro) | Delete confirmations | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/dialog-block-08/` |
| `note-application-01` (Pro) | Cover letters and networking list + editor | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/note-application-01/` |
| `statistics-06` (Pro) | KPI cards on the employer dashboard and reports | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/statistics-06/` |
| `widget-08` (Pro) | Employer welcome banner | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/widget-08/` |
| `widget-13` (Pro) | Employer dashboard lists | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/widget-13/` |
| `widget-14` (Pro) | Employer interview schedule | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/widget-14/` |
| `forms-07` (Pro) | New and edit job order intake | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/forms-07/` |
| `table-02` (Pro) | Employer invoice table | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/table-02/` |
| `datatable-10` (Pro) | Timesheets and back-office tables with draggable columns | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/datatable-10/` |
| `calendar-08` | Employer and staff interview calendars | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/calendar-08/` |
| `combobox-11` (Pro) | Assignee picker for conversations and tasks | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/combobox-11/assignee-picker.tsx` |
| `chart-04` (Pro) | Report bar chart | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/chart-04/bar-chart-card.tsx` |
| `pricing-10` (Pro) | Plan cards | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/pricing-10/plan-cards.tsx` |
| `widget-03` (Pro) | Learning hub course cards | Installed 2026-12-29; donor in `components/shadcn-space/`, promoted into `components/space/widget-03/course-card.tsx` |

The donor blocks are kept unmodified (except `ChipGroup` is exported) as the fidelity reference. The live screen is `components/space/seeker-settings/`, used by `app/app/settings/page.tsx`: the `user-profile-02` layout with `user-profile-01` sections, bound to `profiles` and `seeker_profiles`. The Experience and Notifications tabs from the donors are left out until they have backing tables.

Staff and admin use `components/space/account-settings/` at `/staff/settings`: the same `user-profile-01` sections (personal info, password) as two stacked cards, no seeker fields. The password form there is shared with the seeker Security tab. Forgot and reset password (`/forgot-password`, `/reset-password`) reuse the `login-11` frame and form styling.

The license was sourced from the IW Capital secrets file for the install only; it is not stored in this repo or in `.env.local`.

## Back office (`dashboard-shell-13`)

Only staff and admin use this frame (`BackOfficeShell` in `app/staff/layout.tsx` and `app/admin/layout.tsx`). Seekers and employers use the Homely portal shell in `components/space/portal-shell/`.

The block is promoted in place: markup, classes, animations and the `--hr-accent` teal theme are the donor's; demo data is replaced with props loaded by `lib/backoffice/home-data.ts` (base tables staff can read under RLS, so staff and admin see the same home).

| Donor widget | Agosto ACQ use |
| --- | --- |
| Sidebar nav + "Grab Pro" card | Role nav (`nav-data.ts`); card is a role shortcut (admin: Mark as hired, staff: applicant queue) |
| Header search, bell, user menu | Admin search → `/admin/hires?q=`; `notifications` (mark all read); real user, sign out |
| HR header + metric pills | Seekers, hires this month, open roles; pipeline split (in review, interviewing, offer, hired) |
| Leave requests | New applicants on Agosto job orders: approve = `api.staff_submit_candidate`, decline = status `declined` |
| Quick stats + payroll run | Avg. days to fill, open roles, placement fees this month (vs last), this month's invoice run |
| Interviews today | Today's `interviews` with live countdown and join link |
| Working format | Open job orders by job type |
| Office occupancy | Chat messages by weekday and hour, last 4 weeks |
| Departments | Clients with open roles and their fill rate |
| HR schedule | This week's interviews and start dates; + schedules a real interview, download exports `.ics` |

All back-office dates use Central time (`lib/backoffice/time.ts`).

## Auth frame (`login-11`)

`app/(auth)/layout.tsx` renders `AuthFrame` (ribbon background, transparent showcase panel with the glassy mascot, white form panel). The ribbon uses brand colours through the block's `colors` prop. Forms make the mascot react through `useMascot()` (typing, wrong password).

Changed from the donor: the demo OTP step is not used (Agosto signs in with email and password); the Google button slot holds the dev-only "sign in as" row (`components/space/dev-sign-in/`, Space `button-group-01` with a text label added to each icon button); "Remember me" is left out; "Forgot password?" links to `/forgot-password`. The donor `login.tsx` is kept unmodified as the fidelity reference.
