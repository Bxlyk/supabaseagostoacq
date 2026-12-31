"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BrandWordmark } from "@/components/brand-mark";

export function AcceptInvite() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function accept() {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const query = new URLSearchParams(window.location.search);
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      const tokenHash = query.get("token_hash");
      const supabase = createClient();
      let ok = false;
      if (accessToken && refreshToken) {
        ok = !(await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })).error;
      } else if (tokenHash && query.get("type") === "invite") {
        ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "invite" })).error;
      }
      if (ok) router.replace("/reset-password?invite=1");
      else setFailed(true);
    }
    accept().catch(() => setFailed(true));
  }, [router]);

  return (
    <div className="flex w-full flex-1 flex-col items-center justify-center gap-5 text-center">
      <BrandWordmark className="hidden h-9 lg:block" />
      {failed ? (
        <>
          <h1 className="text-3xl font-medium text-foreground">This invite has expired</h1>
          <p className="max-w-sm text-sm text-muted-foreground">Ask an administrator to check your account, or set a password with a reset link.</p>
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
            Get a reset link
          </Link>
        </>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Opening your invite
        </p>
      )}
    </div>
  );
}
