# Agosto ACQ: Fix & Rebuild Brief

Markdown copy of [`Agosto_ACQ_Fix_and_Rebuild_Brief.pdf`](./Agosto_ACQ_Fix_and_Rebuild_Brief.pdf), updated November 3, 2026, by Bria Agosto. The PDF is the source of truth; this copy exists so agents and tools can read it. Items tagged **NEW** were added in the Nov 3 version.

## What changed in this version

- The app is named **Agosto ACQ**.
- Design mockups are attached (shared as a separate link): six seeker screens and five employer screens.
- **NEW: $1 pay-per-rewrite.** AI resume suggestions are locked until the seeker pays.
- **NEW:** a floating chat button on every screen so seekers can message Bria directly.
- **NEW:** an admin "Mark as hired" action with placement tracking, and reporting on every function.
- **Decided:** the staffing side stays, and employers never see candidate names or contact details.

## Purpose

Two jobs: get the current app working end to end, then turn it into an AI-powered job search app modeled on Wonsulting / WonsultingAI. The existing staffing side (clients, job orders, staff, invoices) stays; the job seeker side becomes the main product.

Wonsulting pairs a suite of AI job search tools (resume builder, job board, cover letters, networking messages, mock interviews, application tracker) with paid 1:1 coaching. Users start free and upgrade to a premium plan or coaching package. We want the same model under our own brand, plus small one-time purchases for individual AI rewrites. **Do not copy Wonsulting's names, logos, copy or design.**

## What the app already has (brief's view)

The Supabase database supports four roles: `seeker`, `client`, `staff`, `admin`.

| Area | Tables | Supports |
| --- | --- | --- |
| Accounts | `profiles` | Login via Supabase auth, role, name, phone, location, avatar |
| Seeker profile | `seeker_profiles` | Resume upload + text, skills, experience, desired role/salary, AI resume score/grade/feedback, onboarding flag |
| Job matching | `job_matches` | Internal job orders and outside listings, match %, Qualified/Borderline/Not yet tag, reasons, keyword hits and gaps, transferable skills, favorite/hide |
| Application tracker | `applications` | Applied, reviewing, interview, offer, hired/declined; seeker notes, staff notes |
| Assessments | `assessments` | Skills, problem-solving, critical-thinking tests with score and AI feedback |
| Clients | `client_profiles`, `job_orders`, `candidate_reviews` | Company onboarding, job requisitions with status pipeline, yes/no candidate review |
| Staff tools | `tasks` | Assigned tasks linked to a job order, client or seeker |
| Billing | `invoices` | Client invoices with line items and Stripe payment intent |
| Communication | `messages`, `notifications` | Direct messages, in-app alerts |

## Part 1: Fix what exists

Start with an audit: walk every screen as each of the four roles and list what is broken, missing or half-built. Share the list before fixing so we agree on scope.

### Audit checklist

- [ ] Sign-up creates a `profiles` row (and a `seeker_profiles` or `client_profiles` row) automatically, with the right role
- [ ] Each role lands on its own dashboard and cannot open another role's pages
- [ ] Row Level Security is on for every table: seekers see only their own data, clients only their own job orders, reviews and invoices
- [ ] Resume upload stores the file, extracts the text and runs the AI score
- [ ] Job matches generate, display, and can be favorited, hidden and applied to
- [ ] Applications move through every status and both note fields save
- [ ] Assessments start, save responses, score and show feedback
- [ ] Clients can submit a job order, see candidates and record a yes/no
- [ ] Invoices send and Stripe payments mark them paid (via webhook)
- [ ] Messages and notifications send, display and mark as read
- [ ] `updated_at` columns update on every edit (trigger)

### Known gaps in the database

- `messages.thread_id` points to nothing; add a `message_threads` table or define how threads are grouped. This now blocks the chat button (Part 2).
- A client's yes/no in `candidate_reviews` does not update the matching `applications` row; link them. Needed for candidate review screen E4.
- "Interview" is a status but there is no interview scheduling table.
- Invoices are not tied to a job order or placement, and there is no placement/fee record. Needed for invoices screen E5.
- Temp and contract job types have no timesheet tracking. Needed for timesheet invoices (E5).
- Salary fields are free text; use min/max numbers. Needed for the new job order form (E3) and job board filters.
- Seekers have no way to pay; billing only covers clients (see Part 2).

