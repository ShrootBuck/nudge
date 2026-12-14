import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactElement, ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { landscapeColors, OgLandscape } from "@/components/og-landscape";
import { OG_IMAGE_SIZE } from "@/lib/site-metadata";

const fonts = Promise.all([
  readFile(
    join(
      process.cwd(),
      "node_modules/@fontsource/inter/files/inter-latin-800-normal.woff",
    ),
  ),
  readFile(
    join(
      process.cwd(),
      "node_modules/@fontsource/inter/files/inter-latin-600-normal.woff",
    ),
  ),
]);

export async function renderOgImage(card: ReactElement) {
  const [extraBold, semibold] = await fonts;
  const image = new ImageResponse(card, {
    ...OG_IMAGE_SIZE,
    fonts: [
      { name: "Inter", data: extraBold, weight: 800 },
      { name: "Inter", data: semibold, weight: 600 },
    ],
  });

  // Consume the lazy response inside the cache boundary to cache the PNG.
  return image.arrayBuffer();
}

export function OgFrame({
  children,
  id = "nudge",
  rating,
  review,
}: {
  children: ReactNode;
  id?: string;
  rating?: number | null;
  review?: { label: string; color: string } | null;
}) {
  return (
    <div
      style={{
        ...OG_IMAGE_SIZE,
        display: "flex",
        position: "relative",
        overflow: "hidden",
        color: "#fff",
        backgroundColor: "#090e20",
        fontFamily: "Inter",
        fontWeight: 800,
        flexDirection: "column",
        padding: "55px 64px 80px",
      }}
    >
      <OgLandscape id={id} colors={landscapeColors(rating)} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          fontSize: 44,
          letterSpacing: "-0.05em",
        }}
      >
        <BrandMark size={60} />
        <span style={{ marginLeft: 16 }}>Nudge</span>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          width: 685,
          justifyContent: "center",
        }}
      >
        {children}
      </div>
      {review && (
        <div
          style={{
            position: "absolute",
            right: 42,
            bottom: 30,
            color: review.color,
            fontWeight: 600,
            fontSize: 25,
          }}
        >
          {review.label}
        </div>
      )}
    </div>
  );
}
