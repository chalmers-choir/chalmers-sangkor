# Admin content — proposed implementation backlog

Status: approved on 4 November 2026; published as individual implementation tickets
Date: 4 November 2026
Source: [Implementation spec](../admin-content/spec.md)
Context: [Existing inventory](../admin-content/research/site-inventory.md), [auth/publication research](../admin-content/research/better-auth-publishing.md), [database/media research](../admin-content/research/vercel-database-media.md), [domain glossary](../../GLOSSARY.md)

The user accepted every proposed default in the source spec. This proposal records that acceptance without changing the source or resolving the existing wayfinder tickets. Existing wayfinder issues and map remain decision records. After approval, publish one implementation issue per ticket under this directory's `issues/`, using the local tracker template and `Status: ready-for-agent`. Close completed implementation tickets with `Status: resolved` and an `## Answer` recording evidence and commit pointers.

## Rules applying to every ticket

- Implement only after breakdown approval, using implement-spec and TDD. Read the relevant installed Next.js guides before framework edits. Reuse the existing design system and preserve Swedish content, public paths, choir colors, accessibility and reduced motion.
- Each editor is spacious and focused, with readable labels, grouped fields, generous whitespace and obvious Save draft, Preview, Publish and Restore actions. Verify actual editing at desktop and mobile widths.
- Every editing group uses typed validation, working/current/previous snapshots, optimistic concurrency and transactional publication. Preview uses real public presentation, identifies the previewed unit and never includes unrelated drafts. Authorize every read, write, preview and upload using validated sessions plus explicit website permission. Admin/preview responses are private and unindexed.
- Publication validates references, refreshes affected public content without a deployment and reports partial cache-refresh failures honestly with safe retries. Verify already-prefetched navigation as well as fresh requests. Restore preserves a separate working draft and required media versions.
- Each content ticket imports its current curated copy explicitly and repeatably without overwriting edited content. Builds never seed or contact production services. Existing published content remains usable while later slices are unfinished.
- Use disposable Docker PostgreSQL for development and real-database tests; give every worktree/test run isolated resources and application/database ports. Cleanup must target only resources created by that task and preserve pre-existing databases/volumes. Neon remains the production target.
- Keep code/context pointers in orchestration notes, rather than embedding fragile file paths in published issue bodies.

## Proposed tickets

### 01 — Run an isolated local site and sign in as the owner

Blocked by: none.

Deliverable: Start the server-backed site against disposable local PostgreSQL, bootstrap/recover a single owner and sign into a protected, responsive admin shell.

- Replace static-export runtime assumptions enough to run and test this slice; keep existing public routes working.
- Review/apply Drizzle auth and permission migrations. Use Better Auth email/password, disable public registration, and separate identity from administration permission for future explicit OIDC linking; do not implement OIDC.
- Supply controlled owner-create/password-reset commands using Better Auth password handling, secret prompts and no secret logging. Exercise with disposable test identities; do not provision a real owner as an implementation side effect.
- Supply repeatable start, migration, explicit seed, test and targeted cleanup commands. Demonstrate concurrent worktree isolation and preservation of unrelated local resources.
- Verify login, logout, invalid/expired sessions and authenticated non-owner denial at the server boundary, plus private/noindex admin responses and exclusion from public navigation/prefetch/sitemap.
- Establish server-build/browser checks needed by this flow now, rather than waiting for final handoff.

### 02 — Establish publication through one complete concert workflow

Blocked by: 01.

Deliverable: The owner edits the existing concert, previews its draft, publishes it at its unchanged public URL and restores the prior publication.

- Include concert copy, venue/address, ticket link, displayed prices and its multiple timezone-aware performances as one publication unit; retain the existing image until media support lands.
- Extend the existing concert/performance foundation through reviewed migrations, preserving relationships/data. Explicitly import existing concert copy, including relevant detail-page copy.
- Prove draft/current/previous separation, independent publication with a second draft fixture, stale-save rejection, reference validation and atomic publication using real PostgreSQL.
- Prove authorization on direct endpoints, private preview using the public presentation, accurate saved/unpublished/live status, safe cache retry after partial success and restore without discarding a working draft.
- Verify the complete owner workflow and anonymous public result at desktop/mobile widths, including previously prefetched navigation. This is the first full editorial checkpoint; begin no other content editor before it works.

### 03 — Upload a private image and publish it on a concert