## Part 2: Wonsulting-style features

| Feature (Wonsulting equivalent) | What it does | We have | To build |
| --- | --- | --- | --- |
| AI resume builder (ResumAI) | Turns job duties into accomplishment bullets, gives a resume score, exports a polished resume | AI score, grade, feedback | Bullet rewriter, resume editor with our template, PDF export, multiple resume versions, tailor-to-job |
| **NEW** Pay-per-rewrite | Each AI bullet rewrite is locked and blurred until the seeker pays $1. One payment unlocks one rewrite with custom suggestions tailored to their target job | Stripe (client invoices only) | Locked suggestion card, $1 one-time Stripe checkout, unlock on confirmed payment, purchase history. Premium users skip the lock. See security note |
| AI job board (JobBoardAI) | Matches seekers to roles, tailors resume and cover letter per job | `job_matches` with match % and reasons | Outside job feed (job API, search and filters), "tailor my resume for this job" button |
| Application tracker (JobTrackerAI) | One view of every application from apply to offer | `applications` | Kanban board, add jobs from a link, follow-up reminders |
| Cover letters (CoverLetterAI) | Generates a tailored cover letter per job | Nothing | Generator, editor, saved letters per application |
| Networking (NetworkAI) | Writes personalized LinkedIn messages and cold emails | Nothing | Message generator by goal (referral, informational chat, follow-up), contacts tracker |
| Mock interviews (InterviewAI) | Practice role-specific questions with AI feedback | `assessments` (scored tests) | Interview sessions by job/role, text or voice answers, per-answer feedback and score |
| Job search plan | Guided stages: target job, resume, applying, interview, offer, with tasks | `tasks` (staff only) | Seeker-facing plan with progress bar and suggested next steps |
| **NEW** Chat with Bria | Floating chat button on every seeker screen opens a direct conversation with Bria | `messages`, `notifications` | Floating button, chat screen, threads via `message_threads`, alert to Bria (in-app and email or push) on new message, unread badge for the seeker |
| Learning hub | Courses, templates, guides | Nothing | Lessons and downloadable templates (can reuse training portal content) |
| Resume share | Shareable link for others to review a resume | Nothing | Public link with comments |
| 1:1 coaching | Paid sessions with career coaches | Staff role, messages | Coach assignment, session booking, coaching packages |
| Free + premium plans | Free tier with limits; premium unlocks unlimited use | Stripe on invoices | Seeker subscriptions in Stripe, usage limits per AI tool, upgrade screens |
| Mobile app | iOS and Android apps | Web only (assumed) | See decisions |

Wonsulting also sells auto-apply. **Leave it for later:** many job sites prohibit automated submissions, and a bad application hurts the seeker.

### Security note for the $1 lock

The blur on the mockup is only how the screen looks. **The rewrite text must stay on the server and never be sent to the seeker's device until Stripe confirms the payment (via webhook).** If the text is loaded first and only blurred on screen, anyone can read it in their browser without paying. Generate the rewrite after payment, or store it server-side behind Row Level Security that checks for a paid `rewrite_purchases` row.

## Design mockups (NEW)

Eleven phone-sized screens: six for job seekers and five for employers. They are a visual guide, not a pixel-perfect spec; names, scores, match percentages, companies and invoice details are sample content, and prices and amounts are placeholders.

### Job seeker screens

| Screen | Shows | Main tables |
| --- | --- | --- |
| 1. Home / search plan | Stage progress (target to offer), next-step checklist, shortcuts to AI tools | `search_plans`, `applications` |
| 2. AI job board | Search, filters, match % ring with Qualified/Borderline tag, keyword hits and gaps, tailor-and-apply, save, hide | `job_matches` |
| 3. Resume builder | Resume versions, score and grade, before/after bullet with the locked $1 suggestion, section health | `resumes`, `seeker_profiles`, `rewrite_purchases` |
| 4. Application tracker | Status counts, swipeable kanban columns, follow-up reminders, upcoming interview with a practice shortcut | `applications`, `interviews` |
| 5. Mock interview | Question progress, typed or voice answer, scored feedback per answer | `interview_sessions` |
| 6. Plans & coaching | Free-limit reached message, Free vs Premium, coaching package booking | `subscriptions`, `ai_usage`, `coaching_sessions` |

Every seeker screen has the bottom menu (Home, Jobs, Resume, Tracker, Practice) and the floating chat button.

