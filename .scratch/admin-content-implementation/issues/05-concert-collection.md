# 05: Manage multiple concerts, performances and the archive

**What to build:** Create and edit multiple concerts, navigate their public detail pages and see correct upcoming/archive listings.

**Blocked by:** 02.

**Status:** claimed

- [ ] Extend the proven concert editor to collection operations, multiple performances and displayed prices; make any removal action explicit and reference-safe. Preserve the existing Christmas concert URL.
- [ ] Use published-only dynamic slug queries, metadata/structured information, sitemap entries and bounded navigation prefetching. Draft/unknown slugs must not leak content.
- [ ] A concert becomes past after the final performance's calendar day ends in Europe/Stockholm. Verify timezone/DST boundaries and time passing without republishing.
- [ ] Exercise several concerts, empty states and independent drafts in desktop/mobile browser tests. Integrate the media selector once available; media is not a gate for the collection behavior itself.

## Owner review amendment

Implement the concert section of the authorized owner-review corrections before the remaining backlog. Deliver collection creation, independent draft/preview/publish/hide/show, four editable copy fields, existing prices/venue/performance groups and automatic published upcoming front-page selection. No concert restore or image-text/image/focal controls. Use derived/fixed presentation copy; preserve existing data and original URL. Hidden or draft concerts must not appear in public detail, listings, front page, metadata or sitemap. Hide/show must not publish a working draft. Full details are recorded in the feature review correction note.
