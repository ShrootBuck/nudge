#!/bin/sh
set -eu

# Keep the new container unready until its schema is available.
bun --bun run db:deploy
if [ -n "${NEXT_STATIC_ASSET_DIR:-}" ]; then
  bun scripts/publish-next-assets.ts
fi
exec bun --bun run start
