import { withPostHogConfig } from "@posthog/nextjs-config";
import type { NextConfig } from "next";

// Crawlers that don't run JavaScript, or index before it runs, get page
// metadata in <head> instead of streamed into <body>. This extends Next's
// default list with search and AI crawlers. A canonical link in <body> is
// ignored by Google.
const HTML_LIMITED_BOTS =
  /Googlebot|Google-|[\w-]+-Google|Storebot-Google|Chrome-Lighthouse|bingbot|BingPreview|Slurp|DuckDuckBot|DuckAssistBot|baiduspider|yandex|sogou|Applebot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai|PerplexityBot|Perplexity-User|CCBot|Amazonbot|meta-externalagent|Bytespider|cohere-ai|YouBot|MistralAI-User|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|TelegramBot|redditbot|SkypeUriPreview|Yeti|ia_archiver/i;

const nextConfig: NextConfig = {
  cacheComponents: true,
  htmlLimitedBots: HTML_LIMITED_BOTS,
  // Inline the build's commit so prerendered HTML and request-time renders
  // always show the same version, whatever the runtime environment says.
  env: { NUDGE_BUILD_COMMIT: process.env.SOURCE_COMMIT?.trim() ?? "" },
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
