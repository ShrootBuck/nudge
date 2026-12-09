import type { Prisma } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { PROBLEM_LIST_TAG } from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";

import {
  buildProblemFilters,
  getAvailableProblemTags,
  getListableProblemRoutes,
} from "@/lib/problem-read-cache";
import { normalizeProblemSearch } from "@/lib/problem-search";
import { JsonLd, websiteJsonLd } from "@/lib/structured-data";
import { CatalogSkeleton } from "./catalog-skeleton";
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

type CatalogPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: CatalogPageProps) {
  const params = await searchParams;
  const hasFilters = [
    "q",
    "tags",
    "tag",
    "minRating",
    "maxRating",
    "sort",
  ].some((key) => Boolean(params[key]));
  if (hasFilters) return { robots: { index: false, follow: true } };

  const page = parsePageParam(params.page);
  return { alternates: { canonical: buildPageUrl({}, page) } };
}

// The catalog's boundary lives here rather than in a root loading.tsx, so
// problem and contest pages render without a skeleton in their static HTML.
export default function Home(props: CatalogPageProps) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <Catalog {...props} />
    </Suspense>
  );
}

async function Catalog({ searchParams }: CatalogPageProps) {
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

  async function pickProblem() {
    "use server";
    const pool = await getListableProblemRoutes({
      query,
      tags,
      minRating,
      maxRating,
    });
    return pool[Math.floor(Math.random() * pool.length)] ?? null;
  }

  return (
    <main id="main-content" tabIndex={-1} className="pb-16">
      {safePage === 1 && activeFilterCount === 0 && (
        <JsonLd data={websiteJsonLd} />
      )}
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
            <dl className="grid grid-cols-[5.5rem_3rem] gap-4">
              <Stat
                label={activeFilterCount ? "Matching" : "Problems"}
                value={totalCount.toLocaleString("en-US")}
              />
              <Stat
                label="Verified"
                value={verifiedCount.toLocaleString("en-US")}
              />
            </dl>
            <LuckyButton pickAction={pickProblem} disabled={totalCount === 0} />
          </div>
        </section>

        <Card>
          <CardContent>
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
          </CardContent>
        </Card>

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
          <ProblemPagination
            currentPage={safePage}
            totalPages={totalPages}
            searchParams={params}
          />
        )}
      </div>
    </main>
  );
}

function ProblemPagination({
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
    <Pagination aria-label="Problem list pages" className="mt-8">
      <PaginationContent>
        {currentPage > 1 && (
          <PaginationItem>
            <PaginationPrevious
              href={buildPageUrl(searchParams, currentPage - 1)}
            />
          </PaginationItem>
        )}
        {pages.map((p) => (
          <PaginationItem key={p}>
            {p === "ellipsis-left" || p === "ellipsis-right" ? (
              <PaginationEllipsis />
            ) : (
              <PaginationLink
                href={buildPageUrl(searchParams, p)}
                isActive={p === currentPage}
                aria-label={`Page ${p}`}
                className="tabular-nums"
              >
                {p}
              </PaginationLink>
            )}
          </PaginationItem>
        ))}
        {currentPage < totalPages && (
          <PaginationItem>
            <PaginationNext
              href={buildPageUrl(searchParams, currentPage + 1)}
            />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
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
