import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITE_URL } from "@/lib/env";
import { getListableProblemRoutes } from "@/lib/problem-read-cache";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The production catalog is available at runtime, after migrations.
  await connection();
  const problems = await getListableProblemRoutes();
  return [
    "/",
    "/about",
    "/contact",
    "/request",
    ...problems.map(({ contestId, index }) => `/problem/${contestId}/${index}`),
  ].map((path) => ({ url: new URL(path, SITE_URL).href }));
}
