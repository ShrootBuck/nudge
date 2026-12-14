import { mock } from "bun:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Prisma } from "@prisma/client";
import type { GenerationCompletion } from "../../src/lib/generation-contract";
import { readPreparedContent } from "../../src/lib/prepared-content";

// This fixture deliberately exercises real transactions in a disposable DB only.
assert.match(
  new URL(process.env.DATABASE_URL ?? "").pathname,
  /^\/nudge_generation_api_test_/,
);
const root = await mkdtemp(join(tmpdir(), "nudge-api-"));
process.env.TRANSCRIPT_STORAGE_DIR = root;
process.env.CACHE_REVALIDATION_SECRET = "integration-test-secret";
process.env.NEXT_PUBLIC_SITE_URL = "https://nudge.example";
const invalidate = mock(async () => true);
const notify = mock(async () => {});
mock.module("../../src/lib/cache-revalidate", () => ({
  safeRevalidateTags: invalidate,
}));
mock.module("../../src/lib/discord-log", () => ({ discordLog: notify }));
mock.module("../../src/lib/discord", () => ({ sendAdminLog: async () => {} }));
mock.module("next/cache", () => ({
  updateTag: () => {},
  cacheLife: () => {},
  cacheTag: () => {},
}));
process.env.VERIFY_PASSWORD = "test-admin";
const { regenerateProblemContent } = await import(
  "../../src/app/problem/[contestId]/[index]/actions"
);
const { GET, POST } = await import("../../src/app/api/generation/route");
const { prisma } = await import("../../src/lib/prisma");
const {
  getProblemData,
  getContestNeighborhood,
  getCachedProblemSearchResults,
  getListableContests,
  getAliasTarget,
  getSitemapProblems,
} = await import("../../src/lib/problem-read-cache");
const { getPreparedProblemContent } = await import(
  "../../src/lib/problem-content"
);
const { resetStaleRunningGenerations } = await import(
  "../../src/lib/generation-queue"
);
const { storeTranscript } = await import("../../src/lib/transcript-storage");
const {
  claimNextGeneration,
  completeGeneration,
  failGeneration,
  previewNextGeneration,
} = await import("../../src/lib/generation-api");
let droppedReplies = 0;
let dropNextReply = false;
let redirectTo: string | null = null;
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    if (redirectTo) return Response.redirect(redirectTo, 307);
    const response = await (request.method === "GET"
      ? GET(request)
      : POST(request));
    if (dropNextReply && response.ok) {
      dropNextReply = false;
      droppedReplies++;
      return new Response("Simulated lost acknowledgement", { status: 503 });
    }
    return response;
  },
});
process.env.CACHE_REVALIDATION_URL = server.url.href;
const endpoint = new URL("/api/generation", server.url);
const headers = {
  Authorization: "Bearer integration-test-secret",
  "Content-Type": "application/json",
};
const post = (body: unknown) =>
  fetch(endpoint, { method: "POST", headers, body: JSON.stringify(body) });
const content = {
  status: "success",
  seoDescription: "Find the missing value from the given equations.",
  reason: null,
  hints: Array.from({ length: 5 }, (_, index) => ({
    order: index + 1,
    content: `Hint ${index + 1}`,
  })),
  editorial: "A complete editorial.",
  solution: '#include <cstdio>\nint main() { std::puts("42"); }',
};
const storedTranscriptKey = await storeTranscript(Buffer.from('{"test":true}'));
const completion = (claimId: string): GenerationCompletion => ({
  action: "complete",
  claimId,
  transcriptKey: storedTranscriptKey,
  response: {
    outputText: JSON.stringify(content),
    responseId: randomUUID(),
    displayName: "Test model",
    resolvedModel: "test/model",
    finishReason: "stop",
    nativeFinishReason: "stop",
    providerName: "test",
    totalTokens: 321,
  },
});
const createProblem = (contestId: number) =>
  prisma.problem.create({
    data: {
      contestId,
      index: "A",
      name: `Test ${contestId}`,
      tags: [],
    },
  });

