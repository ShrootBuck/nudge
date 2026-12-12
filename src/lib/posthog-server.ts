import { headers } from "next/headers";
import {
  cookieStateToProperties,
  cookieStoreFromHeader,
  PostHog,
  readPostHogCookie,
} from "posthog-node";
import { formatProblemId } from "./codeforces-problem";

let client: PostHog | undefined;

function serverClient(token: string, host: string) {
  client ??= new PostHog(token, {
    host,
    requestTimeout: 2000,
    fetchRetryCount: 0,
  });
  return client;
}

/** Only count committed reports from an existing, enabled browser session. */
export async function captureReport(contestId: number, index: string) {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (process.env.NODE_ENV !== "production" || !token || !host) return;
  try {
    const request = await headers();
    if (request.get("host") !== "nudge.wiki") return;
    const cookie = request.get("cookie");
    if (!cookie) return;
    const visitor = readPostHogCookie(cookieStoreFromHeader(cookie), token);
    if (!visitor?.distinctId) return;
    await serverClient(token, host).captureImmediate({
      distinctId: visitor.distinctId,
      event: "report_submitted",
      properties: {
        ...cookieStateToProperties(visitor),
        $process_person_profile: false,
        $geoip_disable: true,
        $host: "nudge.wiki",
        problem_id: formatProblemId(contestId, index),
        contest_id: contestId,
        problem_index: index,
      },
    });
  } catch {
    console.warn("PostHog report event delivery failed");
  }
}

export async function captureServerError(
  error: unknown,
  route: string,
  cookie?: string,
) {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (process.env.NODE_ENV !== "production" || !token || !host) return;

  try {
    const visitor = cookie
      ? readPostHogCookie(cookieStoreFromHeader(cookie), token)
      : null;
    await serverClient(token, host).captureExceptionImmediate(error, {
      distinctId: visitor?.distinctId,
      options: { process_person_profile: false },
      properties: {
        route,
        runtime: "server",
        ...cookieStateToProperties(visitor),
      },
    });
  } catch {
    // Telemetry failures must not interfere with the original error response.
    console.warn("PostHog exception delivery failed");
  }
}
