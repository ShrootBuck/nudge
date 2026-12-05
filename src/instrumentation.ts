import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { captureServerError } = await import("./lib/posthog-server");
    const cookie = request.headers.cookie;
    await captureServerError(
      error,
      context.routePath,
      typeof cookie === "string" ? cookie : undefined,
    );
  }
};
