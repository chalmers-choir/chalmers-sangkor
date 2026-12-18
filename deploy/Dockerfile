# syntax=docker/dockerfile:1
#
# The website's release image. The public pages are pre-rendered from the database by `next build`,
# so the image holds the code and its dependencies and builds on its first start, against the
# stack's own database (deploy/start.sh). A built container restarts without rebuilding; a new
# container (new image or changed environment) builds again. See docs/operations.md.
#
#   docker build -f deploy/Dockerfile .
#       default              build if needed, then next start on port 3000
#       npx drizzle-kit migrate   apply migrations with DATABASE_URL, then exit
#       bun scripts/seed.ts       first-setup seed (operators only; see docs/operations.md)

ARG BUN_VERSION=1.4.5
ARG NODE_VERSION=22

FROM oven/bun:${BUN_VERSION} AS bun

FROM bun AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile

FROM node:${NODE_VERSION}-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY --from=deps --chown=node /app/node_modules ./node_modules
COPY --chown=node . .
# next build writes .next into the app directory.
RUN chown node:node /app
USER node
EXPOSE 3000
# The first start builds the site, which takes a few minutes.
HEALTHCHECK --interval=15s --timeout=5s --start-period=600s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["sh", "deploy/start.sh"]
