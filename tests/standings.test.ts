import { describe, expect, test } from "bun:test";
import { parseContestProblems } from "../src/lib/codeforces-api";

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
  test("requires complete valid standings for the requested finished contest", () => {
    const response = (problems: unknown[], phase = "FINISHED") => ({
      status: "OK",
      result: { contest: { id: 2274, phase }, problems, rows: [{}] },
    });
    expect(
      parseContestProblems(response([a, c]), 2274).map((p) => p.index),
    ).toEqual(["A", "C"]);
    const quiz = { ...c, type: "QUESTION" };
    expect(parseContestProblems(response([quiz]), 2274)).toEqual([]);
    expect(
      parseContestProblems(response([a, quiz]), 2274).map((p) => p.index),
    ).toEqual(["A"]);
    for (const value of [
      response([]),
      response([a, a]),
      response([a, { ...c, contestId: 2273 }]),
      response([a, { ...c, type: "INVALID" }]),
      response([a], "CODING"),
      { status: "FAILED" },
    ]) {
      expect(() => parseContestProblems(value, 2274)).toThrow();
    }
    expect(() => parseContestProblems(response([a]), 2273)).toThrow();
  });
});
