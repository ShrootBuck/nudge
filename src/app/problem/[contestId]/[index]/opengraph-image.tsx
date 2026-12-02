import { cacheLife, cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { OG_COLORS, OgBrand, OgFrame, OgPill } from "@/components/og-image";
import { problemTag } from "@/lib/cache-tags";
import { getProblemSocialData } from "@/lib/problem-read-cache";
import { formatProblemId, parseProblemRouteParams } from "@/lib/problem-social";
import { OG_IMAGE_SIZE } from "@/lib/site-metadata";

export const alt = "Codeforces problem hints and editorial on Nudge";
export const size = OG_IMAGE_SIZE;
export const contentType = "image/png";

function ratingColor(rating: number | null) {
  if (rating === null) return OG_COLORS.muted;
  if (rating < 1200) return "#a1a1aa";
  if (rating < 1400) return "#4ade80";
  if (rating < 1600) return "#22d3ee";
  if (rating < 1900) return "#60a5fa";
  if (rating < 2100) return "#c084fc";
  if (rating < 2400) return "#fb923c";
  return "#fb7185";
}

function titleFontSize(name: string) {
  if (name.length > 80) return 38;
  if (name.length > 58) return 44;
  if (name.length > 40) return 50;
  if (name.length > 27) return 57;
  return 64;
}

function reviewBadge(problem: {
  runState: string;
  reviewStatus: string;
  hasSolution: boolean;
}) {
  if (problem.reviewStatus === "UNSOLVABLE") {
    return { label: "UNSOLVABLE", color: OG_COLORS.amber };
  }
  if (!problem.hasSolution) {
    return {
      label: problem.runState === "RUNNING" ? "GENERATING" : "CONTENT PENDING",
      color: OG_COLORS.amber,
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
  const review = reviewBadge(problem);
  const features =
    problem.reviewStatus === "UNSOLVABLE"
      ? []
      : [
          `${problem.hintCount} progressive hint${problem.hintCount === 1 ? "" : "s"}`,
          problem.hasEditorial ? "Editorial ready" : "Editorial pending",
          problem.hasSolution ? "Solution ready" : "Solution pending",
        ];

  const image = new ImageResponse(
    <OgFrame>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <OgBrand />
        <div
          style={{
            display: "flex",
            color: OG_COLORS.muted,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.14em",
          }}
        >
          CODEFORCES
          <span style={{ color: "#ffffff", marginLeft: 6 }}>{problemId}</span>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: 24,
        }}
      >
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <OgPill accent={ratingColor(problem.rating)}>
              {problem.rating === null ? "UNRATED" : `RATING ${problem.rating}`}
            </OgPill>
            {review ? (
              <div style={{ display: "flex", marginLeft: 10 }}>
                <OgPill accent={review.color}>{review.label}</OgPill>
              </div>
            ) : null}
          </div>

          <div
            style={{
              width: 730,
              maxHeight: 205,
              display: "flex",
              marginTop: 23,
              overflow: "hidden",
              fontSize: titleFontSize(problem.name),
              fontWeight: 800,
              letterSpacing: "-0.04em",
              lineHeight: 1.04,
            }}
          >
            {problem.name}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              marginTop: 22,
            }}
          >
            {problem.tags.map((tag) => (
              <div
                key={tag}
                style={{
                  display: "flex",
                  padding: "7px 11px",
                  marginRight: 8,
                  marginBottom: 8,
                  borderRadius: 999,
                  border: `1px solid ${OG_COLORS.border}`,
                  color: "#cbd5e1",
                  backgroundColor: "rgba(248, 250, 252, 0.04)",
                  fontSize: 12,
                }}
              >
                {tag}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingTop: 18,
          borderTop: `1px solid ${OG_COLORS.border}`,
          color: OG_COLORS.muted,
          fontSize: 13,
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          {features.map((feature, index) => (
            <div
              key={feature}
              style={{
                display: "flex",
                alignItems: "center",
                marginLeft: index === 0 ? 0 : 14,
              }}
            >
              {index > 0 ? (
                <div
                  style={{
                    width: 4,
                    height: 4,
                    marginRight: 14,
                    borderRadius: 999,
                    backgroundColor: OG_COLORS.muted,
                  }}
                />
              ) : null}
              {feature}
            </div>
          ))}
        </div>
        <div
          style={{
            display: "flex",
            color: OG_COLORS.foreground,
            fontWeight: 700,
          }}
        >
          nudge.wiki
        </div>
      </div>
    </OgFrame>,
    size,
  );

  // ImageResponse renders lazily. Consume it inside the cache boundary so the
  // shared cache stores the finished PNG, not just the data used to render it.
  return image.arrayBuffer();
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
