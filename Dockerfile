# syntax=docker/dockerfile:1
FROM oven/bun:1.4.3 AS bun

FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Explicit operator tooling: never run migrations or seed on application startup.
FROM dependencies AS tooling
COPY drizzle.config.ts tsconfig.json ./
COPY drizzle ./drizzle
COPY src ./src
COPY scripts ./scripts
COPY public ./public
RUN mkdir -p /data/media && chown node:node /data/media
USER node
CMD ["bun", "run", "db:migrate"]

FROM dependencies AS builder
ENV NEXT_TELEMETRY_DISABLED=1 BUILD_STANDALONE=1
COPY . .
RUN bun run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
RUN mkdir -p /data/media && chown node:node /data/media
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/robots.txt',{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
