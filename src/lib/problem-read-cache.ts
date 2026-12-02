import { cacheLife, cacheTag } from "next/cache";
import { PROBLEM_LIST_TAG, problemTag } from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";
import { completedContentWhere, problemWhere } from "@/lib/problem-pipeline-db";
import { problemSearchWhere } from "@/lib/problem-search";
import type { ProblemSocialData } from "@/lib/problem-social";

function listableWhere() {
  return problemWhere({
    AND: [
      completedContentWhere(),
      { reviewStatus: { notIn: ["UNSOLVABLE", "INCORRECT"] } },
    ],
  });
}

export async function getAvailableProblemTags() {
  "use cache";

  cacheLife("days");
  cacheTag(PROBLEM_LIST_TAG);

  const rows = await prisma.$queryRaw<Array<{ tag: string }>>`
    SELECT DISTINCT unnest("tags") AS tag
    FROM "Problem"
    WHERE EXISTS (SELECT 1 FROM "Editorial" WHERE "problemId" = "Problem"."id")
      AND EXISTS (SELECT 1 FROM "Solution" WHERE "problemId" = "Problem"."id")
      AND "reviewStatus" NOT IN ('UNSOLVABLE', 'INCORRECT')
    ORDER BY tag ASC
  `;

  return rows.map((r) => r.tag).filter(Boolean);
}

export async function getRandomProblemPool() {
  "use cache";

  cacheLife("days");
  cacheTag(PROBLEM_LIST_TAG);

  return prisma.problem.findMany({
    where: listableWhere(),
    select: { contestId: true, index: true },
  });
}

export async function getProblemSocialData(
  contestId: number,
  index: string,
): Promise<ProblemSocialData | null> {
  "use cache";

  cacheTag(problemTag(contestId, index));

  const problem = await prisma.problem.findUnique({
    where: {
      contestId_index: { contestId, index },
    },
    select: {
      contestId: true,
      index: true,
      name: true,
      rating: true,
      tags: true,
      runState: true,
      reviewStatus: true,
      _count: { select: { hints: true } },
      editorial: { select: { id: true } },
      solution: { select: { id: true } },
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

  return {
    contestId: problem.contestId,
    index: problem.index,
    name: problem.name,
    rating: problem.rating,
    tags: problem.tags,
    runState: problem.runState,
    reviewStatus: problem.reviewStatus,
    hintCount: problem._count.hints,
    hasEditorial: problem.editorial !== null,
    hasSolution: problem.solution !== null,
  };
}

export async function getCachedProblemSearchResults(query: string) {
  "use cache";

  cacheLife("days");
  cacheTag(PROBLEM_LIST_TAG);

  if (!query || query.length < 1) return [];

  return prisma.problem.findMany({
    where: { AND: [listableWhere(), problemSearchWhere(query)] },
    take: 10,
    orderBy: [
      { reviewStatus: "desc" },
      { contestId: "desc" },
      { index: "asc" },
    ],
    select: {
      id: true,
      contestId: true,
      index: true,
      name: true,
      rating: true,
      tags: true,
    },
  });
}
