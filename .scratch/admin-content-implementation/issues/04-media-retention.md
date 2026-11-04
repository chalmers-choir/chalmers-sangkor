# 04: Safely reuse, replace and remove library images

**What to build:** Reuse one image across content, deliberately select replacement versions and remove only unused media without breaking live or restorable content.

**Blocked by:** 03.

**Status:** ready-for-agent

- [ ] Prevent permanent deletion while any working, current or previous snapshot references a version, including race conditions with publication/restore.
- [ ] Prove selecting a replacement version for one content item does not change another reference. Verify original-image restore using a restorable shared unit (for example a subchoir), not concerts: the owner removed concert restore and deferred concert image controls.
- [ ] Provide clear library usage/deletion feedback; verify replacement and cleanup workflows on desktop/mobile. Keep advanced placement controls out of the concert editor; current and working concert image references remain protected even though concert restore was removed.
