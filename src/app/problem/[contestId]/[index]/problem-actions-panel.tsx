"use client";

import { ArrowUpRight, Check, FileJson, Flag, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { RatingMark } from "@/components/rating-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatProblemId } from "@/lib/codeforces-problem";
import { cfProblemUrl, cn } from "@/lib/utils";
import {
  regenerateProblemContent,
  reportProblem,
  setProblemReviewStatus,
} from "./actions";
import { AnimatedCollapse, ChevronIcon } from "./problem-cards";
import {
  type ProblemView,
  type ReviewOutcome,
  type ReviewStatus,
  reviewState,
} from "./problem-view-types";

export function ProblemMetaRow({
  problem,
  hasContent,
}: {
  problem: ProblemView;
  hasContent: boolean;
}) {
  const cfUrl = cfProblemUrl(problem.contestId, problem.index);

  return (
    <>
      <a
        href={cfUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        {formatProblemId(problem.contestId, problem.index)}
      </a>

      <RatingMark rating={problem.rating} />

      {hasContent && problem.modelDisplayName && (
        <span className="font-mono text-xs text-muted-foreground">
          {problem.modelDisplayName}
        </span>
      )}

      {problem.transcriptDownloadUrl && (
        <a
          href={problem.transcriptDownloadUrl}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground/40"
          title="Download the raw generation transcript"
        >
          <FileJson className="size-3.5" strokeWidth={1.5} />
          Transcript
        </a>
      )}
    </>
  );
}

export function ProblemFooterLinks({
  contestId,
  index,
}: {
  contestId: number;
  index: string;
}) {
  const cfUrl = cfProblemUrl(contestId, index);

  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <a
        href={cfUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowUpRight className="size-4" strokeWidth={1.5} />
        View on Codeforces
      </a>
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        Back to the list
      </Link>
    </div>
  );
}

export function ReportSection({ problemId }: { problemId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();
  const panelId = useId();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    setError(null);

    startTransition(async () => {
      try {
        const result = await reportProblem(problemId, reason);
        if (result.success) {
          setReason("");
          setSubmitted(true);
        } else {
          setError(result.error);
        }
      } catch {
        setError("Failed to submit report");
      }
    });
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full cursor-pointer items-start gap-3 p-4 text-left transition-colors hover:bg-foreground/[0.03] sm:p-5"
      >
        <Flag
          className="mt-0.5 size-[18px] shrink-0 text-muted-foreground"
          strokeWidth={1.5}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium">Report an issue</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Something wrong with the hints, editorial, or solution
          </span>
        </span>
        <span className="mt-0.5">
          <ChevronIcon open={open} />
        </span>
      </button>

      <AnimatedCollapse open={open} id={panelId}>
        <div className="border-t border-border p-4 sm:p-5">
          {submitted ? (
            <output className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
              <Check className="size-4 shrink-0" strokeWidth={1.5} />
              Thanks for the report. We&apos;ll take a look.
            </output>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label
                  htmlFor="report-reason"
                  className="mb-2 block text-sm font-medium"
                >
                  What&apos;s wrong?
                </label>
                <textarea
                  id="report-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="The solution gets WA on test 3, hint 2 gives away the whole approach"
                  rows={3}
                  maxLength={1000}
                  className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-base placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:text-sm"
                />
              </div>

              <div className="flex items-center gap-3">
                <Button
                  type="submit"
                  size="lg"
                  disabled={isPending || !reason.trim()}
                  className="px-4"
                >
                  {isPending ? "Sending…" : "Send report"}
                </Button>
              </div>

              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </form>
          )}
        </div>
      </AnimatedCollapse>
    </div>
  );
}

export function ReviewSection({
  problemId,
  reviewStatus,
}: {
  problemId: string;
  reviewStatus: ReviewStatus;
}) {
  type ReviewAction = Extract<ReviewOutcome, "VERIFIED" | "INCORRECT">;
  type PendingAction = ReviewAction | "REGENERATE";

  const [open, setOpen] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const passwordRef = useRef("");
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const review = reviewState(reviewStatus);
  const panelId = useId();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    handleReview("VERIFIED");
  }

  function resetPassword() {
    passwordRef.current = "";
    if (passwordInputRef.current) {
      passwordInputRef.current.value = "";
    }
    setHasPassword(false);
  }

  function closeAfterSuccess() {
    resetPassword();
    setOpen(false);
    router.refresh();
  }

  function toggleReview() {
    if (open) resetPassword();
    setOpen((value) => !value);
  }

  function handleReview(nextStatus: ReviewAction) {
    if (isPending) return;
    setError(null);
    setPendingAction(nextStatus);

    startTransition(async () => {
      try {
        const result = await setProblemReviewStatus(
          problemId,
          passwordRef.current,
          nextStatus,
        );

        if (result.success) {
          closeAfterSuccess();
        } else {
          setError(result.error);
        }
      } catch {
        setError("Review update failed");
      } finally {
        setPendingAction(null);
      }
    });
  }

  function handleRegenerate() {
    if (isPending) return;
    if (
      !window.confirm(
        "Regenerate this problem? The current hints, editorial, solution, and transcript will be deleted.",
      )
    ) {
      return;
    }

    setError(null);
    setPendingAction("REGENERATE");

    startTransition(async () => {
      try {
        const result = await regenerateProblemContent(
          problemId,
          passwordRef.current,
        );

        if (result.success) {
          closeAfterSuccess();
        } else {
          setError(result.error);
        }
      } catch {
        setError("Regenerate failed");
      } finally {
        setPendingAction(null);
      }
    });
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={toggleReview}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full cursor-pointer items-start gap-3 p-4 text-left transition-colors hover:bg-foreground/[0.03] sm:p-5"
      >
        <ShieldCheck
          className="mt-0.5 size-[18px] shrink-0 text-muted-foreground"
          strokeWidth={1.5}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium">
            Review this problem
          </span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Update the review status for this problem
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-3">
          <span
            className={cn("hidden text-xs sm:inline", review.toneClassName)}
          >
            {review.label}
          </span>
          <ChevronIcon open={open} />
        </span>
      </button>

      <AnimatedCollapse open={open} id={panelId}>
        <div className="border-t border-border p-4 sm:p-5">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
          >
            <div className="w-full sm:w-56">
              <label
                htmlFor="review-password"
                className="mb-2 block text-sm font-medium"
              >
                Shared password
              </label>
              <Input
                id="review-password"
                type="password"
                disabled={isPending}
                autoComplete="current-password"
                ref={passwordInputRef}
                defaultValue=""
                onChange={(e) => {
                  const val = e.target.value;
                  passwordRef.current = val;
                  const hasVal = val.length > 0;
                  if (hasVal !== hasPassword) {
                    setHasPassword(hasVal);
                  }
                }}
                placeholder="Review password"
                className="h-9 rounded-lg border-input bg-background px-3 text-base placeholder:text-muted-foreground md:text-sm"
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                type="submit"
                size="lg"
                disabled={isPending || !hasPassword}
                className="w-full px-4 sm:w-auto"
              >
                {pendingAction === "VERIFIED" ? "Verifying…" : "Mark verified"}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="destructive"
                disabled={isPending || !hasPassword}
                className="w-full px-4 sm:w-auto"
                onClick={() => handleReview("INCORRECT")}
              >
                {pendingAction === "INCORRECT" ? "Marking…" : "Mark incorrect"}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={isPending || !hasPassword}
                className="w-full px-4 sm:w-auto"
                onClick={handleRegenerate}
              >
                {pendingAction === "REGENERATE" ? "Queueing…" : "Regenerate"}
              </Button>
            </div>
          </form>

          {error && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </AnimatedCollapse>
    </div>
  );
}
