import { describe, expect, test } from "bun:test";
import {
  parseContestProblems,
  readContestProblems,
} from "../src/lib/codeforces-api";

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

test("only an exact HTTP 400 missing-contest response is unavailable", async () => {
  const missing = {
    status: "FAILED",
    comment: "contestId: Contest with id 874 not found",
  };
  const read = (body: unknown, status = 400) =>
    readContestProblems(Response.json(body, { status }), 874);
  expect(await read(missing)).toBeNull();
  for (const status of [200, 429, 500]) {
    await expect(read(missing, status)).rejects.toThrow();
  }
  for (const body of [
    { ...missing, status: "OK" },
    { ...missing, comment: missing.comment.replace("874", "875") },
    { ...missing, comment: "Call limit exceeded" },
    null,
  ]) {
    await expect(read(body)).rejects.toThrow();
  }
});
