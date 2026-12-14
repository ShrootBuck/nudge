import { reportDigest } from "../src/jobs/report-digest";
import { syncContests } from "../src/jobs/sync-contests";
import { syncProblemAliases } from "../src/jobs/sync-problem-aliases";
import { syncProblems } from "../src/jobs/sync-problems";
import { prisma } from "../src/lib/prisma";

// Coolify runs this at 07:00 UTC, midnight in America/Phoenix.
// A database lock prevents overlap across deploys or manual invocations.
try {
  await prisma.$transaction(
    async (transaction) => {
      const [lock] = await transaction.$queryRaw<
        { locked: boolean }[]
      >`SELECT pg_try_advisory_xact_lock(734821049) AS locked`;
      if (!lock.locked) {
        console.log(
          "Daily jobs already running; skipping overlapping invocation",
        );
        return;
      }
      if (process.argv.includes("--check")) {
        console.log(
          "Daily jobs database connection and concurrency lock verified",
        );
        return;
      }
      if (process.argv.includes("--aliases-only")) {
        console.log("sync-problem-aliases", await syncProblemAliases());
        return;
      }
      let failed = false;
      for (const [name, run] of [
        ["sync-problems", syncProblems],
        ["sync-contests", syncContests],
        ["report-digest", reportDigest],
        ["sync-problem-aliases", syncProblemAliases],
      ] as const) {
        try {
          console.log(name, await run());
        } catch (error) {
          failed = true;
          console.error(name, error);
        }
      }
      if (failed) throw new Error("One or more daily jobs failed");
    },
    { timeout: 3 * 60 * 60 * 1000 },
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
