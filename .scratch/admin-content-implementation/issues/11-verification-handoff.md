# 11: Verify the complete production build and prepare handoff

**What to build:** A reproducible server-build test pipeline and reviewed integration branch with a complete operational runbook and honest launch-readiness evidence.

**Blocked by:** 04, 05, 06, 07, 08, 09, 10.

**Status:** claimed

- [ ] Finish replacing static-export checks, preview commands and CI assumptions with production-server tests backed by isolated disposable PostgreSQL. Run repository type/lint/format checks and meaningful authorization, publication, media, links, mobile navigation, accessibility and reduced-motion coverage.
- [ ] Run the complete cross-editor owner workflows against the production build at desktop/mobile widths. Audit imports, editable copy/credits, unchanged public URLs, metadata, shared facts and all scope acceptance criteria.
- [ ] Document environment separation, migration/seed/cleanup, controlled owner setup/recovery, Neon runtime/admin connections, private Blob configuration, backups/restore and deployment steps, with no secrets or normal-build production side effects.
- [ ] Document the real Vercel preview validation checklist for direct uploads, private/public delivery, login and publication using isolated test data/storage. Hosted execution is deferred by the user on 4 November 2026 and is not a completion gate for this implementation backlog. Do not claim launch readiness or substitute mocked storage for hosted evidence. No production deployment or domain switch is included.
- [ ] Complete the implement-spec code-review skill on the integration branch, address findings through one implementer and rerun affected checks before resolving the backlog.

## Comments

4 November 2026 — User: “Skip final hosted verifiction for now, we'll get to that eventually”. Complete all local implementation, production-build verification and final code review; record hosted validation as deferred pre-launch work.

5 November 2026 — Implementation and local validation ready for final integration review. `bun run check`, `bun run test:lifecycle`, and `bun run test:server` passed. The production harness includes front-page service/HTTP and desktop/mobile browser workflows, reduced motion, public links/metadata, auth, publication and media coverage; it restarts between browser projects. Fresh local route traces include Blob, sharp, macOS arm64 native sharp and libvips, with import/test paths absent; this is not Linux/Vercel evidence. A PostgreSQL 18 custom dump restored into a second fresh disposable database matched normalized full dumps (schema and all data, including publication, permission and media reference rows), and owner recovery succeeded. Blob bytes are separate; no hosted restore was tested. Hosted preview validation remains deferred. Final code review remains outstanding; leave this ticket claimed until review and fixes are complete.
