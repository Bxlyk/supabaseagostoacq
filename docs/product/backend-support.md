# Backend support for frontend waves 3 to 6

Audit of FE-025 through FE-063 from `.cursor/runs/frontend-spec.md` against `lib/actions/*`, the `api.*` functions and the `reporting` views. Ticket IDs follow the spec. (`docs/product/frontend-plan.md` reused FE-030 to FE-032 for the wave 2 screens; here those numbers mean mock interview, assessments and cover letters.)

## Gap list

| Ticket | Already available | Gap found |
| --- | --- | --- |
| FE-025 Resume PDF export | `getResumeFileUrl` for uploaded files only | No PDF export for builder resumes |
| FE-026 Application tracker | `lib/actions/applications.ts`, `loadTracker` | No loader for one application's status history and all of its reminders |
| FE-030 Mock interview | `startMockInterview`, `saveInterviewAnswer`, `finishMockInterview`, `deleteMockInterview` | Feedback only arrives when the session ends; the mockup shows feedback per answer. No hub or session loader |
| FE-031 Assessments | `startAssessment`, `saveAssessmentAnswers`, `submitAssessment`, `api.assessment_questions` | No loader for the assessment list (retake date) or `/app/assessments/<id>` |
| FE-032 Cover letters | `generateCoverLetter`, `saveCoverLetter`, `deleteCoverLetter` | A hand-written letter cannot be linked to a match or application. Editing without job title or company clears them. No loader |
| FE-033 Networking | `saveContact`, `deleteContact`, `generateOutreach`, `updateOutreach`, `markOutreachSent`, `deleteOutreach` | No hand-written outreach draft and no status-only update. No loader |
| FE-040 Employer dashboard | `api.employer_dashboard`, `api.employer_placements` | No loader. No action to save the company profile |
| FE-041 Employer job orders | `api.employer_job_orders`, `submitJobOrder`, `updateJobOrder`, `cancelJobOrder` | No detail loader with requirements, description and skills |
| FE-042 Candidate review | `api.employer_next_candidate`, `api.employer_review_queue`, `reviewCandidate`, `getRedactedResumeUrl` | No loader. The signed redacted-resume URL contains the seeker's account id. Withdrawn reviews can still open the file |
| FE-043 Employer invoices and timesheets | `invoices` under RLS, `api.employer_timesheets`, `reviewTimesheet` | No loaders |
| FE-044 Employer messages and interviews | `sendMessage`, `markThreadRead`, `api.employer_interviews` | No interview loader |
| FE-050 Staff job orders | `setJobOrderStatus`, `matchJobOrder` | Staff cannot create, edit, assign or cancel a job order with a reason. No list, detail or CSV |
| FE-051 Pipeline and reviews | `setApplicationStatus`, `saveStaffNote`, `draftRedactedResume`, `saveRedactedResume`, `submitApplicant` in `app/staff/actions.ts` | No action passes the recruiter note. No way to edit the note, withdraw or resubmit a review, or add a seeker to a job order. Recruiter notes are not checked for candidate identity. No pipeline or `/staff/reviews/<id>` loader |
| FE-052 Interviews calendar | `scheduleInterview` in `app/staff/actions.ts`, `rescheduleInterview`, `setInterviewOutcome` | The existing schedule action has no role check and no notes. Format and notes cannot be edited. No calendar loader |
| FE-053 Staff inbox | `api.staff_inbox`, `sendMessage`, `assignThread`, `markThreadRead` | Staff cannot start a conversation with a seeker or employer. No `/staff/messages/<id>` loader |
| FE-054 Timesheets and invoices | `saveTimesheet`, `billTimesheets`, `sendInvoice` | Staff cannot approve or reject a timesheet, set a missing bill rate, create or edit an invoice, or mark one paid, overdue or cancelled. Cancelling a timesheet invoice would leave its weeks billed. No loaders |
| FE-055 Admin reports | `reporting.*` views, `reporting.kpis` | No report loader, date filtering or CSV. `reporting.employers_detail` multiplies job orders by reviews. Timesheet billing is not reported separately |
| FE-056 User management | `setUserRole`, `role_changes` | No user list, user detail or role history loader. Staff cannot assign a recruiter to an employer |
| FE-060 Plans and coaching | `getMyPlanUsage`, `requestCoachingSession`, `cancelCoachingSession`, `scheduleCoachingSession` | No plans loader. Staff cannot complete or cancel a session or manage packages |
| FE-061 $1 rewrite lock | `requestBulletRewrite`, `getRewrite` | Blocked on Phase 4 payments. Only a metadata list of rewrites is added |
| FE-062 Public resume share | `openResumeShare`, share actions in `lib/actions/seeker-tools.ts` | `/r` is not a public route. No share manager loader |
| FE-063 Learning hub | `setLessonComplete`, `saveLearningContent` | No loader. No publish toggle or delete |

