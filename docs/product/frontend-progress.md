# Front-end progress

Running log for [frontend-samples-plan.md](frontend-samples-plan.md), branch `frontend-samples` (worktree `ACQ-frontend`). Updated after every screen.

## How to check

- `pnpm typecheck` (run `npx next typegen` once in a fresh worktree), `pnpm lint`, `pnpm build`.
- `PLAYWRIGHT_PORT=3200 pnpm test:e2e` (port 3200 so it does not collide with the backend run on 3100).
- Screenshots: `pnpm dev --port 3200`, then `pnpm screenshots <screen>` (see `scripts/screenshots.ts`). Saved in `docs/design/progress/<screen>/`.

## Live database state

Backend steps 2-6 are committed on `main` but **not applied** to the live project. The demo data on live is the Phase 1 seed: 17 applications, 4 interviews, 6 chat threads, 4 placements, 4 invoices, 12 candidate reviews, **0 job matches**, no `resumes`. Screens that need the pending tables show their empty state. See [screen-map.md](../design/screen-map.md).

## Screens done

| Screen | Commit | Screenshots | Notes |
| --- | --- | --- | --- |
| Step 0. Setup | (this commit) | n/a | Screen map, screenshot script, baseline: typecheck, lint (7 warnings, 0 errors), build, e2e 7/7 |

## Needs backend

- Apply backend migrations `20261223000100` to `20261223000500` and re-run `pnpm seed:demo` (Rob). Until then: job board is empty, resume versions, reminders and status history are missing.

## Decisions needed (Rob / Bria)

- Primary button colour: samples use mint, repo uses ink (style guide). Screens keep ink.

## Next

S1. Seeker shell and navigation.
