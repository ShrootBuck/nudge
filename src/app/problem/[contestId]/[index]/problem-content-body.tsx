"use client";

import { ArrowUpRight, BookOpenText, Code2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatProblemId } from "@/lib/codeforces-problem";
import { cfProblemUrl, cn } from "@/lib/utils";
import {
  ProblemFooterLinks,
  ProblemMetaRow,
  ReportSection,
  ReviewSection,
} from "./problem-actions-panel";
import { ProblemAnalytics, useProblemTracking } from "./problem-analytics";
import { CollapsibleSection, ProblemHints } from "./problem-cards";
import { ProblemMarkdown } from "./problem-markdown";
import {
  generationState,
  type ProblemView,
  reviewState,
  solutionSectionDescription,
} from "./problem-view-types";

type ProblemContentProps = {
  problem: ProblemView;
  /** Links to other problems from this contest and nearby contests. */
  related?: ReactNode;
};

export function ProblemContentBody(props: ProblemContentProps) {
  return (
    <ProblemAnalytics problem={props.problem}>
      <ProblemBody {...props} />
    </ProblemAnalytics>
  );
}

function ProblemBody({ problem, related }: ProblemContentProps) {
  const analytics = useProblemTracking();
  const problemId = formatProblemId(problem.contestId, problem.index);
  const cfUrl = cfProblemUrl(problem.contestId, problem.index);
  const hasContent = problem.editorial !== null && problem.solution !== null;
  const isUnsolvable = problem.reviewStatus === "UNSOLVABLE";

  const state = generationState(problem.runState, problem.reviewStatus);
  const StateIcon = state.icon;
  const showGenerationBadge = !hasContent && !isUnsolvable;

  const review = reviewState(problem.reviewStatus);
  const ReviewIcon = review.icon;

  return (
    <main id="main-content" tabIndex={-1} className="pb-20">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumb className="mb-6">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/contests" />}>
                Contests
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbLink
                className="truncate"
                render={<Link href={`/contest/${problem.contestId}`} />}
              >
                {problem.contestName}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{problemId}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <header className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
          <div className="min-w-0">
            <p className="mb-2 font-mono text-sm text-muted-foreground">
              Codeforces {problemId}
            </p>
            <h1 className="mb-4 max-w-3xl break-words text-3xl/[1.15] font-medium tracking-[-0.02em] text-balance sm:text-4xl/[1.12]">
              {problem.name}
            </h1>

            {problem.summary && (
              <p className="mb-5 max-w-2xl text-base/7 text-pretty text-muted-foreground">
                {problem.summary}
              </p>
            )}

            <ProblemMetaRow
              problem={problem}
              hasContent={hasContent}
              status={
                showGenerationBadge ? (
                  <Badge variant="outline" className={state.toneClassName}>
                    <StateIcon
                      data-icon="inline-start"
                      className={cn(state.animate && "animate-spin")}
                    />
                    {state.label}
                  </Badge>
                ) : undefined
              }
            />

            {problem.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {problem.tags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="outline"
                    className="h-7 px-2.5 text-muted-foreground"
                    render={
                      <Link
                        href={`/?tag=${encodeURIComponent(tag)}`}
                        onClick={() =>
                          analytics.record("problem_tag_clicked", { tag })
                        }
                      />
                    }
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <Button
              size="lg"
              nativeButton={false}
              className="w-full"
              render={
                <a
                  href={cfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    analytics.record("codeforces_clicked", {
                      placement: "header",
                    })
                  }
                />
              }
            >
              Open on Codeforces
              <ArrowUpRight data-icon="inline-end" />
            </Button>

            <Card size="sm">
              <CardHeader>
                <CardTitle
                  className={cn(
                    "flex items-center gap-2 text-sm",
                    review.toneClassName,
                  )}
                >
                  <ReviewIcon className="size-4 shrink-0" />
                  {review.label}
                </CardTitle>
                <CardDescription>{review.summary}</CardDescription>
              </CardHeader>
            </Card>
          </div>
        </header>

        {!hasContent && (
          <Alert className="mt-12 p-4 sm:p-5">
            <StateIcon className={cn(state.animate && "animate-spin")} />
            <AlertTitle>{state.label}</AlertTitle>
            <AlertDescription>
              <p>{state.description}</p>
              {problem.lastGenerationError && (
                <>
                  <Separator className="my-4" />
                  <p className="text-xs">Generation message</p>
                  <p className="mt-2 whitespace-pre-wrap break-words font-mono text-xs/6 text-foreground/80">
                    {problem.lastGenerationError}
                  </p>
                </>
              )}
            </AlertDescription>
          </Alert>
        )}

        {hasContent && problem.reviewStatus === "INCORRECT" && (
          <Alert variant="destructive" className="mt-12 p-4 sm:p-5">
            <ReviewIcon />
            <AlertTitle>The current solution is marked incorrect</AlertTitle>
            <AlertDescription>
              Someone reviewed this output and the generated solution did not
              pass. Use the hints, editorial, and code with care until the
              content is regenerated or fixed.
            </AlertDescription>
          </Alert>
        )}

        {hasContent && isUnsolvable && (
          <Alert className="mt-12 p-4 sm:p-5">
            <ReviewIcon />
            <AlertTitle>
              The model cannot solve this problem reliably
            </AlertTitle>
            <AlertDescription>
              It may still write a plausible-looking solution, but that solution
              does not reliably pass. Treat all generated content with extra
              skepticism.
            </AlertDescription>
          </Alert>
        )}

        {hasContent && (
          <div className="mt-12 flex flex-col gap-4">
            {problem.hints.length > 0 && <ProblemHints hints={problem.hints} />}

            {problem.editorial && (
              <CollapsibleSection
                id="editorial"
                onOpenChange={(open) => {
                  if (open) analytics.reveal("editorial");
                }}
                keepMounted
                icon={BookOpenText}
                title="Editorial"
                description="The whole argument, complexity included"
              >
                <ProblemMarkdown
                  section="editorial"
                  html={problem.editorial.html}
                />
              </CollapsibleSection>
            )}

            {problem.solution && (
              <CollapsibleSection
                id="solution"
                onOpenChange={(open) => {
                  if (open) analytics.reveal("solution");
                }}
                keepMounted
                icon={Code2}
                title="Solution"
                description={solutionSectionDescription(problem.reviewStatus)}
              >
                <ProblemMarkdown
                  section="solution"
                  html={problem.solution.html}
                  downloadName={`codeforces-${problem.contestId}-${problem.index}`}
                />
              </CollapsibleSection>
            )}
          </div>
        )}

        {related}

        <ProblemFooterLinks
          contestId={problem.contestId}
          index={problem.index}
        />

        <div className="mt-12 flex flex-col gap-4">
          {hasContent && <ReportSection problemId={problem.id} />}

          <ReviewSection
            problemId={problem.id}
            reviewStatus={problem.reviewStatus}
          />
        </div>
      </div>
    </main>
  );
}
