# 01: Run an isolated local site and sign in as the owner

**What to build:** Start the server-backed site against disposable local PostgreSQL, bootstrap/recover a single owner and sign into a protected, responsive admin shell.

**Blocked by:** None (can start immediately).

**Status:** resolved

Claimed by `codex/admin-owner-login`; approved seams: lifecycle/owner CLI, HTTP authentication/admin boundaries, desktop/mobile browser workflow. Real disposable Docker PostgreSQL required.

- [x] Replace static-export runtime assumptions enough to run and test this slice; keep existing public routes working.
- [x] Review/apply Drizzle auth and permission migrations. Use Better Auth email/password, disable public registration, and separate identity from administration permission for future explicit OIDC linking; do not implement OIDC.
- [x] Supply controlled owner-create/password-reset commands using Better Auth password handling, secret prompts and no secret logging. Exercise with disposable test identities; do not provision a real owner as an implementation side effect.
- [x] Supply repeatable start, migration, explicit seed, test and targeted cleanup commands. Demonstrate concurrent worktree isolation and preservation of unrelated local resources.
- [x] Verify login, logout, invalid/expired sessions and authenticated non-owner denial at the server boundary, plus private/noindex admin responses and exclusion from public navigation/prefetch/sitemap.
- [x] Establish server-build/browser checks needed by this flow now, rather than waiting for final handoff.

## Answer

Implemented in `1dc79a8`; latest integration tip `84e5db4` merged in `f24a117`.

- Server-backed runtime preserves all nine public URLs and their existing Swedish presentation. Admin has its own focused desktop/mobile shell, independent of public navigation and prefetch.
- Better Auth 1.7.17 email/password uses reviewed additive Drizzle migrations. Public registration and implicit identity linking are disabled. The singleton website-owner permission is separate from login identity.
- Controlled owner creation/recovery use hidden secret prompts (or explicit protected stdin), Better Auth hashing, transactions and single-owner enforcement. Recovery invalidates outstanding sessions. Only disposable `example.test` identities were provisioned.
- Disposable PostgreSQL uses unique container names, automatically allocated database/application ports, temporary storage and ownership-verified cleanup. Existing Compose resources/volumes are preserved. Migration and explicit seed commands are repeatable; seed is a documented no-op until the concert import ticket.
- `bun run check` passes. `bun run test:lifecycle` passes against two concurrent real PostgreSQL containers, proving removal of one preserves the other. `bun run test:server` passes after integration: two owner CLI tests, seven HTTP boundary tests, nine public-page language/landmark/link/asset audits and 26 production-build desktop/mobile browser tests, including prepared navigation and reduced motion. Migrations and seed run twice; build succeeds without auth/database environment variables.
- HTTP evidence covers anonymous/forged/expired sessions, signed-in non-owner denial, login/logout, disabled registration, incorrect passwords, password recovery/session revocation and private/noindex admin responses. Browser regression evidence also verifies credentials stay out of URLs when JavaScript is unavailable.
- Red→green evidence: missing lifecycle command → passing real Docker isolation; missing owner command → passing controlled setup; absent protected endpoint (404) → validated anonymous denial (401); unsafe pre-hydration GET submission → safe POST submission.
- Next development runtime verification reports no compilation issues or config/session errors; React inspection confirms the focused admin boundary. Desktop/mobile login and shell screenshots were visually inspected and accepted by orchestration.

No local environment blockers remain. No production account, existing local database volume, hosted preview or production deployment was modified. Hosted login/media/publication verification remains the explicitly deferred final-handoff gate.
