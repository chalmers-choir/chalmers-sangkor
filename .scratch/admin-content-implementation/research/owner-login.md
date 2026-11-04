# Owner authentication handoff

Implemented in `1dc79a8`, integration research merged in `f24a117`.

- `src/lib/auth/server.ts`: lazy Better Auth/Drizzle configuration and `requireWebsiteOwner(headers)`. Call this guard beside every new admin read, write, preview and upload; use its 401/403 error at HTTP boundaries. No auth/database configuration is evaluated during build.
- `src/db/schema.ts` / `drizzle/0001_owner-auth.sql`: Better Auth core identity/session/account/verification schema and singleton `websiteAdministrator` permission. Existing concert foundation is unchanged. Add future publication migrations after this migration.
- `src/app/(public)/layout.tsx`: URL-transparent public chrome and prefetch boundary. Public page files moved without copy changes. `src/app/admin/layout.tsx` owns focused admin chrome and noindex metadata; `src/proxy.ts` sets private/no-store/noindex headers, independently of authorization.
- `src/app/api/auth/[...all]/route.ts`: trims Next's trailing slash before Better Auth routing. Preserve this normalization while public URLs keep trailing slashes.
- `scripts/local-db.ts`: isolated tmpfs PostgreSQL lifecycle with label/token ownership checks and per-directory operation lock; `.local/runtime.env` holds generated local config. Do not use or tear down the unrelated persistent Compose volume.
- `scripts/owner.ts`: create/reset controlled owner, using Better Auth's public crypto hash and transactional SQL; no owner setup during install/build/start/seed. `scripts/seed.ts` is an explicit no-op until ticket 02 imports curated content.
- `scripts/test-server.ts`: mandatory disposable Docker production-build pipeline. Builds with `.next-build` to preserve dev `.next`, starts the real server, runs CLI/HTTP/public-page/browser seams, cleans up its exact resources. Mutating fixtures refuse non-disposable/non-loopback configuration.
- `tests/integration/`: owner CLI and HTTP auth boundaries; database access only arranges fixture identity/expiry, assertions use public CLI/HTTP. `tests/admin.spec.ts`: desktop/mobile owner login/logout, overflow and safe POST before hydration. `tests/navigation.spec.ts`: existing public browser checks adapted to RSC request headers instead of export `.txt` payloads.

Validation: repository type/lint/format checks, real Docker isolation, 2 owner CLI tests, 7 HTTP tests, 9 public-page audits and 26 production browser cases pass. Next MCP reports compilation issues `[]` and config/session errors `[]`; scoped agent-browser React tree shows `AdminLayout`/`LoginForm` without public prefetch. Screenshots are local ignored evidence at `.local/screenshots/{desktop,mobile}-{login,shell}.png`.

Installed guides read: authentication, route handlers, Proxy, headers, route groups and allowedDevOrigins. Better Auth docs checked for current standalone Drizzle adapter and email/password configuration. OIDC and all publication/media/editor work remain for their own tickets.
