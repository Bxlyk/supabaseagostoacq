"use client";

import { completeOnboarding } from "@/lib/actions/seeker-workspace";
import { ActionButton, useAction } from "@/components/space/kit/actions";
import { LinkButton } from "@/components/space/kit/link-button";
import { Panel } from "@/components/space/kit/page";

/** Lets a new seeker opt in to the matching Bria runs for new job orders. */
export function MatchingReadiness({ ready }: { ready: boolean }) {
  const { pending, run } = useAction();
  return (
    <Panel
      title="Get matched to new roles"
      action={
        ready ? (
          <ActionButton pending={pending} onClick={() => run(() => completeOnboarding(), { success: "You're set up for job matching." })}>
            Turn on matching
          </ActionButton>
        ) : (
          <LinkButton href="/app/resumes">Add a resume</LinkButton>
        )
      }
    >
      <p className="text-sm text-muted-foreground">
        {ready ? "Turn on matching so Bria's new job orders can find you." : "Add a resume, your skills or the role you want to start getting matched."}
      </p>
    </Panel>
  );
}
