import Link from "next/link";
import type { ReactNode } from "react";
import { BrandWordmark } from "@/components/brand-mark";

const PROOF_POINTS = [
  { audience: "Seekers", items: "Resume score · Matched jobs · Tracker" },
  { audience: "Employers", items: "Anonymous candidates · Job orders" },
] as const;

function WordmarkPlate() {
  return (
    <Link
      href="/"
      aria-label="Agosto ACQ home"
      className="inline-flex min-h-11 w-fit items-center self-start rounded-2xl bg-white px-3 py-2 shadow-sm"
    >
      <BrandWordmark className="h-8 w-auto" />
    </Link>
  );
}

function BrandLabel() {
  return (
    <p className="font-mono text-[11px] tracking-[0.18em] text-white/70 uppercase sm:text-xs">
      agosto acquisitions — HR Consulting & Talent Strategy
    </p>
  );
}

function BrandHeadline({ compact = false }: { compact?: boolean }) {
  return (
    <h2
      className={`font-heading font-medium tracking-tight text-white ${
        compact ? "text-2xl leading-tight" : "text-4xl leading-tight xl:text-5xl"
      }`}
    >
      Find the job. Fill the role.
    </h2>
  );
}

function ProofList() {
  return (
    <ul className="flex flex-col gap-3">
      {PROOF_POINTS.map((point) => (
        <li key={point.audience} className="flex flex-col gap-1">
          <span className="font-mono text-[11px] tracking-[0.16em] text-mint uppercase">{point.audience}</span>
          <span className="text-sm text-white/85">{point.items}</span>
        </li>
      ))}
    </ul>
  );
}

function MintGlow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-16 -right-10 size-72 rounded-full bg-mint/25 blur-3xl" />
      <div className="absolute top-1/3 -left-16 size-56 rounded-full bg-mint/15 blur-3xl" />
      <div className="absolute right-8 bottom-10 size-40 rounded-full border border-mint/20" />
      <div className="absolute right-20 bottom-24 size-24 rounded-full border border-white/10" />
      <div className="absolute top-24 left-10 h-px w-24 bg-mint/50" />
    </div>
  );
}

/** Split auth frame: ink brand panel, white form card. Phone collapses the panel to a compact header. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <section className="relative flex min-h-svh w-full flex-col bg-ink lg:grid lg:grid-cols-2 lg:p-6 xl:p-8">
      <header className="relative overflow-hidden px-5 pt-5 pb-4 lg:hidden">
        <MintGlow />
        <div className="relative flex flex-col items-start gap-3">
          <WordmarkPlate />
          <BrandLabel />
          <BrandHeadline compact />
        </div>
      </header>

      <aside className="relative hidden overflow-hidden rounded-3xl rounded-r-none bg-ink lg:flex lg:flex-col lg:justify-between lg:border lg:border-white/10 lg:p-10">
        <MintGlow />
        <div className="relative flex flex-col items-start gap-5">
          <WordmarkPlate />
          <BrandLabel />
        </div>
        <div className="relative flex flex-col gap-6">
          <div className="flex flex-col gap-4">
            <BrandHeadline />
            <p className="max-w-md text-sm leading-relaxed text-white/75">
              AI job search tools for seekers and anonymous candidate review for employers, backed by Bria Agosto&apos;s HR
              consulting team.
            </p>
          </div>
          <ProofList />
        </div>
      </aside>

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-between gap-6 overflow-y-auto rounded-t-3xl bg-background px-5 py-6 sm:px-10 sm:py-8 lg:rounded-3xl lg:rounded-l-none lg:px-12">
        {children}
      </div>
    </section>
  );
}
