type ProblemGroup = {
  generatedByDisplayName: string | null;
  generatedByModel: string | null;
  rating: number | null;
  _count: { _all: number };
};

export function summarizeProblems(groups: ProblemGroup[]) {
  const totals = new Map<string, number>();
  const ratings = new Map<number | null, Map<string, number>>();

  for (const group of groups) {
    // Generation appends the reasoning setting in parentheses. The same model
    // can have several settings, provider IDs, or no ID on older writeups.
    const name =
      group.generatedByDisplayName?.trim().replace(/ \([^()]+\)$/, "") ||
      group.generatedByModel?.trim() ||
      "Unknown";
    const count = group._count._all;
    const models = ratings.get(group.rating) ?? new Map<string, number>();
    models.set(name, (models.get(name) ?? 0) + count);
    ratings.set(group.rating, models);
    totals.set(name, (totals.get(name) ?? 0) + count);
  }

  return {
    overall: breakdown(totals),
    ratings: Array.from(ratings, ([rating, models]) => ({
      rating,
      ...breakdown(models),
    })).sort((a, b) => (a.rating ?? Infinity) - (b.rating ?? Infinity)),
  };
}

function breakdown(counts: Map<string, number>) {
  const models = Array.from(counts, ([name, count]) => ({ name, count }));
  models.sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, "en"),
  );
  return { models, total: models.reduce((sum, model) => sum + model.count, 0) };
}

export function ratingDistribution(
  ratings: ReturnType<typeof summarizeProblems>["ratings"],
  model?: string,
) {
  return ratings.map(({ rating, total, models }) => ({
    rating,
    count:
      model === undefined
        ? total
        : (models.find(({ name }) => name === model)?.count ?? 0),
  }));
}

export function formatShare(count: number, total: number) {
  const percent = (count / total) * 100;
  if (percent < 0.1) return "<0.1%";
  if (count < total && percent >= 99.95) return ">99.9%";
  return `${percent.toFixed(1)}%`;
}
