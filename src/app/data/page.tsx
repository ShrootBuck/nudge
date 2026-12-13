import { connection } from "next/server";
import { Suspense } from "react";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { getProblemData } from "@/lib/problem-read-cache";
import { createPageMetadata } from "@/lib/site-metadata";
import { breadcrumbJsonLd, JsonLd } from "@/lib/structured-data";
import { ModelBreakdown } from "./model-breakdown";

export const metadata = createPageMetadata({
  title: "Data",
  description:
    "Explore which AI models wrote Nudge’s published solutions and how they break down by Codeforces problem rating.",
  path: "/data",
});

export default function DataPage() {
  return (
    <main id="main-content" tabIndex={-1} className="pb-16">
      <JsonLd data={breadcrumbJsonLd([{ name: "Data", path: "/data" }])} />
      <div className="mx-auto grid max-w-5xl grid-cols-1 items-center px-4 pt-8 md:grid-cols-[auto_1fr] md:gap-x-16 md:[&>section]:col-span-full sm:px-6 lg:px-8">
        <h1 className="text-2xl/[1.2] font-medium tracking-[-0.01em] sm:text-3xl/[1.15]">
          Data
        </h1>
        <Suspense
          fallback={
            <div className="col-span-full" aria-busy="true">
              <output className="sr-only">Loading problem data…</output>
              <Skeleton className="mt-3 h-6 max-w-md" />
              <Skeleton className="mt-10 h-56" />
              <Skeleton className="mt-10 h-80" />
            </div>
          }
        >
          <ProblemData />
        </Suspense>
      </div>
    </main>
  );
}

async function ProblemData() {
  await connection();
  const { overall, ratings, contests, tokens, countedProblems } =
    await getProblemData();
  if (!overall.total) {
    return (
      <Empty className="col-span-full mt-8 border">
        <EmptyHeader>
          <EmptyTitle>No published problems yet</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <>
      <dl className="mr-5 mt-5 flex justify-between gap-3 sm:gap-10 md:mt-0 md:justify-end lg:gap-14">
        <Stat label="Problems" value={overall.total} />
        <Stat label="Contests" value={contests} />
        {countedProblems > 0 && <Stat label="Tokens" value={tokens} compact />}
      </dl>
      <ModelBreakdown overall={overall} ratings={ratings} />
    </>
  );
}

function Stat({
  label,
  value,
  compact,
}: {
  label: string;
  value: number;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col-reverse gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-xl/none font-medium tracking-tight tabular-nums sm:text-2xl/none">
        {value.toLocaleString(
          "en-US",
          compact
            ? { notation: "compact", maximumFractionDigits: 2 }
            : undefined,
        )}
      </dd>
    </div>
  );
}
