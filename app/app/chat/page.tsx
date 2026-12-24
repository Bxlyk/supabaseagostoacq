import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Chat with Bria" };

export default function ChatPage() {
  return <ComingSoon title="Chat with Bria" description="Message Bria directly about your search." backHref="/app" />;
}
