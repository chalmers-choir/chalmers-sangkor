#!/bin/sh
# Builds the site against the stack's database on the container's first start, then serves it.
# The build reads published content, so the database must be migrated and reachable first.
set -eu

if [ ! -f .next/BUILD_ID ]; then
  echo "Building the site against the database (first start of this container)."
  bun --bun next build
fi
# A container-local credential shared with the Portainer CLI. Rotate on every start.
bun -e 'require("node:fs").writeFileSync(".next/maintenance-token", crypto.randomUUID(), {mode: 0o600})'
exec bun --bun next start --hostname "$HOSTNAME" --port "$PORT"
