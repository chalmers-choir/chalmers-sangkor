# 01: Run an isolated local site and sign in as the owner

**What to build:** Start the server-backed site against disposable local PostgreSQL, bootstrap/recover a single owner and sign into a protected, responsive admin shell.

**Blocked by:** None (can start immediately).

**Status:** claimed

Claimed by `codex/admin-owner-login`; approved seams: lifecycle/owner CLI, HTTP authentication/admin boundaries, desktop/mobile browser workflow. Real disposable Docker PostgreSQL required.

- [ ] Replace static-export runtime assumptions enough to run and test this slice; keep existing public routes working.
- [ ] Review/apply Drizzle auth and permission migrations. Use Better Auth email/password, disable public registration, and separate identity from administration permission for future explicit OIDC linking; do not implement OIDC.
- [ ] Supply controlled owner-create/password-reset commands using Better Auth password handling, secret prompts and no secret logging. Exercise with disposable test identities; do not provision a real owner as an implementation side effect.
- [ ] Supply repeatable start, migration, explicit seed, test and targeted cleanup commands. Demonstrate concurrent worktree isolation and preservation of unrelated local resources.
- [ ] Verify login, logout, invalid/expired sessions and authenticated non-owner denial at the server boundary, plus private/noindex admin responses and exclusion from public navigation/prefetch/sitemap.
- [ ] Establish server-build/browser checks needed by this flow now, rather than waiting for final handoff.