Other back-office work named in the spec and work plan:

| Area | Already available | Gap found |
| --- | --- | --- |
| Staff tasks | `createTask`, `updateTaskStatus` | No edit, delete or `/staff/tasks/<id>` loader |
| Hires and placements | Form actions in `app/admin/hires/actions.ts` | No typed actions for use from the pipeline, no placement status date, no placement detail loader |
| Assessment bank | `saveAssessmentQuestion`, `regradeAssessment`, `api.staff_assessment_questions`, `api.staff_assessment_detail` | No loader |
| Job matching | `refreshMyMatches` | Nothing in the app sets `seeker_profiles.onboarding_complete`, so real seekers are never matched |
| Demo seed | `scripts/seed-demo.ts` | No `application_staff_notes`, redacted resumes, invoice line items, draft invoices, approved or rejected timesheets, or AI usage; the dev seeker has little seeker-tool data |

## Waiting for Rob

- `supabase/migrations/20261229142550_backend_support.sql` was applied to the live project on 2026-12-29 after Rob approved it. `pnpm db:test:remote` then passed 668/668.
- `pnpm seed:demo` was run on `integration` with the merged seed.
- Three newer migrations for account access, report date ranges, share comments and premium learning wait for approval. See [integration-progress.md](integration-progress.md).

## Database changes

`20261229142550_backend_support.sql`, tested by `supabase/tests/step15_backend_support.test.sql`:

- Recruiter notes, interview locations and timesheet notes are refused when they contain the candidate's full name, email, phone or LinkedIn URL.
- `api.staff_submit_candidate` refuses closed applications and job orders and reopens a withdrawn review. Declining or withdrawing an application withdraws its pending review. Withdrawn reviews no longer open the redacted resume file.
- A hired Agosto application stays hired. Recruiters on employers and job orders must be staff. A job order keeps its employer.
- `api.staff_ensure_thread(p_owner_id)` opens or returns the conversation with a seeker or employer.
- `api.admin_set_placement_rates(p_placement_id, p_bill_rate, p_pay_rate, p_pay_period)` sets rates after a hire.
- Invoices start as drafts, link only to the same employer's job order or placement, keep their amounts once sent, and only an admin can mark one paid. Cancelling or deleting a timesheet invoice returns its weeks to approved.
- `reporting.employers_detail` counts each job order and review once. `reporting.invoices_detail` adds `invoice_type`, `reporting.revenue_summary` adds `timesheet_billing`, and `reporting.timesheets_detail` is new.

## How the frontend calls the new code

Every new server action returns `ActionResult<T>` from `lib/actions/result.ts`: `{ ok: true, data }` or `{ ok: false, error }`. Actions that return nothing give `{ ok: true }`. Show `error` to the user as is. Dates are `YYYY-MM-DD`; times are ISO timestamps. Pass `null` to clear an optional field.

### Staff pipeline, job orders, interviews, inbox, tasks: `lib/actions/backoffice.ts`

Staff and admin only.

