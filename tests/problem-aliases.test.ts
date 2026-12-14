import { describe, expect, test } from "bun:test";
import { parseContestProblems } from "../src/lib/codeforces-api";
import { problemLabel } from "../src/lib/codeforces-problem";
import {
  matchProblemAliases,
  pairedDivisions,
} from "../src/lib/problem-aliases";
import { matchingAliases, problemSearchWhere } from "../src/lib/problem-search";

const one = {
  id: 2273,
  name: "Codeforces Round 1127 (Div. 1)",
  startTime: new Date(1791743700000),
  aliasesCheckedAt: null,
};
const two = { ...one, id: 2274, name: "Codeforces Round 1127 (Div. 2)" };
const own = {
  id: "own",
  contestId: 2274,
  index: "A",
  name: "The Projections of Paco",
  rating: 800,
};
const shared = {
  id: "shared",
  contestId: 2273,
  index: "A",
  name: "Lavencia Oranges",
  rating: 1300,
};
const a = { ...own, type: "PROGRAMMING" as const, tags: [] };
const c = { ...a, name: shared.name, index: "C", rating: 1300 };

describe("shared Codeforces problems", () => {
  test("pairs both divisions only for an unambiguous simultaneous round", () => {
    expect(pairedDivisions([one, two])).toEqual([
      { contest: one, partnerId: 2274 },
      { contest: two, partnerId: 2273 },
    ]);
    for (const other of [
      { ...two, startTime: null },
      { ...two, startTime: new Date(5) },
      { ...two, name: "Codeforces Round 1128 (Div. 2)" },
      { ...two, name: "Codeforces Round 1127 (Div. 1 + Div. 2)" },
      one,
    ]) {
      expect(pairedDivisions([one, other])).toEqual([]);
    }
    expect(pairedDivisions([one, two, { ...one, id: 4 }])).toEqual([]);
  });
  test("requires complete valid standings for the requested finished contest", () => {
    const response = (problems: unknown[], phase = "FINISHED") => ({
      status: "OK",
      result: { contest: { id: 2274, phase }, problems, rows: [{}] },
    });
    expect(
      parseContestProblems(response([a, c]), 2274).map((p) => p.index),
    ).toEqual(["A", "C"]);
    for (const value of [
      response([]),
      response([a, a]),
      response([a, { ...c, contestId: 2273 }]),
      response([a, { ...c, type: "QUESTION" }]),
      response([a], "CODING"),
      { status: "FAILED" },
    ]) {
      expect(() => parseContestProblems(value, 2274)).toThrow();
    }
    expect(() => parseContestProblems(response([a]), 2273)).toThrow();
  });
  test("maps shared slots, including split indexes, without copying local slots", () => {
    const hard = {
      ...shared,
      id: "hard",
      index: "A2",
      name: "Hard version",
      rating: null,
    };
    expect(matchProblemAliases(2274, 2273, [own, shared], [a, c])).toEqual([
      { contestId: 2274, index: "C", problemId: "shared" },
    ]);
    expect(
      matchProblemAliases(
        2274,
        2273,
        [own, { ...shared, index: "A1" }, hard],
        [a, { ...c, index: "B1" }, { ...c, name: hard.name, index: "B2" }],
      ),
    ).toEqual([
      { contestId: 2274, index: "B1", problemId: "shared" },
      { contestId: 2274, index: "B2", problemId: "hard" },
    ]);
  });
  test("rejects incomplete, ambiguous and conflicting matches", () => {
    for (const stored of [
      [own],
      [own, { ...shared, contestId: 99 }],
      [own, { ...shared, rating: 2000 }],
      [own, shared, { ...shared, id: "other", index: "D" }],
      [own, shared, { ...own, index: "C" }],
    ]) {
      expect(() => matchProblemAliases(2274, 2273, stored, [a, c])).toThrow();
    }
    expect(() => matchProblemAliases(2274, 2273, [own, shared], [c])).toThrow();
    expect(() =>
      matchProblemAliases(
        2274,
        2273,
        [own, shared],
        [a, c, { ...c, index: "D" }],
      ),
    ).toThrow();
  });
  test("preserves the searched label and canonical destination", () => {
    const slot = { contestId: 2274, index: "C" };
    for (const query of [
      "2274C",
      "2274/c",
      "https://codeforces.com/contest/2274/problem/C",
    ]) {
      expect(problemSearchWhere(query)).toEqual({
        OR: [slot, { aliases: { some: slot } }],
      });
      expect(matchingAliases(query)).toMatchObject({ where: slot });
    }
    expect(matchingAliases("2274")).toMatchObject({
      where: { contestId: 2274 },
    });
    expect(matchingAliases("Lavencia Oranges")).toBe(false);
    expect(problemLabel({ ...shared, aliases: [slot] })).toBe("2274C");
    expect(problemLabel(shared)).toBe("2273A");
  });
});
