import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function cfProblemUrl(contestId: number, index: string): string {
  return `https://codeforces.com/contest/${contestId}/problem/${index}`;
}

export function cfProblemsetUrl(contestId: number, index: string): string {
  return `https://codeforces.com/problemset/problem/${contestId}/${index}`;
}

type RatingRank = { name: string; range: string; dot: string };

/**
 * Codeforces ranks and their colors, so a rating reads the way it does on
 * Codeforces. Problem ratings use the same scale as user ratings.
 */
const RATING_RANKS: Array<RatingRank & { below: number }> = [
  { below: 1200, name: "Newbie", range: "<1200", dot: "bg-zinc-400" },
  { below: 1400, name: "Pupil", range: "1200–1399", dot: "bg-emerald-500" },
  { below: 1600, name: "Specialist", range: "1400–1599", dot: "bg-cyan-500" },
  { below: 1900, name: "Expert", range: "1600–1899", dot: "bg-blue-500" },
  {
    below: 2100,
    name: "Candidate Master",
    range: "1900–2099",
    dot: "bg-violet-500",
  },
  { below: 2300, name: "Master", range: "2100–2299", dot: "bg-orange-500" },
  {
    below: 2400,
    name: "International Master",
    range: "2300–2399",
    dot: "bg-orange-500",
  },
  { below: 2600, name: "Grandmaster", range: "2400–2599", dot: "bg-red-500" },
  {
    below: 3000,
    name: "International Grandmaster",
    range: "2600–2999",
    dot: "bg-red-500",
  },
  {
    below: Number.POSITIVE_INFINITY,
    name: "Legendary Grandmaster",
    range: "3000+",
    dot: "bg-red-500",
  },
];

export function ratingRank(rating: number | null): RatingRank {
  if (rating === null) {
    return {
      name: "Unrated",
      range: "no Codeforces rating yet",
      dot: "bg-transparent ring-1 ring-muted-foreground/50",
    };
  }
  const rank = RATING_RANKS.find((r) => rating < r.below) ?? RATING_RANKS[0];
  return { name: rank.name, range: rank.range, dot: rank.dot };
}
