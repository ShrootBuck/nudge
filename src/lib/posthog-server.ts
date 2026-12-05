import {
  cookieStateToProperties,
  cookieStoreFromHeader,
  PostHog,
  readPostHogCookie,
} from "posthog-node";

let client: PostHog | undefined;

export async function captureServerError(
  error: unknown,
  route: string,
  cookie?: string,
) {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (process.env.NODE_ENV !== "production" || !token || !host) return;

  try {
    client ??= new PostHog(token, {
      host,
      requestTimeout: 2000,
      fetchRetryCount: 0,
    });
    const visitor = cookie
      ? readPostHogCookie(cookieStoreFromHeader(cookie), token)
      : null;
    await client.captureExceptionImmediate(error, {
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
