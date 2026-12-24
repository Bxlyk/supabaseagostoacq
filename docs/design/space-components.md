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
| `sidebar-01` | Seeker / employer desktop sidebar: logo header, flat icon nav, promo card | Installed 2026-12-23; donor in `components/space/sidebar-01/`, promoted into `components/space/portal-shell/` |
| `sidebar-05` (Pro) | `NavUser` footer row and its dropdown (Settings, Plans, Sign out) | Installed 2026-12-23; donor in `components/space/sidebar-05/` (the rest of the block is a collapsible team-switcher layout and is not used) |
| `badge-16` (favorite, Standard) | Unread dot on the bell, count badge on the Chat with Bria button | Installed 2026-12-23; donor in `components/space/badge-16/` |
| `popover-03` | Notifications list: "N new" chip, mark all read, All / Unread tabs, typed icons, caught-up empty state | Installed 2026-12-23; donor in `components/space/popover-03/`, promoted to `portal-shell/notifications-popover.tsx` |

The donor blocks are kept unmodified (except `ChipGroup` is exported) as the fidelity reference. The live screen is `components/space/seeker-settings/`, used by `app/app/settings/page.tsx`: the `user-profile-02` layout with `user-profile-01` sections, bound to `profiles` and `seeker_profiles`. The Experience and Notifications tabs from the donors are left out until they have backing tables.

Staff and admin use `components/space/account-settings/` at `/staff/settings`: the same `user-profile-01` sections (personal info, password) as two stacked cards, no seeker fields. The password form there is shared with the seeker Security tab. Forgot and reset password (`/forgot-password`, `/reset-password`) reuse the `login-11` frame and form styling.

The license was sourced from the IW Capital secrets file for the install only; it is not stored in this repo or in `.env.local`.

## Seeker and employer shell (`portal-shell`)

`components/space/portal-shell/` is the Homely frame for `/app` (and `/employer` from E0): desktop sidebar from `sidebar-01` (wordmark, nav with a pale-mint active pill and a "N new" chip on Jobs, promo card) with the `sidebar-05` user row; on phones a bottom bar with the five main items in the same active style (Space has no tab-bar block); bell (`popover-03` + `badge-16` dot) and avatar menu in the header; floating mint Chat with Bria button with a `badge-16` count. Data comes from `lib/portal/shell-data.ts` (notifications, chat unread, new matches) under RLS. Unbuilt routes render `ComingSoon`; `PortalError` and `PortalLoading` back `error.tsx` / `loading.tsx`.

The `sidebar-01` promo art is kept only for the coming-soon page; the promo card itself follows the sample (mono label, title, pill button). Usage counts ("5/5 used") wait for `ai_usage`.

## Back office (`dashboard-shell-13`)

Only staff and admin use this frame (`BackOfficeShell` in `app/staff/layout.tsx` and `app/admin/layout.tsx`). Seekers and employers keep the mobile-first `AppShell`.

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
