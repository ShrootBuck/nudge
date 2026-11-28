"use client";

import {
  ArrowLeft,
  ArrowUpRight,
  BookOpenText,
  Code2,
  Lightbulb,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cfProblemUrl, cn } from "@/lib/utils";
import {
  ProblemFooterLinks,
  ProblemMetaRow,
  ReportSection,
  ReviewSection,
} from "./problem-actions-panel";
import { CollapsibleSection, HintCard, SectionIntro } from "./problem-cards";
import { ProblemMarkdown } from "./problem-markdown";
import {
  generationState,
  type ProblemView,
  reviewState,
  solutionSectionDescription,
} from "./problem-view-types";

export function ProblemContentBody({ problem }: { problem: ProblemView }) {
  const [showEditorial, setShowEditorial] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const cfUrl = cfProblemUrl(problem.contestId, problem.index);
  const hasContent = problem.runState === "SUCCEEDED";
  const isUnsolvable = problem.reviewStatus === "UNSOLVABLE";

  const state = generationState(problem.runState, problem.reviewStatus);
  const StateIcon = state.icon;
  const showGenerationBadge = !hasContent && !isUnsolvable;

  const review = reviewState(problem.reviewStatus);
  const ReviewIcon = review.icon;

  return (
    <main id="main-content" tabIndex={-1} className="pb-20">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <nav className="mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" strokeWidth={1.5} />
            All problems
          </Link>
        </nav>

        <header className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <ProblemMetaRow problem={problem} hasContent={hasContent} />

              {showGenerationBadge && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5",
                    state.toneClassName,
                  )}
                >
                  <StateIcon
                    className={cn("size-3.5", state.animate && "animate-spin")}
                    strokeWidth={1.5}
                  />
                  {state.label}
                </span>
              )}
            </div>

            <h1 className="mt-4 max-w-3xl break-words text-3xl/[1.15] font-medium tracking-[-0.02em] text-balance sm:text-4xl/[1.12]">
              {problem.name}
            </h1>

            <p className="mt-4 max-w-2xl text-base/7 text-muted-foreground">
              Hints first, then the editorial and the code when you want them
            </p>

            {problem.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {problem.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/?tag=${encodeURIComponent(tag)}`}
                    className="inline-flex h-7 items-center rounded-md border border-border px-2.5 text-xs text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <a
              href={cfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Open on Codeforces
              <ArrowUpRight className="size-4" strokeWidth={1.5} />
            </a>

            <div className="rounded-xl border border-border bg-card p-4">
              <p
                className={cn(
                  "flex items-center gap-2 text-sm font-medium",
                  review.toneClassName,
                )}
              >
                <ReviewIcon className="size-4 shrink-0" strokeWidth={1.5} />
                {review.label}
              </p>
              <p className="mt-2 text-sm/6 text-muted-foreground">
                {review.summary}
              </p>
            </div>
          </div>
        </header>

        {!hasContent && (
          <StatusNotice
            icon={
              <StateIcon
                className={cn(
                  "size-5",
                  state.toneClassName,
                  state.animate && "animate-spin",
                )}
                strokeWidth={1.5}
              />
            }
            title={state.label}
            description={state.description}
          >
            {problem.lastGenerationError && (
              <div className="mt-4 border-t border-border pt-4">
                <p className="text-xs text-muted-foreground">
                  Generation message
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words font-mono text-xs/6 text-foreground/80">
                  {problem.lastGenerationError}
                </p>
              </div>
            )}
          </StatusNotice>
        )}

        {hasContent && problem.reviewStatus === "INCORRECT" && (
          <StatusNotice
            icon={
              <ReviewIcon
                className={cn("size-5", review.toneClassName)}
                strokeWidth={1.5}
              />
            }
            title="The current solution is marked incorrect"
            description="Someone reviewed this output and the generated solution did not pass. Use the hints, editorial, and code with care until the content is regenerated or fixed."
          />
        )}

        {hasContent && isUnsolvable && (
          <StatusNotice
            icon={
              <ReviewIcon
                className={cn("size-5", review.toneClassName)}
                strokeWidth={1.5}
              />
            }
            title="The model cannot solve this problem reliably"
            description="It may still write a plausible-looking solution, but that solution does not reliably pass. Treat all generated content with extra skepticism."
          />
        )}

        {hasContent && (
          <div className="mt-12 flex flex-col gap-4">
            {problem.hints.length > 0 && (
              <section className="overflow-hidden rounded-xl border border-border bg-card">
                <SectionIntro
                  title="Hints"
                  description="Open one at a time, only as far as you need"
                  icon={Lightbulb}
                />

                <div className="divide-y divide-border border-t border-border">
                  {problem.hints.map((hint, i) => (
                    <HintCard key={hint.id} hint={hint} index={i} />
                  ))}
                </div>
              </section>
            )}

            {problem.editorial && (
              <CollapsibleSection
                open={showEditorial}
                onToggle={() => setShowEditorial(!showEditorial)}
                title="Editorial"
                description="The whole argument, complexity included"
                icon={BookOpenText}
              >
                <ProblemMarkdown html={problem.editorial.html} />
              </CollapsibleSection>
            )}

            {problem.solution && (
              <CollapsibleSection
                open={showSolution}
                onToggle={() => setShowSolution(!showSolution)}
                title="Solution"
                description={solutionSectionDescription(problem.reviewStatus)}
                icon={Code2}
              >
                <ProblemMarkdown
                  html={problem.solution.html}
                  downloadName={`codeforces-${problem.contestId}-${problem.index}`}
                />
              </CollapsibleSection>
            )}
          </div>
        )}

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

function StatusNotice({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="mt-12 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-medium">{title}</h2>
          <p className="mt-1 max-w-2xl text-sm/6 text-muted-foreground">
            {description}
          </p>
          {children}
        </div>
      </div>
    </section>
  );
}