Blocked by: 02.

Deliverable: Upload to the reusable Images library, set alt text/credit, select the image on a concert, preview it privately and publish it through an application delivery address.

- Use private Vercel Blob, server-authorized direct browser uploads, type/size limits and verified completion before a library entry becomes usable. Do not proxy original uploads through ordinary application handlers or store uploads on deployment disk.
- Store stable media identity, immutable object versions, private object location, type/dimensions and editorial metadata. Retain originals and use placement focal points with existing image proportions.
- Prove anonymous draft-image denial, owner preview, public delivery only for published references and deliberate public/private cache behavior. Keep private object locations out of public responses.
- Import the existing concert photo and recorded attribution explicitly. Local automated checks must not require Neon or production Blob credentials; exercise policy and upload protocol boundaries with controlled test storage responses, reserving real hosted upload proof for ticket 11.

### 04 — Safely reuse, replace and remove library images

Blocked by: 03.

Deliverable: Reuse one image across content, deliberately select replacement versions and remove only unused media without breaking live or restorable content.

- Prevent permanent deletion while any working, current or previous snapshot references a version, including race conditions with publication/restore.
- Prove replacing an image on one concert does not change another reference and restoring returns the original image and editorial metadata.
- Provide clear library usage/deletion feedback; verify replacement, focal point and cleanup workflows on desktop/mobile.

### 05 — Manage multiple concerts, performances and the archive

Blocked by: 02.

Deliverable: Create and edit multiple concerts, navigate their public detail pages and see correct upcoming/archive listings.

- Extend the proven concert editor to collection operations, multiple performances and displayed prices; make any removal action explicit and reference-safe. Preserve the existing Christmas concert URL.
- Use published-only dynamic slug queries, metadata/structured information, sitemap entries and bounded navigation prefetching. Draft/unknown slugs must not leak content.
- A concert becomes past after the final performance's calendar day ends in Europe/Stockholm. Verify timezone/DST boundaries and time passing without republishing.
- Exercise several concerts, empty states and independent drafts in desktop/mobile browser tests. Integrate the media selector once available; media is not a gate for the collection behavior itself.

### 06 — Edit and publish the joint recruitment round

Blocked by: 02.

Deliverable: Update one recruitment round for all three subchoirs, preview/publish/restore its period, status, explanatory copy and external application destination across public placements.

- Import existing recruitment copy and replace inconsistent hardcoded status/link behavior with shared published facts.
- Keep closed/next-round information visible and linking to recruitment details; respect front page section visibility when ticket 10 lands.
- Verify open/closed states, validated external links, unrelated-draft isolation and desktop/mobile editing. Do not add applicant storage, intake or per-subchoir recruitment switches.

### 07 — Edit shared contacts and role-based booking actions

Blocked by: 02.

Deliverable: Preview, publish and restore a contact list with names, roles, email addresses and phone numbers; public booking actions choose the booking role.

- Import current contact copy and update contact pages and every booking placement consistently, removing assumptions about list position.
- Explain shared effects in the editor; validate contact values and required role resolution before publication.
- Verify reordered contacts, correct mail/telephone actions, independent publication and desktop/mobile editing. Keep low-frequency global branding/social settings in code.

### 08 — Edit each subchoir's details and photograph

Blocked by: 03.

Deliverable: Edit, preview, publish and restore each subchoir independently, including description, rehearsal facts and reusable photos.

- Import existing editable choir copy and photos with recorded credits; retain immutable history text, existing history routes, branding and choir colors in code.
- Show published facts consistently across choir cards/details and the existing rehearsal FAQ; validate image references and placement focal points.
- Verify one choir's publication does not publish another choir's draft, retained media restores correctly and desktop/mobile editing works.

### 09 — Edit and order FAQs without duplicating rehearsal facts

Blocked by: 08.

Deliverable: Edit question/answer copy and order, then preview, publish and restore the FAQ list as one shared unit.

- Explicitly import current FAQs and preserve the accessible public accordion.
- Keep rehearsal answers driven by published choir facts rather than copied draft or stale strings; preserve useful editorial control over surrounding FAQ copy.
- Verify keyboard/mobile ordering, independent draft/restore behavior and consistency after a rehearsal update. The dependency on 08 establishes the shared rehearsal representation first.

### 10 — Compose and publish the front page

Blocked by: 03, 05, 06.

