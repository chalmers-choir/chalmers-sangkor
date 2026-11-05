# 04: Safely reuse, replace and remove library images

**What to build:** Reuse one image across content, deliberately select replacement versions and remove only unused media without breaking live or restorable content.

**Blocked by:** 03.

**Status:** resolved

- [x] Prevent permanent deletion while any working, current or restorable previous snapshot references a version, including race conditions with publication/restore.
- [x] Prove selecting a replacement version for one content item does not change another reference. Verify original-image restore using a restorable shared unit (for example a subchoir), not concerts: the owner removed concert restore and deferred concert image controls.
- [x] Provide clear library usage/deletion feedback; verify replacement and cleanup workflows on desktop/mobile. Keep advanced placement controls out of the concert editor; current and working concert image references remain protected even though concert restore was removed.

## Answer / evidence

Implemented explicit replacement uploads under a stable media identity with new
immutable version IDs/keys. The owner selects the replacement deliberately for a
choir placement; upload never rewrites other working/current/previous references.
The library and choir chooser share `imageChoiceLabel` with file-version ordinals
based on retained originals, independent of metadata revision. Identical alt text
remains distinguishable. File type, size and full decoded-image validation and
optimistic metadata checks remain intact. Concert controls/restore stay absent.

Usage feedback names saved drafts, current publications (including hidden ones),
and restorable previous snapshots. Server-authorized removal rechecks references
while holding an exclusive version lock against the shared locks held by
save/import/publication/restore. Working and hidden current concert references
remain protected; nonrestorable concert previous snapshots do not retain an
otherwise unused original. Removal first commits a nonusable tombstone, then
cleans the object. Issued upload tokens cannot be revoked: cleanup is visibly
queued until expiry. External failure retains a retry entry; after success, the
server-owned tombstone lets a late signed callback remove the uploaded object
again without making the version usable. Cleanup/callback serialization prevents
an older success from hiding a later failure. Migration `0006_media_retention`
adds only `deletion_pending` and `cleanup_complete`, with a generated Drizzle
snapshot/journal at the actual monotonically later timestamp. SQL reviewed;
regeneration reports no schema changes.

TDD: the first approved real-PostgreSQL service test failed because replacement
created a different media identity, then passed after implementation. Focused
service coverage proves independent shared placements, previous-only retention
and restore through a typed restorable shared-unit fixture, hidden-current
retention, publication-first/deletion-first races, token-expiry queuing, cleanup
outage recovery, and late completion without resurrection. No concert restore
fixture was invented. HTTP checks exercise owner/origin/non-owner/anonymous
boundaries, real installed SDK token/HMAC verification, queued/removal feedback,
and a transfer completed after cleanup. Only external SDK get/put/del I/O is
simulated; application authorization and protocol handling remain real.

Merged integration `cb02fa9` before the final full production run. It migrated and
imported twice (explicit Bun SDK preload), built with database/auth/Blob credentials
removed, passed 20 service/contract/import tests, 17 protected/public HTTP tests,
checked all 9 public pages, and passed all 38 production browser workflows
(19 desktop + 19 mobile). The new browser flow chooses a replacement, publishes
it through the actual choir editor, restores the original, releases the replacement
from working/previous snapshots and confirms permanent removal. Same-alt choices,
usage protection, retained concert preview and mobile overflow checks are covered.
The runner restarts the same app/database between browser projects to respect
production login limits and verify persistence without weakening auth policy.

`bun run check`, `git diff --check` and Drizzle regeneration passed. Next 16.4.5
MCP reported no compilation/config/runtime errors; the scoped agent-browser
inspected library React boundaries/state and deliberate replacement selection.
Screenshots after `window.scrollTo(0, 0)` were visually inspected at
`.local/screenshots/{desktop,mobile}-image-retention.png` and the existing library/
retained-preview screenshots: readable controls, versions, usage and confirmation,
with no mobile horizontal overflow. Full final-run log is
`.local/media-lifecycle-suite.log` in this task worktree.

Implementation pointers: `4da933e` adds lifecycle and migration, `fe5dde2` merges
choir integration, `af756b7` completes chooser/workflow/race verification. Runtime
operations and deferred real-host checks are in `docs/private-media.md`. Hosted
Vercel verification remains explicitly deferred; local SDK fixtures do not prove
real browser upload transport, real callback reachability or provider configuration.
Only this task's development/production resources were used and removed; root
review application 65245/database 32795 and its media fixtures were untouched.
Final integration code review remains the separate backlog requirement.
