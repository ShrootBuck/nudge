import { parseCodeforcesProblem, parseContestId } from "./codeforces-problem";

export const MAX_CONTEST_SEARCH_LENGTH = 100;

export function formatContestDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function normalizeContestSearch(query: string) {
  return query.trim().replace(/\s+/g, " ").slice(0, MAX_CONTEST_SEARCH_LENGTH);
}

/** "Div. 2" and "div 2" should match, so compare lowercase words only. */
function searchableWords(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * The contest a query names outright: a contest URL, or a problem ID or URL
 * (searching "2292C" should find contest 2292).
 */
export function contestIdFromSearch(query: string): number | null {
  const value = normalizeContestSearch(query);
  const problem = parseCodeforcesProblem(value);
  if (problem) return problem.contestId;
  const url = value.match(
    /^(?:https?:\/\/)?(?:www\.|m\d\.)?codeforces\.com\/contest\/(\d+)\/?(?:[?#].*)?$/i,
  );
  return url ? parseContestId(url[1]) : null;
}

/**
 * Builds a matcher for contests: a contest or problem URL matches its contest
 * only, a bare number matches that contest ID or the number in a name
 * ("Round 1070"), and words must all appear in the name.
 */
export function contestSearchMatcher(query: string) {
  const value = normalizeContestSearch(query);
  if (!value) return () => true;

  const words = searchableWords(value).split(" ").filter(Boolean);
  const number = /^\d+$/.test(value) ? parseContestId(value) : null;
  const named = number === null ? contestIdFromSearch(value) : null;

  return (contest: { id: number; name: string | null }) => {
    if (named !== null) return contest.id === named;
    if (number !== null && contest.id === number) return true;
    if (!contest.name) return false;
    const name = ` ${searchableWords(contest.name)} `;
    if (number !== null) return name.includes(` ${value} `);
    // Words match from their start ("edu" finds "Educational"); numbers
    // match whole, so "div 1" doesn't find "Round 1070".
    return (
      words.length > 0 &&
      words.every((word) =>
        name.includes(/^\d+$/.test(word) ? ` ${word} ` : ` ${word}`),
      )
    );
  };
}
