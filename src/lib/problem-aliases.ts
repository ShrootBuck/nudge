import type { Contest, Problem } from "@prisma/client";
import type { CodeforcesProblem } from "./codeforces-api";

type Round = Pick<Contest, "id" | "name" | "startTime" | "aliasesCheckedAt">;
type StoredProblem = Pick<
  Problem,
  "id" | "contestId" | "index" | "name" | "rating"
>;

function roundName(name: string) {
  return (
    name.match(/Codeforces Round #?\d+/i)?.[0] ??
    name.replace(/Div\.\s*[12]\b/gi, "Div")
  );
}

export function pairedDivisions(contests: Round[]) {
  const groups = new Map<number, Round[]>();
  for (const contest of contests) {
    const time = contest.startTime?.getTime();
    if (
      !time ||
      /Div\.\s*1\b/i.test(contest.name) === /Div\.\s*2\b/i.test(contest.name)
    )
      continue;
    const group = groups.get(time) ?? [];
    group.push(contest);
    groups.set(time, group);
  }

  const pairs = [];
  for (const group of groups.values()) {
    if (group.length !== 2) continue;
    const [a, b] = group;
    if (roundName(a.name) !== roundName(b.name)) continue;
    if (/Div\.\s*1\b/i.test(a.name) === /Div\.\s*1\b/i.test(b.name)) continue;
    pairs.push(
      { contest: a, partnerId: b.id },
      { contest: b, partnerId: a.id },
    );
  }
  return pairs;
}

// Divisions can overlap in either direction and use different indexes.
// Never guess an offset, merge by title globally, or overwrite a real slot.
export function matchProblemAliases(
  contestId: number,
  partnerId: number,
  stored: StoredProblem[],
  standings: CodeforcesProblem[],
) {
  const own = stored.filter((p) => p.contestId === contestId);
  const partner = stored.filter((p) => p.contestId === partnerId);
  if (
    !own.length ||
    !partner.length ||
    own.some(
      (p) => !standings.some((s) => s.index === p.index && s.name === p.name),
    )
  ) {
    throw new Error(
      `Incomplete or conflicting catalog for contest ${contestId}`,
    );
  }
  const aliases = [];
  const used = new Set<string>();
  for (const slot of standings) {
    if (own.some((p) => p.index === slot.index)) continue;
    const matches = partner.filter((p) => p.name === slot.name);
    const target = matches[0];
    if (
      matches.length !== 1 ||
      used.has(target.id) ||
      (slot.rating !== undefined &&
        target.rating !== null &&
        slot.rating !== target.rating)
    ) {
      throw new Error(
        `No unambiguous shared problem for ${contestId}/${slot.index}`,
      );
    }
    used.add(target.id);
    aliases.push({ contestId, index: slot.index, problemId: target.id });
  }
  return aliases;
}
