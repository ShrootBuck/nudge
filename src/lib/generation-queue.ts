import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { pipelineStateData, problemUpdateData } from "./problem-pipeline-db";

export const AUTOMATIC_GENERATION_MAX_ATTEMPTS = 3;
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
  requestedCount: true,
  generationAttempts: true,
  runState: true,
  generationTranscriptUrl: true,
} as const;

export type AutomaticGenerationProblem = Prisma.ProblemGetPayload<{
  select: typeof automaticGenerationProblemSelect;
}>;

export type AutomaticGenerationSelection = {
  problem: AutomaticGenerationProblem;
  selectionReason: "requested" | "backfill";
};

const staleRunningGenerationSelect = {
  id: true,
  contestId: true,
  index: true,
  name: true,
  generationAttempts: true,
  generationStartedAt: true,
  requestedCount: true,
} as const;

export type StaleRunningGenerationReset = Prisma.ProblemGetPayload<{
  select: typeof staleRunningGenerationSelect;
}>;

export function staleRunningGenerationCutoff(now = new Date()) {
  return new Date(now.getTime() - STALE_RUNNING_GENERATION_AGE_MS);
}

export function publicRequestProblemWhere(): Prisma.ProblemWhereInput {
  return {
    generationAttempts: { lt: AUTOMATIC_GENERATION_MAX_ATTEMPTS },
    runState: { in: ["IDLE", "FAILED"] },
    reviewStatus: { notIn: ["UNSOLVABLE", "INCORRECT"] },
  };
}

export function automaticGenerationProblemWhere(): Prisma.ProblemWhereInput {
  return {
    OR: [
      publicRequestProblemWhere(),
      {
        runState: { in: ["IDLE", "FAILED"] },
        generationAttempts: { lt: AUTOMATIC_GENERATION_MAX_ATTEMPTS },
        reviewStatus: "INCORRECT",
        requestedCount: { gt: 0 },
        editorial: { isNot: null },
      },
    ],
  };
}

export function requestedGenerationProblemWhere(): Prisma.ProblemWhereInput {
  return {
    ...automaticGenerationProblemWhere(),
    requestedCount: { gt: 0 },
  };
}

export function requestedGenerationProblemOrderBy(): Prisma.ProblemOrderByWithRelationInput[] {
  return [{ requestedCount: "desc" }, { contestId: "desc" }];
}

export function backfillGenerationProblemOrderBy(): Prisma.ProblemOrderByWithRelationInput[] {
  return [{ contestId: "desc" }];
}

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
  const requestedProblem = await client.problem.findFirst({
    where: requestedGenerationProblemWhere(),
    orderBy: requestedGenerationProblemOrderBy(),
    select: automaticGenerationProblemSelect,
  });

  if (requestedProblem) {
    return {
      problem: requestedProblem,
      selectionReason: "requested",
    };
  }

  const backfillProblem = await client.problem.findFirst({
    where: automaticGenerationProblemWhere(),
    orderBy: backfillGenerationProblemOrderBy(),
    select: automaticGenerationProblemSelect,
  });

  return backfillProblem
    ? {
        problem: backfillProblem,
        selectionReason: "backfill",
      }
    : null;
}

export async function claimProblemForGeneration({
  problemId,
  requireAutomaticEligibility,
  client = prisma,
  claimId,
}: {
  problemId: string;
  requireAutomaticEligibility: boolean;
  client?: Prisma.TransactionClient;
  claimId: string;
}) {
  const updated = await client.problem.updateMany({
    where: requireAutomaticEligibility
      ? { id: problemId, ...automaticGenerationProblemWhere() }
      : { id: problemId },
    data: problemUpdateData({
      ...pipelineStateData("RUNNING"),
      generationAttempts: { increment: 1 },
      generationStartedAt: new Date(),
      generationClaimId: claimId,
      lastGenerationError: null,
    }),
  });

  return updated.count === 1;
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
          select: automaticGenerationProblemSelect,
        });
        if (existing) {
          return {
            status: "claimed" as const,
            selection: {
              problem: existing,
              selectionReason:
                existing.requestedCount > 0
                  ? ("requested" as const)
                  : ("backfill" as const),
            },
          };
        }
        const selection = await selectNextAutomaticGenerationProblem(tx);

        if (!selection) {
          return { status: "empty" as const };
        }

        const claimed = await claimProblemForGeneration({
          problemId: selection.problem.id,
          requireAutomaticEligibility: true,
          client: tx,
          claimId,
        });

        if (!claimed) return { status: "retry" as const };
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
