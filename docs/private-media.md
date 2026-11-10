# Private image operations

The Hub Admin opens **Images** to upload a JPEG, PNG or WebP (maximum 12 MiB),
enter its image description and any known credit. Concerts can select an image
from the library; a new concert needs no image. Image descriptions and credits
are captured from the library, while focal controls are not exposed. The browser sends original bytes to the authenticated application upload route,
which writes to a private filesystem volume outside the public web root.
A library image becomes available after the server retrieves its expected
private object and decodes all pixels: claimed MIME alone is insufficient.
Only still images up to 40 megapixels and 12,000 px per side are accepted.

Each library identity has a separate immutable version ID and unique object key.
Unknown credits remain blank; public captions appear only for recorded credits.
The original is retained. Existing concert snapshots retain their alt text,
credit and feature/detail focal points until a different image is selected. Changing library defaults cannot rewrite those saved
snapshot values. Working and current snapshots retain their selected versions, including hidden
publications. Earlier publications do not retain otherwise unused image bytes.

## Configure and import

Use separate private media directories/volumes for local, preview and production.
Set server-only `MEDIA_DIRECTORY` to an absolute writable path outside `public/`.
The Portainer stack mounts its named `media-data` volume at `/data/media`, owned
by UID 1000. No storage provider token or callback URL is used. Each upload
requires a fresh enough Hub grant and same-origin request. Original bytes are
published atomically with exclusive creation: concurrent uploads cannot overwrite
an existing key. Paths accept only generated `images/<uuid>.<extension>` keys.

After reviewed migrations, explicitly run `bun run db:seed` with the target
`DATABASE_URL` and private `MEDIA_DIRECTORY`. This imports the existing concert original
from `scripts/media-import/christmas-concert.webp`, preserving the recorded
**CFFC, Hannah Oliv** credit. The photo is no longer in `public/`; the import
source and test fixtures are excluded from Next server file tracing. Import is a
workstation/administrative operation, never a normal build or deployment effect.
Existing concert/performance data and edited snapshots are preserved. The import
upgrades only legacy photo addresses across working/current/previous snapshots,
bumps their optimistic version and retains all copy and per-snapshot credits.
Repeating it preserves subsequent edits, including library defaults.

If upload transfer finishes but completion persistence fails, the UI reports a
pending check, not a successful usable image. **Check the original again** runs
a Hub Admin-authorized recovery: retrieve the server-recorded key, decode and check
the stored bytes, then complete the same pending version transactionally. It
accepts neither an arbitrary object URL nor a storage pathname.
Retrying completion and Hub Admin recovery is idempotent under concurrent
requests. Failed/uncompleted uploads remain unavailable.

## Reuse, replacement and removal

Use **Ladda upp ny version** on a library card, or choose its version under
**Spara som**, to upload another original for the same library identity. The
usual byte/type/decoded-image checks still run before it is selectable. Each file
has its own address and numbered **filversion**; changing its description or
credit does not create a new file version. Deleted originals retain a small
server record, so later versions keep their numbers.

Uploading a replacement changes no saved placements. Select the desired version
explicitly in the choir, concert or front-page editor, save and publish that
content. Other placements keep their original version, alt text and credit.

Each library card lists the saved drafts and current publications (including hidden
ones) using that file. **Ta bort oanvänd
version** appears only for an unused version and asks for permanent confirmation.
The server checks usage again while locking the version; simultaneous
save/import/publication cannot leave a reference to deleted bytes.

Removal immediately prevents selection and delivery. The screen distinguishes
**queued cleanup** from **original removed**: an upload reservation
can remain valid for ten minutes, so cleanup waits until that permission expires.
Use **Försök slutföra borttagningen** after the stated time, or after a temporary
storage outage. No automatic background worker is required. The server retains
the original's private key in a nonusable tombstone after cleanup: a late completion
removes that object again rather than resurrecting the version.
Failed late cleanup resurfaces the same authorized retry entry. Cleanup and completion
serialize on the retained row; metadata revision checks remain independent.

## Deliberate delivery policy

`/api/admin/media/<version>/` requires the matching Hub permission on every request.
`/media/<version>/` permits bytes only while an actual `image` reference exists in
a **current, visible** published snapshot. It does not accept storage keys or private
object URLs. Authorization precedes conditional ETag responses, including 304.
Admin previews send `Cache-Control: private, no-store, max-age=0`. Successful
public responses allow 120 seconds of browser caching and 60 seconds of shared
CDN caching. Cache misses recheck visibility; withdrawal may remain visible in
existing caches for several minutes. Drafts, missing images and failed responses
remain uncached. Both routes send `nosniff` and noindex headers. Private originals are read from the local volume only at runtime. Builds need
no database or media access and never copy the private volume into the image.
Public photographs use responsive WebP sizes generated by Next.js on demand;
the optimizer caches them using the source lifetime with a 60-second minimum.
The first request for a size can therefore incur a conversion. A tiny cached
blur placeholder is generated from each published media version and embedded in
the rendered page; a replacement version generates a new placeholder. Static
photo placeholders are recorded in `src/lib/media/static-placeholders.json`;
run `bun run media:placeholders` after changing files in `public/images`.
Authenticated previews bypass the optimizer and never expose a draft via its
shared cache.
Previously displayed/downloaded bytes cannot be recalled. Hiding a concert
withdraws its public image reference without discarding its live
snapshot. Concerts have no restore operation; hide/show never publishes a working
draft. Publication affects new server reads; anonymous tabs with an already
prefetched page may need to reload, as the editor states. Browser publication
checks cover previously prefetched navigation and fresh reads; amended media
checks cover retained imagery, private library metadata and visibility-based
delivery.

## Local and hosted verification

`bun run test:server` provisions disposable PostgreSQL and a private temporary
media directory, migrates/imports twice, builds with all content/auth settings
empty, then serves the seeded content. It uses the production filesystem adapter;
there is no provider SDK mock or bypass of authorization. The media boundary tests
exercise session/origin checks, bounded raw uploads, image validation, publication
and conditional delivery. Storage tests check exclusive writes, ETags, traversal,
symlink rejection and size limits. Browser tests exercise the real editor.

For manual editing:

```sh
bun run local:up
bun --env-file=.local/runtime.env run db:migrate
bun run local:media seed
bun run local:media dev
```

Each local database has a separate temporary directory identified by its ownership
token. Stop its server before cleanup; remove only that database's owned directory
as described in operations. The same storage adapter is used in production.

Before public release, verify actual Linux volume ownership, HTTPS proxy upload
limits, the full 12 MiB boundary, disconnect/retry behavior, image replacement,
private previews, hidden-reference withdrawal, public ETags and optimized image
sizes. Back up both PostgreSQL and the matching private originals while writes
are frozen. Restore into a new isolated stack and verify permissions and image
checksums before cutover. Existing external originals must retain their keys and
bytes during migration. See [Portainer setup](../infrastructure/README.md).
