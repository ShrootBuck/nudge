import { expect, test } from "bun:test";
import {
  formatShare,
  ratingDistribution,
  summarizeProblems,
} from "../src/lib/problem-data";

function group(
  generatedByDisplayName: string | null,
  generatedByModel: string | null,
  rating: number | null,
  count: number,
  tokens: number | null = null,
  counted = tokens === null ? 0 : count,
) {
  return {
    generatedByDisplayName,
    generatedByModel,
    rating,
    _count: { _all: count, generationTotalTokens: counted },
    _sum: { generationTotalTokens: tokens },
  };
}

test("counts current problems by public model across provider IDs and reasoning levels", () => {
  const { overall, ratings } = summarizeProblems([
    group("GPT-6 Luna (low)", "openai/gpt-6-luna", 1600, 3),
    group("GPT-6 Luna (max)", "gpt-6-luna", 1600, 2),
    group("GPT-6 Astra (low)", "openai/gpt-6-astra", 800, 6),
    group("GPT-6 Luna (low)", null, 800, 4),
  ]);

  expect(overall.total).toBe(15);
  expect(overall.models.map(({ name, count }) => [name, count])).toEqual([
    ["GPT-6 Luna (low)", 7],
    ["GPT-6 Astra (low)", 6],
    ["GPT-6 Luna (max)", 2],
  ]);
  expect(
    ratingDistribution(ratings, "GPT-6 Luna (low)").map((r) => r.count),
  ).toEqual([4, 3]);
  expect(
    ratingDistribution(ratings, "GPT-6 Luna (max)").map((r) => r.count),
  ).toEqual([0, 2]);
});

test("model filters retain empty rating bins and count unrated writeups", () => {
  const { ratings } = summarizeProblems([
    group("A (low)", "provider/a", 800, 2),
    group("A (max)", "provider/a", 800, 3),
    group("B", "provider/b", 800, 8),
    group("B", "provider/b", 1500, 1),
    group("A (low)", null, null, 4),
  ]);
  expect(ratingDistribution(ratings, "A (low)")).toEqual([
    { rating: 800, count: 2 },
    { rating: 1500, count: 0 },
    { rating: null, count: 4 },
  ]);
  expect(ratingDistribution(ratings).map(({ count }) => count)).toEqual([
    13, 1, 4,
  ]);
});

test("keeps unrated and unattributed problems in totals", () => {
  const { overall, ratings } = summarizeProblems([
    group(null, null, null, 2),
    group(" ", "legacy-model", 1500, 3),
  ]);
  expect(overall.models).toEqual([
    {
      tokens: 0,
      countedProblems: 0,
      name: "legacy-model",
      count: 3,
    },
    { tokens: 0, countedProblems: 0, name: "Unknown", count: 2 },
  ]);
  expect(ratings.map((group) => group.rating)).toEqual([1500, null]);
  expect(summarizeProblems([])).toEqual({
    overall: { models: [], total: 0 },
    ratings: [],
  });
});

test("shares distinguish small contributions and unanimous results", () => {
  expect(formatShare(1, 11572)).toBe("<0.1%");
  expect(formatShare(11571, 11572)).toBe(">99.9%");
  expect(formatShare(1, 1)).toBe("100.0%");
  expect(formatShare(3443, 11572)).toBe("29.8%");
});

test("combines recorded tokens by public model and rating without treating missing values as zero", () => {
  const { overall, ratings } = summarizeProblems([
    group("A (low)", null, 800, 4, 120, 3),
    group("A (max)", "a", 800, 1, 30),
    group("A", "a", null, 1, 0),
    group("B", null, 800, 1),
  ]);
  expect(overall.models).toContainEqual({
    name: "A (low)",
    count: 4,
    tokens: 120,
    countedProblems: 3,
  });
  expect(ratings[0].models).toContainEqual({
    name: "A (max)",
    count: 1,
    tokens: 30,
    countedProblems: 1,
  });
  expect(ratings[1].models[0]).toEqual({
    name: "A",
    count: 1,
    tokens: 0,
    countedProblems: 1,
  });
});
