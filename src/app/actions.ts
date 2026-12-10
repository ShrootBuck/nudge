"use server";

import {
  contestSearchMatcher,
  normalizeContestSearch,
} from "@/lib/contest-search";
import {
  getCachedProblemSearchResults,
  getListableContests,
} from "@/lib/problem-read-cache";
import { normalizeProblemSearch } from "@/lib/problem-search";
import { contestDisplayName } from "@/lib/problem-social";

const MAX_CONTEST_RESULTS = 5;

export async function searchProblems(query: string) {
  if (typeof query !== "string") return [];

  const normalizedQuery = normalizeProblemSearch(query).toLowerCase();
  return getCachedProblemSearchResults(normalizedQuery);
}

export async function searchContests(query: string) {
  if (typeof query !== "string") return [];

  const normalizedQuery = normalizeContestSearch(query);
  if (!normalizedQuery) return [];

  const matches = contestSearchMatcher(normalizedQuery);
  const contests = await getListableContests();
  const results = [];
  for (const contest of contests) {
    if (!matches(contest)) continue;
    results.push({
      id: contest.id,
      name: contestDisplayName(contest),
      problemCount: contest.problemCount,
    });
    if (results.length === MAX_CONTEST_RESULTS) break;
  }
  return results;
}
