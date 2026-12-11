import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { pipelineStateData, problemUpdateData } from "./problem-pipeline-db";

const AUTOMATIC_GENERATION_MAX_ATTEMPTS = 3;
export const STALE_RUNNING_GENERATION_AGE_MS = 24 * 60 * 60 * 1000;
const CLAIM_TRANSACTION_MAX_WAIT_MS = 15_000;
const CLAIM_TRANSACTION_TIMEOUT_MS = 15_000;

export const automaticGenerationProblemSelect = {
  id: true,
  contestId: true,
  index: true,
  name: true,
  rating: true,
  tags: true,
  generationAttempts: true,
  runState: true,
  generationTranscriptUrl: true,
} as const;

export type AutomaticGenerationProblem = Prisma.ProblemGetPayload<{
  select: typeof automaticGenerationProblemSelect;
}>;

export type AutomaticGenerationSelection = {
  problem: AutomaticGenerationProblem;
  selectionReason: "repair" | "backfill" | "regeneration";
};

const staleRunningGenerationSelect = {
  id: true,
  contestId: true,
  index: true,
  name: true,
  generationAttempts: true,
  generationStartedAt: true,
} as const;

export type StaleRunningGenerationReset = Prisma.ProblemGetPayload<{
  select: typeof staleRunningGenerationSelect;
}>;

export function staleRunningGenerationCutoff(now = new Date()) {
  return new Date(now.getTime() - STALE_RUNNING_GENERATION_AGE_MS);
}

const runnable = {
  runState: { in: ["IDLE", "FAILED"] },
  generationAttempts: { lt: AUTOMATIC_GENERATION_MAX_ATTEMPTS },
} satisfies Prisma.ProblemWhereInput;

const published = { editorial: { isNot: null }, solution: { isNot: null } };
const fifo = [
  { generationQueuedAt: "asc" },
  { updatedAt: "asc" },
  { id: "asc" },
] satisfies Prisma.ProblemOrderByWithRelationInput[];
const priorities = [
  {
    where: { ...published, reviewStatus: "INCORRECT" },
    orderBy: fifo,
    selectionReason: "repair",
  },
  {
    where: {
      editorial: null,
      solution: null,
      reviewStatus: { notIn: ["UNSOLVABLE", "INCORRECT"] },
    },
    orderBy: [{ contestId: "desc" }, { index: "asc" }],
    selectionReason: "backfill",
  },
  {
    where: {
      ...published,
      generationQueuedAt: { not: null },
      reviewStatus: { not: "UNSOLVABLE" },
    },
    orderBy: fifo,
    selectionReason: "regeneration",
  },
] satisfies Array<{
  where: Prisma.ProblemWhereInput;
  orderBy: Prisma.ProblemOrderByWithRelationInput[];
  selectionReason: AutomaticGenerationSelection["selectionReason"];
}>;

export async function resetStaleRunningGenerations(now = new Date()) {
  const cutoff = staleRunningGenerationCutoff(now);
  const staleProblems = await prisma.problem.findMany({
    where: {
      runState: "RUNNING",
      generationStartedAt: { lte: cutoff },
    },
    orderBy: [{ generationStartedAt: "asc" }, { contestId: "desc" }],
    select: staleRunningGenerationSelect,
  });

  const resetProblems: StaleRunningGenerationReset[] = [];

  for (const problem of staleProblems) {
    const updated = await prisma.problem.updateMany({
      where: {
        id: problem.id,
        runState: "RUNNING",
        generationStartedAt: { lte: cutoff },
      },
      data: problemUpdateData({
        ...pipelineStateData("IDLE"),
        ...(problem.generationAttempts > 0
          ? { generationAttempts: { decrement: 1 } }
          : {}),
        generationStartedAt: null,
        generationClaimId: null,
        lastGenerationError:
          "Generation was reset after running for more than 24 hours.",
      }),
    });

    if (updated.count === 1) {
      resetProblems.push(problem);
    }
  }

  return {
    cutoff,
    resetCount: resetProblems.length,
    problems: resetProblems,
  };
}

export async function selectNextAutomaticGenerationProblem(
  client: Prisma.TransactionClient = prisma,
): Promise<AutomaticGenerationSelection | null> {
  for (const { where, orderBy, selectionReason } of priorities) {
    const problem = await client.problem.findFirst({
      where: { ...runnable, ...where },
      orderBy,
      select: automaticGenerationProblemSelect,
    });
    if (problem) return { problem, selectionReason };
  }
  return null;
}

export async function selectAndClaimNextAutomaticGenerationProblem(
  claimId: string,
) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const result = await prisma.$transaction(
      async (tx) => {
        // Serialize retries of this request, including a lost HTTP response.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${claimId}, 0))`;
        const existing = await tx.problem.findUnique({
          where: { generationClaimId: claimId },
          select: {
            ...automaticGenerationProblemSelect,
            editorial: { select: { id: true } },
            reviewStatus: true,
          },
        });
        if (existing) {
          const { editorial, reviewStatus, ...problem } = existing;
          const selectionReason: AutomaticGenerationSelection["selectionReason"] =
            reviewStatus === "INCORRECT"
              ? "repair"
              : editorial
                ? "regeneration"
                : "backfill";
          return {
            status: "claimed" as const,
            selection: { problem, selectionReason },
          };
        }
        const selection = await selectNextAutomaticGenerationProblem(tx);

        if (!selection) {
          return { status: "empty" as const };
        }

        const claimed = await tx.problem.updateMany({
          where: {
            id: selection.problem.id,
            ...runnable,
            OR: priorities.map((tier) => tier.where),
          },
          data: {
            runState: "RUNNING",
            generationAttempts: { increment: 1 },
            generationStartedAt: new Date(),
            generationClaimId: claimId,
            lastGenerationError: null,
          },
        });
        if (!claimed.count) return { status: "retry" as const };
        const problem = await tx.problem.findUniqueOrThrow({
          where: { id: selection.problem.id },
          select: automaticGenerationProblemSelect,
        });
        return {
          status: "claimed" as const,
          selection: { ...selection, problem },
        };
      },
      {
        maxWait: CLAIM_TRANSACTION_MAX_WAIT_MS,
        timeout: CLAIM_TRANSACTION_TIMEOUT_MS,
      },
    );

    if (result.status === "empty") {
      return null;
    }

    if (result.status === "claimed") {
      return result.selection;
    }
  }

  throw new Error(
    "Could not claim the next generation candidate after 10 attempts",
  );
}
