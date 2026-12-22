# Agosto ACQ

AI-powered job search platform plus staffing tools for Bria Agosto (agosto acquisitions: HR Consulting & Talent Strategy).

- Product brief: [`docs/brief/brief.md`](docs/brief/brief.md) (PDF alongside)
- Roadmap and phases: [`docs/product/roadmap.md`](docs/product/roadmap.md)
- Security rules: [`docs/security.md`](docs/security.md)
- Style guide and prototypes: [`docs/design/`](docs/design)
- Audit of the existing Supabase project: [`docs/audit/`](docs/audit)

## Stack

Next.js (App Router), Tailwind v4, shadcn/ui, Shadcn Space Pro (`@shadcn-space/*`), Supabase (Postgres, Auth, Storage, RLS).

## Getting started

```bash
pnpm install
cp .env.example .env.local   # fill in the Supabase publishable key, EMAIL, LICENSE_KEY
pnpm dev
```

## Database

Supabase project ref `atqucgseyjmyeudvaxlm`. All schema changes are migration files in `supabase/migrations/`.

```bash
npx supabase link --project-ref atqucgseyjmyeudvaxlm
npx supabase db push --linked        # apply pending migrations
npx supabase test db                 # pgTAP tests (requires Docker)
```
