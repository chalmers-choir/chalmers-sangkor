<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project guides

- Read `GLOSSARY.md` and `docs/agents/domain.md` before exploring domain behavior.
- Read `docs/codebase-architecture.md` for where code lives and how a request flows.
- Follow `docs/code-style.md` when writing code.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues. Read `docs/agents/issue-tracker.md` when working with tickets.

### Triage labels

Read `docs/agents/triage-labels.md` when triaging an issue.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Changelog

For user-visible changes, add a short English entry under Unreleased in [CHANGELOG.md](CHANGELOG.md). Flag access, migration and configuration changes. At release time, move those entries to a dated version and prepend Swedish owner notes in [WhatsNew.tsx](src/features/changelog/WhatsNew.tsx). Keep the latest published version first. Render only on the authenticated owner overview.