try {
  await prisma.problem.deleteMany();
  await prisma.aiGenerationUsage.deleteMany();
  // Preview, claim and replay must agree on the ordering and reason.
  const published = {
    editorial: { create: { content: "Editorial" } },
    solution: { create: { content: "Solution" } },
  };
  const seed = (
    contestId: number,
    data: Partial<Prisma.ProblemCreateInput> = {},
  ) =>
    prisma.problem.create({
      data: {
        contestId,
        index: "A",
        name: "Priority fixture",
        tags: [],
        ...data,
      },
    });
  const reported = await seed(99100, {
    ...published,
    reports: { create: { reason: "Check this" } },
  });
  const backfill = await seed(99005, {
    generationQueuedAt: new Date("2000-01-01"),
  });
  const laterIndex = await seed(99006, { index: "B" });
  const newerContest = await seed(99006);
  await seed(99007, { generationAttempts: 3, runState: "FAILED" });
  await seed(99008, { reviewStatus: "UNSOLVABLE" });
  const marked = await seed(99003, { ...published, runState: "SUCCEEDED" });
  assert.ok((await regenerateProblemContent(marked.id, "test-admin")).success);
  const markedLater = await seed(99004, {
    ...published,
    generationQueuedAt: new Date("2099-01-01"),
  });
  const repair = await seed(99000, {
    ...published,
    runState: "SUCCEEDED",
    generationAttempts: 3,
  });
  await prisma.problem.update({
    where: { id: repair.id },
    data: { reviewStatus: "INCORRECT" },
  });
  for (const [row, reason] of [
    [repair, "repair"],
    [newerContest, "backfill"],
    [laterIndex, "backfill"],
    [backfill, "backfill"],
    [marked, "regeneration"],
    [markedLater, "regeneration"],
  ] as const) {
    const preview = await previewNextGeneration();
    assert.equal(preview?.problem.id, row.id);
    assert.equal(preview?.selectionReason, reason);
    const claim = await claimNextGeneration();
    assert.ok(claim);
    assert.equal(claim.problem.id, row.id);
    assert.equal(claim.selectionReason, reason);
    const replay = await post({ action: "claim", claimId: claim.claimId });
    assert.deepEqual(await replay.json(), claim);
  }
  assert.equal(await previewNextGeneration(), null);
  assert.equal(
    (await prisma.problem.findUniqueOrThrow({ where: { id: reported.id } }))
      .runState,
    "IDLE",
  );
  await prisma.problem.deleteMany();
  const initial = await createProblem(90001);
  await prisma.problem.update({
    where: { id: initial.id },
    data: { generationQueuedAt: new Date() },
  });
  assert.equal((await fetch(endpoint)).status, 401);
  assert.equal(
    (await fetch(endpoint, { method: "POST", body: "{}" })).status,
    401,
  );
  assert.equal(
    (await fetch(endpoint, { headers: { Authorization: "Bearer wrong" } }))
      .status,
    401,
  );
  assert.equal(
    (await post({ action: "claim", claimId: "invalid" })).status,
    400,
  );
  assert.equal((await post({ action: "sql", query: "select *" })).status, 400);
  assert.equal(
    (await fetch(endpoint, { method: "POST", headers, body: "not json" }))
      .status,
    400,
  );
  assert.equal(
    (
      await fetch(endpoint, {
        method: "POST",
        headers,
        body: "x".repeat(4 * 1024 * 1024 + 1),
      })
    ).status,
    413,
  );
  delete process.env.CACHE_REVALIDATION_SECRET;
  assert.equal((await fetch(endpoint, { headers })).status, 401);
  process.env.CACHE_REVALIDATION_SECRET = "integration-test-secret";
  assert.equal((await previewNextGeneration())?.problem.id, initial.id);
  assert.equal(
    (await prisma.problem.findUniqueOrThrow({ where: { id: initial.id } }))
      .generationAttempts,
    0,
  );

  dropNextReply = true;
  const first = await claimNextGeneration();
  assert.ok(first);
  assert.equal(first.problem.id, initial.id);
  assert.equal(first.problem.generationAttempts, 1);
  const claimRetries = await Promise.all(
    Array.from({ length: 3 }, () =>
      post({ action: "claim", claimId: first.claimId }).then((r) => r.json()),
    ),
  );
  assert.ok(claimRetries.every((claim) => claim.problem.id === initial.id));
  assert.equal(
    (await prisma.problem.findUniqueOrThrow({ where: { id: initial.id } }))
      .generationAttempts,
    1,
  );
  assert.equal(await claimNextGeneration(), null);

  const submission = completion(first.claimId);
  submission.transcriptKey = `${"a".repeat(64)}.json`;
  assert.equal((await post(submission)).status, 400);
  assert.equal(await prisma.aiGenerationUsage.count(), 0);
  submission.transcriptKey = storedTranscriptKey;

  // Force a failure late in the transaction, after the content and usage writes.
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "Problem" ADD CONSTRAINT "test_reject_model" CHECK ("generatedByDisplayName" <> 'reject-test')`,
  );
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.equal(
      (
        await post({
          ...submission,
          response: { ...submission.response, displayName: "reject-test" },
        })
      ).status,
      500,
    );
  } finally {
    console.error = originalError;
  }
  assert.equal(await prisma.hint.count(), 0);
  assert.equal(await prisma.aiGenerationUsage.count(), 0);
  assert.equal(
    (await prisma.problem.findUniqueOrThrow({ where: { id: initial.id } }))
      .preparedContent,
    null,
  );
  assert.equal(
    (await prisma.problem.findUniqueOrThrow({ where: { id: initial.id } }))
      .runState,
    "RUNNING",
  );
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "Problem" DROP CONSTRAINT "test_reject_model"`,
  );

  dropNextReply = true;
  const result = await completeGeneration(submission);
  assert.equal(result.outcome, "succeeded");
  assert.equal(droppedReplies, 2);
  assert.equal(
    (await failGeneration(first.claimId, "late cancellation")).outcome,
    "succeeded",
  );
  assert.deepEqual(await completeGeneration(submission), result);
  assert.equal(await prisma.hint.count(), 5);
  assert.equal(await prisma.editorial.count(), 1);
  assert.equal(
    (
      await prisma.editorial.findUniqueOrThrow({
        where: { problemId: initial.id },
      })
    ).seoDescription,
    content.seoDescription,
  );
  assert.equal(await prisma.solution.count(), 1);
  assert.equal(await prisma.aiGenerationUsage.count(), 1);
  const usage = await prisma.aiGenerationUsage.findUniqueOrThrow({
    where: { responseId: submission.response.responseId },
  });
  assert.equal(usage.problemId, initial.id);
  assert.equal(usage.providerName, "test");
  assert.equal(usage.model, "test/model");
  assert.equal(usage.totalTokens, 321);
  assert.ok(usage.createdAt instanceof Date);
  assert.equal(notify.mock.calls.length, 1);
  const saved = await prisma.problem.findUniqueOrThrow({
    where: { id: initial.id },
  });
  assert.equal(
    saved.generationTranscriptUrl,
    `https://nudge.example/api/transcripts/${submission.transcriptKey}`,
  );
  assert.equal(saved.generationQueuedAt, null);
  assert.equal(saved.generatedByDisplayName, "Test model");
  assert.equal(saved.generatedByModel, "test/model");
  assert.equal(saved.generationTotalTokens, 321);
  assert.ok(readPreparedContent(saved.preparedContent, content));

  // Legacy preparation persists once without changing the catalog's sort timestamp.
  await prisma.problem.update({
    where: { id: initial.id },
    data: { preparedContent: Prisma.DbNull },
    select: { id: true },
  });
  const legacy = await prisma.problem.findUniqueOrThrow({
    where: { id: initial.id },
    include: { hints: true, editorial: true, solution: true },
  });
  const restored = await getPreparedProblemContent(legacy);
  const persisted = await prisma.problem.findUniqueOrThrow({
    where: { id: initial.id },
    include: { hints: true, editorial: true, solution: true },
  });
  assert.equal(persisted.updatedAt.getTime(), legacy.updatedAt.getTime());
  assert.deepEqual(persisted.preparedContent, restored);
  assert.deepEqual(await getPreparedProblemContent(persisted), restored);

  // An old reader must not overwrite a newer generation's prepared documents.
  const newerContent = {
    ...content,
    editorial: "A newer editorial with $x^2$.",
  };
  const { prepareProblemContent, preparedContentJson } = await import(
    "../../src/lib/prepared-content"
  );
  const newerPrepared = preparedContentJson(
    await prepareProblemContent(newerContent),
  );
  await prisma.$transaction(async (tx) => {
    await tx.editorial.update({
      where: { problemId: initial.id },
      data: { content: newerContent.editorial },
    });
    await tx.problem.update({
      where: { id: initial.id },
      data: {
        updatedAt: new Date(legacy.updatedAt.getTime() + 1000),
        preparedContent: newerPrepared,
      },
    });
  });
  await getPreparedProblemContent(legacy);
  assert.deepEqual(
    (await prisma.problem.findUniqueOrThrow({ where: { id: initial.id } }))
      .preparedContent,
    newerPrepared,
  );

  const second = await createProblem(90002);
  const secondClaim = await claimNextGeneration();
  assert.ok(secondClaim);
  const invalid = completion(secondClaim.claimId);
  invalid.response.outputText = JSON.stringify({ ...content, hints: [] });
  assert.equal((await completeGeneration(invalid)).outcome, "failed");
  assert.equal(await prisma.hint.count({ where: { problemId: second.id } }), 0);
  assert.equal(
    await prisma.aiGenerationUsage.count({ where: { problemId: second.id } }),
    1,
  );
  const replacement = await claimNextGeneration();
  assert.ok(replacement);
  assert.equal(
    (
      await post({
        action: "fail",
        claimId: secondClaim.claimId,
        reason: "stale worker",
      })
    ).status,
    409,
  );
  assert.equal((await post(invalid)).status, 409);
  await prisma.problem.update({
    where: { id: second.id },
    data: { generationStartedAt: new Date(Date.now() - 25 * 3600_000) },
  });
  assert.equal((await resetStaleRunningGenerations()).resetCount, 1);
  assert.equal((await post(completion(replacement.claimId))).status, 409);
  const thirdClaim = await claimNextGeneration();
  assert.ok(thirdClaim);
  const unsolvable = completion(thirdClaim.claimId);
  unsolvable.response.outputText = JSON.stringify({
    status: "unsolvable",
    reason:
      "Both statement URLs returned 403 and no accessible copy of the required statement was found.",
    hints: null,
    editorial: null,
    solution: null,
  });
  assert.equal((await completeGeneration(unsolvable)).outcome, "unsolvable");
  assert.equal(await claimNextGeneration(), null);
  assert.equal(notify.mock.calls.length, 2);

  // Only the response behind the published writeup contributes to /data.
  // The unsolvable submission above and rejected regenerations have usage too.
  assert.equal((await getProblemData()).tokens, 321);
  assert.ok((await regenerateProblemContent(initial.id, "test-admin")).success);
  const retry = await claimNextGeneration();
  assert.ok(retry);
  assert.equal((await getProblemData()).tokens, 321);
  const rejected = completion(retry.claimId);
  rejected.response.totalTokens = 900;
  rejected.response.outputText = "invalid";
  assert.equal((await completeGeneration(rejected)).outcome, "failed");
  assert.equal((await getProblemData()).tokens, 321);

  const next = await claimNextGeneration();
  assert.ok(next);
  const regenerated = completion(next.claimId);
  regenerated.response.totalTokens = 123;
  assert.equal((await completeGeneration(regenerated)).outcome, "succeeded");
  await completeGeneration(regenerated);
  await seed(99009, published);
  // Shared slots follow their target's publication state. The unsolvable
  // target stays hidden, and neither alias adds a write-up or usage.
  await prisma.problemAlias.createMany({
    data: [
      { contestId: 99009, index: "C", problemId: initial.id },
      { contestId: 99009, index: "D", problemId: second.id },
    ],
  });
  assert.deepEqual(await getAliasTarget(99009, "C"), {
    contestId: 90001,
    index: "A",
  });
  assert.equal(
    (await getCachedProblemSearchResults("99009C"))[0].id,
    initial.id,
  );
  assert.equal((await getCachedProblemSearchResults("99009D")).length, 0);
  assert.equal((await getCachedProblemSearchResults("99009")).length, 2);
  const round = await getContestNeighborhood(99009);
  assert.deepEqual(
    round.problems.map((p) => p.aliases[0]?.index ?? p.index),
    ["A", "C"],
  );
  assert.equal(
    (await getListableContests()).find((c) => c.id === 99009)?.problemCount,
    2,
  );
  assert.equal((await getSitemapProblems()).length, 2);
  const data = await getProblemData();
  assert.equal(data.overall.total, 2);
  assert.equal(data.countedProblems, 1);
  assert.equal(data.tokens, 123);

  await createProblem(90003);
  await createProblem(90004);
  const parallel = await Promise.all([
    claimNextGeneration(),
    claimNextGeneration(),
  ]);
  assert.ok(parallel[0] && parallel[1]);
  assert.notEqual(parallel[0].problem.id, parallel[1].problem.id);
  await Promise.all(
    parallel.map((claim) => {
      assert.ok(claim);
      return failGeneration(claim.claimId, "Cancelled");
    }),
  );

  process.env.CACHE_REVALIDATION_URL = "http://insecure.example";
  await assert.rejects(previewNextGeneration(), /HTTPS/);
  process.env.CACHE_REVALIDATION_URL = server.url.href;
  let redirectedRequests = 0;
  const destination = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      redirectedRequests++;
      return new Response("null");
    },
  });
  redirectTo = destination.url.href;
  try {
    await assert.rejects(previewNextGeneration());
    assert.equal(redirectedRequests, 0);
  } finally {
    destination.stop(true);
  }
  assert.ok(invalidate.mock.calls.length > 0);
} finally {
  server.stop(true);
  await prisma.$disconnect();
  await rm(root, { recursive: true, force: true });
}
console.log("ok");
