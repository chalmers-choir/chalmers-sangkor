# 11: Verify the complete production build and prepare handoff

**What to build:** A reproducible server-build test pipeline and reviewed integration branch with a complete operational runbook and honest launch-readiness evidence.

**Blocked by:** 04, 05, 06, 07, 08, 09, 10.

**Status:** ready-for-agent

- [ ] Finish replacing static-export checks, preview commands and CI assumptions with production-server tests backed by isolated disposable PostgreSQL. Run repository type/lint/format checks and meaningful authorization, publication, media, links, mobile navigation, accessibility and reduced-motion coverage.
- [ ] Run the complete cross-editor owner workflows against the production build at desktop/mobile widths. Audit imports, editable copy/credits, unchanged public URLs, metadata, shared facts and all scope acceptance criteria.
- [ ] Document environment separation, migration/seed/cleanup, controlled owner setup/recovery, Neon runtime/admin connections, private Blob configuration, backups/restore and deployment steps, with no secrets or normal-build production side effects.
- [ ] Verify real direct upload, private/public delivery, login and publication on a Vercel preview using separate test data/storage before declaring launch-ready. Obtain only missing service access/configuration when needed; never substitute mocked storage for this evidence. No production deployment or domain switch is included.
- [ ] Complete the implement-spec code-review skill on the integration branch, address findings through one implementer and rerun affected checks before resolving the backlog.
