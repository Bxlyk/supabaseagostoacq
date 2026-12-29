import type { Metadata } from "next";
import { AuthFrame } from "@/components/space/login-11/auth-frame";
import { AcceptInvite } from "./accept-invite";

export const metadata: Metadata = { title: "Accept your invite" };

/** Lands staff invite emails, which carry their session in the URL fragment. */
export default function InvitePage() {
  return (
    <AuthFrame>
      <AcceptInvite />
    </AuthFrame>
  );
}
