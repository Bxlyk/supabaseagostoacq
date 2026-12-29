"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Send } from "lucide-react";
import { sendMessage } from "@/lib/actions/messages";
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
};

const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** One-to-one thread with Bria, using the message list and composer from Space `chat-application-01`. */
export function ChatThread({
  threadId,
  initialMessages,
  emptyHint,
}: {
  threadId: string;
  initialMessages: ChatLine[];
  emptyHint: string;
}) {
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
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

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
    <div className="flex min-h-[28rem] flex-col overflow-hidden rounded-3xl border border-border bg-card">
      <div className="border-b border-border px-5 py-4">
        <h1 className="text-xl font-semibold">Chat with Bria</h1>
        <p className="text-sm text-muted-foreground">Direct messages stay in this thread.</p>
      </div>
      <ScrollArea className="h-[min(28rem,50svh)] flex-1">
        <div className="flex flex-col gap-4 px-5 py-5">
          {messages.length === 0 && <p className="text-sm text-muted-foreground">{emptyHint}</p>}
          {messages.map((message) => (
            <div key={message.id} className={cn("flex", message.mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm", message.mine ? "bg-blue-500/10" : "bg-muted")}>
                <p className="whitespace-pre-wrap">{message.body}</p>
                {message.createdAt && (
                  <p className="num mt-1 text-[11px] text-muted-foreground">{timeFmt.format(new Date(message.createdAt))}</p>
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
          className="rounded-full border-0 shadow-none"
        />
        <Button type="submit" size="icon" disabled={pending} className="rounded-full" aria-label="Send">
          <Send />
        </Button>
      </form>
    </div>
  );
}
