# Agosto ACQ: bring the sample screens to life (front-end build plan)

Branch: `frontend-samples`, in the separate worktree `/Users/iwc/Development Apps/ACQ-frontend`.
Started from `0648e38` (backend steps 1-6 committed on `main`).
Goal: turn the Homely sample screens into real, working pages in the Next.js app, filled with the demo data, one screen at a time.

## The samples
In `docs/design/frontend-examples-and-images/` (Version A, Homely):
1. Seeker home / search plan (mobile `IMG_6103`, `IMG_7203`; desktop `IMG_5752`)
2. AI job board (mobile `IMG_9396`; desktop `IMG_5492`)
3. Resume builder (mobile `IMG_8256`; desktop `IMG_1867`)
4. Application tracker (mobile `IMG_4375`; desktop `IMG_0676`)
5. Mock interview (mobile `IMG_0973`; desktop `IMG_1282`)
6. Plans & coaching (mobile `IMG_7847`; desktop `IMG_3762`)

The five employer samples (E1 dashboard, E2 job orders, E3 new job order, E4 one-at-a-time candidate review, E5 invoices) are described in `docs/brief/brief.md` but their images are not in the repo. Build them from the brief's descriptions in the same Homely style.

Not the target: `IMG_5572` and the right phone in `IMG_9931` are Version B (SpaceRoof, blue), and `IMG_6211` is an early draft. Version A was chosen.

## The loop for every screen
1. Pick the next screen from the order below. Read its sample images and the matching part of `docs/brief/brief.md`.
2. Pick the block. Re-read the favorites folder (`/Users/iwc/Desktop/Blocks and Compnets/INDEX.md`), use a `Standard` favorite when one fits, then Shadcn Space Pro. Promote donors into `components/space/` and keep the donor copy unmodified as the reference.
3. Data. Read real data from Supabase under RLS. Use the server actions and `api.*` functions the backend already provides (`lib/actions/*`). Never hard-code sample content into the page. If the screen needs a table or function that does not exist yet, do NOT write a migration: build the screen against what exists (with a clean empty state) and list the missing piece under "Needs backend" in `docs/product/frontend-progress.md`.
4. Build to the sample in the Homely style: Bricolage Grotesque headings, Inter body, Geist Mono labels and numbers, 16-24px rounded cards, pill buttons, tokens from `app/globals.css`. Mobile first, then desktop. No `SAMPLE DATA` chip on real screens.
5. States: loading skeletons, an empty state, and a clear error message instead of a blank screen.
6. Check: typecheck, lint, build, `pnpm test:e2e` (with `PLAYWRIGHT_PORT=3200`), and screenshots at 390x844 and 1440x900 saved next to the sample in `docs/design/progress/<screen>/`.
7. Record: tick the screen in this plan, note design choices in `docs/decisions.md`, new blocks in `docs/design/space-components.md`, update `docs/product/frontend-progress.md`, and commit locally.

Rules for every screen:
- Employers never receive candidate names or contact details. Candidates show by ID only, enforced in the database.
- The locked $1 rewrite text never reaches the browser before payment. The locked card is display only, and "Unlock for $1" shows a "coming soon" state.
- Payments, Stripe, subscriptions and coaching booking are deferred. Plans & coaching is a display page with placeholder prices.
- AI features get their screens now, with the AI behind the existing server-side placeholder interface.
- The job board uses the internal matches in `job_matches`.
- Scores, grades, AI feedback and usage counts are written only by the server.

## Build order
- [x] Step 0. Setup: screen map in `docs/design/screen-map.md` (route, sample images, data source, exists today?, donor block, missing), shell gap list, screenshot script, baseline typecheck/lint/build/e2e. Do not stop after Step 0.
- [x] S1. Seeker shell and navigation: bottom nav on mobile (Home, Jobs, Resume, Tracker, Practice), sidebar on desktop (same plus Plans & coaching, free-plan card, user), header with notifications and avatar, floating Chat with Bria button with unread badge. Unbuilt routes show a styled "coming soon" page.
- [ ] S2. Seeker home / search plan (`/app`): target role card with stage bar, four stat tiles, Next steps, AI tools tiles, Top matches today, Upcoming interview card.
- [ ] S3. AI job board (`/app/jobs`): search, filter chips, match cards with match ring and tag, skill chips and gaps, favorite and hide, Tailor resume & apply, desktop detail panel.
- [ ] S4. Application tracker (`/app/tracker`): status counts, Add from link, Next interview card, kanban columns, follow-up reminders, status changes, seeker notes, withdraw.
- [ ] S5. Resume builder (`/app/resume`): version tabs, Export PDF, score ring with grade, locked Improve suggestion card, section list, desktop preview.
- [ ] S6. Chat with Bria (`/app/chat`): thread with Bria, send, clear unread. Serves `/app/chat`.
- [ ] S7. Mock interview (`/app/practice`): question progress, question card with tip, typed answer, voice button only, placeholder feedback, past sessions.
- [ ] S8. Plans & coaching (`/app/plans`): free-limit message, plan cards, 1:1 coaching package. Display only.
- [ ] E0. Employer shell: bottom nav (Home, Jobs, Candidates, Invoices, Messages), Messages to Bria.
- [ ] E1. Employer dashboard (`/employer`): replaces the redirect to `/employer/candidates`.
- [ ] E2/E3. Employer job orders and new job order.
- [ ] E4. Candidate review (`/employer/candidates`): one candidate at a time by ID only.
- [ ] E5. Employer invoices: display, "Pay now" shows coming soon.
- [ ] B1-B7. Back office: job orders list with CSV, candidate pipeline board, chat inbox, interviews calendar, invoices, reports, user management. Skip any piece the backend has not built yet and list it under "Needs backend".

## Definition of done for each screen
- Matches its sample on phone and desktop, in the Homely style.
- Shows real demo data for the signed-in role, plus empty and error states.
- Other roles can't open it, and employer screens never expose candidate identity.
- Typecheck, lint, build and smoke tests pass.
- Plan ticked, decisions logged, committed locally.

## Open items
- Primary button color: samples use mint, repo uses ink. Keep the repo's current tokens; it's a one-line change later.
- AI provider, jobs API, pricing and chat coverage are undecided; placeholders stand in.
