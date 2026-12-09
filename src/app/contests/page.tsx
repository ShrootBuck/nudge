import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { getListableContests } from "@/lib/problem-read-cache";
import { contestDisplayName } from "@/lib/problem-social";
import { createPageMetadata } from "@/lib/site-metadata";
import { breadcrumbJsonLd, JsonLd } from "@/lib/structured-data";

export const metadata: Metadata = createPageMetadata({
  title: "Codeforces Contests",
  description:
    "Browse Codeforces rounds and open progressive hints, editorials, and solutions for every problem in each contest.",
  path: "/contests",
});

export default function ContestsPage() {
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

        <Suspense
          fallback={
            <>
              <output className="sr-only">Loading contests...</output>
              <Skeleton className="mt-8 h-96 w-full rounded-xl" />
            </>
          }
        >
          <ContestList />
        </Suspense>
      </div>
    </main>
  );
}

async function ContestList() {
  // The catalog lives in the production database, available only at runtime.
  await connection();
  const contests = await getListableContests();

  return (
    <Card className="mt-8 gap-0 py-0">
      <ItemGroup className="gap-0">
        {contests.map((contest, i) => (
          // biome-ignore lint/a11y/useSemanticElements: ItemGroup is a div with role="list", so its rows use role="listitem".
          <div key={contest.id} role="listitem">
            {i > 0 && <ItemSeparator className="my-0" />}
            <Item
              size="sm"
              className="rounded-none px-4 sm:px-5"
              render={<Link href={`/contest/${contest.id}`} />}
            >
              <ItemContent className="min-w-0">
                <ItemTitle className="line-clamp-none text-[15px] font-normal">
                  {contestDisplayName(contest)}
                </ItemTitle>
              </ItemContent>
              <ItemActions className="font-mono text-xs text-muted-foreground tabular-nums">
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
