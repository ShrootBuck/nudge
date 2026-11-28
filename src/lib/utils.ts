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

/**
 * Codeforces rank colors, so a rating reads the way it does on Codeforces:
 * newbie, pupil, specialist, expert, candidate master, master, grandmaster.
 */
export function ratingBand(rating: number | null): string {
  if (rating === null) return "bg-transparent ring-1 ring-muted-foreground/50";
  if (rating < 1200) return "bg-zinc-400";
  if (rating < 1400) return "bg-emerald-500";
  if (rating < 1600) return "bg-cyan-500";
  if (rating < 1900) return "bg-blue-500";
  if (rating < 2100) return "bg-violet-500";
  if (rating < 2400) return "bg-orange-500";
  return "bg-red-500";
}
