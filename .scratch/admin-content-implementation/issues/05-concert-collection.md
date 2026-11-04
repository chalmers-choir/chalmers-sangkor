# 05: Manage multiple concerts, performances and the archive

**What to build:** Create and edit multiple concerts, navigate their public detail pages and see correct upcoming/archive listings.

**Blocked by:** 02.

**Status:** ready-for-agent

- [ ] Extend the proven concert editor to collection operations, multiple performances and displayed prices; make any removal action explicit and reference-safe. Preserve the existing Christmas concert URL.
- [ ] Use published-only dynamic slug queries, metadata/structured information, sitemap entries and bounded navigation prefetching. Draft/unknown slugs must not leak content.
- [ ] A concert becomes past after the final performance's calendar day ends in Europe/Stockholm. Verify timezone/DST boundaries and time passing without republishing.
- [ ] Exercise several concerts, empty states and independent drafts in desktop/mobile browser tests. Integrate the media selector once available; media is not a gate for the collection behavior itself.
