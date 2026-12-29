# Agosto ACQ frontend plan

Spec accepted 2026-12-28. Progress: [frontend-progress.md](frontend-progress.md).

Goal: wire every role's screens to the backend, seeker mockups first, then employer E1–E5, then staff/admin. Stripe checkout stays Phase 4.

All backend migrations are applied on the live Supabase project and demo data is seeded. Backend steps 1–14 are live, so no frontend ticket waits on a migration.

## Order

1. Wave 1: shells, notifications, seeker home, Chat with Bria
2. Wave 2: jobs, resume, tracker
3. Wave 3: PDF export, practice, assessments, cover letters, networking
4. Wave 4: employer E1–E5 (no Stripe pay)
5. Wave 5: staff/admin, reports with CSV, user management
6. Wave 6: plans UI (display only), public resume share, learning hub

## Rules

- Employers never receive candidate names or contact details.
- Locked rewrite text never reaches the browser before unlock (`api.get_rewrite`).
- Scores, grades, AI feedback and usage counts are server-written.
- Favorites folder first, then Space Pro. Tokens in `app/globals.css`. No `SAMPLE DATA` chips.
- Frontend work does not change `supabase/migrations` or `supabase/tests`. Missing server pieces go under "Needs backend" in the progress log.
- One slice at a time. App stays working after each.

## Wave 1 tickets

- [x] FE-001 Docs
- [x] FE-010 Seeker shell
- [x] FE-011 Employer shell
- [x] FE-012 Notification bell
- [x] FE-020 Seeker home / search plan
- [x] FE-021 Chat with Bria

## Wave 2 tickets

- [x] FE-022 Job board (`/app/jobs`)
- [x] FE-023 Resume versions, score, upload, builder (`/app/resumes`)
- [x] FE-026 Application tracker (`/app/applications`)

## Wave 3 tickets

- [x] FE-025 Resume PDF export
- [ ] FE-030 Practice hub and mock interview (`/app/practice`)
- [ ] FE-031 Assessments (`/app/assessments`)
- [ ] FE-032 Cover letters (`/app/cover-letters`)
- [ ] FE-033 Networking (`/app/networking`)

## Wave 4 tickets

- [ ] FE-040 Employer dashboard (`/employer`)
- [ ] FE-041 Employer job orders (`/employer/jobs`)
- [ ] FE-042 One-at-a-time candidate review (`/employer/candidates`)
- [ ] FE-043 Invoices and timesheets (`/employer/invoices`, `/employer/timesheets`)
- [ ] FE-044 Messages and interviews (`/employer/messages`, `/employer/interviews`)

## Wave 5 tickets

- [ ] FE-050 Staff job orders (`/staff/job-orders`)
- [ ] FE-051 Pipeline and reviews (`/staff/pipeline`, `/staff/reviews`)
- [ ] FE-052 Interviews calendar (`/staff/interviews`)
- [ ] FE-053 Staff inbox (`/staff/messages`)
- [ ] FE-054 Timesheets, invoices, tasks and assessment bank
- [ ] FE-055 Admin reports with CSV (`/admin/reports`)
- [ ] FE-056 User management (`/admin/users`)

## Wave 6 tickets

- [ ] FE-060 Plans and coaching, display only (`/app/plans`)
- [ ] FE-062 Public resume share (`/r/<token>`)
- [ ] FE-063 Learning hub (`/app/learning`)

## Deferred

- FE-024 Bullet rewrite and FE-061 $1 rewrite lock wait for Phase 4. No rewrite UI ships before then.