| Ticket | Call | Returns |
| --- | --- | --- |
| FE-050 | `createStaffJobOrder({ ...JobOrderInput, clientId, assignedStaffId?, status?: "received" \| "sourcing" })` | `{ jobOrderId, matches }` |
| FE-050 | `updateStaffJobOrder(jobOrderId, JobOrderInput)` | |
| FE-050 | `assignJobOrder(jobOrderId, staffId \| null)` | |
| FE-050 | `cancelStaffJobOrder(jobOrderId, reason)` | |
| FE-056 | `assignClientRecruiter(clientId, staffId \| null)` | |
| FE-051 | `addCandidateToJobOrder(jobOrderId, seekerId)` | `{ applicationId }` |
| FE-051 | `submitCandidate(applicationId, recruiterNote?)`, also resubmits a withdrawn review | `{ reviewId }` |
| FE-051 | `updateRecruiterNote(reviewId, note \| null)` | |
| FE-051 | `withdrawReview(reviewId)` | |
| FE-052 | `scheduleStaffInterview(applicationId, { scheduledAt, durationMinutes, format, locationOrLink?, notes? })` | `{ interviewId }` |
| FE-052 | `updateInterview(interviewId, same input)` | |
| FE-052 | `saveInterviewNotes(interviewId, notes \| null)` | |
| FE-053 | `startConversation(ownerId, body?)` | `{ threadId }` |
| Tasks | `updateTask(taskId, { title?, description?, assignedTo?, relatedSeekerId?, relatedClientId?, relatedJobOrderId?, priority?, dueDate? })` | |
| Tasks | `deleteTask(taskId)` | |

`JobOrderInput` is the same shape employers use in `lib/actions/employer.ts`. Interview `locationOrLink` is visible to the employer; interview `notes` are visible to the candidate. Keep private notes in `saveStaffNote`.

### Timesheets, invoices and placements: `lib/actions/billing.ts`

| Ticket | Call | Who |
| --- | --- | --- |
| FE-054 | `setTimesheetDecision(timesheetId, "approve" \| "reject", note?)` | staff, admin |
| FE-054 | `reopenTimesheet(timesheetId)` | staff, admin |
| FE-054 | `createInvoice({ clientId, invoiceType?: "placement_fee" \| "other", description, dueDate, lines: [{ description, quantity, unitPrice, candidateCode? }], jobOrderId?, placementId? })` returns `{ invoiceId, invoiceNumber }` | staff, admin |
| FE-054 | `updateInvoice(invoiceId, { description, dueDate, lines, jobOrderId?, placementId? })` | staff, admin |
| FE-054 | `setInvoiceDueDate(invoiceId, dueDate)` | staff, admin |
| FE-054 | `setInvoiceStatus(invoiceId, "overdue" \| "sent" \| "cancelled" \| "paid")` | `paid` admin only |
| FE-054 | `deleteInvoice(invoiceId)` | admin |
| Hires | `hireCandidate({ applicationId, hireDate, startDate?, payRate?, payPeriod?, feeAmount?, billRate?, note? })` returns `{ placementId }` | admin |
| Hires | `changePlacementStatus(placementId, { status, statusDate?, note? })` | admin |
| FE-054 | `setPlacementRates(placementId, { billRate?, payRate?, payPeriod? })` | admin |

### Data loaders: `lib/data/*`

Loaders are server-only. Call them from a Server Component page. Each returns `{ ok: true, data }` or `{ ok: false, error }` and checks the caller's role. Database columns keep their `snake_case` names; added fields are `camelCase`. A `Person` is `{ id, name, email, role, candidateCode, company }`.

`lib/data/backoffice.ts` (staff and admin):

| Screen | Call |
| --- | --- |
| Pickers | `loadStaffOptions()`, `loadEmployerOptions()`, `searchSeekers(query)` |
| FE-050 | `loadStaffJobOrders({ status?, clientId?, assignedStaffId? })`, `loadStaffJobOrder(jobOrderId)` returns `{ jobOrder, pipeline, matches, placements }` |
| FE-051 | `loadPipeline({ jobOrderId?, status? })`, `loadReviews({ decision?, clientId? })`, `loadReview(reviewId)`, `loadStaffApplication(applicationId)` |
| FE-052 | `loadInterviewCalendar({ from, to, clientId?, includeCancelled? })` |
| FE-053 | `loadStaffInbox({ onlyMine?, awaitingOnly? })`, `loadStaffThread(threadId, { before?, limit? })` |
| FE-054 | `loadStaffTimesheets({ status?, clientId?, from?, to? })` returns `{ timesheets, billable, placements }`, `loadStaffInvoices({ status?, clientId? })`, `loadStaffInvoice(invoiceId)` |
| Hires | `loadPlacements({ status?, clientId? })`, `loadPlacement(placementId)`, `loadHireCandidates()` (admin) |
| Pickers | `loadJobOrderOptions()` |
| Tasks | `loadTasks({ status?, assignedTo? })`, `loadTask(taskId)` |

