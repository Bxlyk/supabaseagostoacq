import "server-only";
import { isMissingSchema } from "@/lib/actions/result";
import { isId, isObject, oneOf } from "@/lib/actions/validate";
import { RETAKE_DAYS } from "@/lib/assessments";
import type { CurrentUser } from "@/lib/auth/session";
import { PAGE_LIMIT, loader, one, rows, stop, type Db } from "@/lib/data/shared";

const SEEKER = ["seeker"] as const;
const ASSESSMENT_TYPES = ["skills", "problem_solving", "critical_thinking"] as const;
const LEARNING_KINDS = ["lesson", "template", "guide", "video"] as const;

function needId(id: unknown, missing: string): string {
  if (!isId(id)) stop(missing);
  return id;
}

/** FE-026: one application with its status history, reminders and interviews. */
export async function loadApplicationDetail(applicationId: string) {
  return loader(SEEKER, "Could not load this application.", async (db, user) => {
    const id = needId(applicationId, "Application not found.");
    const application = one(await db.from("applications").select("*").eq("id", id).eq("seeker_id", user.id).maybeSingle(), "Application not found.");
    const [history, reminders, interviews, letters] = await Promise.all([
      db.from("application_status_history").select("id, from_status, to_status, changed_at").eq("application_id", id).order("changed_at"),
      db.from("application_reminders").select("id, remind_at, note, status, sent_at").eq("application_id", id).order("remind_at"),
      db.from("interviews").select("id, scheduled_at, duration_minutes, format, location_or_link, notes, status").eq("application_id", id).order("scheduled_at"),
      db.from("cover_letters").select("id, title, updated_at").eq("application_id", id),
    ]);
    return {
      application,
      agosto: application.job_order_id != null,
      history: rows(history),
      reminders: rows(reminders),
      interviews: rows(interviews),
      coverLetters: rows(letters),
    };
  });
}

/** FE-030: practice hub. */
export async function loadMockInterviews() {
  return loader(SEEKER, "Could not load your practice sessions.", async (db, user) => {
    const [sessions, usage] = await Promise.all([
      db.from("interview_sessions").select("id, role_title, mode, status, overall_score, overall_feedback, started_at, completed_at, job_match_id, application_id, interview_session_answers(count)").eq("seeker_id", user.id).order("started_at", { ascending: false }).limit(100),
      db.schema("api").rpc("my_plan_usage"),
    ]);
    const list = rows(sessions).map(({ interview_session_answers: answers, ...s }) => ({ ...s, questionCount: answers?.[0]?.count ?? 0 }));
    return {
      inProgress: list.filter((s) => s.status === "in_progress"),
      past: list.filter((s) => s.status === "completed"),
      usage: (rows(usage) ?? []).find((u) => u.tool === "mock_interview") ?? null,
    };
  });
}

/** FE-030: one practice session with its questions. */
export async function loadMockInterview(sessionId: string) {
  return loader(SEEKER, "Could not load this practice session.", async (db, user) => {
    const id = needId(sessionId, "Practice session not found.");
    const session = one(await db.from("interview_sessions").select("*").eq("id", id).eq("seeker_id", user.id).maybeSingle(), "Practice session not found.");
    const answers = rows(
      await db.from("interview_session_answers").select("id, position, question, answer, answered_at, score, feedback, graded_at").eq("session_id", id).order("position"),
    );
    return { session, answers: answers.map((a) => ({ ...a, locked: a.graded_at != null || session.status !== "in_progress" })) };
  });
}

