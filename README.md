# Chalmers Sångkör

A new public website for Chalmers Sångkör. Swedish content, the shared black
identity, and blue (KK), green (MK), and yellow (DK) subchoir accents. Built with
Next.js App Router, React, shadcn/ui, Tailwind CSS, Motion, and an adapted React
Bits BlurText animation.

The site runs as one server-backed Next.js application. The owner can edit and publish concerts, choirs, front-page content, FAQs, contacts and recruitment through `/admin/`. Ticket purchases go to Nortic and booking uses email.

## Run locally

Requires Bun 1.4.3+, Node.js 22.14+ and Docker for disposable PostgreSQL.
Every checkout gets its own randomly named container and automatically allocated
database/application ports. Existing Compose databases and volumes are untouched.

```sh
bun install --frozen-lockfile
bun run local:up
bun --env-file=.local/runtime.env run db:migrate
bun run local:media seed
bun run local:media dev
```

`local:up` prints the application port and writes a permission-restricted,
ignored `.local/runtime.env`. Open its `SITE_URL` and add `/admin/` for
login, then choose **Logga in som ägare** under Utvecklingsinloggning. The
buttons appear only under `next dev` with `CHOIR_DEV_SIGN_IN=true` (written by
`local:up`) and a local `DATABASE_URL`; the first click seeds a local owner, and
**Logga in utan behörighet** exercises the 403 path. No real owner is created by
install, build, start, migration or seed.

```sh
bun run local:status
bun run local:down
```

Cleanup verifies the exact container's ownership label/token before removal.
Only that container is deleted; its database is in temporary memory, with no
persistent volume. Data is discarded on cleanup. Never use Docker prune for
this workflow. `compose.yaml` and legacy `db:up`/`db:down` remain available for
existing persistent databases, but are not used by disposable development/tests.
Multiple worktrees can run `local:up` concurrently. A second `up` in the same
checkout refuses to overwrite its environment; stop the app before cleanup. The simulated media fixture is separate; capture its
ownership token and remove only its matching directory as shown in
[operations](docs/operations.md).

The explicit seed imports the initial concert, choirs, FAQs, contacts, recruitment, front page and their images when their publication units are absent. Repeated
runs preserve edited drafts, publications and credentials. Additive migrations
retain existing concert/performance rows and associate the original concert
with its publication unit. Versioned snapshots are authoritative for rendering.

## Concert editing and publication

Each concert has a private draft and an independent published version. Save draft validates copy, prices and performances without altering live content. Preview is owner-only, private and unindexed. Swedish
date/time controls preserve timezone-aware instants; public times are always
rendered in Europe/Stockholm. Concert copy, prices and performances move as one
independent snapshot. Hide and show preserve the published version and do not publish a draft. Previous publications cannot be restored; image selection uses the image library.

Every protected read and mutation validates the session and owner permission.
Saving or activating a stale version rejects the change. The shared publication
contract invokes reference validation inside each save/import/activation
transaction, including locked ready immutable image references.

Public concert reads are request-time database reads, without a shared data
cache or Full Route Cache. Server Actions request `revalidatePath` for home, list
and detail to invalidate the owner's previously visited/prefetched route state.
A durable pending revision is committed with activation. A synchronous refresh
failure reports that publication succeeded but refresh is pending; the editor's
retry only requests invalidation and never repeats publication. Pending
work remains available after a process restart. A successful request does not
verify global propagation. Other already-open browsers receive no invalidation
push and can need another navigation or reload. The owner browser test exercises
a warmed route and an anonymous browser explicitly reloads to observe publication.

## Production and checks

```sh
bun run check
bun run test:lifecycle
bun run test:server
```

`test:server` creates fresh disposable Docker PostgreSQL, migrates twice, runs
the seed twice, creates only an `example.test` owner through the real CLI, builds
with the disposable database and fixture storage, starts the production server and
runs transactional publication/concurrency/recovery and HTTP authorization checks,
public link/landmark checks, and Playwright desktop and mobile workflows. The
production server restarts after the authentication burst and between browser
batches. The database stays in place, and publication recovery runs last because
it changes shared fixtures. The runner stops its server and removes its
disposable container in `finally`. A failed check leaves traces in `test-results/`.
It uses `.next-build` so a running development server's `.next` stays intact.
Install a browser once with `bunx playwright install chromium` if needed.

For manual production-server checks using your disposable database and a real configured private Blob store (the local fixture launcher only runs `dev` and `seed`):

```sh
bun run build
bun --env-file=.local/runtime.env run start
bun --env-file=.local/runtime.env run check:server
```

Deploy the server build to Vercel only after the checks in [operations](docs/operations.md), using a separate Neon database and explicit `SITE_URL` and `DATABASE_URL`. This is not a static
export; `out/` is no longer produced. Normal builds neither seed nor connect to
the database and use local fonts/photos. No production deployment or domain
switch has occurred. Hosted login/media/publication proof remains a later gate.

## Owner sign-in

There are no passwords and no public registration. An operator creates the
single owner once, then issues a single-use sign-in code whenever the owner
needs to log in:

```sh
bun --env-file=.local/runtime.env run owner create you@example.com
bun --env-file=.local/runtime.env run owner sign-in-code you@example.com
bun --env-file=.local/runtime.env run owner revoke-sessions you@example.com
```

A code is 12 characters (60 bits), valid for 15 minutes, used once, and
replaced by the next code issued; only its SHA-256 is stored. Sessions last 8
hours in an HttpOnly cookie, and only the token's SHA-256 is stored.
`revoke-sessions` ends every session and outstanding code. Signing in alone never
grants administration: permission is a separate single-owner row. Identities are
keyed by issuer and subject, so CSK Hub OIDC can be added as another issuer later.
Use an HTTPS `SITE_URL` in hosted environments; the cookie is then `__Host-`
prefixed and `Secure`.