`lib/data/admin.ts`:

| Screen | Call | Who |
| --- | --- | --- |
| FE-056 | `loadUsers({ role?, query?, page?, pageSize? })` returns `{ users, total, page, pageSize }` | admin |
| FE-056 | `loadUser(userId)` returns a `kind` of `seeker`, `client` or `team` | staff, admin |
| FE-056 | `loadRoleHistory(userId?)` | admin |
| FE-056 | `loadAccountAccess(userId?)` returns `{ available, deactivated, events }` | admin |
| Assessment bank | `loadAssessmentBank(type?)`, `loadStaffAssessment(assessmentId)` | staff, admin |
| FE-060 | `loadStaffCoaching({ status? })` | staff, admin |
| FE-063 | `loadStaffLearningContent()` | staff, admin |

`lib/data/reports.ts` (admin): `listReports()`, `loadReportOverview({ from?, to? })`, `loadReport(name, { from?, to? }, filters?)`. `name` is a `reporting` view name such as `invoices_detail`. `filters` accepts the keys listed for that report in `lib/reports/catalog.ts`. Summary reports use `reporting.<view>_between(p_from, p_to)` when a range is given; while that function is missing they return all-time rows with `rangePending: true`.

### Reports and CSV from client components: `lib/actions/exports.ts`

| Call | Who |
| --- | --- |
| `getReport(name, { from?, to? }, filters?)` | admin |
| `exportReportCsv(name, { from?, to? }, { filters?, labeled? })` | admin |
| `exportJobOrdersCsv(filter)`, `exportInvoicesCsv(filter)`, `exportTimesheetsCsv(filter)` | staff, admin |

CSV results are `{ fileName, mimeType, content, rowCount }`. Download with `downloadCsv` from `lib/download.ts` or `CsvButton`.

### Employer: `lib/data/employer.ts` and `lib/actions/employer-portal.ts`

| Ticket | Call |
| --- | --- |
| FE-040 | `loadEmployerDashboard()` returns `{ summary, placements, jobOrders, upcomingInterviews, company }` |
| FE-040 | `loadCompanyProfile()`, `saveCompanyProfile({ companyName, industry?, companySize?, website?, billingEmail? })` |
| FE-041 | `loadEmployerJobOrders()`, `loadEmployerJobOrder(jobOrderId)` returns `{ jobOrder, canEdit, canCancel, counts, candidates, placements, interviews }` |
| FE-042 | `loadNextCandidate(jobOrderId?)`, `loadCandidateQueue()`, `getNextCandidate(jobOrderId?)` from a client component, `getRedactedResumeFile(reviewId)` |
| FE-043 | `loadEmployerInvoices()`, `loadEmployerInvoice(invoiceId)`, `loadEmployerTimesheets(status?)` |
| FE-044 | `loadEmployerInterviews(from?)` |

### Seeker loaders: `lib/data/seeker.ts`

| Ticket | Call |
| --- | --- |
| FE-026 | `loadApplicationDetail(applicationId)` |
| FE-030 | `loadMockInterviews()`, `loadMockInterview(sessionId)` |
| FE-031 | `loadAssessments()`, `loadAssessment(assessmentId)` |
| FE-032 | `loadCoverLetters()`, `loadCoverLetter(coverLetterId)` |
| FE-033 | `loadNetworking()` |
| FE-060 | `loadPlans()` |
| FE-061 | `loadMyRewrites(resumeId?)` (metadata only) |
| FE-062 | `loadResumeShares(resumeId?)`, `loadShareCommentsVisible()` |
| FE-063 | `loadLearningHub({ kind? })`, `loadLearningItem(slug)` (seeker or employer). Each item has `locked`; a locked item has no body or URL |
| Matching | `loadMatchingReadiness()` |

