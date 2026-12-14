import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { ProblemList } from "@/app/problem-list";
import { Button } from "@/components/ui/button";
import { problemSlot } from "@/lib/codeforces-problem";
import type {
  ContestNeighborhood,
  ContestSummary,
} from "@/lib/problem-read-cache";
import { contestDisplayName } from "@/lib/problem-social";

/** Links to the contests before and after this one that have published problems. */
export function ContestNavigation({
  previous,
  next,
}: Pick<ContestNeighborhood, "previous" | "next">) {
  if (!previous && !next) return null;

  return (
    <nav
      aria-label="Nearby contests"
      className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-between"
    >
      {previous ? (
        <ContestStep contest={previous} direction="previous" />
      ) : (
        <span />
      )}
      {next && <ContestStep contest={next} direction="next" />}
    </nav>
  );
}

function ContestStep({
  contest,
  direction,
}: {
  contest: ContestSummary;
  direction: "previous" | "next";
}) {
  const Icon = direction === "previous" ? ArrowLeft : ArrowRight;
  return (
    <Button
      variant="ghost"
      nativeButton={false}
      className={
        direction === "previous"
          ? "-ml-2.5 h-auto max-w-full justify-start self-start py-2 text-left whitespace-normal text-muted-foreground"
          : "-mr-2.5 h-auto max-w-full justify-end self-end py-2 text-right whitespace-normal text-muted-foreground"
      }
      render={<Link href={`/contest/${contest.id}`} />}
    >
      {direction === "previous" && <Icon data-icon="inline-start" />}
      <span className="flex min-w-0 flex-col">
        <span className="text-xs">
          {direction === "previous" ? "Older contest" : "Newer contest"}
        </span>
        <span className="text-foreground">{contestDisplayName(contest)}</span>
      </span>
      {direction === "next" && <Icon data-icon="inline-end" />}
    </Button>
  );
}

/** The other published problems from a problem's contest, for its page. */
export function ProblemContestLinks({
  neighborhood,
  currentIndex,
}: {
  neighborhood: ContestNeighborhood;
  currentIndex: string;
}) {
  const others = neighborhood.problems.filter(
    (problem) => problemSlot(problem).index !== currentIndex,
  );
  const contestName = contestDisplayName(neighborhood.contest);

  return (
    <section aria-labelledby="contest-problems" className="mt-12">
      <div className="mb-4">
        <h2 id="contest-problems" className="text-lg font-medium">
          More from{" "}
          <Link
            href={`/contest/${neighborhood.contest.id}`}
            className="underline-offset-4 hover:underline"
          >
            {contestName}
          </Link>
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Hints, editorials, and solutions for the rest of the round
        </p>
      </div>
      {others.length > 0 ? (
        <ProblemList problems={others} emptyMessage="" />
      ) : (
        <p className="text-sm text-muted-foreground">
          No other problems from this contest are ready yet.
        </p>
      )}
      <ContestNavigation
        previous={neighborhood.previous}
        next={neighborhood.next}
      />
    </section>
  );
}
