import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import { CurrentModel } from "@/components/current-model";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SITE_URL } from "@/lib/env";
import {
  createPageMetadata,
  SITE_DESCRIPTION,
  SITE_NAME,
} from "@/lib/site-metadata";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Commit Mono isn't on Google Fonts; next/font/local self-hosts the files
// from @fontsource/commit-mono and preloads them like the Google fonts.
const commitMono = localFont({
  variable: "--font-commit-mono",
  src: [
    {
      path: "../../node_modules/@fontsource/commit-mono/files/commit-mono-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/commit-mono/files/commit-mono-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
  ],
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...createPageMetadata({
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    path: "/",
    absoluteTitle: true,
  }),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  applicationName: SITE_NAME,
  keywords: [
    "Codeforces",
    "competitive programming",
    "programming hints",
    "editorials",
    "C++ solutions",
  ],
  category: "education",
  creator: SITE_NAME,
  publisher: SITE_NAME,
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${commitMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Apply the saved theme before first paint, without a JS bundle. */}
        <script
          id="theme-init"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Static first-party theme bootstrap; no interpolated user content.
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main-content"
          className="fixed top-3 left-3 z-[100] -translate-y-20 rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background shadow-sm transition-transform focus:translate-y-0"
        >
          Skip to main content
        </a>
        <TooltipProvider delay={300}>
          <Navbar currentModel={<CurrentModel />} />
          {children}
          <Footer />
        </TooltipProvider>
      </body>
    </html>
  );
}