### Seeker actions: `lib/actions/seeker-workspace.ts`

| Ticket | Call | Returns |
| --- | --- | --- |
| FE-025 | `exportResumePdf(resumeId)` | `{ fileName, mimeType, base64 }` |
| FE-030 | `gradeInterviewAnswer(answerId, answer?)` | `{ score, feedback, strengths, improvements }` |
| FE-032 | `createCoverLetter({ body, title?, tone?, jobMatchId? \| applicationId?, jobTitle?, company? })` | `{ coverLetterId }` |
| FE-032 | `linkCoverLetter(coverLetterId, { jobMatchId? } \| { applicationId? } \| {})` | |
| FE-033 | `createOutreach({ contactId?, goal, channel, subject?, body })` | `{ messageId }` |
| FE-033 | `setContactStatus(contactId, status, nextFollowUpAt?)` | |
| FE-062 | `setResumeShareExpiry(shareId, days)`, `deleteResumeShare(shareId)` | |
| Matching | `completeOnboarding()` | |

Files come back as `{ fileName, mimeType, base64 }`. Turn them into a `Blob` with `fileBlob` from `lib/download.ts`.

### Coaching and learning management: `lib/actions/programs.ts`

| Ticket | Call | Who |
| --- | --- | --- |
| FE-060 | `setCoachingOutcome(sessionId, "completed" \| "cancelled")` | staff, admin |
| FE-060 | `saveCoachingPackage({ slug, title, description?, priceCents, sessionCount, isPublished? }, packageId?)` | staff, admin |
| FE-060 | `deleteCoachingPackage(packageId)` | admin |
| FE-063 | `setLearningPublished(contentId, published)` | staff, admin |
| FE-063 | `deleteLearningContent(contentId)` | admin |

### Account access: `lib/actions/accounts.ts`

| Ticket | Call | Who |
| --- | --- | --- |
| FE-056 | `inviteStaff({ email, fullName })` returns `{ userId }` | admin |
| FE-056 | `setAccountActive(userId, active, reason?)` | admin |

Invite emails land on `/auth/invite`, which signs the new staff member in and opens `/reset-password?invite=1`.

### Public share (FE-062)

`/r` is now a public prefix in `lib/supabase/proxy.ts`. The page at `/r/<token>` calls `openResumeShare(token)` from `lib/resume/share.ts` and `commentOnSharedResume` from `lib/actions/seeker-tools.ts`. `openResumeShare` also returns `comments`, the open comments on that link (`author`, `body`, `at`), or null while that reader is missing.

## Hardening of existing actions

Existing action signatures are unchanged. Behavior the frontend may notice:

- Every id argument must be a UUID, and malformed payloads return an error instead of throwing.
- `dbError` passes through the messages our database functions raise and replaces internal Postgres errors with the action's fallback.
- AI provider failures return "The AI assistant is unavailable right now. Try again shortly." Scores are clamped to 0 to 100.
- `refreshMyMatches` turns on `onboarding_complete` for a seeker who has a resume, skills or a target title. With none of those it asks for one and uses no AI allowance.
- `saveCoverLetter`, `saveContact`, `saveLearningContent` and `saveTimesheet` keep optional fields that are left out. Pass `null` to clear one.
- `updateSearchPlan` creates the plan when it is missing. Seeker-tool updates and deletes report a missing record.
- `startMockInterview` checks its linked job before using AI allowance and removes the session if questions cannot be made.
- `saveTimesheet` refuses approved and billed weeks. Use `reopenTimesheet` first for an approved week.
- `saveRedactedResume` refuses a file whose text, PDF properties, links or form fields contain the candidate's identity. `getRedactedResumeUrl` was removed; use `getRedactedResumeFile`.
- `markNotificationsRead([])` marks nothing. Call it with no argument to mark all.
- `scheduleCoachingSession` needs a future time and an open session.
- `saveAssessmentQuestion` keeps the chosen correct answer when blank choices are removed. Written assessment answers are limited to 5,000 characters.
- `next.config.ts` raises the server action and proxy body limits to 11 MB so 10 MB resume uploads work.
- `lib/account/actions.ts` limits field lengths and no longer shows raw database or auth errors.