/** FE-031: one entry per assessment type with the retake date. */
export async function loadAssessments() {
  return loader(SEEKER, "Could not load your assessments.", async (db, user) => {
    const attempts = rows(
      await db.from("assessments").select("id, type, status, score, points, max_points, ai_feedback, started_at, submitted_at, scored_at").eq("seeker_id", user.id).order("started_at", { ascending: false }).limit(100),
    );
    const now = Date.now();
    return ASSESSMENT_TYPES.map((type) => {
      const mine = attempts.filter((a) => a.type === type);
      const open = mine.find((a) => a.status === "in_progress") ?? null;
      const done = mine.filter((a) => a.status !== "in_progress");
      const last = done[0] ?? null;
      const retakeAt = last?.submitted_at ? Date.parse(last.submitted_at) + RETAKE_DAYS * 86_400_000 : null;
      const waiting = retakeAt != null && retakeAt > now;
      return {
        type,
        openAttemptId: open?.id ?? null,
        open,
        latest: last,
        bestScore: done.reduce<number | null>((best, a) => (a.score != null && (best == null || a.score > best) ? a.score : best), null),
        retakeAt: waiting ? new Date(retakeAt).toISOString() : null,
        canStart: open != null || !waiting,
        attempts: done,
      };
    });
  });
}

/** FE-031: `/app/assessments/<id>`. Questions come without answer keys. */
export async function loadAssessment(assessmentId: string) {
  return loader(SEEKER, "Could not load this assessment.", async (db, user) => {
    const id = needId(assessmentId, "Assessment not found.");
    const assessment = one(
      await db.from("assessments").select("id, type, status, score, points, max_points, ai_feedback, question_results, started_at, submitted_at, scored_at").eq("id", id).eq("seeker_id", user.id).maybeSingle(),
      "Assessment not found.",
    );
    const questions = rows(await db.schema("api").rpc("assessment_questions", { p_assessment_id: id })) ?? [];
    const { question_results: rawResults, ...summary } = assessment;
    const results = assessment.status === "scored" && isObject(rawResults) ? rawResults : {};
    return {
      assessment: summary,
      questions: questions.map((q) => {
        const r = results[q.question_id];
        return {
          ...q,
          result: isObject(r) ? { points: Number(r.points ?? 0), maxPoints: Number(r.max_points ?? q.points), feedback: typeof r.feedback === "string" ? r.feedback : null } : null,
        };
      }),
    };
  });
}

/** FE-032: letters plus the matches and applications a new letter can link to. */
export async function loadCoverLetters() {
  return loader(SEEKER, "Could not load your cover letters.", async (db, user) => {
    const [letters, matches, applications] = await Promise.all([
      db.from("cover_letters").select("id, title, body, job_title, company, tone, source, job_match_id, application_id, updated_at").eq("seeker_id", user.id).order("updated_at", { ascending: false }).limit(PAGE_LIMIT),
      db.from("job_matches").select("id, job_title, company").eq("seeker_id", user.id).eq("is_hidden", false).eq("listing_status", "open").order("match_percentage", { ascending: false }).limit(50),
      db.from("applications").select("id, job_title, company").eq("seeker_id", user.id).not("status", "in", "(withdrawn,declined)").order("status_changed_at", { ascending: false }).limit(50),
    ]);
    return { letters: rows(letters), matches: rows(matches), applications: rows(applications) };
  });
}

export async function loadCoverLetter(coverLetterId: string) {
  return loader(SEEKER, "Could not load this cover letter.", async (db, user) =>
    one(await db.from("cover_letters").select("*").eq("id", needId(coverLetterId, "Cover letter not found.")).eq("seeker_id", user.id).maybeSingle(), "Cover letter not found."),
  );
}

