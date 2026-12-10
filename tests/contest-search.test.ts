import { describe, expect, test } from "bun:test";
import {
  contestIdFromSearch,
  contestSearchMatcher,
} from "../src/lib/contest-search";

const contests = [
  { id: 2292, name: "Codeforces Round 1070 (Div. 2)" },
  { id: 2291, name: "Educational Codeforces Round 185 (Rated for Div. 2)" },
  { id: 2290, name: "Codeforces Round 1069 (Div. 1)" },
  { id: 1070, name: "2018-2019 ICPC, NEERC, Southern Subregional Contest" },
  { id: 2280, name: null },
];

function search(query: string) {
  return contests.filter(contestSearchMatcher(query)).map((c) => c.id);
}

describe("contest search", () => {
  test("an empty query matches every contest", () => {
    expect(search("  ")).toEqual(contests.map((c) => c.id));
  });

  test("a number matches the contest ID or that number in a name", () => {
    expect(search("2292")).toEqual([2292]);
    expect(search("1070")).toEqual([2292, 1070]);
    expect(search("2280")).toEqual([2280]);
  });

  test("words match names regardless of case and punctuation", () => {
    expect(search("div 2")).toEqual([2292, 2291]);
    expect(search("educational")).toEqual([2291]);
    expect(search("edu round")).toEqual([2291]);
    expect(search("DIV. 1")).toEqual([2290]);
  });

  test("contest and problem URLs and IDs match only their contest", () => {
    expect(contestIdFromSearch("https://codeforces.com/contest/2292")).toBe(
      2292,
    );
    expect(search("codeforces.com/contest/2291/")).toEqual([2291]);
    expect(search("2290C")).toEqual([2290]);
    expect(search("https://codeforces.com/contest/2292/problem/A")).toEqual([
      2292,
    ]);
    expect(search("https://codeforces.com/contest/9")).toEqual([]);
  });
});
