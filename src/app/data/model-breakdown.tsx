"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  formatShare,
  ratingDistribution,
  type summarizeProblems,
} from "@/lib/problem-data";
import { cn, ratingRank } from "@/lib/utils";

const number = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});

type Filter =
  | { kind: "rating"; rating: number | null }
  | { kind: "model"; name: string };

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
  const chart = useRef<HTMLElement>(null);
  const [filter, setFilter] = useState<Filter>();
  const selectedRating =
    filter?.kind === "rating"
      ? ratings.find(({ rating }) => rating === filter.rating)
      : undefined;
  const selectedModel =
    filter?.kind === "model"
      ? overall.models.find(({ name }) => name === filter.name)
      : undefined;
  const { total, models } = selectedRating ?? overall;
  const bars = ratingDistribution(ratings, selectedModel?.name);
  const max = Math.max(...bars.map((bar) => bar.count));
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(max / 4)));
  const tick = Math.ceil(max / (4 * unit)) * unit;

  return (
    <>
      <section
        id="ratings-chart"
        ref={chart}
        className="mt-9"
        aria-labelledby="ratings"
      >
        <div className="flex min-h-8 items-center justify-between gap-2">
          <h2 id="ratings" className="text-lg font-medium">
            Problems by rating
          </h2>
          {(selectedRating || selectedModel) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFilter(undefined)}
            >
              Clear filter
            </Button>
          )}
        </div>
        <p aria-live="polite" className="mt-1 text-sm/6 text-muted-foreground">
          {selectedModel
            ? `${number.format(selectedModel.count)} ${selectedModel.count === 1 ? "problem" : "problems"} by ${selectedModel.name}`
            : selectedRating
              ? "All models combined"
              : "Select a bar to filter the model breakdown."}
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
            {bars.map(({ rating, count }, index) => {
              const label = rating ?? "Unrated";
              const summary = ratingSummary(count, rating);
              const active = selectedRating?.rating === rating;
              return (
                <Tooltip key={label}>
                  <TooltipTrigger
                    aria-label={summary}
                    aria-pressed={active}
                    disabled={count === 0}
                    onClick={() =>
                      setFilter(active ? undefined : { kind: "rating", rating })
                    }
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
                        selectedRating && !active ? "opacity-25" : "opacity-85",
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
            {selectedRating ? (
              ratingSummary(total, selectedRating.rating)
            ) : (
              <>
                {models.length} {models.length === 1 ? "variant" : "variants"}
              </>
            )}
          </p>
        </div>
        <p className="mt-1 text-sm/6 text-muted-foreground">
          {selectedModel
            ? "All ratings combined"
            : "Select a model to see its rating distribution."}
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
                <span className="block sm:hidden">Share</span>
              </th>
              <th
                scope="col"
                className="hidden py-2 pl-4 font-medium sm:table-cell"
              >
                Share
              </th>
              <th scope="col" className="py-2 pl-4 font-medium">
                Tokens
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {models.map(({ name, count, tokens, countedProblems }) => {
              const [model, effort] = name.split(/ (?=\([^()]+\)$)/);
              const share = formatShare(count, total);
              return (
                <tr
                  key={name}
                  className={cn(
                    "relative hover:bg-muted/50",
                    selectedModel?.name === name &&
                      "bg-brand/15 hover:bg-brand/20",
                  )}
                >
                  <th
                    scope="row"
                    className="py-3 pr-2 text-left font-medium wrap-anywhere sm:w-[64%] sm:pr-6"
                  >
                    <div className="sm:grid sm:grid-cols-[minmax(14rem,45%)_1fr] sm:items-center sm:gap-4">
                      <button
                        type="button"
                        aria-pressed={selectedModel?.name === name}
                        aria-controls="ratings-chart"
                        className="text-left after:absolute after:inset-0"
                        onClick={(event) => {
                          const active = selectedModel?.name === name;
                          setFilter(
                            active ? undefined : { kind: "model", name },
                          );
                          if (!active && event.detail > 0) {
                            chart.current?.scrollIntoView({ block: "nearest" });
                          }
                        }}
                      >
                        {model}
                        {effort && (
                          <span className="text-muted-foreground">
                            {" "}
                            {effort}
                          </span>
                        )}
                      </button>
                      <span
                        aria-hidden="true"
                        className="hidden h-2 min-w-px rounded-full bg-brand sm:block"
                        style={{ width: `${(100 * count) / models[0].count}%` }}
                      />
                    </div>
                  </th>
                  <td className="font-mono">
                    {number.format(count)}
                    <span className="block text-xs text-muted-foreground sm:hidden">
                      {share}
                    </span>
                  </td>
                  <td className="hidden pl-4 font-mono text-muted-foreground sm:table-cell">
                    {share}
                  </td>
                  <td className="pl-4 font-mono">
                    {countedProblems ? compact.format(tokens) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
