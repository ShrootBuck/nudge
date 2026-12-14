import { cacheLife } from "next/cache";
import { OgFrame, renderOgImage } from "@/components/og-image";
import { OG_IMAGE_SIZE } from "@/lib/site-metadata";

export const alt = "Nudge - progressive Codeforces hints without the spoilers";
export const size = OG_IMAGE_SIZE;
export const contentType = "image/png";

async function getSiteImage() {
  "use cache";

  cacheLife("max");
  return renderOgImage(
    <OgFrame>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 94,
          letterSpacing: "-0.055em",
          lineHeight: 1.03,
        }}
      >
        <span>Get unstuck.</span>
        <span style={{ color: "#ffda70" }}>Keep the solve.</span>
      </div>
      <div
        style={{
          fontWeight: 600,
          marginTop: 32,
          fontSize: 30,
          color: "#d1dcf4",
        }}
      >
        Progressive hints for Codeforces
      </div>
    </OgFrame>,
  );
}

export default async function OpenGraphImage() {
  return new Response(await getSiteImage(), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
