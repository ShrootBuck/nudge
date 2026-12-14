import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContestNavigation } from "@/components/contest-links";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { parseContestId, problemSlot } from "@/lib/codeforces-problem";
import { formatContestDate } from "@/lib/contest-search";
import { getContestNeighborhood } from "@/lib/problem-read-cache";
import { contestDisplayName } from "@/lib/problem-social";
import { createPageMetadata } from "@/lib/site-metadata";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  JsonLd,
  publisherJsonLd,
} from "@/lib/structured-data";
import { ProblemList } from "../../problem-list";

type ContestPageProps = {
  params: Promise<{ contestId: string }>;
};

/** See the problem route: a placeholder that 404s before any query. */
export function generateStaticParams() {
  return [{ contestId: "0" }];
}

const MAX_DESCRIPTION_LENGTH = 160;

function contestDescription(name: string, problemNames: string[]) {
  const lead = `Progressive hints, editorials, and solutions for ${name}`;
  if (problemNames.length === 0) return `${lead}.`;
  let description = `${lead}: ${problemNames[0]}`;
  for (const problemName of problemNames.slice(1)) {
    const next = `${description}, ${problemName}`;
    if (next.length > MAX_DESCRIPTION_LENGTH - 5) return `${description}, ...`;
    description = next;
  }
  return `${description}.`;
}

async function loadContest(params: ContestPageProps["params"]) {
  const contestId = parseContestId((await params).contestId);
  if (contestId === null) notFound();
  const neighborhood = await getContestNeighborhood(contestId);
  // Unknown contests with nothing published don't get a page.
  if (neighborhood.contest.name === null && neighborhood.problems.length === 0)
    notFound();
  return neighborhood;
}

export async function generateMetadata({
  params,
}: ContestPageProps): Promise<Metadata> {
  const { contest, problems } = await loadContest(params);
  const name = contestDisplayName(contest);
  return {
    ...createPageMetadata({
      title: `${name} - Codeforces ${contest.id} Hints, Editorials & Solutions`,
      description: contestDescription(
        name,
        problems.map(
          (problem) => `${problemSlot(problem).index}. ${problem.name}`,
        ),
      ),
      path: `/contest/${contest.id}`,
      absoluteTitle: true,
    }),
    // A contest with nothing published yet is a thin page.
    robots:
      problems.length > 0
        ? { index: true, follow: true }
        : { index: false, follow: true },
  };
}

export default async function ContestPage({ params }: ContestPageProps) {
  const neighborhood = await loadContest(params);
  const { contest, problems, startTime } = neighborhood;
  const name = contestDisplayName(contest);
  const path = `/contest/${contest.id}`;

  return (
    <main id="main-content" tabIndex={-1} className="pb-20">
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: "Contests", path: "/contests" },
            { name, path },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "@id": absoluteUrl(path),
            url: absoluteUrl(path),
            name: `${name}: hints, editorials, and solutions`,
            inLanguage: "en",
            publisher: publisherJsonLd,
            about: {
              "@type": "Event",
              name,
              url: `https://codeforces.com/contest/${contest.id}`,
              startDate: startTime?.toISOString(),
            },
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: problems.length,
              itemListElement: problems.map((problem, position) => ({
                "@type": "ListItem",
                position: position + 1,
                name: `${problemSlot(problem).index}. ${problem.name}`,
                url: absoluteUrl(
                  `/problem/${problem.contestId}/${problem.index}`,
                ),
              })),
            },
          },
        ]}
      />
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
              <BreadcrumbPage className="truncate">{name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-sm text-muted-foreground">
              <span>Codeforces contest {contest.id}</span>
              {startTime && (
                <>
                  <Separator
                    aria-hidden="true"
                    orientation="vertical"
                    className="h-3.5 data-vertical:self-center"
                  />
                  <time dateTime={startTime.toISOString()}>
                    {formatContestDate(startTime)}
                  </time>
                </>
              )}
            </div>
            <h1 className="max-w-3xl text-3xl/[1.15] font-medium tracking-[-0.02em] text-balance">
              {name}
            </h1>
            <p className="mt-3 max-w-2xl text-base/7 text-pretty text-muted-foreground">
              Progressive hints, an editorial, and the full solution for each
              problem in this round. Open a hint only when you're stuck.
            </p>
          </div>
          <Button
            variant="outline"
            nativeButton={false}
            className="self-start sm:self-end"
            render={
              <a
                href={`https://codeforces.com/contest/${contest.id}`}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            Open on Codeforces
            <ArrowUpRight data-icon="inline-end" />
          </Button>
        </header>

        <section aria-labelledby="contest-problem-list" className="mt-10">
          <h2 id="contest-problem-list" className="mb-4 text-lg font-medium">
            Problems
          </h2>
          <ProblemList
            problems={problems}
            emptyMessage="No problems from this contest are ready yet"
          />
        </section>

        <ContestNavigation
          previous={neighborhood.previous}
          next={neighborhood.next}
        />
      </div>
    </main>
  );
}