### Employer screens (NEW)

| Screen | Shows | Main tables |
| --- | --- | --- |
| E1. Employer dashboard | Open roles, candidates waiting for review, placements, "review new candidates" shortcut, job order status, next invoice due | `client_profiles`, `job_orders`, `candidate_reviews`, `invoices` |
| E2. Job orders | Open, filled and closed job orders, each with a status bar (Received, Sourcing, Interviewing, Filled), openings filled, link to candidates ready to review | `job_orders`, `placements` |
| E3. New job order | Form: job title, job type (full-time, temp-to-hire, contract, temp), pay min and max as numbers, openings, start date, location, requirements | `job_orders` |
| E4. Candidate review | One candidate at a time, shown by ID only: match %, matching skills and gaps, Bria's recruiter note, resume with name and contact removed, Yes / No buttons, optional note back to Bria | `candidate_reviews`, `applications`, `job_matches` |
| E5. Invoices | Unpaid invoice with line items tied to a placement or job order, Pay now via Stripe, paid history including weekly timesheet invoices for temps | `invoices`, `placements`, `timesheets` |

Every employer screen has its own bottom menu (Home, Jobs, Candidates, Invoices, Messages). Employers reach Bria through the Messages tab, using the same `message_threads` as the seeker chat. **Employers must only ever see candidates submitted to their own job orders.**

### Candidates stay anonymous to employers (NEW)

Employers **never** see a candidate's name or contact details (email, phone, address, LinkedIn). Candidates appear by an ID (for example `C-2187`) on every employer screen, including invoices. Bria arranges interviews herself. The resume an employer opens must be a copy with the name and contact details removed. **Do this on the server:** give employers a database view or function that never returns those fields, protected by Row Level Security. Hiding them on screen only is not enough, because the data would still reach the employer's browser.

## Admin: hires and reporting (NEW)

Bria runs the business from the admin side. Build both as admin-only screens (role `admin`, enforced by RLS), desktop-friendly, with every report filterable by date range and exportable to CSV.

### Recording a hire

From any application or candidate review, Bria can mark the candidate as **Hired**. That one action must:

1. Create a `placements` row: candidate, job order, client, hire date, start date, job type, pay rate or salary, placement fee or bill rate, and who recorded it.
2. Set the `applications` status to `hired` and update the job order's openings filled (and mark it Filled when all openings are taken).
3. Show the employer the hire by candidate ID only (no name or contact details).
4. Create the placement-fee invoice, or start timesheet billing for temp and contract roles.

Placement status after hire: **Started, Did not start, Left during guarantee period, Converted (temp-to-hire), Ended**, each with a date, so fall-offs and conversions are reportable. Every status change is kept in a history table, not overwritten.

### Reports Bria needs

| Area | What to report |
| --- | --- |
| Hiring and placements | Hires by month, client, job order and job type; candidates submitted, interviewed, hired (conversion at each step); time to fill; fall-offs and temp-to-hire conversions; placement fees earned |
| Job orders | Open, filled and closed by client; days open; openings filled vs. requested |
| Employers | Active clients, new sign-ups, employers with an account but no job orders yet (future staffing leads), employer yes/no rates |
| Job seekers | New sign-ups, active users, search plan stage, applications and interviews per seeker, seekers hired (internal and outside jobs) |
| AI tools | Uses per tool per month (resume, cover letter, networking, mock interview), free-limit hits, average resume score change |
| Revenue | $1 rewrite purchases (count and total), premium subscriptions (new, active, cancelled, MRR), coaching packages, placement fees, timesheet billing, invoices outstanding and overdue, refunds |
| Chat and messages | Conversations started by seekers and employers, unanswered threads, average time to first reply |

Build reports on **database views (or a reporting schema)** rather than ad hoc queries, so each new feature adds its numbers to the same dashboard. Every number on a report should click through to the list of records behind it.

## New tables needed (starting list)

