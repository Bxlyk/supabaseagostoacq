"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { sendMessage } from "@/lib/actions/messages";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export type ChatLine = {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string | null;
  author?: string;
};


/** One-to-one thread with Bria, using the message list and composer from Space `chat-application-01`. */
export function ChatThread({
  threadId,
  initialMessages,
  emptyHint,
  title = "Chat with Bria",
  subtitle = "Direct messages stay in this thread.",
  headingLevel = 1,
  headerAction,
  fill = false,
  className,
}: {
  threadId: string;
  initialMessages: ChatLine[];
  emptyHint: string;
  title?: string;
  subtitle?: string;
  headingLevel?: 1 | 2;
  headerAction?: ReactNode;
  fill?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const [messages, setMessages] = useState(initialMessages);
  const [seenInitial, setSeenInitial] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);

  if (initialMessages !== seenInitial) {
    setSeenInitial(initialMessages);
    setMessages(initialMessages);
  }

  useEffect(() => {
    const viewport = bottomRef.current?.closest<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 30_000);
    return () => clearInterval(timer);
  }, [router]);

  const send = () => {
    const text = draft.trim();
    if (!text) {
      toast.error("Write a message first.");
      return;
    }
    startTransition(async () => {
      const result = await sendMessage(text, threadId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setMessages((current) => [
        ...current,
        { id: `local-${Date.now()}`, body: text, mine: true, createdAt: new Date().toISOString() },
      ]);
      setDraft("");
    });
  };

  return (
    <div className={cn("flex flex-col overflow-hidden rounded-3xl border border-border bg-card", fill ? "h-[calc(100svh-12.5rem)] min-h-[20rem] lg:h-[calc(100svh-9rem)]" : "min-h-[28rem]", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <Heading className="text-xl font-semibold wrap-break-word">{title}</Heading>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        {headerAction}
      </div>
      <ScrollArea className={fill ? "min-h-0 flex-1" : "h-[min(28rem,50svh)] flex-1"}>
        <div className="flex flex-col gap-4 px-5 py-5">
          {messages.length === 0 && <p className="text-sm text-muted-foreground">{emptyHint}</p>}
          {messages.map((message) => (
            <div key={message.id} className={cn("flex", message.mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm", message.mine ? "bg-ink text-white" : "bg-muted")}>
                {message.author && <p className={cn("mb-0.5 text-xs font-medium", message.mine ? "text-white/70" : "text-muted-foreground")}>{message.author}</p>}
                <p className="whitespace-pre-wrap wrap-break-word">{message.body}</p>
                {message.createdAt && (
                  <p className={cn("num mt-1 text-[11px]", message.mine ? "text-white/70" : "text-muted-foreground")}>{formatDateTime(message.createdAt)}</p>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>
      <form
        className="flex items-center gap-2 border-t border-border px-4 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Type here"
          aria-label="Message"
          maxLength={5000}
          className="h-11 rounded-full border-0 shadow-none"
        />
        <Button type="submit" size="icon" disabled={pending} className="size-11 rounded-full" aria-label="Send">
          <Send />
        </Button>
      </form>
    </div>
  );
}