## Demo seed

`scripts/seed-demo.ts` now also covers:

- Staff notes on applications, a withdrawn review, and interview notes plus a cancelled interview.
- Redacted resumes for every seeker except Sam Whitaker, and a redacted file for Marco Rossi on Acme's queue.
- Job order descriptions, requirements and start dates, one cancelled and one unassigned job order, and applications linked to their matches.
- Employer websites, billing emails and recruiters, and Vandelay Imports as an employer with no job orders.
- Invoice line items and sent dates, a draft invoice and a cancelled one, and draft, approved and rejected timesheets.
- A conversation for Daniel Kim and an unassigned one for Sam Whitaker.
- For Daniel Kim: linked cover letters, more contacts and outreach, a finished and an in-progress mock interview, a share link with comments, learning progress, an application with status history, and some AI usage.
- Scheduled, completed and cancelled coaching sessions, a video and a draft lesson, and overdue and done tasks.

Reset now clears recruiter and author references to demo staff and removes the demo redacted files before deleting the accounts.

## Tests

Run `pnpm test:backend`. The harness in `tests/backend/harness.cjs` loads the server modules with Supabase, auth and Next stubbed, so it needs no network or secrets.

## Decisions

- `pnpm db:types:pending` keeps the official output for every entry the pending migrations do not change.
- Only admins record invoice payments. Staff can create, edit drafts, send, mark overdue and cancel.
- Changing placement rates is admin-only, matching the other placement actions.
- `app/staff/actions.ts`, `app/admin/hires/actions.ts` and `rescheduleInterview` were removed on `integration`. Screens use `submitCandidate`, `setApplicationStatus`, `scheduleStaffInterview`, `markNotificationsRead` from `lib/actions/messages.ts`, `hireCandidate` and `changePlacementStatus`.
- Invoice totals are computed on the server from the lines. Timesheet invoices keep the lines `billTimesheets` created.
- `setInvoiceStatus(id, "paid")` records a payment received outside the app. No payment provider is involved.
- Loaders live in `lib/data/` and return the same result shape as actions, so pages can show an error state without try/catch.
- Reports read up to 20,000 rows in pages of 1,000. Monthly reports include the whole month of the start date. CSV cells starting with `=`, `+`, `-` or `@` are prefixed with an apostrophe.
- Staff can open a user's detail page; the user list and role history are admin-only.
- Resume PDFs are generated on the server with the standard Helvetica fonts, because no PDF library is installed. Characters outside Western European sets are replaced.
- Employers receive the redacted resume as file bytes, because the storage path contains the seeker's account id.
- Grading one mock interview answer uses the session's existing AI usage and locks that answer. `finishMockInterview` reuses answers already graded.
- Assessment results per question are shown only once the attempt is scored.
- FE-061 stays blocked on Phase 4. `loadMyRewrites` returns purchase metadata only.
- `completeOnboarding` only sets the flag. Matching still runs through `refreshMyMatches` so usage is counted.
- `refreshMyMatches` sets `onboarding_complete` itself, so the existing job board works for new seekers without a frontend change.
- `saveOutsideJob` does not charge a second AI use, because the search that produced the listing was already counted. Its fields are sanitized and the score is computed on the server.
- A failed AI call still counts against usage. Refunding would need a new database function and was left for when an AI vendor is chosen.
- `createResumeShare` still accepts `expiresInDays: null` for a link without expiry, as the database allows. The default stays 30 days.
- The redacted-file check reads text only. Staff remain responsible for images inside a PDF.
- The demo seed leaves Daniel Kim's mock interview allowance unused, because the free plan includes only one.
- The unassigned demo conversation is created assigned and then released, so seeding does not notify real admins.
