# Choir website admin — implementation spec

Status: draft for implementation handoff
Updated: 4 November 2026
Planning context: [Plan an editable choir website and admin](map.md)

## Outcome

The owner can log in, update regularly changing website content, preview unpublished changes, publish each item independently, and restore its previous published version. The existing public design and URLs remain recognizable. Content updates do not require editing code or rebuilding the website.

The requirements below consolidate the user's confirmed choices. The proposed defaults section explicitly identifies details that have not been individually agreed. Existing wayfinder tickets are decision records, not implementation tasks; their open status must not be mistaken for completed design review.

## Confirmed scope

| Area          | Editable content and behavior                                                                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Concerts      | Multiple concerts; title, description, venue/address, ticket link, displayed prices, photo/credit, and multiple performance dates/times per concert. Upcoming listing and public past-concert archive. |
| Recruitment   | One joint recruitment round for all three subchoirs simultaneously. Period/semester, open/closed status, explanatory text and external application link. No applicant collection, storage or review.   |
| Contacts      | Booking and concert contact names, roles, email addresses and phone numbers. Booking actions use the appropriate contact role.                                                                         |
| Choir details | Descriptions, rehearsal information and photos for Kammarkören, Manskören and Damkören.                                                                                                                |
| FAQs          | Questions, answers and ordering.                                                                                                                                                                       |
| Photos        | Uploads and reusable image library with alt text and photo credits. Unpublished uploads remain private.                                                                                                |
| Front page    | Fixed hero first; edit hero wording/photo/buttons. Reorder and show/hide existing concert, choir, recruitment and booking sections. Choose a featured concert.                                         |

General page/history editing, new front page section types and a full page builder are outside the initial scope. Existing Swedish content, choir colors, responsive behavior, accessibility and reduced-motion behavior are retained.

The admin must have a spacious, clear and simple design: generous whitespace, readable labels, clearly grouped fields and obvious primary actions. Keep editing screens focused on the current task and avoid dense dashboards or unnecessary decoration. Verify the editor at desktop and mobile widths.

## Hosting and application structure

- One server-backed Next.js application on Vercel initially, replacing `output: "export"`.
- Neon PostgreSQL with Drizzle for application content and Better Auth data.
- Private Vercel Blob storage for uploaded images, with authorized direct browser uploads and application-controlled delivery.
- A dedicated server is a distant possibility. Keep standard PostgreSQL data, stable media identifiers and a small storage module; do not build a second deployment system or a generic provider framework now.
- Admin and previews read working content; public routes read only published content. Public caching must not include private previews or session-dependent responses.
- Publication updates stored content and refreshes affected public caches without triggering a deployment. Account for existing browser prefetching so preview/publish verification does not rely on stale prefetched content.
- Use a local disposable PostgreSQL database in Docker for development and automated verification. Provide repeatable migration, seed and cleanup commands. Isolate concurrent worktrees with distinct databases or Compose projects/ports; teardown must remove only the task's disposable resources, preserving existing local databases and volumes. Neon remains the production database choice, not a prerequisite for local development.

Research: [Better Auth and publishing](research/better-auth-publishing.md), [Vercel database and media](research/vercel-database-media.md). Before implementation, read the relevant installed Next.js guides under `node_modules/next/dist/docs/`; do not assume older API conventions.

## Authentication and access

Better Auth provides email/password login for one initial owner. Public registration is disabled. Protect every admin read, mutation, preview and upload authorization with a validated session and explicit website administration permission. A hidden navigation link or layout redirect alone is insufficient.

Add `/admin/` and an admin login screen. Keep the admin outside the public site navigation, sitemap and prefetch inventory. Admin and preview responses are private and excluded from indexing.

Future csk-hub OIDC integration must link the existing owner's identity without granting administration to every hub member. Preserve the owner identity and permission separately from the login provider. Configuring csk-hub as an OIDC provider is separate future work; do not implement it in this first release.

Owner bootstrap and recovery are proposed below. Do not create credentials or provision services as part of this specification.

## Editing and publication

