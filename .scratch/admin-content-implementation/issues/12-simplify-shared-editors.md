# 12: Simplify contacts and recruitment after owner review

**What to build:** Focus the contacts editor on name, email and optional phone for fixed roles; focus recruitment on period/status and two separate text/link sets selected by open/closed status. Keep private draft preview and independent publication working with safe imports of existing snapshots.

**Blocked by:** 06, 07 (both resolved).

**Status:** resolved

- [x] Remove editable contact role/title/order controls; keep fixed labels and purpose-based booking, permit empty phone and omit empty telephone actions.
- [x] Remove recruitment headline editing. Provide separate application text/link and interest-form text/link, switched consistently by status across public placements and preview.
- [x] Preserve existing edited content via backwards-compatible parsing/explicit import, without inventing an interest-form destination or treating Instagram as one. Validate selected mode publication references/URL while allowing inactive draft fields to be configured later.
- [x] Verify actual desktop/mobile editing and preview/publication workflows using isolated disposable PostgreSQL; verify anonymous/mutation boundaries and safe repeated imports. Keep existing design spacious.

## Comments

Authorized directly by owner review on 4 November 2026; takes precedence over earlier field granularity. Complete alongside concert correction ticket 05, then resume the original backlog. Hosted verification remains deferred.

## Answer / evidence

Contacts expose only name, email and optional phone; captions are fixed in code and booking follows purpose. Recruitment retains both mode-specific text/link pairs, uses the selected pair in all placements, and requires selected text and HTTPS URL on publication. Legacy snapshots retain their copy and an unconfigured legacy closed publication has no invented form link. Restore remains available.

Verified: contract tests, typecheck and lint; disposable PostgreSQL migration and repeated import, authenticated/anonymous HTTP boundaries and independent publication; production build with no database environment; 32 desktop/mobile Playwright workflows including mode switch, private preview and restore. Next dev MCP reported no compilation or runtime errors; agent-browser inspected the legacy recruitment page. Screenshots after scrolling to top: `.local/screenshots/{desktop,mobile}-{contacts,recruitment}-{editor,preview}.png`. Isolated Docker resources and dev server were removed; hosted verification remains deferred.
