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

export default nextConfig;
