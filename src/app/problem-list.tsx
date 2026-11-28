import { BadgeCheck, SearchX } from "lucide-react";
import Link from "next/link";
import { RatingMark } from "@/components/rating-mark";
import { formatProblemId } from "@/lib/codeforces-problem";

export type ProblemListItem = {
  id: string;
  contestId: number;
  index: string;
  name: string;
  rating: number | null;
  tags: string[];
  reviewStatus: string;
};

export function ProblemList({
  problems,
  emptyMessage,
}: {
  problems: ProblemListItem[];
  emptyMessage: string;
}) {
  if (problems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border px-6 py-16 text-center">
        <SearchX className="size-5 text-muted-foreground" strokeWidth={1.5} />
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {problems.map((problem) => (
        <li key={problem.id}>
          <Link
            href={`/problem/${problem.contestId}/${problem.index}`}
            className="flex flex-col gap-1 px-4 py-4 transition-colors hover:bg-foreground/[0.03] focus-visible:bg-foreground/[0.03] sm:grid sm:grid-cols-[4.5rem_minmax(0,1fr)_5rem] sm:items-baseline sm:gap-x-4 sm:px-5"
          >
            <span className="flex items-center justify-between font-mono text-xs text-muted-foreground">
              {formatProblemId(problem.contestId, problem.index)}
              <RatingMark rating={problem.rating} className="sm:hidden" />
            </span>

            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 break-words text-[15px] font-medium text-foreground">
                  {problem.name}
                </span>
                {problem.reviewStatus === "VERIFIED" && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
                    <BadgeCheck className="size-3.5" strokeWidth={1.5} />
                    Verified
                  </span>
                )}
              </span>
              {problem.tags.length > 0 && (
                <span className="mt-1 block text-xs text-muted-foreground">
                  {problem.tags.join(" · ")}
                </span>
              )}
            </span>

            <RatingMark
              rating={problem.rating}
              className="hidden justify-end sm:inline-flex"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
