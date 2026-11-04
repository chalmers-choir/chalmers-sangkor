# 04: Safely reuse, replace and remove library images

**What to build:** Reuse one image across content, deliberately select replacement versions and remove only unused media without breaking live or restorable content.

**Blocked by:** 03.

**Status:** ready-for-agent

- [ ] Prevent permanent deletion while any working, current or previous snapshot references a version, including race conditions with publication/restore.
- [ ] Prove replacing an image on one concert does not change another reference and restoring returns the original image and editorial metadata.
- [ ] Provide clear library usage/deletion feedback; verify replacement, focal point and cleanup workflows on desktop/mobile.
