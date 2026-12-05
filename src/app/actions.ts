"use server";

import { getCachedProblemSearchResults } from "@/lib/problem-read-cache";
import { normalizeProblemSearch } from "@/lib/problem-search";

export async function searchProblems(query: string) {
  if (typeof query !== "string") return [];

  const normalizedQuery = normalizeProblemSearch(query).toLowerCase();
  return getCachedProblemSearchResults(normalizedQuery);
}
