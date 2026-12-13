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
) {
  return {
    generatedByDisplayName,
    generatedByModel,
    rating,
    _count: { _all: count },
  };
}

test("counts current problems by public model across provider IDs and reasoning levels", () => {
  const { overall, ratings } = summarizeProblems([
    group("GPT-6 Luna (low)", "openai/gpt-6-luna", 1600, 3),
    group("GPT-6 Luna (max)", "gpt-6-luna", 1600, 2),
    group("GPT-6 Astra (low)", "openai/gpt-6-astra", 800, 6),
    group("GPT-6 Luna (low)", null, 800, 4),
  ]);

  expect(overall).toEqual({
    total: 15,
    models: [
      { name: "GPT-6 Luna", count: 9 },
      { name: "GPT-6 Astra", count: 6 },
    ],
  });
  expect(ratings).toEqual([
    {
      rating: 800,
      total: 10,
      models: [
        { name: "GPT-6 Astra", count: 6 },
        { name: "GPT-6 Luna", count: 4 },
      ],
    },
    { rating: 1600, total: 5, models: [{ name: "GPT-6 Luna", count: 5 }] },
  ]);
});

test("model filters retain empty rating bins and count unrated writeups", () => {
  const { ratings } = summarizeProblems([
    group("A (low)", "provider/a", 800, 2),
    group("A (max)", "provider/a", 800, 3),
    group("B", "provider/b", 800, 8),
    group("B", "provider/b", 1500, 1),
    group("A", null, null, 4),
  ]);
  expect(ratingDistribution(ratings, "A")).toEqual([
    { rating: 800, count: 5 },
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
    { name: "legacy-model", count: 3 },
    { name: "Unknown", count: 2 },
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