Each concert includes its performances and prices as one editing/publication unit. A recruitment round and the front page are also independent units. Shared choir details, contacts and FAQs need clear editing groups rather than arbitrary page HTML.

For each publishable unit, preserve a working draft, the current published snapshot and the previous published snapshot. The existing draft/published status flag alone cannot preserve live content while it is edited. Use validated, typed content shapes and transactional updates; this is a small editorial system, not a general CMS.

1. **Save draft** validates and stores changes without altering the live site.
2. **Preview** renders that draft using the real public presentation, available only to the owner. Unrelated drafts remain unpublished; the preview must identify what is being previewed.
3. **Publish** validates the item and its referenced content/media, preserves the previous published version, activates the new version, and refreshes affected public content. Publishing one item must not publish unrelated drafts.
4. **Restore previous version** makes the previous published version live again. It also restores the referenced image versions and performs the same public refresh. Do not silently discard a separate working draft.

Show useful saved, unpublished-change and publication status. Handle failures honestly. If the database update succeeds but cache refresh fails, report that partial result and allow retry; do not describe it as either a fully completed publish or an untouched database. Prevent stale editing sessions from silently overwriting newer saved content.

No scheduling, approval chain or complete revision-history browser is required for the initial release.

## Front page and seasonal behavior

The hero always appears first. The four existing sections below it can be reordered and hidden. The front page's composition and hero changes are saved, previewed and published together.

A manual featured-concert selection is allowed. Once it is past or otherwise ineligible, automatically show the next published upcoming concert. When no upcoming concerts exist, show an archive link. Draft concerts must never appear publicly through this fallback. Time passing must update the result without requiring an editor to republish the front page.

Keep the recruitment banner visible while applications are closed, showing closed/next-round information and linking to recruitment details. An explicit front page section visibility setting still controls whether the editor has hidden that section.

Use shared facts consistently across the site: concert information in features/listings/detail pages, recruitment status and destination, rehearsal facts, contact roles and hero wording across animation/accessibility variants. Existing evergreen banner wording can remain presentation copy unless its editing is explicitly included in the final control review.

## Media behavior

The library is an admin tool, not a public photo gallery. Private uploads and draft previews require owner access. Published content permits public image delivery through an application image address; the private storage bucket and original object addresses are not made generally readable. No standalone photo/attachment pages are required. An image visible on a public page can also be opened at its delivery address; do not promise otherwise.

Authorize direct uploads on the server after checking the owner's session and permission. Apply file-type/size limits and verify completion before adding a usable library entry. Do not send large original photos through a normal Vercel application handler or store uploads in the deployment filesystem.

Store a stable media identity, private object location, type/dimensions and editorial metadata. Preserve image versions required by current or restorable published content. Replacing a file must not break another page or a restored version. Keep unpublished image responses out of shared caches; cache public image delivery deliberately. Previously downloaded or cached public bytes cannot be recalled by unpublishing a page.

## Proposed defaults to review

These are recommendations, not additional confirmed user requirements. They can be accepted together when authorizing implementation rather than opening another broad interview.

| Detail                     | Proposed default                                                                                                                                                                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner setup and recovery   | Provide a controlled command to create the single owner and reset its password using Better Auth's password handling. Prompt for secrets and never log them. Defer emailed password reset until a transactional email provider is chosen. |
| Image cropping             | Retain originals; choose a focal point per placement and use the existing layout's image proportions. No full image editor.                                                                                                               |
| Image replacement/deletion | Select a new image version deliberately. Prevent permanent deletion while a draft, current publication or restorable publication references it. Keep unused images manageable in the library.                                             |
| Past-concert boundary      | A concert becomes past after the end of its final performance's calendar date in Europe/Stockholm. This avoids archiving an event while its final performance is taking place without requiring end-time entry.                           |
| Shared editing groups      | Publish choir details per subchoir, contacts as a contact list, and FAQs as an ordered list. Label their shared effects in the admin. Keep low-frequency global branding/social settings in code initially.                               |
| Shared copy                | Recruitment status/application links and rehearsal facts are shared data. Keep front page-specific hero/composition editing separate from evergreen wording on other pages.                                                               |
| Admin layout               | A simple navigation with Front page, Concerts, Recruitment, Choirs, Contacts, FAQs and Images; explicit Save draft, Preview, Publish and Restore actions.                                                                                 |

