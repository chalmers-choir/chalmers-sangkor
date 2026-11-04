# 02: Establish publication through one complete concert workflow

**What to build:** The owner edits the existing concert, previews its draft, publishes it at its unchanged public URL and restores the prior publication.

**Blocked by:** 01.

**Status:** resolved

Claimed by `codex/admin-concert-publication`; approved seams: import CLI, protected/public HTTP and publication service behavior, actual desktop/mobile browser editing. Real isolated Docker PostgreSQL required.

- [x] Include concert copy, venue/address, ticket link, displayed prices and its multiple timezone-aware performances as one publication unit; retain the existing image until media support lands.
- [x] Extend the existing concert/performance foundation through reviewed migrations, preserving relationships/data. Explicitly import existing concert copy, including relevant detail-page copy.
- [x] Prove draft/current/previous separation, independent publication with a second draft fixture, stale-save rejection, reference validation and atomic publication using real PostgreSQL.
- [x] Prove authorization on direct endpoints, private preview using the public presentation, accurate saved/unpublished/live status, safe cache retry after partial success and restore without discarding a working draft.
- [x] Verify the complete owner workflow and anonymous public result at desktop/mobile widths, including previously prefetched navigation. This is the first full editorial checkpoint; begin no other content editor before it works.

## Answer

Implemented in `1cd3df4` on `codex/admin-concert-publication`; current integration
`8f64e53` is an ancestor and was merged before completion (already up to date).

- The existing concert now has an owner editor, private noindex draft preview,
  independent publication and restore at its unchanged public URL. Detail and
  feature placements render the same typed published content. The explicit,
  repeatable import preserves all curated copy, including conductors, payment
  instructions, ticket labels, image credit, prices and three performances.
- Additive reviewed migrations retain concert/performance data and relationships,
  associate the existing concert with its unit, and add reusable typed
  working/current/previous snapshots. Draft save and activation validate references
  within transactions; expected-version checks reject stale writers. Restore
  leaves the working draft untouched. A second concert draft proves isolation.
- Public concert reads are request-time reads without a shared data/route cache.
  Activation records durable pending refresh state and requests affected-path
  invalidation in a Server Action. Failure reports committed publication plus
  pending refresh. Retry only refreshes; it never republishes or swaps restore
  history again. Tests cover failure, repeated retry and process recovery.
  Successful invalidation means requested, not verified global propagation.
  Already-open anonymous pages can require navigation/reload; this is documented
  and exercised alongside the owner's warmed route.
- Every protected read, preview and mutation checks the validated session and
  explicit owner permission. HTTP tests cover anonymous and signed-in non-owner
  access to every operation, stale versions, invalid links, missing image
  references, invalid timezone-less dates and cross-origin mutation denial.
- `bun run check` and `git diff --check` pass. The default `bun run test:server`
  passes with fresh real PostgreSQL: migrations/seed twice, build without
  database/auth environment, four CLI/publication tests, ten HTTP tests, nine
  public-page audits and 28 production desktop/mobile browser checks. The server
  restarts between authentication stress and browser phases to preserve real
  login rate limits while checking persistence. The single editor fixture is
  serialized explicitly.
- Desktop/mobile browsers edited copy, venue, prices and Swedish date/time,
  checked private shared preview, published all three public placements through
  warmed navigation, then restored while preserving another saved draft.
  Screenshots were visually inspected. Next runtime reports no compilation or
  config/session errors; React inspection confirms the editor state boundary and
  its WCAG 2 A/AA audit reports zero violations.
- Red→green evidence: missing publication service failed before implementation;
  transactional behavior now passes. Production navigation exposed the old
  static-only prefetch assumption; supported full Link prefetch and live concert
  navigation now pass while prepared static transitions/history/reduced-motion
  coverage remains. Date controls use readable Swedish-time editing, and saved
  normalization no longer leaves false unsaved status.

Task-owned databases, servers and browser sessions were cleaned up. No production
service/account was accessed. Private image publication remains ticket 03;
collection CRUD remains ticket 05. Hosted verification is deferred as agreed.
