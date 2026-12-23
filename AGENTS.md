<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project guides

The human guides are the only description of this project. Start from the table in `README.md`; do not add parallel documentation for agents.

- Read `docs/architecture.md` before changing code, and follow the code style in `docs/development.md`.
- Use the terms in `GLOSSARY.md` in code, tests, issues and proposals.
- Check `docs/adr/` before proposing to change how something works. If a proposal conflicts with a decision, cite it and explain why to reopen it.
- Update the guide that covers what you change. Track unfinished work in GitHub Issues, not in the guides.

## Issues

- Read the shared [issue tracker guide](https://github.com/chalmers-choir/.github/blob/main/docs/issue-tracker.md) when working with tickets or triaging an issue.

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Releases

Ordinary PRs need no release edits. See [releases](docs/development.md#releases).
