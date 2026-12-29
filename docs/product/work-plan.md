# Work plan

> **Priority change (2026-12-28):** frontend is in progress, seeker first. Plan: [frontend-plan.md](frontend-plan.md). Progress: [frontend-progress.md](frontend-progress.md). Backend steps 1–12 are built ([backend-progress.md](backend-progress.md)); applying those migrations is still Rob's call.

Continuous work after Phase 1 foundation. Payments (Phase 4) stay deferred.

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

- [x] D1. Seeker home + floating "Chat with Bria" with unread alerts; must serve `/app/chat` (message notification link)
- [x] D2. Application tracker board
- [ ] D3. AI resume builder + export + score *(blocked: AI provider and cost cap)* — versions, score, upload and builder shipped; PDF export is Wave 3
- [ ] D4. Cover letter generator *(blocked: AI provider)*
- [ ] D5. Job board + tailoring *(blocked: jobs API)* — Agosto matches, apply, save/hide and tailor shipped; outside listings stay empty
- [x] D6. Job search plan

Blocked items get screens and tables first, with the AI behind a placeholder.

## Order

Seeker tools (D, including home and chat), then employer screens (C), then back office (B). AI and jobs stay on placeholders until those decisions are made.
