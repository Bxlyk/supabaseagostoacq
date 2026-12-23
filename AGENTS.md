# Agosto ACQ: agent notes

Agosto ACQ (Bria Agosto, agosto acquisitions: HR Consulting & Talent Strategy) is a Wonsulting-style AI job search platform plus a staffing side. Roles: `seeker`, `client` (employer), `staff`, `admin`.

Read first: `docs/brief/brief.md`, `docs/security.md`, `docs/decisions.md`, `docs/design/style-guide.md`.

## Non-negotiable security rules

1. **Employers never receive candidate names or contact details.** Enforced in the database (RLS + `api.*` SECURITY DEFINER functions), never only in the UI. Clients have no direct table access to `profiles` (of seekers), `seeker_profiles`, `applications`, `candidate_reviews`.
2. **Locked $1 rewrite text stays on the server until the Stripe webhook confirms payment.** Never send it to the client and blur it.

## Conventions

- Database changes are **migration files** in `supabase/migrations/` (never the dashboard SQL editor). Project ref: `atqucgseyjmyeudvaxlm`.
- Every table: RLS on; policies `to authenticated`, one per command, with `WITH CHECK`. Use `private.is_staff()` / `private.is_admin()` helpers, not inline `profiles` subqueries.
- Role switches use an exhaustive `switch` with a `never` check (see `lib/auth/roles.ts`).
- Imports at the top of the file; no inline imports.
- UI: Shadcn UI + **Shadcn Space Pro** blocks (`@shadcn-space/*`) promoted into `components/space/`. Tokens in `app/globals.css`. Decorative art only from `https://images.shadcnspace.com/assets/...`.
- **Favorite blocks:** before picking UI, read `/Users/iwc/Desktop/Blocks and Compnets/INDEX.md` (and its category folders and `_Inbox (unsorted)`). `Standard` entries are the user's preferred Space blocks; use them when they fit. The folder changes often; re-read it each task. See `.cursor/rules/favorite-blocks.mdc`.
- Dev-only shortcut: the sign-in page shows "Dev only · sign in as" Admin / Staff / Employer / Seeker buttons when `NODE_ENV=development` (`app/(auth)/dev-actions.ts`). Staff, employer and seeker use the demo accounts when seeded, else `dev-<role>@agostoacq.test`. It needs `SUPABASE_SECRET_KEY` in `.env.local` and is refused in production builds.
- Smoke tests: `pnpm test:e2e` (Playwright, `tests/e2e/`) starts or reuses `next dev` on port 3100 and signs in as each role. Run `pnpm seed:demo` first.
- Demo data: `pnpm seed:demo` rebuilds fake seekers, employers, jobs, interviews, placements and chat on `@demo.agostoacq.test` accounts (live project, idempotent). `pnpm seed:demo:reset` removes them. Real users are never touched.
- Never print or commit `EMAIL`, `LICENSE_KEY`, `SUPABASE_SECRET_KEY`. Real values live in `.env.local` (gitignored); `.env.example` lists names.
- Phase 4 (Stripe, payments, $1 rewrite, subscriptions) is deferred until foundation and UI are done.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
