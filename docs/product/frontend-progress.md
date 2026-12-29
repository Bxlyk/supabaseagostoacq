# Frontend progress

Running log for [frontend-plan.md](frontend-plan.md). Update after every slice.

## How to check

- `pnpm typecheck`, `pnpm lint`, `pnpm build`
- `pnpm test:e2e` (Playwright on port 3100). Run `pnpm seed:demo` first.
- Browser: phone ~390 and desktop ~1440.

## Live database

Backend steps 2–12 are committed and **not applied** until Rob runs `supabase db push`. Screens that need those tables must fail closed with a message, not a blank page.

## Done

| Slice | Notes |
| --- | --- |
| Wave 1 | Seeker/employer portal shell, notifications, home search plan, Chat with Bria. Coming-soon pages for routes not built yet. Live DB still lacks step 9+ tables, so home shows a clear “not available yet” message until migrations apply. |
| Wave 2 | Job board on `/app/jobs` from `job_matches` (search, filters, save/hide, apply, tailor). Resume on `/app/resumes`: versions, score rings, section health, upload, builder. Tracker on `/app/applications`: counts, next interview, kanban. $1 rewrite lock and PDF export stay later. Outside job search stays empty until a listings provider exists. |

## Next

Wave 3: practice, assessments, cover letters, networking, PDF.
