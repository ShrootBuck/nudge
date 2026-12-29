type ProblemGroup = {
  generatedByDisplayName: string | null;
  generatedByModel: string | null;
  rating: number | null;
  _count: { _all: number; generationTotalTokens: number };
  _sum: { generationTotalTokens: number | null };
};

type ModelStats = {
  count: number;
  tokens: number;
  countedProblems: number;
};

function addGroup(
  models: Map<string, ModelStats>,
  name: string,
  group: ProblemGroup,
) {
  const stats = models.get(name) ?? {
    count: 0,
    tokens: 0,
    countedProblems: 0,
  };
  stats.count += group._count._all;
  stats.tokens += group._sum.generationTotalTokens ?? 0;
  stats.countedProblems += group._count.generationTotalTokens;
  models.set(name, stats);
}

export function summarizeProblems(groups: ProblemGroup[]) {
  const totals = new Map<string, ModelStats>();
  const ratings = new Map<number | null, Map<string, ModelStats>>();

  for (const group of groups) {
    // Keep the effort suffix in the label used for grouping and filtering.
    const name =
      group.generatedByDisplayName?.trim() ||
      group.generatedByModel?.trim() ||
      "Unknown";
    const models = ratings.get(group.rating) ?? new Map<string, ModelStats>();
    addGroup(models, name, group);
    ratings.set(group.rating, models);
    addGroup(totals, name, group);
  }

  return {
    overall: breakdown(totals),
    ratings: Array.from(ratings, ([rating, models]) => ({
      rating,
      ...breakdown(models),
    })).sort((a, b) => (a.rating ?? Infinity) - (b.rating ?? Infinity)),
  };
}

function breakdown(counts: Map<string, ModelStats>) {
  const models = Array.from(counts, ([name, stats]) => ({ name, ...stats }));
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
