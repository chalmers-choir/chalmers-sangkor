# syntax=docker/dockerfile:1
#
# CI compiles one release for all stacks, without a database, bucket or Bookie.
# Keep the source and dependencies for migrations and the maintenance CLI.
#
#   docker build -f deploy/Dockerfile .
#       default              next start on port 3000
#       bun run db:migrate   apply migrations with DATABASE_URL, then exit
#       bun scripts/seed.ts  first-setup seed (operators only; see docs/operations.md)
#
# Next.js runs on Bun (`bun --bun`), like the other CSK apps; the image has no Node.js.

ARG BUN_VERSION=1.4.5

FROM oven/bun:${BUN_VERSION} AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile

FROM deps AS build
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN --network=none bun --bun next build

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
COPY --from=build --chown=bun /app/.next ./.next
# Bind runtime reporting to this image even if Compose overrides APP_VERSION.
RUN printf '%s\n' "$APP_VERSION" > /app/build-version.txt
USER bun
ENTRYPOINT ["sh", "-ec", "APP_VERSION=$(cat /app/build-version.txt); export APP_VERSION; exec \"$@\"", "release"]
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD ["bun", "-e", "const r = await fetch('http://127.0.0.1:3000/api/health/'); process.exit(r.ok ? 0 : 1)"]
CMD ["sh", "deploy/start.sh"]
