import { STRUCTURED_OUTPUT_TOOL } from "../src/lib/ai/request";
import {
  executeProblemGeneration,
  type GenerationLogger,
  type StructuredResponseGenerator,
  toProblemLabel,
} from "../src/lib/generate-content/execution";
import { claimNextGeneration, failGeneration } from "../src/lib/generation-api";
import type {
  GenerationClaim,
  GenerationResult,
} from "../src/lib/generation-contract";
import { BatchGate } from "./batch-controls";

export type BatchSettings = { runCount: number; parallel: number };

type Activity = {
  id: number;
  time: number;
  message: string;
  kind: "stage" | "tool" | "warning";
};

export class GenerationJob {
  private sequence = 0;
  readonly startedAt = Date.now();
  readonly label: string;
  readonly activity: Activity[] = [];
  readonly warnings: string[] = [];
  tools = 0;
  tokens: number | null = null;
  transcriptPath?: string;
  transcriptUrl?: string;
  finishedAt?: number;
  result?: GenerationResult;

  constructor(readonly claim: GenerationClaim) {
    this.label = toProblemLabel(claim.problem);
    this.record("Claimed");
    this.record("Preparing");
  }

  record(message: string, kind: Activity["kind"] = "stage") {
    if (kind === "stage" && this.activity.at(-1)?.message === message) return;
    if (kind === "warning") this.warnings.push(message);
    if (kind === "tool") this.tools++;
    this.activity.push({
      id: this.sequence++,
      time: Date.now(),
      message,
      kind,
    });
    if (this.activity.length > 100) this.activity.shift();
  }

  readonly logger: GenerationLogger = {
    info: (_, data) => {
      if (typeof data?.transcriptPath === "string") {
        this.transcriptPath = data.transcriptPath;
        if (typeof data.totalTokens === "number")
          this.tokens = data.totalTokens;
        this.record("Uploading transcript");
      }
      if (typeof data?.transcriptUrl === "string") {
        this.transcriptUrl = data.transcriptUrl;
        this.record("Saving result");
      }
    },
    warn: (message) => this.record(message, "warning"),
    error: (message) => this.record(message, "warning"),
    progress: (event) => {
      if (event.type === "tokens") this.tokens = event.total;
      else if (event.type === "tool")
        this.record(
          event.name === STRUCTURED_OUTPUT_TOOL ? "Submit result" : event.name,
          "tool",
        );
      else this.record(event.message, event.type);
    },
  };
}

type PlainOutput = {
  claim(job: GenerationJob, position: number): void;
  log: GenerationLogger;
  finish(job: GenerationJob): void;
};

const services = {
  claimNextGeneration,
  executeProblemGeneration,
  failGeneration,
};

export class GenerationBatch {
  readonly gate = new BatchGate();
  readonly jobs: GenerationJob[] = [];
  readonly startedAt = Date.now();
  readonly unresolved = new Map<string, string>();
  active = 0;
  completed = 0;
  unsolvable = 0;
  failedAttempts = 0;
  totalTokens = 0;
  exhausted = false;
  fatal = false;
  finishedAt?: number;

  constructor(
    readonly settings: BatchSettings,
    readonly signal: AbortSignal,
    private readonly output?: PlainOutput,
  ) {}

  get failed() {
    return this.fatal || this.unresolved.size > 0;
  }

  async run(generate: StructuredResponseGenerator, api = services) {
    const { parallel, runCount } = this.settings;
    const running = new Set<Promise<void>>();

    const execute = async (job: GenerationJob) => {
      const { problem, claimId } = job.claim;
      try {
        // An interrupt can arrive while a claim request is already in flight.
        job.result = this.signal.aborted
          ? await api.failGeneration(claimId, this.signal.reason.message)
          : await api.executeProblemGeneration({
              problem,
              claimId,
              generate,
              log: this.output?.log ?? job.logger,
              abortSignal: this.signal,
            });
      } catch (error) {
        // A failed upload can leave a resumable submission. Never re-fail it.
        this.fatal = true;
        this.gate.stop();
        job.result = {
          processed: 0,
          outcome: "failed",
          error: error instanceof Error ? error.message : String(error),
        };
      }
      const result = job.result;
      job.finishedAt = Date.now();
      if (result.outcome === "failed") {
        this.failedAttempts++;
        if (parallel === 1) this.gate.stop();
      } else {
        // A late response must not resolve a newer claim of the same problem.
        if (this.unresolved.get(problem.id) === claimId)
          this.unresolved.delete(problem.id);
        this.completed++;
        if (result.outcome === "unsolvable") this.unsolvable++;
        job.tokens = result.totalTokens;
        this.totalTokens += result.totalTokens ?? 0;
      }
      this.output?.finish(job);
    };

    try {
      for (let position = 1; position <= runCount; position++) {
        if (running.size >= parallel) await Promise.race(running);
        if (!(await this.gate.waitForNext(this.signal, () => !running.size)))
          break;
        // Serialize claims so sessions never contend for the same queue row.
        const claim = await api.claimNextGeneration();
        if (!claim) {
          this.exhausted = true;
          break;
        }
        const job = new GenerationJob(claim);
        this.unresolved.set(claim.problem.id, claim.claimId);
        if (this.output) this.output.claim(job, position);
        else this.jobs.push(job);
        this.active++;
        const task = execute(job).finally(() => {
          this.active--;
          running.delete(task);
          if (!running.size) this.gate.onIdle();
        });
        running.add(task);
      }
    } catch (error) {
      if (!this.signal.aborted) {
        this.fatal = true;
        this.gate.stop();
        throw error;
      }
    } finally {
      // Keep the shared server alive through every save and cleanup, even
      // after a claim error, a graceful stop, or an interrupt.
      await Promise.all(running);
      if (this.gate.quitting) this.gate.stop();
      this.finishedAt = Date.now();
    }
  }
}
