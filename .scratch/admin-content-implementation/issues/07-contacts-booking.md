# 07: Edit shared contacts and role-based booking actions

**What to build:** Preview, publish and restore a contact list with names, roles, email addresses and phone numbers; public booking actions choose the booking role.

**Blocked by:** 02.

**Status:** resolved

- [x] Import current contact copy and update contact pages and every booking placement consistently, removing assumptions about list position.
- [x] Explain shared effects in the editor; validate contact values and required role resolution before publication.
- [x] Verify reordered contacts, correct mail/telephone actions, independent publication and desktop/mobile editing. Keep low-frequency global branding/social settings in code.

## Answer

Implemented on `codex/admin-contacts`: a shared contacts publication unit with explicit booking and concert purposes, draft/preview/publish/restore, protected endpoints and repeatable import. Public booking resolves by purpose after reordering; contact email and phone actions use the published values.

Verified the contract, real PostgreSQL boundary and reimport checks, production build with no database credentials, server link checks, and 32 desktop/mobile browser tests including contact editing, preview, publication and restore. `bun run check` passed. Next dev MCP reported no compilation or runtime errors. Screenshots were captured in `.local/screenshots/{desktop,mobile}-contacts-{editor,preview}.png`. Hosted verification remains deferred to ticket 11.
