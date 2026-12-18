#!/bin/sh
# Builds the site against the stack's database on the container's first start, then serves it.
# The build reads published content, so the database must be migrated and reachable first.
set -eu

if [ ! -f .next/BUILD_ID ]; then
  echo "Building the site against the database (first start of this container)."
  npx next build
fi
exec npx next start --hostname "$HOSTNAME" --port "$PORT"
