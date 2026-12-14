import { safeRevalidateTags } from "../lib/cache-revalidate";
import { contestTag, PROBLEM_LIST_TAG, problemTag } from "../lib/cache-tags";
import { fetchContestProblems } from "../lib/codeforces-api";
import { prisma } from "../lib/prisma";
import { matchProblemAliases, pairedDivisions } from "../lib/problem-aliases";

const RECHECK_AFTER_MS = 90 * 24 * 60 * 60 * 1000;

async function reconcileContest(contestId: number, partnerId: number) {
  const standings = await fetchContestProblems(contestId);
  return prisma.$transaction(async (tx) => {
    const stored = await tx.problem.findMany({
      where: { contestId: { in: [contestId, partnerId] } },
      select: {
        id: true,
        contestId: true,
        index: true,
        name: true,
        rating: true,
      },
    });
    const aliases = matchProblemAliases(
      contestId,
      partnerId,
      stored,
      standings,
    );
    const previous = await tx.problemAlias.findMany({ where: { contestId } });
    if (
      previous.some(
        (p) =>
          !aliases.some(
            (a) => a.index === p.index && a.problemId === p.problemId,
          ),
      )
    ) {
      throw new Error(
        `Standings conflict with existing aliases for contest ${contestId}`,
      );
    }
    const added = aliases.filter(
      (a) => !previous.some((p) => p.index === a.index),
    );
    if (added.length) await tx.problemAlias.createMany({ data: added });
    await tx.contest.update({
      where: { id: contestId },
      data: { aliasesCheckedAt: new Date() },
    });
    return added;
  });
}

// Full, newest-first backfill under the daily job lock. A bad response
// leaves the previous mapping intact and eligible for another attempt.
export async function syncProblemAliases() {
  const contests = await prisma.contest.findMany({
    where: { startTime: { lt: new Date() } },
    select: { id: true, name: true, startTime: true, aliasesCheckedAt: true },
  });
  const catalog = new Set(
    (await prisma.problem.groupBy({ by: ["contestId"] })).map(
      (p) => p.contestId,
    ),
  );
  const due = pairedDivisions(contests.filter((c) => catalog.has(c.id)))
    .filter(
      ({ contest }) =>
        !contest.aliasesCheckedAt ||
        contest.aliasesCheckedAt.getTime() < Date.now() - RECHECK_AFTER_MS,
    )
    .sort(
      (a, b) =>
        (a.contest.aliasesCheckedAt?.getTime() ?? 0) -
          (b.contest.aliasesCheckedAt?.getTime() ?? 0) ||
        b.contest.id - a.contest.id,
    );
  const tags = new Set<string>();
  async function flushTags() {
    if (!tags.size) return;
    if (await safeRevalidateTags([PROBLEM_LIST_TAG, ...tags], "expire"))
      tags.clear();
    else
      console.warn("Cache invalidation failed after syncing problem aliases");
  }
  let checked = 0,
    failed = 0,
    aliases = 0;
  for (const { contest, partnerId } of due) {
    await Bun.sleep(2100);
    try {
      const added = await reconcileContest(contest.id, partnerId);
      checked++;
      aliases += added.length;
      if (added.length) {
        tags.add(contestTag(contest.id));
        for (const { index } of added) tags.add(problemTag(contest.id, index));
      }
      if (checked % 10 === 0) {
        console.log("Alias sync progress", {
          checked,
          failed,
          aliases,
          total: due.length,
        });
        await flushTags();
      }
    } catch (error) {
      failed++;
      console.error(
        `Failed to sync aliases for ${contest.id}`,
        String(error).slice(0, 500),
      );
      if (/429|call limit/i.test(String(error))) break;
    }
  }
  await flushTags();
  const result = { checked, aliases, failed, remaining: due.length - checked };
  if (failed)
    throw new Error(`Incomplete alias sync: ${JSON.stringify(result)}`);
  return result;
}
