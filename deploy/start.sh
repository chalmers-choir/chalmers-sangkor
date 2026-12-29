#!/bin/sh
set -eu

bun --conditions=react-server scripts/validate-runtime.ts

# A container-local credential shared with the Portainer CLI. Rotate on every start.
bun -e 'require("node:fs").writeFileSync(".next/maintenance-token", crypto.randomUUID(), {mode: 0o600})'
exec bun --bun next start --hostname "$HOSTNAME" --port "$PORT"
