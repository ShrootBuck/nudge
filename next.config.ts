import { withPostHogConfig } from "@posthog/nextjs-config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  async rewrites() {
    return {
      // Serve other releases' chunks from shared storage on a local miss.
      fallback: [
        {
          source: "/_next/static/:path+",
          destination: "/api/next-assets/:path*",
        },
      ],
    };
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "nudge\\.zaydkrunz\\.com" }],
        destination: "https://nudge.wiki/:path*",
        permanent: true,
      },
    ];
  },
};

export default process.env.HOG_PERSONAL_API_KEY
  ? withPostHogConfig(nextConfig, {
      projectId: "792069",
      host: "https://us.posthog.com",
      sourcemaps: {
        enabled: true,
        releaseName: "nudge",
        releaseVersion: process.env.SOURCE_COMMIT,
        deleteAfterUpload: true,
      },
    })
  : nextConfig;
