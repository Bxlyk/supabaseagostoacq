import Image from "next/image";
import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-24 text-center">
      <Image
        src="/brand/agosto-acquisitions-wordmark.png"
        alt="Agosto Acquisitions: HR Consulting & Talent Strategy"
        width={360}
        height={360}
        priority
        className="h-auto w-72"
      />
      <p className="max-w-md text-muted-foreground">
        AI job search tools and staffing, from one place.
      </p>
      <div className="flex gap-3">
        <Link
          href="/sign-up"
          className="rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground"
        >
          Get started
        </Link>
        <Link
          href="/sign-in"
          className="rounded-full border border-border px-6 py-3 text-sm font-medium"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
