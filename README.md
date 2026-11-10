# Chalmers Sångkör

A new public website for Chalmers Sångkör. Swedish content, the shared black
identity, and blue (KK), green (MK), and yellow (DK) subchoir accents. Built with
Next.js App Router, React, shadcn/ui, Tailwind CSS, Motion, and an adapted React
Bits BlurText animation.

The site runs as one server-backed Next.js application. Maintainers sign in with CSK Hub and use granted permissions to edit concerts, choirs, front-page content, FAQs, contacts and recruitment through `/admin/`. Ticket purchases go to Nortic and booking uses email.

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
ignored `.local/runtime.env`. Local sign-in uses a controlled OIDC issuer on the
adjacent port; it is only for local development and automated checks. No local
password account or website session is created in PostgreSQL.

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
checkout refuses to overwrite its environment; stop the app before cleanup. The private local media directory is separate; capture its
ownership token and remove only its matching directory as shown in
[operations](docs/operations.md).

The explicit seed imports the initial concert, choirs, FAQs, contacts, recruitment, front page and their images when their publication units are absent. Repeated
runs preserve edited drafts, publications and credentials. Additive migrations
retain existing concert/performance rows and associate the original concert
with its publication unit. Versioned snapshots are authoritative for rendering.

## Concert editing and publication

Each concert has a private draft and an independent published version. Save draft validates copy, prices and performances without altering live content. Preview requires the concert management grant, is private and unindexed. Swedish
date/time controls preserve timezone-aware instants; public times are always
rendered in Europe/Stockholm. Concert copy, prices and performances move as one
independent snapshot. Hide and show preserve the published version and do not publish a draft. Previous publications cannot be restored; image selection uses the image library.

Every protected read and mutation validates the session and the matching Hub grant.
Saving or activating a stale version rejects the change. The shared publication
contract invokes reference validation inside each save/import/activation
transaction, including locked ready immutable image references.

Public concert reads fill tagged caches at runtime, after the static shell.
Builds contain no database snapshots. Server Actions expire the publication tag
and request `revalidatePath` for home, list and detail to invalidate the owner's
previously visited/prefetched route state.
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
the seed twice, builds without content-service credentials, starts
the production server and a controlled OIDC issuer, and runs publication,
concurrency, recovery and HTTP authorization checks,
public link/landmark checks, and Playwright desktop/mobile workflows. Browser
workflows run serially against shared fixtures.
The same server/database restarts between the deliberate authentication burst
and browser tests, preserving the real login rate limit. It stops its server and removes only its
own container in `finally`. A failed check leaves traces in `test-results/`.
It uses `.next-build` so a running development server's `.next` stays intact.
Install a browser once with `bunx playwright install chromium` if needed.

For manual production-server checks, use your disposable database and its private `MEDIA_DIRECTORY` (the local media launcher only runs `dev` and `seed`):

```sh
bun run build
bun --env-file=.local/runtime.env run start
bun --env-file=.local/runtime.env run check:server
```

For Docker/Portainer deployment, image publishing and the public-release checklist,
see [infrastructure](infrastructure/README.md). Deploy only after the checks in
[operations](docs/operations.md), using a separate production database and environment-specific `WEBSITE_URL`, OIDC client settings, `WEBSITE_SESSION_SECRET` and `DATABASE_URL`. This is not a static
export; `out/` is no longer produced. Builds never migrate, seed or create accounts and use local fonts/photos.
Public content and image placeholders are loaded at runtime, so builds need no
database, authentication or storage credentials. No production deployment or domain
switch has occurred. Hosted login/media/publication proof remains a release gate.

## Content persistence and authentication

Public content and published media use `DATABASE_URL` independently of Hub
login. The server lazily shares one database connection pool across editorial,
publication and media services; stores and requests do not open
new pools. CLI commands own and close their separate connections. Keep runtime
and migration URLs selected as described in [operations](docs/operations.md).
Private originals additionally require an absolute, writable `MEDIA_DIRECTORY` outside the public web root.

CSK Hub settings configure login and current website permissions. They are not
required to initialize content storage, serve public content/media or warm
published images. The encrypted website cookie stores no local user, account or
session row. The Hub-only schema contains no local user, account, session,
verification or website-administrator tables.

## CSK Hub login and permissions

Each isolated environment needs a confidential Hub client and its exact callback
`https://<website-host>/api/auth/callback/` registered. Set `OIDC_ISSUER`,
`OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI`, `WEBSITE_URL` and a
unique random `WEBSITE_SESSION_SECRET` (at least 32 characters) in the host's
secret manager. Never share client credentials or cookie secrets between local,
preview and production. The client requests `openid profile csk:website`; the
Hub UserInfo permission claim decides each operation. See [operations](docs/operations.md)
for the cutover and recovery sequence.

Website sessions are encrypted, host-only, HttpOnly, Secure in hosted environments,
SameSite=Lax and expire after eight hours. Each protected request checks Hub
authority at least every five minutes. Hub outages block administration after
the last successful check expires, while public pages and published media remain
available. Website logout does not end the Hub session; copied stateless cookies
cannot be revoked immediately. No independent website password recovery remains.

Protected content services enforce granular grants beside reads and writes.
The proxy and navigation only provide convenience gates. There is no local
account setup or password recovery command.

### TypeScript 7

`bunx tsc --version` reports **7.0.2**. `bun run typecheck` uses that native
compiler. Microsoft’s [side-by-side setup](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0)
installs TypeScript 7 as `@typescript/native` and aliases `typescript` to the
TypeScript 6 compatibility API needed by ESLint and Next.js integrations. The
compatibility package does not replace the native `tsc` command.

## Private images

The initial concert, choir and front-page photos are imported explicitly into a
private filesystem directory. `db:seed` requires `DATABASE_URL` and an absolute
`MEDIA_DIRECTORY`; builds require neither. Portainer mounts a persistent private
Docker volume there. Uploads pass through authenticated application handlers and
are bounded to 12 MiB, checked with sharp, and published under immutable keys.
For disposable local editing, run `bun run local:media seed` and
`bun run local:media dev` after migration. Tests use the same filesystem adapter
with an isolated temporary directory. See [private image operations](docs/private-media.md).

## Database migrations

```sh
bun --env-file=.local/runtime.env run db:generate --name=describe-your-change
bun --env-file=.local/runtime.env run db:migrate
bun --env-file=.local/runtime.env run db:check
```

Review generated SQL before applying it. The existing concert/performance,
publication, and media tables are preserved. The named Hub cutover cleanup
migration drops only the obsolete local identity tables. Back up first and use a
separate administrative connection for reviewed PostgreSQL migrations and a runtime
connection for the application. See [operations](docs/operations.md) for the
required recovery procedure.

## Content and structure

- `src/app/(public)/`: home, concert listing/detail, recruitment, booking/contacts, about,
  three choir histories, sitemap, robots, and 404.
- `src/content/`: initial import data and fixed presentation copy. Editable public content renders published database snapshots.
- `src/lib/publication/`: reusable typed working/current contract with
  expected-version conflicts, transactional reference checks and durable refresh state.
- `src/lib/concerts/`, `src/app/admin/concert/`: concert validation, Hub-authorized editor
  and private noindex preview using the real public presentation.
- `src/components/`: shared site sections, responsive navigation, accessible FAQ,
  shadcn primitives, Motion interactions, and React Bits text animation.
- `src/app/globals.css`: responsive design and KK/MK/DK color tokens.
- `src/app/admin/`, `src/lib/auth/`: CSK Hub login and protected administration.
- `src/db/`, `drizzle/`: PostgreSQL content schema and reviewed migrations.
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
