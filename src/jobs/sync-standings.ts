import { safeRevalidateTags } from "../lib/cache-revalidate";
import { contestTag, PROBLEM_LIST_TAG, problemTag } from "../lib/cache-tags";
import {
  type CodeforcesProblem,
  fetchCodeforcesContests,
  fetchContestProblems,
} from "../lib/codeforces-api";
import { prisma } from "../lib/prisma";

const DAY = 86400000;

// Standings are authoritative for the exact index within this contest. Only
// mutate Codeforces metadata. All generation and review state is per entry.
export async function saveStandings(
  contestId: number,
  problems: CodeforcesProblem[],
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.problem.findMany({
      where: { contestId },
      select: { index: true, name: true, rating: true, tags: true },
    });
    const changed: string[] = [];
    let created = 0;
    for (const { index, name, rating, tags } of problems) {
      const current = existing.find((p) => p.index === index);
      const data = { name, rating: rating ?? null, tags };
      if (!current) {
        await tx.problem.create({
          data: { contestId, index, ...data },
          select: { id: true },
        });
        created++;
      } else {
        if (
          current.name === name &&
          current.rating === data.rating &&
          JSON.stringify(current.tags) === JSON.stringify(tags)
        )
          continue;
        await tx.problem.update({
          where: { contestId_index: { contestId, index } },
          data,
          select: { id: true },
        });
      }
      changed.push(index);
    }
    await tx.contest.update({
      where: { id: contestId },
      data: { standingsCheckedAt: new Date() },
      select: { id: true },
    });
    return { changed, created };
  });
}

export async function syncStandings() {
  await Bun.sleep(2100);
  const { finished } = await fetchCodeforcesContests();
  if (!finished.size)
    throw new Error("Codeforces returned no finished contests");
  const now = Date.now();
  const contests = await prisma.contest.findMany({
    where: { id: { in: [...finished] } },
    select: { id: true, startTime: true, standingsCheckedAt: true },
    orderBy: { startTime: "desc" },
  });
  // Check simultaneous rounds first, where the global catalog often omits
  // entries. Every contest is scanned regardless of division or title.
  const times = new Map<number, number>();
  for (const c of contests) {
    const t = Number(c.startTime);
    times.set(t, (times.get(t) ?? 0) + 1);
  }
  const priority = (time: Date | null) =>
    Number((times.get(Number(time)) ?? 0) > 1);
  const due = contests
    .filter((c) => {
      const age = now - Number(c.startTime);
      const interval = age < 30 * DAY ? 20 * 3600000 : 180 * DAY;
      return (
        !c.standingsCheckedAt || now - Number(c.standingsCheckedAt) > interval
      );
    })
    .sort((a, b) => priority(b.startTime) - priority(a.startTime));
  const tags = new Set<string>();
  async function flush() {
    if (
      tags.size &&
      (await safeRevalidateTags([PROBLEM_LIST_TAG, ...tags], "expire"))
    )
      tags.clear();
  }
  let checked = 0,
    created = 0,
    failed = 0;
  for (const { id } of due) {
    await Bun.sleep(2100);
    try {
      const problems = await fetchContestProblems(id);
      const result = await saveStandings(id, problems);
      checked++;
      created += result.created;
      if (result.changed.length) tags.add(contestTag(id));
      for (const index of result.changed) tags.add(problemTag(id, index));
    } catch (error) {
      failed++;
      console.error("Standings sync failed", id, String(error).slice(0, 300));
      if (/429|call limit/i.test(String(error))) break;
    }
    if ((checked + failed) % 10 === 0) {
      console.log(
        "Standings progress",
        JSON.stringify({ checked, created, failed, total: due.length }),
      );
      await flush();
    }
  }
  await flush();
  const result = { checked, created, failed, remaining: due.length - checked };
  if (failed || tags.size)
    throw new Error(
      `Incomplete standings sync: ${JSON.stringify(result)}, pending cache tags: ${tags.size}`,
    );
  return result;
}
