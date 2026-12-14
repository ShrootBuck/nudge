import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { ProblemContestLinks } from "@/components/contest-links";
import { problemTag } from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";
import { getPreparedProblemContent } from "@/lib/problem-content";
import {
  getAliasTarget,
  getContestNeighborhood,
  getProblemSocialData,
} from "@/lib/problem-read-cache";
import {
  contestDisplayName,
  formatProblemId,
  isProblemIndexable,
  type ProblemSocialData,
  parseProblemRouteParams,
  problemSearchTitle,
  problemSocialDescription,
} from "@/lib/problem-social";
import { createPageMetadata, OG_IMAGE_SIZE } from "@/lib/site-metadata";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  JsonLd,
  publisherJsonLd,
} from "@/lib/structured-data";
import { cfProblemUrl } from "@/lib/utils";
import { ProblemContentBody } from "./problem-content-body";
import type { ProblemView } from "./problem-view-types";

/**
 * The build has no database, so it prerenders one placeholder that 404s
 * before any query. Listing params lets Next store each problem page as a
 * complete static page after its first render, so crawlers get the content
 * inline instead of a loading fallback.
 */
export function generateStaticParams() {
  return [{ contestId: "0", index: "A" }];
}

type ProblemPageProps = {
  params: Promise<{ contestId: string; index: string }>;
};

export async function generateMetadata({
  params,
}: ProblemPageProps): Promise<Metadata> {
  const route = parseProblemRouteParams(await params);
  if (!route) notFound();

  const problem = await getProblemSocialData(route.contestId, route.index);
  if (!problem) notFound();

  const path = `/problem/${problem.contestId}/${problem.index}`;
  const problemId = formatProblemId(problem.contestId, problem.index);
  const title = problemSearchTitle(problem);
  const description = problemSocialDescription(problem);
  const image = {
    url: `${path}/opengraph-image`,
    ...OG_IMAGE_SIZE,
    alt: `${problemId}: ${problem.name} - Codeforces hints and editorial on Nudge`,
    type: "image/png" as const,
  };
  const metadata = createPageMetadata({
    title,
    description,
    path,
    image,
    absoluteTitle: true,
  });

  return {
    ...metadata,
    keywords: [
      `Codeforces ${problemId}`,
      `CF${problemId}`,
      problem.name,
      ...(problem.contestName ? [problem.contestName] : []),
      ...problem.tags,
      "competitive programming",
      "progressive hints",
      "editorial",
      "Codeforces solution",
    ],
    category: "education",
    robots: isProblemIndexable(problem)
      ? { index: true, follow: true }
      : { index: false, follow: false, noarchive: true },
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      tags: problem.tags,
      ...(problem.contentUpdatedAt
        ? { modifiedTime: problem.contentUpdatedAt.toISOString() }
        : {}),
    },
  };
}

async function getProblemContent(contestId: number, index: string) {
  // Cache the public component output. Prepared documents themselves live in
  // Postgres, so a process restart no longer repeats math/code preparation.
  "use cache";

  cacheTag(problemTag(contestId, index));

  const problem = await prisma.problem.findUnique({
    where: {
      contestId_index: { contestId, index },
    },
    include: {
      hints: { orderBy: { order: "asc" } },
      editorial: true,
      solution: true,
    },
  });

  if (!problem) {
    cacheLife("minutes");
    return null;
  }

  if (problem.runState === "SUCCEEDED") {
    cacheLife("days");
  } else {
    cacheLife("seconds");
  }

  const [prepared, neighborhood] = await Promise.all([
    getPreparedProblemContent(problem),
    getContestNeighborhood(problem.contestId),
  ]);
  const contestName = contestDisplayName(neighborhood.contest);
  const view: ProblemView = {
    id: problem.id,
    contestId: problem.contestId,
    contestName,
    summary: problem.editorial?.seoDescription ?? null,
    index: problem.index,
    name: problem.name,
    rating: problem.rating,
    tags: problem.tags,
    reviewStatus: problem.reviewStatus,
    runState: problem.runState,
    modelDisplayName: problem.generatedByDisplayName ?? null,
    transcriptDownloadUrl: problem.generationTranscriptUrl,
    lastGenerationError:
      problem.lastGenerationError && problem.reviewStatus === "UNSOLVABLE"
        ? problem.lastGenerationError
        : problem.lastGenerationError
          ? "The last generation attempt failed. A retry is needed."
          : null,
    // Both the DB query and prepared documents are ordered by hint order.
    hints: prepared.hints.map((hint, position) => ({
      id: problem.hints[position].id,
      order: hint.order,
      title: problem.hints[position].title,
      html: hint.html,
    })),
    editorial:
      problem.editorial && prepared.editorial
        ? {
            id: problem.editorial.id,
            html: prepared.editorial,
          }
        : null,
    solution:
      problem.solution && prepared.solution
        ? {
            id: problem.solution.id,
            html: prepared.solution,
          }
        : null,
  };
  const hasContent = view.editorial !== null && view.solution !== null;
  return (
    <>
      {hasContent && (
        <JsonLd
          data={problemJsonLd(view, {
            contentUpdatedAt: problem.editorial?.createdAt ?? null,
          })}
        />
      )}
      <ProblemContentBody
        key={problem.id}
        problem={view}
        related={
          <ProblemContestLinks
            neighborhood={neighborhood}
            currentIndex={problem.index}
          />
        }
      />
    </>
  );
}

function problemJsonLd(
  problem: ProblemView,
  { contentUpdatedAt }: Pick<ProblemSocialData, "contentUpdatedAt">,
) {
  const problemId = formatProblemId(problem.contestId, problem.index);
  const path = `/problem/${problem.contestId}/${problem.index}`;
  return [
    breadcrumbJsonLd([
      { name: "Contests", path: "/contests" },
      { name: problem.contestName, path: `/contest/${problem.contestId}` },
      { name: `${problemId}: ${problem.name}`, path },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "LearningResource",
      "@id": absoluteUrl(path),
      url: absoluteUrl(path),
      name: `Codeforces ${problemId}: ${problem.name}`,
      headline: `Codeforces ${problemId}: ${problem.name} - Hints, Editorial & Solution`,
      description: problem.summary ?? undefined,
      inLanguage: "en",
      learningResourceType: ["Hint", "Editorial", "Solution code"],
      educationalLevel:
        problem.rating === null
          ? undefined
          : `Codeforces rating ${problem.rating}`,
      keywords: [`Codeforces ${problemId}`, problem.name, ...problem.tags].join(
        ", ",
      ),
      teaches: problem.tags.length ? problem.tags : undefined,
      dateModified: contentUpdatedAt?.toISOString(),
      isAccessibleForFree: true,
      publisher: publisherJsonLd,
      isBasedOn: {
        "@type": "CreativeWork",
        name: `${problemId}. ${problem.name}`,
        url: cfProblemUrl(problem.contestId, problem.index),
        isPartOf: {
          "@type": "Event",
          name: problem.contestName,
          url: `https://codeforces.com/contest/${problem.contestId}`,
        },
      },
    },
  ];
}

export default async function ProblemPage({ params }: ProblemPageProps) {
  const route = parseProblemRouteParams(await params);
  if (!route) notFound();

  const content = await getProblemContent(route.contestId, route.index);

  if (!content) {
    const target = await getAliasTarget(route.contestId, route.index);
    if (target) redirect(`/problem/${target.contestId}/${target.index}`);
    notFound();
  }

  return content;
}
