"use client";

import { Dices } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { track, trackSelection } from "@/lib/analytics";

export function LuckyButton({
  pickAction,
  disabled,
}: {
  pickAction: () => Promise<{ contestId: number; index: string } | null>;
  disabled: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await pickAction();
        if (result) {
          const href = `/problem/${result.contestId}/${result.index}`;
          trackSelection(href, "random");
          router.push(href);
        } else {
          track("random_problem_failed", { reason: "empty" });
          setError("No matching problems are available");
        }
      } catch {
        track("random_problem_failed", { reason: "error" });
        setError("Couldn't pick a problem. Try again.");
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant="brand"
        size="lg"
        onClick={handleClick}
        disabled={isPending || disabled}
        className="h-10 gap-2 px-4 has-data-[icon=inline-start]:pl-3"
      >
        {isPending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <Dices data-icon="inline-start" />
        )}
        {isPending ? "Picking a problem" : "Open a random problem"}
      </Button>
      {error && (
        <output className="text-sm text-muted-foreground">{error}</output>
      )}
    </div>
  );
}
