# Work plan

> **Priority change (2026-12-23):** backend first. Front-end screens wait until [backend-plan.md](backend-plan.md) is done. Progress: [backend-progress.md](backend-progress.md).

Continuous work after Phase 1 foundation. Order follows [roadmap.md](roadmap.md): foundation and UI first, payments (Phase 4) deferred.

## Loop for every slice

1. Check the favorites folder (`/Users/iwc/Desktop/Blocks and Compnets/INDEX.md`), then pick a Space Pro donor.
2. Migration + pgTAP if the slice needs data.
3. Build the screen on the donor, wired to real data.
4. Verify: typecheck, lint, build, `pnpm db:test:remote`, browser screenshot.
5. Update `docs/decisions.md` / `docs/design/space-components.md`, commit locally. Push once the repo is private.

One slice per session; the app stays working after each.

## Track A: finish Phase 1

- [x] A1. Demo data seed (`pnpm seed:demo`, `pnpm seed:demo:reset`): job orders, applicants, interviews, placements, invoices, chat, notifications
- [x] A2. Small fixes: employer notification link (`/employer/candidates`), forgot/reset password, staff/admin settings
- [x] A3. Dev sign-in for every role + Playwright smoke tests per role (`pnpm test:e2e`)

## Track B: back office (staff/admin)

- [ ] B1. Job orders list + CSV export (datatable donor / favorite "Datatable 10")
- [ ] B2. Candidate pipeline board (kanban-application-04)
- [ ] B3. Chat inbox for "Chat with Bria" (chat-application-01); must serve `/staff/messages/<thread>` (new-message notification link)
- [ ] B4. Interviews calendar (calendar-application-01 / favorite "Calendar 08")
- [ ] B5. Invoices list + detail, no Stripe (invoice-application-01)
- [ ] B6. Reports: hiring, job orders, employers, seekers (dashboard-shell-07 widgets)
- [ ] B7. User management and role assignment (table-02)

## Track C: employer screens E1–E5

- [ ] C1. Employer dashboard (replaces the `/employer` redirect); employer messages at `/employer/messages`
- [ ] C2. Job orders + new job order form; must serve `/employer/jobs/<id>` (hire notification link)
- [ ] C3. One-at-a-time anonymous candidate review (to mockup)
- [ ] C4. Invoices and timesheets

Each with pgTAP proving no candidate names or contact details reach employers.

## Track D: seeker tools

- [ ] D1. Seeker home + floating "Chat with Bria" with unread alerts; must serve `/app/chat` (message notification link)
- [ ] D2. Application tracker board
- [ ] D3. AI resume builder + export + score *(blocked: AI provider and cost cap)*
- [ ] D4. Cover letter generator *(blocked: AI provider)*
- [ ] D5. Job board + tailoring *(blocked: jobs API)*
- [ ] D6. Job search plan

Blocked items get screens and tables first, with the AI behind a placeholder.

## Order

A first, then alternate B and C, then D once the AI and jobs decisions are made.
