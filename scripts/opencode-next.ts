import { createLocalOpenCodeRuntime } from "../src/lib/ai/opencode";
import { toProblemLabel } from "../src/lib/generate-content/execution";
import {
  previewNextGeneration,
  validateGenerationApiConfiguration,
} from "../src/lib/generation-api";
import { siteApiUrl } from "../src/lib/site-api";
import { cfProblemsetUrl } from "../src/lib/utils";
import { attachBatchKeyboard } from "./batch-controls";
import { GenerationBatch, type GenerationJob } from "./generation-batch";
import {
  OPENCODE_NEXT_USAGE,
  parseOpenCodeNextArguments,
} from "./opencode-next-args";

const colors = {
  OK: 32,
  CLAIM: 36,
  GEN: 34,
  WARN: 33,
  FAIL: 31,
  DONE: 32,
  EMPTY: 33,
  CTRL: 36,
  STOP: 33,
  DRY: 36,
  BATCH: 36,
};

function print(tag: keyof typeof colors, message: string) {
  const color =
    process.env.NO_COLOR == null &&
    process.env.FORCE_COLOR !== "0" &&
    (process.stdout.isTTY || process.env.FORCE_COLOR);
  const label = tag.padEnd(5);
  const prefix = color ? `\x1b[1;${colors[tag]}m${label}\x1b[0m` : label;
  const log = ["FAIL", "WARN", "STOP"].includes(tag)
    ? console.error
    : console.log;
  log(`${prefix} ${message}`);
}

function candidateSummary(
  selection: NonNullable<Awaited<ReturnType<typeof previewNextGeneration>>>,
) {
  const { problem, selectionReason } = selection;
  const url = cfProblemsetUrl(problem.contestId, problem.index);
  return `${toProblemLabel(problem)} — ${problem.name} (${selectionReason}, ${problem.generationAttempts} attempt${problem.generationAttempts === 1 ? "" : "s"})\n      ${url}`;
}

function printJob(job: GenerationJob, mode: "full" | "issues" = "full") {
  const { result, label, finishedAt } = job;
  if (!result || !finishedAt) return;
  for (const warning of job.warnings) {
    if (result.outcome !== "failed" || warning !== result.error)
      print("WARN", warning);
  }
  if (result.outcome === "failed") {
    if (job.transcriptPath)
      print("GEN", `${label} transcript: ${job.transcriptPath}`);
    print("FAIL", `${label}: ${result.error}`);
    return;
  }
  if (mode === "issues") return;
  const { contestId, index } = job.claim.problem;
  const tokens =
    result.totalTokens != null
      ? `, ${result.totalTokens.toLocaleString()} tokens`
      : "";
  const seconds = Math.round((finishedAt - job.startedAt) / 1000);
  const url = siteApiUrl(`/problem/${contestId}/${index}`).href;
  print(
    "DONE",
    `${label} with ${result.displayName} (${result.outcome}${tokens}, ${seconds}s).\n      ${url}${job.transcriptUrl ? `\n      ${job.transcriptUrl}` : ""}`,
  );
}

function printSummary(batch: GenerationBatch) {
  if (batch.exhausted) print("EMPTY", "No eligible generation candidates.");
  const { runCount } = batch.settings;
  if (runCount === 1) return;
  const status = batch.signal.aborted
    ? "Interrupted after"
    : batch.gate.stopped
      ? "Stopped after"
      : "Finished";
  const seconds = Math.round(
    ((batch.finishedAt ?? Date.now()) - batch.startedAt) / 1000,
  );
  print(
    batch.failed ? "WARN" : "DONE",
    `${status} ${batch.completed}/${runCount} requested generations (${batch.unsolvable} unsolvable, ${batch.failedAttempts} failed attempt${batch.failedAttempts === 1 ? "" : "s"}, ${batch.unresolved.size} unresolved, ${seconds}s, ${batch.totalTokens.toLocaleString()} reported tokens).`,
  );
}

async function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== "--");
  if (args.includes("--help") || args.includes("-h")) {
    console.log(OPENCODE_NEXT_USAGE);
    return;
  }
  let options: ReturnType<typeof parseOpenCodeNextArguments>;
  try {
    options = parseOpenCodeNextArguments(args);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${message}\n${OPENCODE_NEXT_USAGE}`);
  }
  validateGenerationApiConfiguration();
  const interactive =
    !options.dryRun &&
    !options.plain &&
    process.stdin.isTTY &&
    process.stdout.isTTY &&
    process.env.TERM !== "dumb";
  const controller = new AbortController();
  const { signal } = controller;
  const interrupt = (name: "SIGINT" | "SIGTERM") => {
    if (signal.aborted) return;
    if (!interactive)
      print("STOP", `Received ${name}, interrupting generations…`);
    process.exitCode = name === "SIGINT" ? 130 : 143;
    controller.abort(new Error(`Generation interrupted by ${name}`));
  };
  const onSigint = () => interrupt("SIGINT");
  const onSigterm = () => interrupt("SIGTERM");
  process.on("SIGINT", onSigint);
  process.on("SIGTERM", onSigterm);

  let batch: GenerationBatch | undefined;
  let detachKeyboard: (() => void) | undefined;
  const dashboard = interactive
    ? await (await import("./generation-tui")).openDashboard(
        controller,
        onSigint,
      )
    : undefined;
  try {
    const runtime = await createLocalOpenCodeRuntime();
    try {
      signal.throwIfAborted();
      const details = await runtime.preflight();
      signal.throwIfAborted();
      if (!dashboard)
        print(
          "OK",
          `Preflight passed (OpenCode ${details.version} with ${details.displayName})`,
        );
      if (options.dryRun) {
        const preview = await previewNextGeneration(signal);
        if (preview)
          print("DRY", `Next candidate: ${candidateSummary(preview)}`);
        else print("EMPTY", "No eligible generation candidates.");
        return;
      }

      const settings =
        dashboard && args.length === 0
          ? await dashboard.configure(details)
          : options;
      signal.throwIfAborted();
      const { runCount, parallel } = settings;
      batch = new GenerationBatch(
        settings,
        signal,
        dashboard
          ? undefined
          : {
              claim(job, position) {
                print(
                  "CLAIM",
                  (runCount > 1 ? `[${position}/${runCount}] ` : "") +
                    candidateSummary(job.claim),
                );
              },
              log: {
                info: (message) => print("GEN", message),
                warn: (message) => print("WARN", message),
                error: (message) => print("FAIL", message),
              },
              finish: printJob,
            },
      );
      if (dashboard) {
        dashboard.showBatch(details, batch);
      } else {
        detachKeyboard = attachBatchKeyboard(
          batch.gate,
          (message) => print("CTRL", message),
          onSigint,
        );
        if (parallel > 1)
          print(
            "BATCH",
            `Up to ${Math.min(parallel, runCount)} simultaneous generations on one OpenCode server.`,
          );
      }
      await batch.run(runtime.generate);
    } finally {
      detachKeyboard?.();
      await runtime.close();
    }
  } catch (error) {
    if (!signal.aborted) throw error;
  } finally {
    process.off("SIGINT", onSigint);
    process.off("SIGTERM", onSigterm);
    await dashboard?.close();
    if (batch) {
      if (dashboard) {
        const mode = batch.settings.runCount === 1 ? "full" : "issues";
        for (const job of batch.jobs) printJob(job, mode);
      }
      printSummary(batch);
      if (batch.failed && !signal.aborted) process.exitCode = 1;
    }
    if (dashboard && signal.aborted && process.exitCode)
      print("STOP", signal.reason.message);
  }
}

try {
  await main();
} catch (error) {
  print("FAIL", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
