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
import { matchingAliases, problemSearchWhere } from "@/lib/problem-search";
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
    getListableContests(),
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
  aliases: { contestId: number; index: string }[];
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

async function nearestContestId(id: number, direction: "older" | "newer") {
  const older = direction === "older";
  const contestId = older ? { lt: id } : { gt: id };
  const orderBy = { contestId: older ? "desc" : "asc" } as const;
  const select = { contestId: true };
  const [direct, shared] = await Promise.all([
    prisma.problem.findFirst({
      where: { ...listableWhere(), contestId },
      orderBy,
      select,
    }),
    prisma.problemAlias.findFirst({
      where: { problem: listableWhere(), contestId },
      orderBy,
      select,
    }),
  ]);
  if (!direct || !shared) return direct?.contestId ?? shared?.contestId;
  return (older ? Math.max : Math.min)(direct.contestId, shared.contestId);
}

/** A contest's published problems and the nearest contests with published problems. */
export async function getContestNeighborhood(
  contestId: number,
): Promise<ContestNeighborhood> {
  "use cache";

  cacheLife("days");
  cacheTag(contestTag(contestId));

  const [problems, aliases, previous, next, contest] = await Promise.all([
    prisma.problem.findMany({
      where: {
        ...listableWhere(),
        OR: [{ contestId }, { aliases: { some: { contestId } } }],
      },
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
    prisma.problemAlias.findMany({
      where: { contestId },
      select: {
        problemId: true,
        index: true,
        problem: { select: { contestId: true, index: true } },
      },
    }),
    nearestContestId(contestId, "older"),
    nearestContestId(contestId, "newer"),
    prisma.contest.findUnique({
      where: { id: contestId },
      select: { name: true, startTime: true },
    }),
  ]);

  // Track unpublished targets too, so publishing or reviewing the canonical
  // write-up refreshes both rounds without evicting every other contest.
  const slots = new Map<string, string>();
  for (const { problemId, index, problem } of aliases) {
    slots.set(problemId, index);
    cacheTag(
      contestTag(problem.contestId),
      problemTag(problem.contestId, problem.index),
    );
  }
  const neighborIds = [previous, next].filter(
    (id): id is number => id !== undefined,
  );
  const neighbors = await prisma.contest.findMany({
    where: { id: { in: neighborIds } },
    select: { id: true, name: true },
  });
  const summary = (id: number | undefined) =>
    id === undefined
      ? null
      : (neighbors.find((n) => n.id === id) ?? { id, name: null });
  const localIndex = (p: { id: string; index: string }) =>
    slots.get(p.id) ?? p.index;

  return {
    contest: { id: contestId, name: contest?.name ?? null },
    startTime: contest?.startTime ?? null,
    // Codeforces indexes sort naturally: A, B, C1, C2, ..., 01, 02.
    problems: problems
      .sort((a, b) =>
        localIndex(a).localeCompare(localIndex(b), "en", { numeric: true }),
      )
      .map((p) => ({
        ...p,
        aliases: slots.has(p.id) ? [{ contestId, index: localIndex(p) }] : [],
      })),
    previous: summary(previous),
    next: summary(next),
  };
}

/** Contests with at least one published problem, newest first. */
export async function getListableContests() {
  "use cache";

  cacheLife("days");
  cacheTag(PROBLEM_LIST_TAG);
  cacheTag(CONTEST_LIST_TAG);

  const [direct, shared] = await Promise.all([
    prisma.problem.groupBy({
      by: ["contestId"],
      where: listableWhere(),
      _count: { _all: true },
    }),
    prisma.problemAlias.groupBy({
      by: ["contestId"],
      where: { problem: listableWhere() },
      _count: { _all: true },
    }),
  ]);
  const counts = new Map<number, number>();
  for (const row of [...direct, ...shared]) {
    counts.set(
      row.contestId,
      (counts.get(row.contestId) ?? 0) + row._count._all,
    );
  }
  const ids = [...counts.keys()].sort((a, b) => b - a);
  const contests = new Map(
    (
      await prisma.contest.findMany({
        where: { id: { in: ids } },
        select: { id: true, name: true, startTime: true },
      })
    ).map((contest) => [contest.id, contest]),
  );
  return ids.map((id) => ({
    id,
    name: contests.get(id)?.name ?? null,
    startTime: contests.get(id)?.startTime ?? null,
    problemCount: counts.get(id) ?? 0,
  }));
}

export type ListableContest = Awaited<
  ReturnType<typeof getListableContests>
>[number];

export async function getAliasTarget(contestId: number, index: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(problemTag(contestId, index));
  const alias = await prisma.problemAlias.findUnique({
    where: { contestId_index: { contestId, index } },
    select: { problem: { select: { contestId: true, index: true } } },
  });
  return alias?.problem ?? null;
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
    const target = await getAliasTarget(contestId, index);
    return target ? getProblemSocialData(target.contestId, target.index) : null;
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
      aliases: matchingAliases(query),
      contestId: true,
      index: true,
      name: true,
      rating: true,
      tags: true,
    },
  });
}
