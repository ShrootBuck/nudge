import type { ReviewStatus, RunState } from "@prisma/client";

const MAX_DESCRIPTION_LENGTH = 160;

import { formatProblemId } from "./codeforces-problem";

export { formatProblemId, parseProblemRouteParams } from "./codeforces-problem";

export type ProblemSocialData = {
  contestId: number;
  contestName: string | null;
  index: string;
  name: string;
  rating: number | null;
  tags: string[];
  runState: RunState;
  reviewStatus: ReviewStatus;
  hintCount: number;
  hasEditorial: boolean;
  seoDescription: string | null;
  contentUpdatedAt: Date | null;
  hasSolution: boolean;
};

export function problemSocialTitle(
  problem: Pick<ProblemSocialData, "contestId" | "index" | "name">,
) {
  return `${formatProblemId(problem.contestId, problem.index)}: ${problem.name}`;
}

/**
 * The search result title. It leads with what people type: the Codeforces
 * problem ID and name, then what the page offers.
 */
export function problemSearchTitle(
  problem: Pick<ProblemSocialData, "contestId" | "index" | "name">,
) {
  return `Codeforces ${problemSocialTitle(problem)} - Hints, Editorial & Solution`;
}

/** A contest's display name, or a stand-in until the daily sync stores it. */
export function contestDisplayName(contest: {
  id: number;
  name: string | null;
}) {
  return contest.name ?? `Codeforces Contest ${contest.id}`;
}

function joinItems(items: string[]) {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

function truncateDescription(value: string) {
  if (value.length <= MAX_DESCRIPTION_LENGTH) return value;

  const candidate = value.slice(0, MAX_DESCRIPTION_LENGTH - 3);
  const lastSpace = candidate.lastIndexOf(" ");
  const cleanCut = lastSpace > 110 ? candidate.slice(0, lastSpace) : candidate;
  return `${cleanCut.trimEnd()}...`;
}

export function problemSocialDescription(problem: ProblemSocialData) {
  if (problem.seoDescription) return problem.seoDescription;

  const problemId = formatProblemId(problem.contestId, problem.index);
  const features: string[] = [];

  if (problem.hintCount > 0) {
    features.push(
      `${problem.hintCount} progressive hint${problem.hintCount === 1 ? "" : "s"}`,
    );
  }
  if (problem.hasEditorial) features.push("a clean editorial");
  if (problem.hasSolution) features.push("a solution");

  const lead = features.length
    ? `Get ${joinItems(features)} for`
    : "View problem details and generation status for";
  const details: string[] = [];

  if (problem.rating !== null) details.push(`Rated ${problem.rating}`);
  if (problem.tags.length > 0)
    details.push(`Topics: ${problem.tags.slice(0, 4).join(", ")}`);

  if (problem.contestName) details.unshift(`From ${problem.contestName}`);

  const nameEnding = /[.!?]$/.test(problem.name) ? "" : ".";
  const description = `${lead} Codeforces ${problemId}: ${problem.name}${nameEnding}${
    details.length ? ` ${details.join("; ")}.` : ""
  }`;

  return truncateDescription(description);
}

export function isProblemIndexable(problem: ProblemSocialData) {
  return (
    problem.hasEditorial &&
    problem.hasSolution &&
    problem.reviewStatus !== "INCORRECT" &&
    problem.reviewStatus !== "UNSOLVABLE"
  );
}
