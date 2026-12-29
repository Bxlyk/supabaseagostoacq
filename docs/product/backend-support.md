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
