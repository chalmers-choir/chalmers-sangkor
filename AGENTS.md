<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Shared instructions

Before you start, read the instructions that all CSK repositories share. They aren't in this repository, so
fetch them:

```sh
curl -fsSL https://raw.githubusercontent.com/chalmers-choir/.github/main/AGENTS.md
```

If the network is blocked, ask for permission to run it. If you still can't read them, say so and continue
with this file.

## This repository

- Start from the table in the [README](README.md). Read [architecture](docs/architecture.md) before changing
  code, and follow the code style and checks in [development](docs/development.md).
- Domain docs: [GLOSSARY.md](GLOSSARY.md) and [docs/adr](docs/adr/).
- To release, see [releases](docs/development.md#releases).

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
