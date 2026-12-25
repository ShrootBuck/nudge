/** @jsxImportSource @opentui/react */
import { expect, mock, test } from "bun:test";
import { testRender } from "@opentui/react/test-utils";
import { act } from "react";
import { GenerationBatch, GenerationJob } from "../scripts/generation-batch";
import { Monitor } from "../scripts/generation-tui/monitor";
import { Setup } from "../scripts/generation-tui/setup";
import { parseOpenCodeNextArguments } from "../scripts/opencode-next-args";
import type {
  GenerationClaim,
  GenerationResult,
} from "../src/lib/generation-contract";

const header = {
  details: { displayName: "Test model", version: "2.5.1" },
  host: "nudge.example",
};
function claim(index: string): GenerationClaim {
  return {
    claimId: crypto.randomUUID(),
    selectionReason: "backfill",
    problem: {
      id: index,
      contestId: 2123,
      index,
      name: `Problem ${index}`,
      rating: 1700,
      tags: ["graphs", "dp"],
      generationAttempts: 1,
      runState: "RUNNING",
      generationTranscriptUrl: null,
    },
  };
}
const saved = {
  processed: 1,
  outcome: "succeeded",
  totalTokens: 23,
  displayName: "Test model",
} as const;
const unexpected = async (): Promise<never> => {
  throw new Error("Unexpected request");
};

test("plain and automatic batch arguments preserve count and parallel defaults", () => {
  expect(parseOpenCodeNextArguments(["--plain", "--parallel=3"])).toEqual({
    runCount: 3,
    parallel: 3,
    plain: true,
    dryRun: false,
  });
  expect(parseOpenCodeNextArguments(["10", "--parallel", "2"])).toMatchObject({
    runCount: 10,
    parallel: 2,
  });
  expect(() => parseOpenCodeNextArguments(["--dry-run", "2"])).toThrow();
  expect(() => parseOpenCodeNextArguments(["-n", "0"])).toThrow();
});

test("setup handles edits and submit in the same terminal read", async () => {
  const start = mock();
  await using screen = await testRender(
    <Setup
      {...header}
      preview={claim("A")}
      onStart={start}
      onRefresh={mock()}
    />,
    { width: 80, height: 24 },
  );
  await screen.renderOnce();
  expect(screen.captureCharFrame()).toContain("2123A");
  const input = screen.mockInput;
  await act(async () => {
    input.pressKey("0");
    input.pressEnter();
  });
  expect(start).not.toHaveBeenCalled();
  await act(async () => {
    input.pressKey("1");
    input.pressKey("2");
    input.pressTab();
    input.pressArrow("right");
    input.pressEnter();
  });
  expect(start.mock.calls).toEqual([[{ runCount: 12, parallel: 2 }]]);
});

test("empty queue can refresh but cannot claim", async () => {
  const start = mock();
  const refresh = mock();
  await using screen = await testRender(
    <Setup {...header} preview={null} onStart={start} onRefresh={refresh} />,
    { width: 60, height: 18 },
  );
  await screen.renderOnce();
  expect(screen.captureCharFrame()).toContain("No eligible problems");
  await act(async () => {
    screen.mockInput.pressEnter();
    screen.mockInput.pressKey("r");
  });
  expect(start).not.toHaveBeenCalled();
  expect(refresh).toHaveBeenCalledTimes(1);
});

test("monitor follows active work, inspects individual jobs and resizes with a long log", async () => {
  const batch = new GenerationBatch(
    { runCount: 10, parallel: 2 },
    new AbortController().signal,
  );
  const first = new GenerationJob(claim("A"));
  const second = new GenerationJob(claim("B"));
  batch.jobs.push(first, second);
  batch.active = 2;
  for (let i = 0; i < 125; i++) {
    first.logger.progress?.({ type: "tool", name: "shell" });
  }
  first.logger.progress?.({ type: "tokens", total: 55 });
  second.logger.progress?.({ type: "stage", message: "Reasoning" });
  expect(first.activity.length).toBe(100);
  await using screen = await testRender(
    <Monitor {...header} batch={batch} target="https://nudge.example" />,
    { width: 110, height: 30 },
  );
  await screen.renderOnce();
  expect(screen.captureCharFrame()).toContain("2 of 2");
  await act(async () => {
    screen.mockInput.pressArrow("up");
    screen.mockInput.pressKey("p");
    screen.resize(80, 24);
  });
  await screen.renderOnce();
  const frame = screen.captureCharFrame();
  expect(frame).toContain("1 of 2");
  expect(frame).toContain("125 tools · 55 tokens");
  expect(frame).toContain("Claims paused");
  expect(frame).toContain("Ctrl+C abort");
  expect(batch.gate.paused).toBe(true);
  await act(async () => {
    screen.mockInput.pressKey("END");
    screen.mockInput.pressKey("p");
  });
  await screen.renderOnce();
  expect(screen.captureCharFrame()).toContain("2 of 2");
  expect(batch.gate.paused).toBe(false);
});