The front page decision ticket still requests a rough interaction prototype, and the access/media tickets retain the unresolved details above. This draft does not close them or claim that prototype feedback has happened. A first implementation preview can supply that feedback if the user chooses to proceed directly with these defaults.

## Migration and existing site behavior

- Extend the current Drizzle schema through reviewed migrations. Preserve the concert/performance relationship and timezone-aware times; add the auth, publication and media data needed by this spec.
- Import the curated content from `src/content/site.ts` and relevant page/component copy with a repeatable, explicit seed/import command. Do not overwrite edited production content on subsequent deployments. Do not seed or contact production services during a normal build.
- Preserve `/konserter/julkonsert-2026/` when moving concert detail rendering to a dynamic slug route. Preserve other existing public paths, metadata and structured information.
- Replace the single hardcoded concert, fixed public-path list and static sitemap assumptions with published-content queries where needed. Review the navigation prefetch strategy as the concert collection grows.
- Keep immutable history text, public branding assets and the current visual identity in code. Migrate editable photos into the library without losing recorded credits.
- Replace static-export-specific preview/check scripts, production browser-test setup and CI assumptions with checks against the server-backed production build. Keep meaningful link, accessibility and navigation coverage.
- Use separate preview/test and production data and storage configuration. Test the real image-upload/delivery path on a Vercel preview before launch.
- Document environment variables, database migrations, owner setup/recovery, media configuration, backups and deployment steps without committing secrets. Production deployment and domain switching follow implementation validation.

## Implementation sequence

These are build slices, distinct from the wayfinder decision tickets. Create implementation tickets from this sequence when starting development.

| Slice                              | Deliverable                                                                                                                                                                                                                     | Completion evidence                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Server, login and one concert**  | Server-backed runtime, auth/schema migrations, owner setup, protected admin, and one complete concert draft → preview → publish → restore flow. Seed the existing concert and render it from published data at its current URL. | Real browser flow proves drafts stay private, unrelated drafts stay unpublished, owner access is enforced and restore returns the previous live concert. |
| **Media**                          | Private Blob library, authorized direct uploads, alt/credit editing, image delivery and version retention.                                                                                                                      | Verify anonymous draft-image denial, owner preview, public delivery after publication, reuse and restore with the original image intact.                 |
| **Concert collection**             | Concert CRUD, performance/price editing, upcoming listing, archive, dynamic slugs and metadata.                                                                                                                                 | Multiple concerts and performances work; archive/time boundaries and unknown/draft slugs behave correctly.                                               |
| **Recruitment and shared content** | Joint recruitment round with external form link, contacts, choir details and FAQs.                                                                                                                                              | Changes propagate consistently, closed recruitment remains informative, and publication stays independent between editing groups.                        |
| **Front page**                     | Hero editing, reorder/show-hide controls, featured-concert choice, seasonal fallbacks and draft preview.                                                                                                                        | Review the editing interaction; confirm section order/visibility, a fixed hero, no draft leaks and correct fallback with no upcoming concerts.           |
| **Deployment and handoff**         | Server-build CI/tests, migration/import documentation, preview validation, backups/recovery instructions and production configuration.                                                                                          | Repository checks and production-build browser tests pass; Vercel preview demonstrates login, publishing and real uploads before any domain switch.      |

Start with the first slice rather than implementing all database tables and editors before any complete workflow can be reviewed.

## Verification

Run the repository's type, lint and formatting checks. Add focused integration/browser coverage for authorization, draft isolation, independent publication/restore, published-reference validation, private media and seasonal behavior. Use a real test database for publication transactions and migrations. Keep existing mobile navigation, accessibility and reduced-motion behavior covered when switching the build target. Do not add tests that merely repeat markup or implementation details.

The work is ready for launch when the owner can complete the editing flows against a production build, the public site only serves published content, existing public URLs/design work, backups/recovery are documented, and the real Vercel storage path has been verified. This document does not imply that implementation or deployment has begun.