/** FE-033. */
export async function loadNetworking() {
  return loader(SEEKER, "Could not load your network.", async (db, user) => {
    const [contacts, messages] = await Promise.all([
      db.from("networking_contacts").select("*").eq("seeker_id", user.id).order("next_follow_up_at", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(PAGE_LIMIT),
      db.from("outreach_messages").select("*").eq("seeker_id", user.id).order("created_at", { ascending: false }).limit(PAGE_LIMIT),
    ]);
    const outreach = rows(messages);
    return {
      contacts: rows(contacts).map((c) => ({ ...c, outreach: outreach.filter((m) => m.contact_id === c.id) })),
      unlinkedOutreach: outreach.filter((m) => m.contact_id == null),
    };
  });
}

/** FE-060: plan, limits, coaching packages and sessions. */
export async function loadPlans() {
  return loader(SEEKER, "Could not load your plan.", async (db, user) => {
    const [usage, limits, subscription, packages, sessions] = await Promise.all([
      db.schema("api").rpc("my_plan_usage"),
      db.from("plan_limits").select("plan, tool, monthly_limit").order("plan").order("tool"),
      db.from("subscriptions").select("plan, status, current_period_end, canceled_at").eq("seeker_id", user.id).maybeSingle(),
      db.from("coaching_packages").select("id, slug, title, description, price_cents, session_count").eq("is_published", true).order("price_cents"),
      db.from("coaching_sessions").select("id, package_id, status, scheduled_at, seeker_note, created_at, coaching_packages(title)").eq("seeker_id", user.id).order("created_at", { ascending: false }).limit(50),
    ]);
    const usageRows = rows(usage) ?? [];
    return {
      plan: usageRows[0]?.plan ?? "free",
      subscription: rows(subscription),
      usage: usageRows,
      limits: rows(limits),
      packages: rows(packages),
      sessions: rows(sessions),
    };
  });
}

/** FE-061: rewrite purchases without their text. Use `getRewrite` for an unlocked one. */
export async function loadMyRewrites(resumeId?: string | null) {
  return loader(SEEKER, "Could not load your rewrites.", async (db, user) => {
    let q = db
      .from("rewrite_purchases")
      .select("id, resume_id, original_bullet, target_title, status, amount_cents, unlocked_at, created_at")
      .eq("seeker_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (resumeId) q = q.eq("resume_id", needId(resumeId, "Resume not found."));
    return rows(await q).map((r) => ({ ...r, locked: r.status !== "paid" && r.status !== "included" }));
  });
}

/** FE-062: the seeker's share links and comments. */
export async function loadResumeShares(resumeId?: string | null) {
  return loader(SEEKER, "Could not load your share links.", async (db, user) => {
    let q = db
      .from("resume_shares")
      .select("id, resume_id, token, allow_comments, expires_at, revoked_at, view_count, last_viewed_at, created_at")
      .eq("seeker_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (resumeId) q = q.eq("resume_id", needId(resumeId, "Resume not found."));
    const shares = rows(await q);
    if (!shares.length) return [];
    const [comments, resumes] = await Promise.all([
      db.from("resume_share_comments").select("id, share_id, author_name, body, is_resolved, created_at").in("share_id", shares.map((s) => s.id)).order("created_at", { ascending: false }).limit(PAGE_LIMIT),
      db.from("resumes").select("id, title").eq("seeker_id", user.id),
    ]);
    const all = rows(comments);
    const titles = new Map(rows(resumes).map((r) => [r.id, r.title]));
    const now = Date.now();
    return shares.map((s) => ({
      ...s,
      path: `/r/${s.token}`,
      resumeTitle: titles.get(s.resume_id) ?? null,
      active: s.revoked_at == null && (s.expires_at == null || Date.parse(s.expires_at) > now),
      comments: all.filter((c) => c.share_id === s.id),
    }));
  });
}

/** Whether comments on a share link are shown to everyone holding that link. */
export async function loadShareCommentsVisible() {
  return loader(SEEKER, "Could not check share settings.", async (db, user) => {
    const probe = await db.from("resume_share_comments").select("visible_on_link").eq("seeker_id", user.id).limit(1);
    return !isMissingSchema(probe.error);
  });
}

type LearningEntry = {
  id: string;
  slug: string;
  kind: string;
  title: string;
  summary: string | null;
  tags: string[];
  is_premium: boolean;
  locked: boolean;
  position: number;
  published_at: string | null;
};

/** Fallback premium check, used only until the database gates premium content. */
async function hasPremiumPlan(db: Db, user: CurrentUser) {
  if (user.role !== "seeker") return false;
  const s = rows(await db.from("subscriptions").select("plan, status").eq("seeker_id", user.id).maybeSingle());
  return Boolean(s && ["premium", "coaching"].includes(s.plan) && ["active", "trialing"].includes(s.status));
}

/** Titles and summaries of published content. Locked premium items are listed without their content. */
async function learningCatalog(db: Db, user: CurrentUser, slug?: string): Promise<LearningEntry[]> {
  const catalog = await db.schema("api").rpc("learning_catalog", slug ? { p_slug: slug } : {});
  if (!isMissingSchema(catalog.error)) {
    return (rows(catalog) ?? []).map((c) => ({
      id: c.id,
      slug: c.slug,
      kind: c.kind,
      title: c.title,
      summary: c.summary ?? null,
      tags: c.tags ?? [],
      is_premium: c.is_premium,
      locked: c.is_locked,
      position: c.sort_order,
      published_at: c.published_at ?? null,
    }));
  }
  let q = db.from("learning_content").select("id, slug, kind, title, summary, tags, is_premium, position, published_at").eq("is_published", true).order("position").order("title").limit(PAGE_LIMIT);
  if (slug) q = q.eq("slug", slug);
  const list = rows(await q);
  const premium = list.some((c) => c.is_premium) ? await hasPremiumPlan(db, user) : false;
  return list.map((c) => ({ ...c, locked: c.is_premium && !premium }));
}

/** FE-063: published learning content for the signed-in seeker or employer. */
export async function loadLearningHub(filter: { kind?: string | null } = {}) {
  return loader(["seeker", "client"], "Could not load the learning hub.", async (db, user) => {
    const kind = filter?.kind || null;
    if (kind && !oneOf(LEARNING_KINDS, kind)) stop("Pick a content type.");
    const [content, progress] = await Promise.all([learningCatalog(db, user), db.from("learning_progress").select("content_id, completed_at").eq("user_id", user.id)]);
    const done = new Map(rows(progress).map((p) => [p.content_id, p.completed_at]));
    return content.filter((c) => !kind || c.kind === kind).map((c) => ({ ...c, completedAt: done.get(c.id) ?? null }));
  });
}

export async function loadLearningItem(slug: string) {
  return loader(["seeker", "client"], "Could not load this lesson.", async (db, user) => {
    if (typeof slug !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 100) stop("Lesson not found.");
    const [entry] = await learningCatalog(db, user, slug);
    if (!entry) stop("Lesson not found.");
    const [content, progress] = await Promise.all([
      entry.locked ? null : db.from("learning_content").select("body, url").eq("id", entry.id).eq("is_published", true).maybeSingle(),
      db.from("learning_progress").select("completed_at").eq("user_id", user.id).eq("content_id", entry.id).maybeSingle(),
    ]);
    const body = content ? rows(content) : null;
    return { ...entry, locked: entry.locked || !body, body: body?.body ?? null, url: body?.url ?? null, completedAt: rows(progress)?.completed_at ?? null };
  });
}

/** Whether the seeker is ready for job matching. */
export async function loadMatchingReadiness() {
  return loader(SEEKER, "Could not load your profile.", async (db, user) => {
    const s = one(await db.from("seeker_profiles").select("onboarding_complete, desired_title, skills, resume_text").eq("id", user.id).maybeSingle(), "Profile not found.");
    const hasResume = Boolean(s.resume_text?.trim());
    const hasSkills = (s.skills?.length ?? 0) > 0;
    const hasTitle = Boolean(s.desired_title?.trim());
    return { onboardingComplete: s.onboarding_complete === true, hasResume, hasSkills, hasTitle, ready: hasResume || hasSkills || hasTitle };
  });
}
