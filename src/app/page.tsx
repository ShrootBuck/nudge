import type { Prisma } from "@prisma/client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PROBLEM_LIST_TAG } from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";
import { completedContentWhere, problemWhere } from "@/lib/problem-pipeline-db";
import { getAvailableProblemTags } from "@/lib/problem-read-cache";
import {
  normalizeProblemSearch,
  problemSearchWhere,
} from "@/lib/problem-search";
import { cn } from "@/lib/utils";
import { LuckyButton } from "./lucky-button";
import { ProblemFilters } from "./problem-filters";
import { ProblemList } from "./problem-list";
import {
  DEFAULT_PROBLEM_SORT,
  isProblemSort,
  type ProblemSort,
} from "./problem-sort";
import { MAX_RATING, MIN_RATING } from "./rating-constants";

const PAGE_SIZE = 10;
const MAX_TAG_FILTERS = 10;
const MAX_TAG_LENGTH = 100;

function listableWhere(): Prisma.ProblemWhereInput {
  return problemWhere({
    AND: [
      completedContentWhere(),
      { reviewStatus: { notIn: ["UNSOLVABLE", "INCORRECT"] } },
    ],
  });
}

function parseTagsParam(value: string | string[] | undefined): string[] {
  if (!value) return [];
  const raw = Array.isArray(value) ? value.join(",") : value;
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim())
        .filter((tag) => tag.length > 0 && tag.length <= MAX_TAG_LENGTH),
    ),
  )
    .sort((a, b) => a.localeCompare(b))
    .slice(0, MAX_TAG_FILTERS);
}

function parsePageParam(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

function parseRatingBound(
  value: string | string[] | undefined,
  fallback: number,
): number {
  if (typeof value !== "string") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_RATING, Math.max(MIN_RATING, Math.round(n)));
}

function parseSortParam(value: string | string[] | undefined): ProblemSort {
  if (typeof value !== "string") return DEFAULT_PROBLEM_SORT;
  return isProblemSort(value) ? value : DEFAULT_PROBLEM_SORT;
}

function problemOrderBy(
  sort: ProblemSort,
): Prisma.ProblemOrderByWithRelationInput[] {
  switch (sort) {
    case "rating-asc":
      return [
        { rating: { sort: "asc", nulls: "last" } },
        { reviewStatus: "desc" },
        { contestId: "desc" },
        { index: "asc" },
      ];
    case "rating-desc":
      return [
        { rating: { sort: "desc", nulls: "last" } },
        { reviewStatus: "desc" },
        { contestId: "desc" },
        { index: "asc" },
      ];
    case "newest-contest":
      return [
        { contestId: "desc" },
        { index: "asc" },
        { reviewStatus: "desc" },
      ];
    case "oldest-contest":
      return [{ contestId: "asc" }, { index: "asc" }, { reviewStatus: "desc" }];
    case "name-az":
      return [
        { name: "asc" },
        { reviewStatus: "desc" },
        { contestId: "desc" },
        { index: "asc" },
      ];
    case "quality":
      return [
        { reviewStatus: "desc" },
        { updatedAt: "desc" },
        { contestId: "desc" },
        { index: "asc" },
      ];
  }
}

