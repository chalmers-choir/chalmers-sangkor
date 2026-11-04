# 06: Edit and publish the joint recruitment round

**What to build:** Update one recruitment round for all three subchoirs, preview/publish/restore its period, status, explanatory copy and external application destination across public placements.

**Blocked by:** 02.

**Status:** resolved

- [x] Import existing recruitment copy and replace inconsistent hardcoded status/link behavior with shared published facts.
- [x] Keep closed/next-round information visible and linking to recruitment details; respect front page section visibility when ticket 10 lands.
- [x] Verify open/closed states, validated external links, unrelated-draft isolation and desktop/mobile editing. Do not add applicant storage, intake or per-subchoir recruitment switches.

## Answer

Implemented in `34dcb4b`. One shared recruitment publication unit drives the recruitment page and both shared banners; closed rounds retain next-round information and a details link. The curated import is explicit and idempotent. A closed round may omit an application URL; an open round requires a credential-free HTTPS URL. Existing Instagram copy remains a notification link.

Validation: contract red→green; `bun run check`; disposable PostgreSQL production harness (`bun run test:server`, including real authorization/publication/reimport and isolation checks and 30 desktop/mobile browser tests); focused desktop/mobile editing after the final select styling; and Next.js development diagnostics with no compilation or runtime errors. The normal production build ran without database or authentication environment variables. Hosted verification remains deferred by the user.

Local screenshots: `.local/screenshots/desktop-recruitment-editor.png`, `.local/screenshots/mobile-recruitment-editor.png`, `.local/screenshots/desktop-recruitment-preview.png`, and `.local/screenshots/mobile-recruitment-preview.png`. Task-created browser sessions, servers, and disposable databases were closed.
