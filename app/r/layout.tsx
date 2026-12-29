import Link from "next/link";

export default function ShareLayout({ children }: LayoutProps<"/r">) {
  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link href="/" className="font-heading text-lg font-semibold">
            Agosto ACQ
          </Link>
          <span className="text-sm text-muted-foreground">Shared resume</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
