import { connection } from "next/server";
import { SITE_URL } from "@/lib/env";
import { getListableContests } from "@/lib/problem-read-cache";
import { contestDisplayName } from "@/lib/problem-social";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site-metadata";

/** A plain-text map of the site for LLM crawlers and agents (llmstxt.org). */
export async function GET() {
  await connection();
  const contests = await getListableContests();
  const url = (path: string) => new URL(path, SITE_URL).href;

  const body = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "Each Codeforces problem has its own page at /problem/{contestId}/{index} (for example /problem/1520/C for Codeforces 1520C) with progressive hints, an editorial, and C++ solution code. Each contest has a page at /contest/{contestId} listing its problems. Search by name or ID at /?q={query}.",
    "",
    "## Pages",
    "",
    `- [Problems](${url("/")}): the full catalog, newest contests first`,
    `- [Contests](${url("/contests")}): every contest with published problems`,
    `- [About](${url("/about")}): how hints, editorials, and solutions are made`,
    `- [Sitemap](${url("/sitemap.xml")}): every problem page`,
    "",
    "## Contests",
    "",
    ...contests.map(
      (contest) =>
        `- [${contestDisplayName(contest)}](${url(`/contest/${contest.id}`)}): ${contest.problemCount} ${contest.problemCount === 1 ? "problem" : "problems"}`,
    ),
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
