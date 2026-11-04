# 05: Manage multiple concerts, performances and the archive

**What to build:** Create and edit multiple concerts, navigate their public detail pages and see correct upcoming/archive listings.

**Blocked by:** 02.

**Status:** resolved

- [x] Extend the proven concert editor to collection operations, multiple performances and displayed prices; make any removal action explicit and reference-safe. Preserve the existing Christmas concert URL.
- [x] Use published-only dynamic slug queries, metadata/structured information, sitemap entries and bounded navigation prefetching. Draft/unknown slugs must not leak content.
- [x] A concert becomes past after the final performance's calendar day ends in Europe/Stockholm. Verify timezone/DST boundaries and time passing without republishing.
- [x] Exercise several concerts, empty states and independent drafts in desktop/mobile browser tests. Concert photo controls are deferred by the owner amendment; existing images are retained and new entries need no image.

## Owner review amendment

Implement the concert section of the authorized owner-review corrections before the remaining backlog. Deliver collection creation, independent draft/preview/publish/hide/show, four editable copy fields, existing prices/venue/performance groups and automatic published upcoming front-page selection. No concert restore or image-text/image/focal controls. Use derived/fixed presentation copy; preserve existing data and original URL. Hidden or draft concerts must not appear in public detail, listings, front page, metadata or sitemap. Hide/show must not publish a working draft. Full details are recorded in the feature review correction note.

## Answer / evidence

Implemented a concert collection with generated stable addresses, independent incomplete drafts and previews, explicit publication replacement and temporary hide/show. Concert restore is rejected in the protected HTTP API and service; other publishing groups retain restore. Visibility remains independent when publishing a replacement while hidden, and hide/show never publishes a working draft. Only name, short description, one long description and payment copy are editable alongside venue/address, optional HTTPS ticket URL, performances and displayed prices. New concerts begin without old dates, ticket links, conductor names or images. The original Christmas address, retained image metadata and edited legacy long text survive repeated import.

Public detail/metadata, listings, sitemap and media delivery use visible published snapshots. All upcoming concerts appear on the homepage in next-performance order, with a prominent next entry and compact links for the rest; no-upcoming state links to the archive. The final performance's Stockholm calendar day determines archive membership at request time, including DST boundaries, without republishing. Transition photo names are specific to each concert.

TDD evidence: new incomplete-draft/readiness/visibility service test failed before the collection contract/store existed, then passed on disposable PostgreSQL. Hidden replacement publication also failed before independent visibility was retained, then passed. Repository checks passed; Drizzle regeneration reported no changes. The production runner migrated and imported twice, built without database/auth/Blob credentials, passed 17 service/contract/import and 15 HTTP/auth/real installed SDK callback tests, checked all 9 public pages, and passed all 34 desktop/mobile browser tests. Focused follow-up service and HTTP checks verify hidden → publish → show and the hidden-publication status message. Next MCP reported no compilation/config/runtime errors; the scoped browser inspected the collection/editor and React tree. Screenshots after scrolling to the top were visually reviewed under `.local/screenshots/{desktop,mobile}-concert-{editor,preview,published}.png`; long-title mobile wrapping is covered.

Merged the latest integration branch before verification. Task-owned production databases/servers are removed by the runner; task development resources were removed after final checks. Root review application/database resources were untouched. Hosted verification remains explicitly deferred; ticket 03 remains unresolved pending its amended final review/handoff.