Deliverable: Edit hero wording/photo/buttons, reorder/show-hide the four existing sections and select a featured concert, then preview/publish/restore the composition together.

- Keep hero first, retain existing section types, and use simple responsive controls with accessible ordering. First implementation preview supplies the requested interaction feedback without rewriting wayfinder decisions.
- Share hero copy across animated/accessibility/reduced-motion variants and apply media focal points/credit.
- Prefer the selected eligible published concert, then next published upcoming concert, then archive link. Test time passing without republishing, draft-only selections and zero upcoming concerts.
- Show the closed recruitment message when its section is visible. Consume shared published choir/contact facts as their tickets land; 07 and 08 are integration checks, not prerequisites for composition controls.
- Verify desktop/mobile editing and public layout, section order/visibility, isolated preview and restore.

### 11 — Verify the complete production build and prepare handoff

Blocked by: 04, 05, 06, 07, 08, 09, 10.

Deliverable: A reproducible server-build test pipeline and reviewed integration branch with a complete operational runbook and honest launch-readiness evidence.

- Finish replacing static-export checks, preview commands and CI assumptions with production-server tests backed by isolated disposable PostgreSQL. Run repository type/lint/format checks and meaningful authorization, publication, media, links, mobile navigation, accessibility and reduced-motion coverage.
- Run the complete cross-editor owner workflows against the production build at desktop/mobile widths. Audit imports, editable copy/credits, unchanged public URLs, metadata, shared facts and all scope acceptance criteria.
- Document environment separation, migration/seed/cleanup, controlled owner setup/recovery, Neon runtime/admin connections, private Blob configuration, backups/restore and deployment steps, with no secrets or normal-build production side effects.
- Document the isolated Vercel preview checklist for real upload/delivery, login and publication. The user deferred hosted execution on 4 November 2026; it is a pre-launch task rather than a completion gate for this implementation backlog. Do not claim launch readiness. No production deployment or domain switch is included.
- Complete the implement-spec code-review skill on the integration branch, address findings through one implementer and rerun affected checks before resolving the backlog.

## Proposed dependency graph

```mermaid
flowchart TD
  T01["01 Local PostgreSQL + owner login"] --> T02["02 Publication through a complete concert workflow"]
  T02 --> T03["03 Private upload → concert publication"]
  T03 --> T04["04 Media reuse / replacement / retention"]
  T02 --> T05["05 Concert collection + archive"]
  T02 --> T06["06 Recruitment"]
  T02 --> T07["07 Contacts + booking"]
  T03 --> T08["08 Subchoirs + rehearsal facts"]
  T08 --> T09["09 Ordered FAQs"]
  T03 --> T10["10 Front page composition"]
  T05 --> T10
  T06 --> T10
  T04 --> T11["11 Production verification + review + handoff"]
  T05 --> T11
  T06 --> T11
  T07 --> T11
  T08 --> T11
  T09 --> T11
  T10 --> T11
```

The graph describes genuine blockers, not a promise that every unblocked ticket runs simultaneously. Use at most two implementers, only on independent tickets. Prefer 03 + 05 after the first concert checkpoint. Serialize work sharing publication infrastructure or public component files even where there is no semantic dependency.

## Execution after approval

1. Publish separate issue files here, preserving all existing wayfinder files. Record accepted defaults in an implementation handoff note; keep the historical spec intact.
2. Create one `codex/admin-content` integration branch. Commit the source spec, research, glossary and approved implementation tickets so all worker worktrees inherit them. Include the historical decision context without changing its status.
3. Use focused implementer worktrees based on the integration tip; give workers ticket/spec/research pointers. Require TDD and merge the integration tip into each worker branch before completion; use merger subagents for integration.
4. Use a strong orchestrator. Where supported, use smaller coding workers for bounded routine editors and stronger workers for authentication, migrations, publication, private media and difficult debugging. Keep messages concise; never exceed two implementers.
5. Resolve local tickets with evidence and commit pointers, complete final code review and fixes, and clean up implementer worktrees. Report any unavailable hosted-preview verification as an explicit remaining gate rather than claiming completion.

Approval requested: Is the granularity right, do the blocking edges reflect genuine gates, and should any tickets be merged or split?

## Execution scope update

4 November 2026 — User deferred final hosted verification. Complete the entire local backlog and final code review; retain an explicit hosted-validation checklist for later pre-launch execution. No Vercel access/configuration is required for the current run.
