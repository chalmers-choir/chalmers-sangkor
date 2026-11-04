# 02: Establish publication through one complete concert workflow

**What to build:** The owner edits the existing concert, previews its draft, publishes it at its unchanged public URL and restores the prior publication.

**Blocked by:** 01.

**Status:** in-progress

Claimed by `codex/admin-concert-publication`; approved seams: import CLI, protected/public HTTP and publication service behavior, actual desktop/mobile browser editing. Real isolated Docker PostgreSQL required.

- [ ] Include concert copy, venue/address, ticket link, displayed prices and its multiple timezone-aware performances as one publication unit; retain the existing image until media support lands.
- [ ] Extend the existing concert/performance foundation through reviewed migrations, preserving relationships/data. Explicitly import existing concert copy, including relevant detail-page copy.
- [ ] Prove draft/current/previous separation, independent publication with a second draft fixture, stale-save rejection, reference validation and atomic publication using real PostgreSQL.
- [ ] Prove authorization on direct endpoints, private preview using the public presentation, accurate saved/unpublished/live status, safe cache retry after partial success and restore without discarding a working draft.
- [ ] Verify the complete owner workflow and anonymous public result at desktop/mobile widths, including previously prefetched navigation. This is the first full editorial checkpoint; begin no other content editor before it works.