Every admin endpoint must call `requireWebsiteOwner` beside the protected
operation. Layout redirects and privacy headers do not authorize data access.
Sessions are validated against PostgreSQL, not a cookie cache. Owner sessions
expire after eight hours; recovery and logout invalidate the server session.
Admin/auth responses are private/no-store and noindex, admin routes are absent
from public navigation, sitemap and prefetch, and robots excludes admin/API.
The login form uses POST even before hydration or with JavaScript unavailable.

### TypeScript 7

`bunx tsc --version` reports **7.0.2**. `bun run typecheck` uses that native
compiler. Microsoft’s [side-by-side setup](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0)
installs TypeScript 7 as `@typescript/native` and aliases `typescript` to the
TypeScript 6 compatibility API needed by ESLint and Next.js integrations. The
compatibility package does not replace the native `tsc` command.

## Private images

The initial concert, choir and front-page photos are imported explicitly into a private Blob store. `db:seed`
requires its server-only `BLOB_READ_WRITE_TOKEN`; normal builds need no database,
auth or Blob credentials. For disposable local editing with simulated storage,
use `bun run local:media seed` and `bun run local:media dev` after local migration.
The full test-server pipeline selects its own isolated storage fixture boundary.
See [private image operations](docs/private-media.md) for upload limits, owner
recovery, cache/reference behavior and the deferred hosted pre-launch checklist.

## Database migrations

```sh
bun --env-file=.local/runtime.env run db:generate --name=describe-your-change
bun --env-file=.local/runtime.env run db:migrate
bun --env-file=.local/runtime.env run db:check
```

Review generated SQL before applying it. The existing concert/performance
foundation is preserved. Auth adds user/session/account/verification tables and
a separate singleton owner permission. No migration creates a user. Use a
separate administrative connection for reviewed Neon migrations and a runtime
connection for the application. See [operations](docs/operations.md) for connection separation, backup and recovery.

## Content and structure

- `src/app/(public)/`: home, concert listing/detail, recruitment, booking/contacts, about,
  three choir histories, sitemap, robots, and 404.
- `src/content/`: initial import data and fixed presentation copy. Editable public content renders published database snapshots.
- `src/lib/publication/`: reusable typed working/current contract with
  expected-version conflicts, transactional reference checks and durable refresh state.
- `src/lib/concerts/`, `src/app/admin/concert/`: validation, owner editor with
  separate forms for concert details, performances and tickets, and private
  noindex preview using the public presentation.
- `src/lib/media/`: private image uploads, version retention and delivery.
  `delivery.ts` handles reads for public images and owner previews.
- `src/components/`: shared site sections, responsive navigation, accessible FAQ,
  shadcn primitives, Motion interactions, and React Bits text animation.
- `src/app/globals.css`: public stylesheet entry point. Its imports in
  `src/app/styles/` follow cascade order.
- `src/app/admin/`, `src/lib/auth/`: owner login and protected administration.
  `PublicationRecovery.tsx` handles editor actions and draft recovery.
- `src/db/`, `drizzle/`: PostgreSQL foundation and reviewed auth migrations.
- `docs/source-inventory.json`: public URLs, image references and links captured
  from the live WordPress site on 3 November 2026.
- `docs/asset-sources.json`: origin of each reused choir image/logo.

Existing current page paths are preserved, including `/om-oss/*-historia/` and
`/konserter/julkonsert-2026/`. The old WordPress `?page_id=73` URL needs a redirect
to `/om-oss/` in the eventual host configuration; static exports cannot implement
query-based redirects. Older unpublished posts, media attachments, WordPress
backend/plugins and historical concert URLs were not migrated.

The source snapshot contains the November 27–28, 2026 Christmas concert and the
closed autumn recruitment period. This is editorial content, not a live feed;
update it as the season changes. Choir history pages contain concise edited
summaries of the old site’s longer historical texts.

## Design, accessibility and assets

The interface supports mobile layouts, keyboard navigation, a skip link, visible
focus, current-page indicators, descriptive image text and reduced-motion
preferences. The mobile menu uses shadcn’s focus-managed dialog. The headline
remains visible without JavaScript. No analytics, tracking embeds, or third-party
browser font requests are included.

Photos and choir marks remain the property of their original owners. Preserve
credits and confirm the recorded attribution before launch. Event imagery is
credited to CFFC / Hannah Oliv; the Valborg photo to Eric Ljungberg / CFFC as on
the source homepage. Other photo credits were not specified on the source pages.

Bricolage Grotesque and DM Sans are self-hosted through their Fontsource packages;
license notices are included in those packages. React Bits source is adapted for
this website; its full license is in `docs/licenses/react-bits.md`. shadcn/ui
components were generated with the official CLI. Design notes: `docs/design.md`.

## Navigation and mobile browser styling

Native React View Transitions animate route changes and matching choir/concert
photos. The bounded public inventory is warmed after hydration, with a Save-Data/slow-connection
opt-out. Static pages are prepared fully; request-time concert pages can read live
content on navigation, and visible concert action links request full prefetch. Reduced-motion and
unsupported browsers retain normal navigation. A black browser canvas and
safe-area padding extend the header/footer into mobile edges.

```sh
bun run build
bunx playwright install chromium
bun run test:navigation
```

The navigation tests run against the production server build. Details and the
navigation map are in `docs/navigation.md`.
