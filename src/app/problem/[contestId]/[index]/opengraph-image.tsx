import { cacheLife, cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import { OgFrame, renderOgImage } from "@/components/og-image";
import { landscapeColors } from "@/components/og-landscape";
import { problemTag } from "@/lib/cache-tags";
import { getProblemSocialData } from "@/lib/problem-read-cache";
import { formatProblemId, parseProblemRouteParams } from "@/lib/problem-social";
import { OG_IMAGE_SIZE } from "@/lib/site-metadata";

export const alt = "Codeforces problem hints and editorial on Nudge";
export const size = OG_IMAGE_SIZE;
export const contentType = "image/png";

function titleFontSize(name: string, hasVersion: boolean) {
  if (name.length > 58) return 45;
  if (name.length > 40 || (hasVersion && name.length > 27)) return 54;
  if (name.length > 27) return 61;
  if (name.length > 15 || (hasVersion && name.length > 12)) return 73;
  return 100;
}

function reviewBadge(problem: {
  runState: string;
  reviewStatus: string;
  hasSolution: boolean;
}) {
  if (problem.reviewStatus === "UNSOLVABLE") {
    return { label: "UNSOLVABLE", color: "#ffda70" };
  }
  if (!problem.hasSolution) {
    return {
      label: problem.runState === "RUNNING" ? "GENERATING" : "CONTENT PENDING",
      color: "#ffda70",
    };
  }

  switch (problem.reviewStatus) {
    case "VERIFIED":
      return { label: "VERIFIED", color: "#34d399" };
    case "INCORRECT":
      return { label: "MARKED INCORRECT", color: "#fb7185" };
    default:
      return null;
  }
}

async function getProblemImage(contestId: number, index: string) {
  "use cache";

  cacheTag(problemTag(contestId, index));
  const problem = await getProblemSocialData(contestId, index);
  if (!problem) {
    cacheLife("minutes");
    return null;
  }
  if (problem.runState === "SUCCEEDED") {
    cacheLife("days");
  } else {
    cacheLife("seconds");
  }

  const problemId = formatProblemId(problem.contestId, problem.index);
  const [accent] = landscapeColors(problem.rating);
  const version = problem.name.match(/\s+(\([^()]{1,20}version\))$/i);
  const name = version ? problem.name.slice(0, version.index) : problem.name;

  return renderOgImage(
    <OgFrame
      id={problemId}
      rating={problem.rating}
      review={reviewBadge(problem)}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 600,
          fontSize: problemId.length > 9 ? 21 : 34,
        }}
      >
        <span>Codeforces {problemId}</span>
        <span style={{ margin: "0 20px", color: "#737e99" }}>/</span>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
          <path
            fill={accent}
            d="M15 0L19 10L30 11L22 18L24 29L15 23L6 29L8 18L0 11L11 10Z"
          />
        </svg>
        <span style={{ marginLeft: 12, color: accent }}>
          {problem.rating ?? "Unrated"}
        </span>
      </div>
      <div
        style={{
          display: "block",
          marginTop: 20,
          fontSize: titleFontSize(name, !!version),
          letterSpacing: "-0.05em",
          lineHeight: 1.08,
          lineClamp: name.length > 27 ? 3 : 2,
          wordBreak: "break-word",
        }}
      >
        {name}
      </div>
      {version && (
        <div
          style={{
            display: "block",
            lineClamp: 1,
            fontSize: 40,
            letterSpacing: "-0.03em",
            color: "#e5e9ff",
            marginTop: 4,
          }}
        >
          {version[1]}
        </div>
      )}
      {problem.tags.length > 0 && (
        <div style={{ display: "flex", marginTop: 24, overflow: "hidden" }}>
          {/* Hide the leading dot on each wrapped row. */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              marginLeft: -26,
              width: 711,
              fontWeight: 600,
              fontSize: Math.min(
                29,
                Math.floor(290 / Math.sqrt(problem.tags.join(" · ").length)),
              ),
              color: accent,
            }}
          >
            {problem.tags.map((tag) => (
              <div
                key={tag}
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: 6,
                }}
              >
                <div
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: "#fff",
                    margin: "0 10px",
                  }}
                />
                {tag}
              </div>
            ))}
          </div>
        </div>
      )}
    </OgFrame>,
  );
}

export default async function ProblemOpenGraphImage({
  params,
}: {
  params: Promise<{ contestId: string; index: string }>;
}) {
  const route = parseProblemRouteParams(await params);
  if (!route) notFound();

  const image = await getProblemImage(route.contestId, route.index);
  if (!image) notFound();

  return new Response(image, {
    headers: {
      "Content-Type": contentType,
      // Keep freshness under the tagged runtime cache's control. An independent
      // browser/CDN TTL would keep serving old badges after a review or retry.
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
