# Backend progress

Running log for [backend-plan.md](backend-plan.md). Update after every step so the run can be resumed.

## How migrations are verified without touching live

- `pnpm db:test:remote` replays every migration in `supabase/migrations/` that the live project has not applied yet, then runs all `supabase/tests/*.test.sql`, inside a PL/pgSQL block that is always rolled back. Live data is read, nothing is kept.
- `pnpm db:types:pending` generates `lib/supabase/database.types.ts` the same way, so app code typechecks against pending tables.
- **After Rob applies the pending migrations**, run `pnpm db:types` (official generator) and `pnpm seed:demo`.

## Done

| Step | Commit | Notes |
| --- | --- | --- |
| 1. Backend audit | step 1 commit | [audit](../audit/2026-12-23-backend-audit.md); test runner fixed; 110/110 pgTAP, 7/7 e2e |

## Waiting for Rob

### Migrations ready to apply (in order)

None yet.

### Dashboard / auth settings to change

See step 13 (to be written). Summary from the audit: production `site_url` and redirect URLs, custom SMTP sender, minimum password length, leaked-password check.

### Decisions needed

From the plan: AI provider and monthly cost cap; job listings API; free rewrites before the $1 lock and free-tier limits; chat coverage (Bria only or staff too); who coaches.

## Next

Step 2: close Phase 1 holes.
