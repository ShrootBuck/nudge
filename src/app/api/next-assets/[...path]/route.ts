import { join } from "node:path";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const directory = process.env.NEXT_STATIC_ASSET_DIR;
  const { path } = await params;

  if (
    directory &&
    path.every((part) => /^[\w.@~()[\]-]+$/.test(part) && !part.startsWith("."))
  ) {
    const asset = Bun.file(join(directory, ...path));
    if (await asset.exists()) {
      return new Response(request.method === "HEAD" ? null : asset, {
        headers: {
          "Cache-Control": "public, max-age=31536000, immutable",
          "Content-Length": String(asset.size),
          "Content-Type": asset.type,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  }

  return new Response(null, {
    status: 404,
    headers: { "Cache-Control": "no-store" },
  });
}

export const HEAD = GET;
