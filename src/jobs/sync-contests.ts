const logger = console;

import { safeRevalidateTags } from "../lib/cache-revalidate";
import { CONTEST_LIST_TAG, contestTag } from "../lib/cache-tags";
import {
  type CodeforcesContest,
  fetchCodeforcesContests,
} from "../lib/codeforces-api";
import { prisma } from "../lib/prisma";

function sameStartTime(a: Date | null, b: Date | null) {
  return (a?.getTime() ?? null) === (b?.getTime() ?? null);
}

/** Store Codeforces contest names so problem and contest pages can show them. */
export async function syncContests() {
  logger.info("Fetching contests from Codeforces API");
  const { contests, skipped } = await fetchCodeforcesContests();
  logger.info(`Fetched ${contests.length} valid contests from Codeforces`, {
    skipped,
  });

  const existing = new Map(
    (
      await prisma.contest.findMany({
        select: { id: true, name: true, startTime: true },
      })
    ).map((contest) => [contest.id, contest]),
  );

  const created: CodeforcesContest[] = [];
  const changed: CodeforcesContest[] = [];
  for (const contest of contests) {
    const current = existing.get(contest.id);
    if (!current) created.push(contest);
    else if (
      current.name !== contest.name ||
      !sameStartTime(current.startTime, contest.startTime)
    )
      changed.push(contest);
  }

  const touched = new Set<number>();
  try {
    if (created.length > 0) {
      const result = await prisma.contest.createMany({
        data: created,
        skipDuplicates: true,
      });
      for (const contest of created) touched.add(contest.id);
      logger.info(`Created ${result.count} contests`);
    }

    const writeConcurrency = 10;
    for (let offset = 0; offset < changed.length; offset += writeConcurrency) {
      await Promise.all(
        changed
          .slice(offset, offset + writeConcurrency)
          .map(async (contest) => {
            await prisma.contest.update({
              where: { id: contest.id },
              data: { name: contest.name, startTime: contest.startTime },
              select: { id: true },
            });
            touched.add(contest.id);
          }),
      );
    }
  } finally {
    if (touched.size > 0) {
      const cacheUpdated = await safeRevalidateTags(
        [CONTEST_LIST_TAG, ...[...touched].map(contestTag)],
        "max",
      );
      if (!cacheUpdated) {
        logger.warn("Cache invalidation failed after syncing contests");
      }
    }
  }

  return {
    created: created.length,
    updated: changed.length,
    unchanged: contests.length - created.length - changed.length,
    total: contests.length,
    skipped,
  };
}
