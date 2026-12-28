# Security rules

These are non-negotiable and are enforced **in the database**, never only in the UI.

## 1. Employers never receive candidate names or contact details

Employers (`client` role) must not be able to retrieve a candidate's name, email, phone, address, LinkedIn, or any other identifier, even by calling the API directly from the browser.

Enforcement:

- Clients have **no direct table access** (no RLS select policy) to `profiles` (of seekers), `seeker_profiles`, `applications`, or `candidate_reviews`.
- Clients read candidates only through `SECURITY DEFINER` functions in the `api` schema (for example `api.employer_review_queue()`), each of which:
  - checks `auth.uid()` owns the job order,
  - returns only: review id, `candidate_code` (like `C-2187`), match %, matching skills and gaps, recruiter note, redacted resume text,
  - never selects name/contact columns.
- The employer resume is a separate **redacted copy** (`seeker_profiles.redacted_resume_text`, bucket `resumes-redacted`), produced by staff. The original resume bucket is not readable by clients.
- Hires are shown to employers by candidate code only.
- Tested in `supabase/tests/` (pgTAP): a client session cannot select from those tables, and the employer functions' result columns contain no name/contact fields.

## 2. Locked $1 rewrite text stays on the server until payment is confirmed

(Built in Phase 4; designed now so earlier schema does not conflict.)

- The unlocked rewrite text lives in a `private` schema table that the client API cannot reach.
- `api.get_rewrite(id)` returns it only if the caller owns a `rewrite_purchases` row with `status` of `paid` or `included`. `included` means a free-plan allowance, premium, or coaching unlocked it without a charge. `pending` and `refunded` never return the text.
- `status` becomes `paid` only from the Stripe **webhook** using the service role (`api.server_mark_rewrite_paid`). The browser never triggers it.
- The UI never receives the text and blurs it; before payment it receives a placeholder only.

## Other rules

- Every table has RLS enabled; policies target `authenticated`, are split per command, and have `WITH CHECK`.
- A user can never change their own `role`. Only an admin can (trigger on `profiles`).
- `staff` and `admin` cannot be chosen at sign-up.
- Staff-only fields (`applications.staff_notes`, `candidate_reviews.recruiter_note`) are protected with column privileges, not just UI.
- `SECURITY DEFINER` functions pin `search_path` and live in non-exposed schemas (`private`) or the `api` schema with explicit role checks.
- `SUPABASE_SECRET_KEY` and `LICENSE_KEY` are server/local only and never committed.
- The app's route gate (`proxy.ts` and each area's layout) is defense in depth; RLS is the real boundary.
