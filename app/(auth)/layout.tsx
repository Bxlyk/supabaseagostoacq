import Image from "next/image";
import Link from "next/link";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 items-center justify-center bg-muted px-4 py-12">
      <div className="flex w-full max-w-md flex-col items-center gap-8">
        <Link href="/" aria-label="Agosto ACQ home">
          <Image
            src="/brand/agosto-acquisitions-wordmark.png"
            alt="Agosto Acquisitions"
            width={360}
            height={360}
            priority
            className="h-auto w-48"
          />
        </Link>
        <div className="w-full rounded-3xl border border-border bg-card p-8 shadow-sm">
          {children}
        </div>
      </div>
    </main>
  );
}
