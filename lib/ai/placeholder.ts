import type {
  AiProvider,
  AnswerFeedback,
  JobMatch,
  OutreachGoal,
  ResumeScore,
  SectionHealth,
} from "@/lib/ai/types";

/**
 * Deterministic stand-in for a real model: same input, same output, no network.
 * Good enough to exercise every flow and test the database rules end to end.
 */

const ACTION_VERBS = [
  "led", "managed", "built", "created", "improved", "increased", "reduced", "cut", "launched",
  "delivered", "designed", "developed", "organized", "trained", "negotiated", "streamlined",
  "coordinated", "implemented", "owned", "grew", "saved", "resolved", "supervised",
];

const STOP_WORDS = new Set([
  "and", "the", "for", "with", "you", "our", "are", "will", "from", "that", "this", "have",
  "your", "job", "role", "work", "team", "years", "year", "experience", "ability", "strong",
  "must", "plus", "able", "skills", "including", "within", "other", "duties", "required",
  "preferred", "knowledge", "a", "an", "of", "to", "in", "on", "or", "as", "is", "be", "at",
]);

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z][a-z0-9+#.\-]{1,}/g) ?? [];
}

function grade(score: number): ResumeScore["grade"] {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

function clamp(n: number, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

function section(text: string, pattern: RegExp, minHits = 1): SectionHealth {
  const hits = text.match(pattern)?.length ?? 0;
  if (hits === 0) return "missing";
  return hits >= minHits ? "good" : "needs_work";
}

/** Keywords a job asks for: listed skills first, then repeated meaningful words. */
export function jobKeywords(job: { title: string; description: string | null; requirements: string | null; requiredSkills: string[] }) {
  const listed = job.requiredSkills.map((s) => s.trim()).filter(Boolean);
  const counts = new Map<string, number>();
  for (const w of words(`${job.requirements ?? ""} ${job.description ?? ""} ${job.title}`)) {
    if (STOP_WORDS.has(w) || w.length < 3) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const frequent = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([w]) => w);
  const seen = new Set<string>();
  return [...listed, ...frequent].filter((k) => {
    const key = k.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function scoreAnswer(answer: string, prompt: string): AnswerFeedback {
  const text = answer.trim();
  const ws = words(text);
  const promptWords = new Set(words(prompt).filter((w) => !STOP_WORDS.has(w)));
  const onTopic = ws.filter((w) => promptWords.has(w)).length;
  const hasExample = /\b(for example|for instance|when i|once|at my|in my)\b/i.test(text);
  const hasResult = /\d|result|outcome|improv|reduc|increas|saved/i.test(text);
  const score = clamp(
    (Math.min(ws.length, 150) / 150) * 45 + Math.min(onTopic, 5) * 5 + (hasExample ? 15 : 0) + (hasResult ? 15 : 0),
  );
  const strengths: string[] = [];
  const improvements: string[] = [];
  if (hasExample) strengths.push("Uses a concrete example.");
  else improvements.push("Anchor the answer in one specific example (situation, task, action, result).");
  if (hasResult) strengths.push("Mentions an outcome.");
  else improvements.push("Close with a measurable result.");
  if (ws.length < 40) improvements.push("Add more detail; aim for 60 to 150 words.");
  if (onTopic >= 2) strengths.push("Stays on the question.");
  return {
    score,
    feedback: score >= 75 ? "Strong answer." : score >= 50 ? "Good start; tighten it with a clear example and result." : "Needs more detail and a specific example.",
    strengths,
    improvements,
  };
}

const GOAL_LINES: Record<OutreachGoal, string> = {
  referral: "I'm applying for a role on your team and would be grateful if you'd consider referring me.",
  informational: "I'd love 15 minutes to hear how you got into your role and what you look for in new hires.",
  follow_up: "I wanted to follow up on my earlier note and see if you had a moment to connect.",
  cold_email: "I'm reaching out because my background lines up closely with the work your team is doing.",
  thank_you: "Thank you again for your time; I really appreciated your advice.",
};

export const placeholderProvider: AiProvider = {
  name: "placeholder",

  async scoreResume({ resumeText, targetTitle }) {
    const text = resumeText ?? "";
    const lower = text.toLowerCase();
    const ws = words(text);
    const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const quantified = lines.filter((l) => /\d/.test(l)).length;
    const verbs = ACTION_VERBS.filter((v) => lower.includes(v)).length;
    const sections = {
      summary: section(lower, /\b(summary|profile|objective|about)\b/g),
      experience: section(lower, /\b(experience|employment|work history|manager|lead|analyst|specialist|associate)\b/g, 2),
      skills: section(lower, /\b(skills|proficient|tools|technologies|sql|excel|python|certified)\b/g, 2),
      education: section(lower, /\b(education|university|college|degree|bachelor|master|diploma|certificate)\b/g),
    } satisfies ResumeScore["feedback"]["sections"];
    const sectionPoints = Object.values(sections).reduce((n, s) => n + (s === "good" ? 10 : s === "needs_work" ? 5 : 0), 0);
    const targetHit = targetTitle && words(targetTitle).some((w) => lower.includes(w)) ? 8 : 0;
    const score = clamp(
      12 + Math.min(ws.length, 500) / 500 * 20 + Math.min(quantified, 6) * 3 + Math.min(verbs, 8) * 1.5 + sectionPoints + targetHit,
    );
    const strengths: string[] = [];
    const improvements: string[] = [];
    if (quantified >= 3) strengths.push("Several achievements are backed by numbers.");
    else improvements.push("Add numbers to your bullets (%, $, time saved, people led).");
    if (verbs >= 3) strengths.push("Bullets start with strong action verbs.");
    else improvements.push("Start each bullet with an action verb such as Led, Built or Reduced.");
    if (ws.length < 200) improvements.push("Your resume is short; add detail to your most relevant roles.");
    if (ws.length > 900) improvements.push("Trim to the most relevant two pages.");
    for (const [name, health] of Object.entries(sections)) {
      if (health === "missing") improvements.push(`Add a ${name} section.`);
    }
    if (targetTitle && !targetHit) improvements.push(`Mention your target role (${targetTitle}) in your summary.`);
    return {
      score,
      grade: grade(score),
      feedback: {
        summary: score >= 80 ? "Strong resume. A few tweaks will make it stand out." : score >= 60 ? "Solid base. Focus on measurable results." : "Needs work before you apply widely.",
        strengths,
        improvements,
        sections,
      },
    };
  },

  async matchJob({ seeker, job }): Promise<JobMatch> {
    const keywords = jobKeywords(job);
    const resume = `${seeker.resumeText} ${seeker.skills.join(" ")}`.toLowerCase();
    const hits = keywords.filter((k) => resume.includes(k.toLowerCase()));
    const missing = keywords.filter((k) => !resume.includes(k.toLowerCase()));
    const titleWords = words(job.title).filter((w) => !STOP_WORDS.has(w));
    const desired = (seeker.desiredTitle ?? "").toLowerCase();
    const titleFit = titleWords.length > 0 && titleWords.some((w) => desired.includes(w) || resume.includes(w));
    const coverage = keywords.length ? hits.length / keywords.length : 0.5;
    const pct = clamp(coverage * 75 + (titleFit ? 15 : 0) + Math.min(seeker.experienceYears ?? 0, 10));
    const tag: JobMatch["qualificationTag"] = pct >= 75 ? "Qualified" : pct >= 50 ? "Borderline" : "Not yet qualified";
    const isTransferable = !titleFit && hits.length >= 2;
    return {
      matchPercentage: pct,
      qualificationTag: tag,
      whyQualified: [
        ...(hits.length ? [`You show ${hits.slice(0, 4).join(", ")}.`] : []),
        ...(titleFit ? [`Your background lines up with ${job.title}.`] : []),
        ...((seeker.experienceYears ?? 0) >= 3 ? [`${seeker.experienceYears} years of experience.`] : []),
      ],
      whyNotQualified: missing.length ? [`Not found on your resume: ${missing.slice(0, 4).join(", ")}.`] : [],
      mustHaveHits: hits,
      missingKeywords: missing,
      isTransferable,
      transferableRationale: isTransferable
        ? `Your ${hits.slice(0, 2).join(" and ")} experience carries over even though your past titles differ.`
        : null,
    };
  },

  async rewriteBullet({ bullet, targetTitle }) {
    const trimmed = bullet
      .trim()
      .replace(/^[-•*]\s*/, "")
      .replace(/\.$/, "")
      .replace(/^(responsible for|in charge of|helped( to)?|worked on|duties included)\s+/i, "Owned ");
    const startsWithVerb = ACTION_VERBS.some((v) => trimmed.toLowerCase().startsWith(v));
    const body = startsWithVerb ? trimmed : `Led ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`;
    const withResult = /\d/.test(body) ? body : `${body}, improving results by [X]%`;
    return {
      rewrite: `${withResult}${targetTitle ? `, aligned with ${targetTitle} priorities` : ""}.`,
      rationale: "Starts with an action verb and ends with a measurable outcome.",
    };
  },

  async coverLetter({ seekerName, resumeText, jobTitle, company, tone }) {
    const highlights = resumeText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => /\d/.test(l))
      .slice(0, 2);
    const open = tone === "warm" ? `I was excited to see the ${jobTitle} opening at ${company}.` : `I am applying for the ${jobTitle} role at ${company}.`;
    const middle = highlights.length
      ? `In my recent work I ${highlights.map((h) => h.replace(/^[-•*]\s*/, "").replace(/\.$/, "").toLowerCase()).join(", and ")}.`
      : "My experience has prepared me to contribute from day one.";
    const close = tone === "concise" ? "Thank you for your time." : `I would welcome the chance to talk about how I can help ${company}. Thank you for your consideration.`;
    return { subject: `${jobTitle} application: ${seekerName}`, body: `Dear Hiring Team,\n\n${open} ${middle}\n\n${close}\n\nSincerely,\n${seekerName}` };
  },

  async outreachMessage({ seekerName, contactName, contactCompany, goal, channel, targetTitle }) {
    const first = contactName.split(" ")[0] || contactName;
    const context = contactCompany ? ` at ${contactCompany}` : "";
    const target = targetTitle ? ` I'm focused on ${targetTitle} roles.` : "";
    const body = `Hi ${first},\n\n${GOAL_LINES[goal]}${target} I admire the work you're doing${context}.\n\nThanks,\n${seekerName}`;
    return channel === "email" ? { subject: `Quick question from ${seekerName}`, body } : { body: body.slice(0, 300) };
  },

  async interviewQuestions({ roleTitle, count }) {
    const bank = [
      `Tell me about yourself and why you're interested in this ${roleTitle} role.`,
      "Describe a time you solved a difficult problem at work. What was the result?",
      "Tell me about a time you disagreed with a coworker. How did you handle it?",
      `What would you focus on in your first 90 days as a ${roleTitle}?`,
      "Describe a goal you set and how you achieved it.",
      "Tell me about a mistake you made and what you learned.",
      "How do you prioritize when everything is urgent?",
      "Why should we hire you over other candidates?",
    ];
    return bank.slice(0, Math.max(1, Math.min(count, bank.length)));
  },

  async gradeInterviewAnswer({ question, answer }) {
    return scoreAnswer(answer, question);
  },

  async gradeOpenAnswer({ prompt, answer, rubric }) {
    return scoreAnswer(answer, `${prompt} ${rubric ?? ""}`);
  },
};
