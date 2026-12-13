"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatShare, type summarizeProblems } from "@/lib/problem-data";
import { cn, ratingRank } from "@/lib/utils";

const number = new Intl.NumberFormat("en-US");

function ratingSummary(count: number, rating: number | null) {
  const noun = count === 1 ? "problem" : "problems";
  return rating === null
    ? `${number.format(count)} unrated ${noun}`
    : `${number.format(count)} ${noun} rated ${rating}`;
}

export function ModelBreakdown({
  overall,
  ratings,
}: ReturnType<typeof summarizeProblems>) {
  const [filter, setFilter] = useState<number | null>();
  const selected = ratings.find(({ rating }) => rating === filter);
  const { total, models } = selected ?? overall;
  const max = Math.max(...ratings.map((group) => group.total));
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(max / 4)));
  const tick = Math.ceil(max / (4 * unit)) * unit;

  return (
    <>
      <section className="mt-9" aria-labelledby="ratings">
        <div className="flex min-h-8 items-center justify-between gap-2">
          <h2 id="ratings" className="text-lg font-medium">
            Problems by rating
          </h2>
          {selected && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFilter(undefined)}
            >
              Clear filter
            </Button>
          )}
        </div>
        <p className="mt-1 text-sm/6 text-muted-foreground">
          Select a bar to filter the model breakdown.
        </p>
        <div className="relative mt-6 ml-10 mr-5 h-44 font-mono text-[11px] text-muted-foreground sm:ml-12 sm:h-52 sm:text-xs">
          {[0, 1, 2, 3, 4].map((step) => (
            <div
              key={step}
              aria-hidden="true"
              className="absolute w-full border-t border-border/70"
              style={{ bottom: `${step * 25}%` }}
            >
              <span className="absolute right-full mr-2 -translate-y-1/2 sm:mr-3">
                {number.format(tick * step)}
              </span>
            </div>
          ))}
          <div className="relative flex h-full">
            {ratings.map(({ rating, total: count }, index) => {
              const label = rating ?? "Unrated";
              const summary = ratingSummary(count, rating);
              const active = filter === rating;
              return (
                <Tooltip key={label}>
                  <TooltipTrigger
                    aria-label={summary}
                    aria-pressed={active}
                    onClick={() => setFilter(active ? undefined : rating)}
                    className={cn(
                      "group relative flex min-w-0 flex-1 items-end justify-center hover:bg-muted-foreground/5",
                      rating === null && "ml-3 sm:ml-6",
                    )}
                  >
                    <span
                      className={cn(
                        "w-4/5 max-w-12 rounded-t-[2px] transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 sm:rounded-t-sm",
                        rating === null
                          ? "bg-muted-foreground/60"
                          : ratingRank(rating).dot,
                        selected && !active ? "opacity-25" : "opacity-85",
                      )}
                      style={{ height: `${(25 * count) / tick}%` }}
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-full mt-2",
                        rating !== null && index % 6 !== 0 && "hidden",
                        index % 3 === 0 && "sm:inline",
                      )}
                    >
                      {label}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>{summary}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </div>
      </section>
      <section className="mt-14" aria-labelledby="models">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="models" className="text-lg font-medium">
            Problems by model
          </h2>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {selected ? (
              ratingSummary(total, selected.rating)
            ) : (
              <>
                {models.length} {models.length === 1 ? "model" : "models"}
              </>
            )}
          </p>
        </div>
        <p className="mt-1 text-sm/6 text-muted-foreground">
          Each problem counts once, under the model that wrote its current
          solution.
        </p>
        <table
          aria-labelledby="models"
          className="mt-4 w-full text-right text-sm"
        >
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="py-2 text-left font-medium">
                Model
              </th>
              <th scope="col" className="py-2 font-medium">
                Problems
              </th>
              <th scope="col" className="py-2 pl-4 font-medium">
                Share
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {models.map(({ name, count }) => (
              <tr key={name} className="hover:bg-muted/50">
                <th
                  scope="row"
                  className="py-3 pr-2 text-left font-medium wrap-anywhere sm:w-3/4 sm:pr-6"
                >
                  <div className="sm:grid sm:grid-cols-[36%_1fr] sm:items-center sm:gap-4">
                    {name}
                    <span
                      aria-hidden="true"
                      className="hidden h-2 min-w-px rounded-full bg-brand sm:block"
                      style={{ width: `${(100 * count) / models[0].count}%` }}
                    />
                  </div>
                </th>
                <td className="font-mono">{number.format(count)}</td>
                <td className="pl-4 font-mono text-muted-foreground">
                  {formatShare(count, total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
