import type { Prisma } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import { MAX_RATING, MIN_RATING } from "@/app/rating-constants";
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

export function buildProblemFilters({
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

export async function getListableProblemRoutes(
  filters?: Parameters<typeof buildProblemFilters>[0],
) {
  "use cache";

  cacheLife("days");
  cacheTag(PROBLEM_LIST_TAG);

  return prisma.problem.findMany({
    where: filters ? buildProblemFilters(filters) : listableWhere(),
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
      editorial: { select: { seoDescription: true } },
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
    seoDescription: problem.editorial?.seoDescription ?? null,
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