function buildPageUrl(
  searchParams: Record<string, string | string[] | undefined>,
  page: number,
) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    if (key === "page" || value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else {
      params.set(key, value);
    }
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

function countActiveFilters({
  query,
  tags,
  minRating,
  maxRating,
}: {
  query: string;
  tags: string[];
  minRating: number;
  maxRating: number;
}) {
  let count = 0;
  if (query) count += 1;
  if (tags.length > 0) count += 1;
  if (minRating !== MIN_RATING || maxRating !== MAX_RATING) count += 1;
  return count;
}

function buildProblemFilters({
  query,
  tags,
  minRating,
  maxRating,
}: {
  query: string;
  tags: string[];
  minRating: number;
  maxRating: number;
}) {
  const where: Prisma.ProblemWhereInput = {
    ...listableWhere(),
    ...problemSearchWhere(query),
  };

  if (minRating !== MIN_RATING || maxRating !== MAX_RATING) {
    where.rating = { gte: minRating, lte: maxRating };
  }

  if (tags.length > 0) {
    where.tags = { hasSome: tags };
  }

  return where;
}

async function getHomePageData({
  page,
  query,
  tags,
  minRating,
  maxRating,
  sort,
}: {
  page: number;
  query: string;
  tags: string[];
  minRating: number;
  maxRating: number;
  sort: ProblemSort;
}) {
  "use cache";

  cacheLife("days");
  cacheTag(PROBLEM_LIST_TAG);

  const where = buildProblemFilters({ query, tags, minRating, maxRating });
  const [totalCount, verifiedCount] = await Promise.all([
    prisma.problem.count({ where }),
    prisma.problem.count({
      where: { AND: [where, { reviewStatus: "VERIFIED" }] },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = totalCount === 0 ? 1 : Math.min(page, totalPages);

  const problems = await prisma.problem.findMany({
    where,
    orderBy: problemOrderBy(sort),
    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      contestId: true,
      index: true,
      name: true,
      rating: true,
      tags: true,
      reviewStatus: true,
    },
  });

  return {
    problems,
    safePage,
    totalCount,
    totalPages,
    verifiedCount,
  };
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  const page = parsePageParam(params.page);
  const query =
    typeof params.q === "string" ? normalizeProblemSearch(params.q) : "";
  const tags = parseTagsParam(params.tags ?? params.tag);
  let minRating = parseRatingBound(params.minRating, MIN_RATING);
  let maxRating = parseRatingBound(params.maxRating, MAX_RATING);
  const sort = parseSortParam(params.sort);
  if (minRating > maxRating) {
    [minRating, maxRating] = [maxRating, minRating];
  }

  const [
    { problems, safePage, totalCount, totalPages, verifiedCount },
    availableTags,
  ] = await Promise.all([
    getHomePageData({ page, query, tags, minRating, maxRating, sort }),
    getAvailableProblemTags(),
  ]);

  if (safePage !== page) {
    redirect(buildPageUrl(params, safePage));
  }

  const activeFilterCount = countActiveFilters({
    query,
    tags,
    minRating,
    maxRating,
  });

  return (
    <main id="main-content" tabIndex={-1} className="pb-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <section className="flex flex-col gap-6 pt-8 pb-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <div className="min-w-0 max-w-2xl">
            <h1 className="text-2xl/[1.2] font-medium tracking-[-0.01em] text-balance sm:text-3xl/[1.15]">
              Get unstuck without skipping to the answer
            </h1>
            <p className="mt-2 text-base/7 text-pretty text-muted-foreground">
              Progressive hints, an editorial, and the full solution for
              Codeforces problems
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-end gap-x-8 gap-y-4">
            <dl className="flex gap-8">
              <Stat
                label={activeFilterCount ? "Matching" : "Problems"}
                value={totalCount.toLocaleString("en-US")}
              />
              <Stat
                label={activeFilterCount ? "Verified matches" : "Verified"}
                value={verifiedCount.toLocaleString("en-US")}
              />
            </dl>
            <LuckyButton />
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-3 sm:p-4">
          <ProblemFilters
            query={query}
            tags={tags}
            minRating={minRating}
            maxRating={maxRating}
            sort={sort}
            availableTags={availableTags}
            totalCount={totalCount}
            maxTagFilters={MAX_TAG_FILTERS}
          />
        </section>

        <section id="problem-list" className="mt-10 scroll-mt-20">
          <div className="mb-4">
            <h2 className="text-lg font-medium">Browse problems</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Each problem opens to its hints, editorial, and solution
            </p>
          </div>

          <ProblemList
            problems={problems}
            emptyMessage={
              activeFilterCount
                ? "No problems match your filters"
                : "No problems are ready yet"
            }
          />
        </section>

        {totalPages > 1 && (
          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            searchParams={params}
          />
        )}
      </div>
    </main>
  );
}

function Pagination({
  currentPage,
  totalPages,
  searchParams,
}: {
  currentPage: number;
  totalPages: number;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const pages: Array<number | "ellipsis-left" | "ellipsis-right"> = [];

  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (currentPage > 3) pages.push("ellipsis-left");
    for (
      let i = Math.max(2, currentPage - 1);
      i <= Math.min(totalPages - 1, currentPage + 1);
      i++
    ) {
      pages.push(i);
    }
    if (currentPage < totalPages - 2) pages.push("ellipsis-right");
    pages.push(totalPages);
  }

  return (
    <nav
      aria-label="Problem list pages"
      className="mt-8 flex flex-wrap items-center justify-center gap-1"
    >
      {currentPage > 1 ? (
        <Link
          href={buildPageUrl(searchParams, currentPage - 1)}
          aria-label="Previous page"
          className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
        </Link>
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground/30"
        >
          <ChevronLeft className="size-4" />
        </span>
      )}

      {pages.map((p) =>
        p === "ellipsis-left" || p === "ellipsis-right" ? (
          <span
            key={p}
            aria-hidden="true"
            className="inline-flex size-9 items-center justify-center text-sm text-muted-foreground/60"
          >
            …
          </span>
        ) : (
          <Link
            key={p}
            href={buildPageUrl(searchParams, p)}
            aria-label={`Page ${p}`}
            aria-current={p === currentPage ? "page" : undefined}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-lg text-sm tabular-nums transition-colors",
              p === currentPage
                ? "border border-border bg-card font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground",
            )}
          >
            {p}
          </Link>
        ),
      )}

      {currentPage < totalPages ? (
        <Link
          href={buildPageUrl(searchParams, currentPage + 1)}
          aria-label="Next page"
          className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
        >
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground/30"
        >
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse">
      <dt className="mt-1 text-xs text-muted-foreground">{label}</dt>
      <dd className="text-2xl/none font-medium tabular-nums">{value}</dd>
    </div>
  );
}