| Table | Purpose |
| --- | --- |
| `resumes` | Multiple resume versions per seeker, content as structured JSON, which job it was tailored for |
| `rewrite_purchases` (NEW) | One row per $1 rewrite: seeker, resume and bullet, Stripe payment id, status (pending/paid/refunded), the unlocked rewrite text |
| `cover_letters` | Generated letters linked to a seeker and a job match or application |
| `networking_contacts` | People the seeker is reaching out to, company, status, last contact |
| `outreach_messages` | Generated LinkedIn messages and emails linked to a contact |
| `interview_sessions` | Mock interview runs: role, questions, answers, feedback, score |
| `search_plans` | Seeker's target job, current stage and checklist |
| `learning_content` | Lessons, templates and guides in the learning hub |
| `coaching_sessions` | Booked sessions between a seeker and a coach, time, notes |
| `subscriptions` | Seeker plan (free/premium/coaching), Stripe subscription id, status |
| `ai_usage` | Count of AI tool uses per seeker per month, to enforce free-tier limits |
| `message_threads` | Fixes the thread gap; one thread per seeker-Bria conversation for the chat button |
| `interviews` | Real interviews scheduled through the staffing side |
| `placements` | Hires from job orders: candidate, client, hire and start dates, job type, pay or bill rate, fee, current status, recorded by, link to invoice |
| `placement_status_history` (NEW) | Every placement status change with date and who changed it, for reporting |
| `timesheets` (NEW) | Weekly hours per temp or contract worker on a job order, approval status, link to the invoice it was billed on |

## Build order

Fix first, then build the seeker tools people use daily, then charge for it. Each phase ends with a working demo before the next starts.

1. **Phase 1, Stabilize.** Complete the audit, fix sign-up, roles, security rules and every broken flow in Part 1. Close the known database gaps, including `message_threads` and `placements`. Add the admin "Mark as hired" action and placement status tracking.
2. **Phase 2, Core seeker tools.** Build to the mockups: AI resume builder with export, cover letter generator, job board with tailoring, kanban application tracker, job search plan, and the chat-with-Bria button with new-message alerts. Rebuild the employer screens to the employer mockups (dashboard, job orders, new job order form, one-at-a-time candidate review, invoices with Stripe payment and timesheet billing). Build the admin reporting dashboard with hiring, job order, employer and seeker reports; later phases add their own reports (AI usage, revenue, chat).
3. **Phase 3, Practice and outreach.** Mock interviews, networking message generator and contacts tracker, resume share link.
4. **Phase 4, Make money.** $1 pay-per-rewrite (locked suggestions, Stripe one-time checkout, unlock on webhook), free and premium plans with Stripe subscriptions and usage limits, coaching packages and session booking.
5. **Phase 5, Grow.** Learning hub, mobile app, analytics on what drives offers.

## Decisions made (NEW)

- The staffing side stays. Clients, job orders, candidate review and invoices remain part of the product. Employer accounts should work for companies that don't need staffing yet, so they are already set up when they do.
- Employers never see candidate names or contact details.
- App name: Agosto ACQ.

## Decisions to make before Phase 2

- [ ] Mobile app or web app? A responsive web app (installable on phones) is fastest and cheapest. Native iOS/Android adds App Store review and a second codebase. The mockups are phone-sized either way.
- [ ] Pricing. Free tier limits, premium monthly price, coaching package prices. Rewrites are $1 each.
- [ ] Free rewrites before the lock? Does a free user get any rewrites before the $1 lock, or is every rewrite $1 on the free plan? The plans mockup shows "5 of 5 free rewrites used."
- [ ] Chat coverage. Only Bria answering, or staff too? How should Bria be alerted (email, text, push), and what response time do seekers see?
- [ ] Who coaches? In-house staff, contract coaches, or both.
- [ ] AI provider and budget. Which AI model runs the tools, and a monthly cost cap.
- [ ] Job listings source. Which job API feeds the job board, and its cost and terms.
- [ ] Brand. Name is Agosto ACQ. Logo and colors still to decide; the mockup colors are placeholders.
- [ ] Developer terms. Fixed price or hourly per phase, who owns the code, and how handoff works.

## Definition of done (per phase)

- Every feature in the phase works for each role it applies to, tested with real sign-ups.
- Security rules tested: one user cannot see another user's data, a locked rewrite cannot be read before it is paid for, and an employer can never retrieve a candidate's name or contact details.
- Payments tested end to end in Stripe test mode, including a failed and a refunded payment.
- Works on phone and desktop browsers.
- Errors show a clear message instead of a blank screen.
- Every feature in the phase shows up in the admin reports, and the report numbers match the records behind them.
- Database changes are saved as migration files in the code repository.
- A short walkthrough video or demo for Bria, plus a list of anything left unfinished.
