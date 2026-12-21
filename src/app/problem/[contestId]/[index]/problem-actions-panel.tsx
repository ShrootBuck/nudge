"use client";

import { ArrowUpRight, Check, FileJson, Flag, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useRef, useState, useTransition } from "react";
import { RatingMark } from "@/components/rating-mark";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { canTrackReport } from "@/lib/analytics";
import { formatProblemId } from "@/lib/codeforces-problem";
import { cfProblemUrl, cn } from "@/lib/utils";
import {
  regenerateProblemContent,
  reportProblem,
  setProblemReviewStatus,
} from "./actions";
import { useProblemTracking } from "./problem-analytics";
import { CollapsibleSection } from "./problem-cards";
import {
  type ProblemView,
  type ReviewOutcome,
  type ReviewStatus,
  reviewState,
} from "./problem-view-types";

export function ProblemMetaRow({
  problem,
  hasContent,
  status,
}: {
  problem: ProblemView;
  hasContent: boolean;
  /** An extra trailing item, such as the generation state. */
  status?: React.ReactNode;
}) {
  const cfUrl = cfProblemUrl(problem.contestId, problem.index);
  const analytics = useProblemTracking();
  const items: Array<{ key: string; node: React.ReactNode }> = [
    {
      key: "id",
      node: (
        <a
          href={cfUrl}
          onClick={() =>
            analytics.record("codeforces_clicked", { placement: "id" })
          }
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-xs text-muted-foreground underline-link hover:text-foreground"
        >
          {formatProblemId(problem.contestId, problem.index)}
        </a>
      ),
    },
    { key: "rating", node: <RatingMark rating={problem.rating} /> },
  ];

  if (hasContent && problem.modelDisplayName) {
    items.push({
      key: "model",
      node: (
        <span className="font-mono text-xs text-muted-foreground">
          {problem.modelDisplayName}
        </span>
      ),
    });
  }

  if (problem.transcriptDownloadUrl) {
    items.push({
      key: "transcript",
      node: (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="link"
                size="xs"
                nativeButton={false}
                className="px-0 text-muted-foreground underline-link hover:text-foreground"
                render={
                  <a
                    href={problem.transcriptDownloadUrl}
                    onClick={() =>
                      analytics.record("transcript_download_requested")
                    }
                  />
                }
              />
            }
          >
            <FileJson data-icon="inline-start" />
            Transcript
          </TooltipTrigger>
          <TooltipContent>
            Download the raw generation transcript
          </TooltipContent>
        </Tooltip>
      ),
    });
  }

  if (status) items.push({ key: "status", node: status });

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
      {items.map((item, i) => (
        <Fragment key={item.key}>
          {i > 0 && (
            <Separator
              orientation="vertical"
              className="h-3.5 data-vertical:self-center"
            />
          )}
          {item.node}
        </Fragment>
      ))}
    </div>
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
  const analytics = useProblemTracking();

  return (
    <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <Button
        variant="ghost"
        nativeButton={false}
        className="-ml-2.5 self-start text-muted-foreground"
        render={
          <a
            href={cfUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              analytics.record("codeforces_clicked", { placement: "footer" })
            }
          />
        }
      >
        <ArrowUpRight data-icon="inline-start" />
        View on Codeforces
      </Button>
      <Button
        variant="ghost"
        nativeButton={false}
        className="-ml-2.5 self-start text-muted-foreground sm:-mr-2.5 sm:ml-0"
        render={<Link href="/" />}
      >
        Back to the list
      </Button>
    </div>
  );
}

export function ReportSection({ problemId }: { problemId: string }) {
  const analytics = useProblemTracking();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    setError(null);

    startTransition(async () => {
      try {
        const result = await reportProblem(problemId, reason, canTrackReport());
        if (result.success) {
          setReason("");
          setSubmitted(true);
        } else {
          analytics.record("report_failed", { reason: "rejected" });
          setError(result.error);
        }
      } catch {
        analytics.record("report_failed", { reason: "error" });
        setError("Failed to submit report");
      }
    });
  }

  return (
    <CollapsibleSection
      icon={Flag}
      title="Report an issue"
      description="Something wrong with the hints, editorial, or solution"
      open={open}
      onOpenChange={(next) => {
        if (next && !submitted) analytics.record("report_opened");
        setOpen(next);
      }}
    >
      {submitted ? (
        <Alert>
          <Check />
          <AlertTitle>
            Thanks for the report. We&apos;ll take a look.
          </AlertTitle>
        </Alert>
      ) : (
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="report-reason">
                What&apos;s wrong?
              </FieldLabel>
              <Textarea
                id="report-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="The solution gets WA on test 3, hint 2 gives away the whole approach"
                rows={3}
                maxLength={1000}
                aria-invalid={!!error}
                className="resize-none"
              />
              {error && <FieldError>{error}</FieldError>}
            </Field>
            <Field orientation="horizontal">
              <Button type="submit" disabled={isPending || !reason.trim()}>
                {isPending && <Spinner data-icon="inline-start" />}
                {isPending ? "Sending" : "Send report"}
              </Button>
            </Field>
          </FieldGroup>
        </form>
      )}
    </CollapsibleSection>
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

  function changeOpen(next: boolean) {
    if (!next) resetPassword();
    setOpen(next);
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
        "Queue this problem for regeneration? The current version stays available until its replacement is ready.",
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
    <CollapsibleSection
      icon={ShieldCheck}
      title="Review this problem"
      description="Update the review status for this problem"
      aside={
        <span className={cn("hidden text-xs sm:inline", review.toneClassName)}>
          {review.label}
        </span>
      }
      open={open}
      onOpenChange={changeOpen}
    >
      <form onSubmit={handleSubmit}>
        <FieldGroup>
          <Field data-invalid={!!error} className="sm:max-w-56">
            <FieldLabel htmlFor="review-password">Shared password</FieldLabel>
            <Input
              id="review-password"
              type="password"
              disabled={isPending}
              autoComplete="current-password"
              ref={passwordInputRef}
              defaultValue=""
              aria-invalid={!!error}
              onChange={(e) => {
                const val = e.target.value;
                passwordRef.current = val;
                const hasVal = val.length > 0;
                if (hasVal !== hasPassword) {
                  setHasPassword(hasVal);
                }
              }}
              placeholder="Review password"
            />
            {error && <FieldError>{error}</FieldError>}
          </Field>

          <Field orientation="horizontal" className="flex-wrap">
            <Button type="submit" disabled={isPending || !hasPassword}>
              {pendingAction === "VERIFIED" && (
                <Spinner data-icon="inline-start" />
              )}
              Mark verified
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending || !hasPassword}
              onClick={() => handleReview("INCORRECT")}
            >
              {pendingAction === "INCORRECT" && (
                <Spinner data-icon="inline-start" />
              )}
              Mark incorrect
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending || !hasPassword}
              onClick={handleRegenerate}
            >
              {pendingAction === "REGENERATE" && (
                <Spinner data-icon="inline-start" />
              )}
              Regenerate
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </CollapsibleSection>
  );
}
