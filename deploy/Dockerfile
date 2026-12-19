# syntax=docker/dockerfile:1
#
# The website's release image. The public pages are pre-rendered from the database by `next build`,
# so the image holds the code and its dependencies and builds on its first start, against the
# stack's own database (deploy/start.sh). A built container restarts without rebuilding; a new
# container (new image or changed environment) builds again. See docs/operations.md.
#
#   docker build -f deploy/Dockerfile .
#       default              build if needed, then next start on port 3000
#       bun run db:migrate   apply migrations with DATABASE_URL, then exit
#       bun scripts/seed.ts  first-setup seed (operators only; see docs/operations.md)
#
# Next.js runs on Bun (`bun --bun`), like the other CSK apps; the image has no Node.js.

ARG BUN_VERSION=1.4.5

FROM oven/bun:${BUN_VERSION} AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile

FROM oven/bun:${BUN_VERSION}
WORKDIR /app
# The release's version (the shared release workflow passes it), reported on /api/health/.
ARG APP_VERSION=dev
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    APP_VERSION=${APP_VERSION}
COPY --from=deps --chown=bun /app/node_modules ./node_modules
COPY --chown=bun . .
# next build writes .next into the app directory.
RUN chown bun:bun /app
USER bun
EXPOSE 3000
# The first start builds the site, which takes a few minutes.
HEALTHCHECK --interval=15s --timeout=5s --start-period=600s --retries=3 \
  CMD ["bun", "-e", "const r = await fetch('http://127.0.0.1:3000/api/health/'); process.exit(r.ok ? 0 : 1)"]
CMD ["sh", "deploy/start.sh"]
