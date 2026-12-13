import type { Prisma } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import { MAX_RATING, MIN_RATING } from "@/app/rating-constants";
import {
  CONTEST_LIST_TAG,
  contestTag,
  PROBLEM_LIST_TAG,
  problemTag,
} from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";
import { summarizeProblems } from "@/lib/problem-data";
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

export async function getProblemData() {
  "use cache";

  cacheLife("minutes");
  cacheTag(PROBLEM_LIST_TAG);

  const where = listableWhere();
  const [groups, contests] = await Promise.all([
    prisma.problem.groupBy({
      by: ["generatedByDisplayName", "generatedByModel", "rating"],
      where,
      // Publication replaces the count on Problem together with the writeup.
      // Usage history also contains superseded and rejected responses.
      _count: { _all: true, generationTotalTokens: true },
      _sum: { generationTotalTokens: true },
    }),
    prisma.problem.groupBy({ by: ["contestId"], where }),
  ]);
  return {
    ...summarizeProblems(groups),
    contests: contests.length,
    tokens: groups.reduce(
      (sum, group) => sum + (group._sum.generationTotalTokens ?? 0),
      0,
    ),
    countedProblems: groups.reduce(
      (sum, group) => sum + group._count.generationTotalTokens,
      0,
    ),
  };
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

/** Every indexable problem with the time its current content was generated. */
export async function getSitemapProblems() {
  "use cache";

  cacheLife("days");
  cacheTag(PROBLEM_LIST_TAG);

  const problems = await prisma.problem.findMany({
    where: listableWhere(),
    select: {
      contestId: true,
      index: true,
      editorial: { select: { createdAt: true } },
    },
    orderBy: [{ contestId: "desc" }, { index: "asc" }],
  });
  return problems.map((problem) => ({
    contestId: problem.contestId,
    index: problem.index,
    lastModified: problem.editorial?.createdAt ?? null,
  }));
}

export type ContestSummary = { id: number; name: string | null };

export type ContestProblemLink = {
  id: string;
  contestId: number;
  index: string;
  name: string;
  rating: number | null;
  tags: string[];
  reviewStatus: string;
};

export type ContestNeighborhood = {
  contest: ContestSummary;
  startTime: Date | null;
  /** Problems in this contest that have published hints and solutions. */
  problems: ContestProblemLink[];
  previous: ContestSummary | null;
  next: ContestSummary | null;
};

async function contestNames(ids: number[]) {
  const contests = await prisma.contest.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
  return new Map(contests.map((contest) => [contest.id, contest.name]));
}

/** A contest's published problems and the nearest contests with published problems. */
export async function getContestNeighborhood(
  contestId: number,
): Promise<ContestNeighborhood> {
  "use cache";

  cacheLife("days");
  cacheTag(contestTag(contestId));

  const [problems, previous, next, contest] = await Promise.all([
    prisma.problem.findMany({
      where: { AND: [listableWhere(), { contestId }] },
      select: {
        id: true,
        contestId: true,
        index: true,
        name: true,
        rating: true,
        tags: true,
        reviewStatus: true,
      },
    }),
    // Lower IDs are older contests.
    prisma.problem.findFirst({
      where: { AND: [listableWhere(), { contestId: { lt: contestId } }] },
      orderBy: { contestId: "desc" },
      select: { contestId: true },
    }),
    prisma.problem.findFirst({
      where: { AND: [listableWhere(), { contestId: { gt: contestId } }] },
      orderBy: { contestId: "asc" },
      select: { contestId: true },
    }),
    prisma.contest.findUnique({
      where: { id: contestId },
      select: { name: true, startTime: true },
    }),
  ]);

  const neighborIds = [previous?.contestId, next?.contestId].filter(
    (id): id is number => id !== undefined,
  );
  const names = await contestNames(neighborIds);
  const summary = (id: number | undefined): ContestSummary | null =>
    id === undefined ? null : { id, name: names.get(id) ?? null };

  return {
    contest: { id: contestId, name: contest?.name ?? null },
    startTime: contest?.startTime ?? null,
    // Codeforces indexes sort naturally: A, B, C1, C2, ..., 01, 02.
    problems: problems.sort((a, b) =>
      a.index.localeCompare(b.index, "en", { numeric: true }),
    ),
    previous: summary(previous?.contestId),
    next: summary(next?.contestId),
  };
}

/** Contests with at least one published problem, newest first. */
export async function getListableContests() {
  "use cache";

  cacheLife("days");
  cacheTag(PROBLEM_LIST_TAG);
  cacheTag(CONTEST_LIST_TAG);

  const rows = await prisma.problem.groupBy({
    by: ["contestId"],
    where: listableWhere(),
    _count: { _all: true },
    orderBy: { contestId: "desc" },
  });
  const contests = new Map(
    (
      await prisma.contest.findMany({
        where: { id: { in: rows.map((row) => row.contestId) } },
        select: { id: true, name: true, startTime: true },
      })
    ).map((contest) => [contest.id, contest]),
  );
  return rows.map((row) => ({
    id: row.contestId,
    name: contests.get(row.contestId)?.name ?? null,
    startTime: contests.get(row.contestId)?.startTime ?? null,
    problemCount: row._count._all,
  }));
}

export type ListableContest = Awaited<
  ReturnType<typeof getListableContests>
>[number];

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
      editorial: { select: { seoDescription: true, createdAt: true } },
      solution: { select: { id: true } },
    },
  });
  const contest = problem
    ? await prisma.contest.findUnique({
        where: { id: contestId },
        select: { name: true },
      })
    : null;
  cacheTag(contestTag(contestId));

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
    contestName: contest?.name ?? null,
    index: problem.index,
    name: problem.name,
    rating: problem.rating,
    tags: problem.tags,
    runState: problem.runState,
    reviewStatus: problem.reviewStatus,
    hintCount: problem._count.hints,
    hasEditorial: problem.editorial !== null,
    seoDescription: problem.editorial?.seoDescription ?? null,
    contentUpdatedAt: problem.editorial?.createdAt ?? null,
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
