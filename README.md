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
bun --env-file=.local/runtime.env run owner create you@example.com
bun run local:media dev
```

`local:up` prints the application port and writes a permission-restricted,
ignored `.local/runtime.env`. Open its `BETTER_AUTH_URL` and add `/admin/` for
login. The owner command prompts twice for a hidden password (12–128 characters).
No real owner is created by install, build, start, migration or seed.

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
public link/landmark checks, and Playwright desktop/mobile workflows. Browser
workflows run serially against shared fixtures.
The same server/database restarts between the deliberate authentication burst
and browser tests, preserving the real login rate limit. It stops its server and removes only its
own container in `finally`. A failed check leaves traces in `test-results/`.
It uses `.next-build` so a running development server's `.next` stays intact.
Install a browser once with `bunx playwright install chromium` if needed.

For manual production-server checks using your disposable database and a real configured private Blob store (the local fixture launcher only runs `dev` and `seed`):

```sh
bun run build
bun --env-file=.local/runtime.env run start
bun --env-file=.local/runtime.env run check:server
```

Deploy the server build to Vercel only after the checks in [operations](docs/operations.md), using a separate Neon database and explicit `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` and `DATABASE_URL`. This is not a static
export; `out/` is no longer produced. Builds never migrate, seed or create an owner and use local fonts/photos.
Current prerendering requires content database and private Blob access; the
service-free-build requirement remains blocked as documented in
[operations](docs/operations.md#known-verification-blockers). No production deployment or domain
switch has occurred. Hosted login/media/publication proof remains a later gate.

## Content persistence and authentication

Public content and published media use `DATABASE_URL` independently of owner
login. The server lazily shares one database connection pool across editorial,
publication, media and authentication services; stores and requests do not open
new pools. CLI commands own and close their separate connections. Keep runtime
and migration URLs selected as described in [operations](docs/operations.md).
Private originals additionally require the private Blob configuration.

`BETTER_AUTH_URL` and `BETTER_AUTH_SECRET` configure the existing password login
and protected owner workflows. They are not required to initialize content
storage, serve public content/media or warm published images. Keep them configured
for administration. This separation does not enable Hub login or change owner
permissions, account tables, publications or media objects.

## Owner setup and recovery

Public registration is disabled. Identity records and the single website-owner
permission are separate; signing in alone never grants website administration.
Implicit account linking is disabled. OIDC is future work.

```sh
bun --env-file=.local/runtime.env run owner reset-password you@example.com
```

Recovery requires the exact existing owner's email, prompts for a hidden new
password, uses Better Auth's password hashing, updates transactionally and
revokes all existing sessions. A second owner creation is refused. Unknown
emails do not acquire permission or change credentials. Store deployment secrets
outside Git. Use a fresh random `BETTER_AUTH_SECRET` of at least 32 characters
and an HTTPS `BETTER_AUTH_URL` in hosted environments. Never pass a password as
an argument or environment variable. For controlled automation only,
`--password-stdin` accepts one password line from a protected pipe; passwords
are never printed by the command. Email recovery is deferred until mail delivery
is configured.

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
- `src/lib/concerts/`, `src/app/admin/concert/`: concert validation, owner editor
  and private noindex preview using the real public presentation.
- `src/components/`: shared site sections, responsive navigation, accessible FAQ,
  shadcn primitives, Motion interactions, and React Bits text animation.
- `src/app/globals.css`: responsive design and KK/MK/DK color tokens.
- `src/app/admin/`, `src/lib/auth/`: owner login and protected administration.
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
