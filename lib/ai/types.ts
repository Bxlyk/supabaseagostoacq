/**
 * The one server-side interface every AI tool goes through. The provider and the
 * monthly cost cap are still open decisions, so the only implementation today is
 * the deterministic placeholder in `placeholder.ts`.
 */

export type SectionHealth = "good" | "needs_work" | "missing";

export type ResumeScore = {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  feedback: {
    summary: string;
    strengths: string[];
    improvements: string[];
    sections: Record<"summary" | "experience" | "skills" | "education", SectionHealth>;
  };
};

export type JobForMatching = {
  title: string;
  description: string | null;
  requirements: string | null;
  requiredSkills: string[];
  location: string | null;
  jobType: string | null;
};

export type SeekerForMatching = {
  resumeText: string;
  skills: string[];
  desiredTitle: string | null;
  experienceYears: number | null;
};

export type JobMatch = {
  matchPercentage: number;
  qualificationTag: "Qualified" | "Borderline" | "Not yet qualified";
  whyQualified: string[];
  whyNotQualified: string[];
  mustHaveHits: string[];
  missingKeywords: string[];
  isTransferable: boolean;
  transferableRationale: string | null;
};

export type BulletRewrite = { rewrite: string; rationale: string };

export type GeneratedText = { subject?: string; body: string };

export type OutreachGoal = "referral" | "informational" | "follow_up" | "cold_email" | "thank_you";

export type AnswerFeedback = { score: number; feedback: string; strengths: string[]; improvements: string[] };

export type AiProvider = {
  readonly name: string;
  scoreResume(input: { resumeText: string; targetTitle: string | null }): Promise<ResumeScore>;
  matchJob(input: { seeker: SeekerForMatching; job: JobForMatching }): Promise<JobMatch>;
  rewriteBullet(input: { bullet: string; targetTitle: string | null }): Promise<BulletRewrite>;
  coverLetter(input: {
    seekerName: string;
    resumeText: string;
    jobTitle: string;
    company: string;
    jobDescription: string | null;
    tone: "professional" | "warm" | "concise";
  }): Promise<GeneratedText>;
  outreachMessage(input: {
    seekerName: string;
    contactName: string;
    contactCompany: string | null;
    contactRole: string | null;
    goal: OutreachGoal;
    channel: "linkedin" | "email";
    targetTitle: string | null;
  }): Promise<GeneratedText>;
  interviewQuestions(input: { roleTitle: string; count: number }): Promise<string[]>;
  gradeInterviewAnswer(input: { roleTitle: string; question: string; answer: string }): Promise<AnswerFeedback>;
  gradeOpenAnswer(input: { prompt: string; answer: string; rubric: string | null }): Promise<AnswerFeedback>;
};
