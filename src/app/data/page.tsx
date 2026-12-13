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
      <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 lg:px-8">
        <h1 className="text-2xl/[1.2] font-medium tracking-[-0.01em] sm:text-3xl/[1.15]">
          Nudge data
        </h1>
        <Suspense
          fallback={
            <div aria-busy="true">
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
  const { overall, ratings, contests } = await getProblemData();
  if (!overall.total) {
    return (
      <Empty className="mt-8 border">
        <EmptyHeader>
          <EmptyTitle>No published problems yet</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <>
      <p className="mt-2 text-base/7 text-pretty text-muted-foreground">
        <strong className="font-medium text-foreground">
          {overall.total.toLocaleString("en-US")}
        </strong>{" "}
        published {overall.total === 1 ? "problem" : "problems"} across{" "}
        <strong className="font-medium text-foreground">
          {contests.toLocaleString("en-US")}
        </strong>{" "}
        Codeforces {contests === 1 ? "contest" : "contests"}.
      </p>
      <ModelBreakdown overall={overall} ratings={ratings} />
    </>
  );
}
