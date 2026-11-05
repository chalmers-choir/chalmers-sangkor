# 09: Edit and order FAQs without duplicating rehearsal facts

**What to build:** Edit question/answer copy and order, then preview, publish and restore the FAQ list as one shared unit.

**Blocked by:** 08.

**Status:** resolved

- [x] Explicitly import current FAQs and preserve the accessible public accordion.
- [x] Keep rehearsal answers driven by published choir facts rather than copied draft or stale strings; preserve useful editorial control over surrounding FAQ copy.
- [x] Verify keyboard/mobile ordering, independent draft/restore behavior and consistency after a rehearsal update. The dependency on 08 establishes the shared rehearsal representation first.

## Answer and evidence

The FAQ list is one independent publication unit with question and answer editing, add/remove and keyboard-operable ordering. The rehearsal entry has a stable identity, an optional editorial introduction and a read-only explanation linking to choir editing; its facts always use published choir data. The explicit seed imports current FAQs only when absent and preserves later edits. Private preview renders the same accordion with the saved FAQ draft and published choir facts.

The disposable PostgreSQL and protected HTTP tests cover authentication, private drafts, repeated import, ordering, choir draft isolation and publication propagation, publishing and restore. Desktop and mobile browser tests exercise actual editing, keyboard ordering, private preview, publish and restore. Screenshots after scrolling to the top: `.local/screenshots/desktop-faqs-editor-afterScrollTop.png`, `.local/screenshots/desktop-faqs-preview-afterScrollTop.png`, `.local/screenshots/mobile-faqs-editor-afterScrollTop.png`, `.local/screenshots/mobile-faqs-preview-afterScrollTop.png`. Next.js development diagnostics showed no compilation or runtime errors. Hosted verification remains deferred.
