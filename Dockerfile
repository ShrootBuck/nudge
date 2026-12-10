FROM oven/bun:1.4.5-alpine AS base
WORKDIR /app
RUN apk upgrade --no-cache && apk add --no-cache openssl
COPY package.json bun.lock ./
COPY prisma ./prisma
COPY prisma.config.ts ./

FROM base AS build
RUN bun install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ARG SOURCE_COMMIT
# Coolify passes SOURCE_COMMIT as a build secret and adds the mount to every
# RUN line except ones that already mount something, like this one. The
# footer's version label needs it at build time, so mount it here explicitly.
RUN --mount=type=secret,id=SOURCE_COMMIT,env=SOURCE_COMMIT \
    --mount=type=secret,id=HOG_PERSONAL_API_KEY \
    if [ -f /run/secrets/HOG_PERSONAL_API_KEY ]; then export HOG_PERSONAL_API_KEY="$(cat /run/secrets/HOG_PERSONAL_API_KEY)"; fi && \
    bun --bun run build

FROM base AS production
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 \
    NEXT_STATIC_ASSET_DIR=/data/next-static
RUN bun install --production --frozen-lockfile && rm -rf /root/.bun/install/cache
COPY --from=build --chown=bun:bun /app/.next ./.next
COPY public ./public
COPY next.config.ts tsconfig.json ./
COPY scripts ./scripts
COPY src ./src
RUN mkdir -p /data/transcripts /data/next-static && chown -R bun:bun /data
USER bun
EXPOSE 3000
CMD ["sh", "scripts/start-production.sh"]
