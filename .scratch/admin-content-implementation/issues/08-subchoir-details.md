# 08: Edit each subchoir's details and photograph

**What to build:** Edit, preview, publish and restore each subchoir independently, including description, rehearsal facts and reusable photos.

**Blocked by:** 03.

**Status:** resolved

- [x] Import existing editable choir copy and photos with recorded credits; retain immutable history text, existing history routes, branding and choir colors in code.
- [x] Show published facts consistently across choir cards/details and the existing rehearsal FAQ; validate image references and placement focal points.
- [x] Verify one choir's publication does not publish another choir's draft, retained media restores correctly and desktop/mobile editing works.

## Answer and evidence

Each fixed subchoir has its own description, rehearsal information and reusable photo draft, preview, publication and previous-publication restore. Fixed names, voices, history, colors and headings remain in code. Selected photo alt text and known credit are snapshotted from the library; existing originals have no recorded credit and remain blank. The explicitly invoked seed imports the original private photos and initial content without overwriting edits.

Published data feeds choir cards, history details, recruitment rehearsal panels and the existing FAQ. The focused editor uses only the owner-approved fields; focal-point controls in the older checklist are superseded by review-changes.md. HTTP boundary tests cover authorization, image validation and snapshots, independent publication, rehearsal propagation, restore and repeated seed. Production browser tests cover edit, preview, publish and restore at desktop and mobile sizes. Screenshots: `.local/screenshots/desktop-choir-editor-afterScrollTop.png`, `.local/screenshots/desktop-choir-preview-afterScrollTop.png`, `.local/screenshots/mobile-choir-editor-afterScrollTop.png`, `.local/screenshots/mobile-choir-preview-afterScrollTop.png`. Hosted verification remains deferred.
