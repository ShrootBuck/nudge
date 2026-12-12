import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProblemListEmpty } from "@/app/problem-list";
import { ListPagination, parsePageParam } from "@/components/list-pagination";
import { Card } from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import {
  contestSearchMatcher,
  formatContestDate,
  normalizeContestSearch,
} from "@/lib/contest-search";
import {
  getListableContests,
  type ListableContest,
} from "@/lib/problem-read-cache";
import { contestDisplayName } from "@/lib/problem-social";
import { createPageMetadata } from "@/lib/site-metadata";
import { breadcrumbJsonLd, JsonLd } from "@/lib/structured-data";
import { ContestSearch } from "./contest-search";

const PAGE_SIZE = 50;
const TITLE = "Codeforces Contests";
const DESCRIPTION =
  "Browse Codeforces rounds and open progressive hints, editorials, and solutions for every problem in each contest.";

type ContestsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function parseQuery(value: string | string[] | undefined) {
  return typeof value === "string" ? normalizeContestSearch(value) : "";
}

function contestsHref(query: string, page: number) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/contests?${qs}` : "/contests";
}

export async function generateMetadata({
  searchParams,
}: ContestsPageProps): Promise<Metadata> {
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const metadata = createPageMetadata({
    title: page > 1 ? `${TITLE} - Page ${page}` : TITLE,
    description: DESCRIPTION,
    path: contestsHref("", page),
  });
  // Search results duplicate the paginated list, so only the list is indexed.
  return parseQuery(params.q)
    ? { ...metadata, robots: { index: false, follow: true } }
    : metadata;
}

export default function ContestsPage(props: ContestsPageProps) {
  return (
    <main id="main-content" tabIndex={-1} className="pb-16">
      <JsonLd
        data={breadcrumbJsonLd([{ name: "Contests", path: "/contests" }])}
      />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="text-2xl/[1.2] font-medium tracking-[-0.01em] sm:text-3xl/[1.15]">
          Codeforces contests
        </h1>
        <p className="mt-2 max-w-2xl text-base/7 text-pretty text-muted-foreground">
          Every round with published hints, newest first. Each contest lists its
          problems with hints, an editorial, and a solution.
        </p>

        <Suspense fallback={<ContestListSkeleton />}>
          <ContestList {...props} />
        </Suspense>
      </div>
    </main>
  );
}

async function ContestList({ searchParams }: ContestsPageProps) {
  const params = await searchParams;
  const query = parseQuery(params.q);
  const page = parsePageParam(params.page);

  const allContests = await getListableContests();
  const contests = query
    ? allContests.filter(contestSearchMatcher(query))
    : allContests;

  const totalPages = Math.max(1, Math.ceil(contests.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  if (safePage !== page) redirect(contestsHref(query, safePage));

  const pageContests = contests.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const count = contests.length.toLocaleString("en-US");
  const noun = contests.length === 1 ? "contest" : "contests";

  return (
    <>
      <div className="mt-8">
        <ContestSearch query={query} resultCount={contests.length} />
      </div>

      <section
        id="contest-list"
        aria-label="Contests"
        className="mt-5 scroll-mt-20"
      >
        <p
          aria-live="polite"
          className="mb-3 text-sm text-muted-foreground tabular-nums"
        >
          {query ? `${count} matching ${noun}` : `${count} ${noun}`}
        </p>
        {pageContests.length > 0 ? (
          <ContestRows contests={pageContests} />
        ) : (
          <ProblemListEmpty
            message={
              query ? "No contests match your search" : "No contests yet"
            }
          />
        )}
      </section>

      <ListPagination
        label="Contest list pages"
        currentPage={safePage}
        totalPages={totalPages}
        hrefForPage={(p) => contestsHref(query, p)}
        resultsId="contest-list"
      />
    </>
  );
}

function ContestRows({ contests }: { contests: ListableContest[] }) {
  return (
    <Card className="gap-0 py-0">
      <ItemGroup className="gap-0">
        {contests.map((contest, i) => (
          // biome-ignore lint/a11y/useSemanticElements: ItemGroup is a div with role="list", so its rows use role="listitem".
          <div key={contest.id} role="listitem">
            {i > 0 && <ItemSeparator className="my-0" />}
            <Item
              className="rounded-none px-4 py-3.5 sm:px-5"
              render={<Link href={`/contest/${contest.id}`} />}
            >
              <ItemMedia className="hidden w-16 justify-start self-start font-mono text-xs text-muted-foreground sm:flex">
                {contest.id}
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle className="line-clamp-none text-[15px] font-normal">
                  {contestDisplayName(contest)}
                </ItemTitle>
                <ItemDescription className="text-xs">
                  <span className="font-mono sm:hidden">{contest.id}</span>
                  {contest.startTime && (
                    <>
                      <span className="sm:hidden"> - </span>
                      <time dateTime={contest.startTime.toISOString()}>
                        {formatContestDate(contest.startTime)}
                      </time>
                    </>
                  )}
                </ItemDescription>
              </ItemContent>
              <ItemActions className="self-start font-mono text-xs text-muted-foreground tabular-nums">
                {contest.problemCount}{" "}
                {contest.problemCount === 1 ? "problem" : "problems"}
              </ItemActions>
            </Item>
          </div>
        ))}
      </ItemGroup>
    </Card>
  );
}

function ContestListSkeleton() {
  return (
    <>
      <output className="sr-only">Loading contests...</output>
      <div aria-hidden="true">
        <Skeleton className="mt-8 h-10 w-full rounded-lg" />
        <Skeleton className="mt-5 h-5 w-24" />
        <Skeleton className="mt-3 h-96 w-full rounded-xl" />
      </div>
    </>
  );
}