test("stop drains claimed jobs and pause only gates new claims", async () => {
  const batch = new GenerationBatch(
    { runCount: 5, parallel: 2 },
    new AbortController().signal,
  );
  const saves = Array.from({ length: 3 }, () =>
    Promise.withResolvers<GenerationResult>(),
  );
  const claimed = saves.map(() => Promise.withResolvers<void>());
  const next = mock(async () => claim(String(next.mock.calls.length)));
  let count = 0;
  const work = batch.run(unexpected, {
    claimNextGeneration: next,
    executeProblemGeneration: async () => {
      const slot = count++;
      claimed[slot].resolve();
      return saves[slot].promise;
    },
    failGeneration: unexpected,
  });
  await claimed[1].promise;
  expect(batch.active).toBe(2);
  batch.gate.toggleQuit();
  saves[0].resolve(saved);
  await Bun.sleep(0);
  expect(batch.active).toBe(1);
  expect(next).toHaveBeenCalledTimes(2);
  batch.gate.toggleQuit();
  await claimed[2].promise;
  batch.gate.togglePause();
  batch.gate.toggleQuit();
  batch.gate.toggleQuit();
  expect(batch.gate.paused).toBe(true);
  batch.gate.toggleQuit();
  saves[1].resolve({ ...saved, outcome: "unsolvable" });
  saves[2].resolve(saved);
  await work;
  expect(next).toHaveBeenCalledTimes(3);
  expect(batch).toMatchObject({
    completed: 3,
    active: 0,
    totalTokens: 69,
    unsolvable: 1,
  });
  expect(batch.failed).toBe(false);
});

test("a retry can resolve a failed claim, but a pending upload is never regenerated", async () => {
  const batch = new GenerationBatch(
    { runCount: 4, parallel: 2 },
    new AbortController().signal,
  );
  const next = mock(async () => claim("A"));
  const fail = mock(unexpected);
  let count = 0;
  await batch.run(unexpected, {
    claimNextGeneration: next,
    executeProblemGeneration: async () => {
      if (++count === 1)
        return { processed: 0, outcome: "failed", error: "invalid" };
      return saved;
    },
    failGeneration: fail,
  });
  expect(batch.failedAttempts).toBe(1);
  expect(batch.failed).toBe(false);
  const pending = new GenerationBatch(
    { runCount: 3, parallel: 1 },
    new AbortController().signal,
  );
  await pending.run(unexpected, {
    claimNextGeneration: next,
    executeProblemGeneration: async () => {
      throw new Error("retry with opencode:resume");
    },
    failGeneration: fail,
  });
  expect(pending.failed).toBe(true);
  expect(pending.jobs).toHaveLength(1);
  expect(pending.jobs[0].result).toMatchObject({
    outcome: "failed",
    error: "retry with opencode:resume",
  });
  expect(fail).not.toHaveBeenCalled();
});

test("interrupting a claim in flight releases that exact claim without generating", async () => {
  const controller = new AbortController();
  const batch = new GenerationBatch(
    { runCount: 1, parallel: 1 },
    controller.signal,
  );
  const job = claim("A");
  const fail = mock(async (_id: string, error: string) => ({
    processed: 0 as const,
    outcome: "failed" as const,
    error,
  }));
  const execute = mock(unexpected);
  await batch.run(unexpected, {
    claimNextGeneration: async () => {
      controller.abort(new Error("interrupt"));
      return job;
    },
    executeProblemGeneration: execute,
    failGeneration: fail,
  });
  expect(execute).not.toHaveBeenCalled();
  expect(fail.mock.calls).toEqual([[job.claimId, "interrupt"]]);
  expect(batch.active).toBe(0);
});

test("quitting an idle paused batch exits and a hard stop cannot be canceled", async () => {
  const batch = new GenerationBatch(
    { runCount: 3, parallel: 2 },
    new AbortController().signal,
  );
  batch.gate.togglePause();
  const work = batch.run(unexpected, {
    claimNextGeneration: unexpected,
    executeProblemGeneration: unexpected,
    failGeneration: unexpected,
  });
  batch.gate.toggleQuit();
  await work;
  batch.gate.toggleQuit();
  expect(batch.gate.stopped).toBe(true);
  expect(batch.gate.quitting).toBe(false);
});

test("pending quit offers cancellation while a job saves", async () => {
  const batch = new GenerationBatch(
    { runCount: 4, parallel: 2 },
    new AbortController().signal,
  );
  const job = new GenerationJob(claim("A"));
  job.transcriptUrl = "https://example.org/transcript";
  batch.jobs.push(job);
  batch.active = 1;
  batch.gate.toggleQuit();
  await using screen = await testRender(
    <Monitor {...header} batch={batch} target="https://nudge.example" />,
    { width: 105, height: 22 },
  );
  await screen.renderOnce();
  const frame = screen.captureCharFrame();
  expect(frame).toContain("q cancel quit");
  expect(frame).toContain("Finishing");
});
