# Agosto ACQ frontend plan

This chat owns the frontend. Spec accepted 2026-12-28. Progress: [frontend-progress.md](frontend-progress.md).

Goal: wire every role's screens to the backend, seeker mockups first, then employer E1–E5, then staff/admin. Stripe checkout stays Phase 4.

Backend is through step 12 on this branch. Migrations `20261223000100`–`20261228001200` still wait for Rob to apply. Screens that need pending tables show empty or a clear error until then.

## Order

1. Wave 1: shells, notifications, seeker home, Chat with Bria
2. Wave 2: jobs, resume, tracker
3. Wave 3: practice, assessments, cover letters, networking, PDF
4. Wave 4: employer E1–E5 (no Stripe pay)
5. Wave 5: staff/admin
6. Wave 6: plans UI, public resume share, learning hub; $1 lock UI only with Phase 4 (text stays server-side)

## Rules

- Employers never receive candidate names or contact details.
- Locked rewrite text never reaches the browser before unlock (`api.get_rewrite`).
- Scores, grades, AI feedback and usage counts are server-written.
- Favorites folder first, then Space Pro. Tokens in `app/globals.css`. No `SAMPLE DATA` chips.
- One slice at a time. App stays working after each.

## Wave 1 tickets

- [x] FE-001 Docs
- [x] FE-010 Seeker shell
- [x] FE-011 Employer shell
- [x] FE-012 Notification bell
- [x] FE-020 Seeker home / search plan
- [x] FE-021 Chat with Bria

## Wave 2 tickets

- [x] FE-030 Job board (`/app/jobs`)
- [x] FE-031 Resume versions, score, upload, builder (`/app/resumes`)
- [x] FE-032 Application tracker (`/app/applications`)
