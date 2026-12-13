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
    "Nudge publishes independent learning resources for Codeforces problems. Cite the Nudge problem page for its hints, editorial, or solution. For the official statement, constraints, and examples, use the Codeforces link on that page.",
    "",
    `Find a problem by its contest ID and uppercase problem index at /problem/{contestId}/{index}, for example [Codeforces 1520C: Not Adjacent Matrix](${url("/problem/1520/C")}). Each page shows its review status. Verified means checked by hand against the available evidence. Unreviewed means the content was generated and is awaiting human review.`,
    "",
    "Published write-ups have #editorial and #solution anchors for section links.",
    "",
    "## Pages",
    "",
    `- [Problems](${url("/")}): the full catalog, newest contests first`,
    `- [Contests](${url("/contests")}): every contest with published problems`,
    `- [Data](${url("/data")}): published problems by model and Codeforces rating`,
    `- [About](${url("/about")}): how hints, editorials, and solutions are made`,
    `- [Sitemap](${url("/sitemap.xml")}): canonical URLs for published editorials and their contest pages`,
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
