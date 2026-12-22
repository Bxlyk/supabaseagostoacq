# Roadmap

Source: [brief](../brief/brief.md). Priority right now: **foundation and UI first. Stripe and payments come later.**

## Roles

| Role | Lands on | Purpose |
| --- | --- | --- |
| `seeker` | `/app` | Job seeker using the AI job search tools (the main product) |
| `client` | `/employer` | Employer / staffing client: job orders, anonymous candidate review, invoices |
| `staff` | `/staff` | Recruiters and coaches working candidates and tasks |
| `admin` | `/admin` | Bria: mark as hired, placements, reporting, user management |

Only `seeker` and `client` can be chosen at sign-up. `staff` and `admin` are assigned by an admin.

## Phases

| Phase | Scope | Status |
| --- | --- | --- |
| 1. Stabilize | Role-by-role audit, auth/RLS fixes, close DB gaps (threads, placements, interviews, timesheets, numeric pay), admin "Mark as hired" + placement tracking | In progress (backend migrations + minimum UI) |
| 2. Core seeker tools | AI resume builder + export, cover letters, job board + tailoring, kanban tracker, job search plan, floating Chat with Bria; employer screens E1-E5; admin reporting views | Not started |
| 3. Practice and outreach | Mock interviews, networking generator + contacts, resume share link | Not started |
| 4. Make money | $1 pay-per-rewrite, free/premium subscriptions, coaching packages | **Deferred until after foundation and UI** |
| 5. Grow | Learning hub, mobile, analytics | Not started |

## Open decisions (from the brief)

Pricing, free rewrites before the lock, chat coverage and alerts, who coaches, AI provider and monthly cost cap, job listings API, final brand colors, developer terms, web vs native mobile. See [brief.md](../brief/brief.md#decisions-to-make-before-phase-2).

## Feature inspiration

Resume Worded (resumeworded.com) and WonsultingAI. Reference screenshots live in [`docs/design/references/resume-worded/`](../design/references/resume-worded). **Do not copy names, logos, copy or design.**
