import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITE_URL } from "@/lib/env";
import {
  getListableContests,
  getSitemapProblems,
} from "@/lib/problem-read-cache";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The production catalog is available at runtime, after migrations.
  await connection();
  const [problems, contests] = await Promise.all([
    getSitemapProblems(),
    getListableContests(),
  ]);
  const url = (path: string) => new URL(path, SITE_URL).href;
  return [
    ...["/", "/contests", "/about", "/contact", "/request"].map((path) => ({
      url: url(path),
    })),
    ...contests.map((contest) => ({ url: url(`/contest/${contest.id}`) })),
    ...problems.map(({ contestId, index, lastModified }) => ({
      url: url(`/problem/${contestId}/${index}`),
      ...(lastModified ? { lastModified } : {}),
    })),
  ];
}
