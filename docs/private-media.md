# Private image operations

The owner opens **Images** to upload a JPEG, PNG or WebP (maximum 12 MiB),
enter its image description and any known credit. Concerts can select an image
from the library; a new concert needs no image. Image descriptions and credits
are captured from the library, while focal controls are not exposed. The browser sends original bytes directly to private
Vercel Blob. Application handlers only issue authorized tokens and receive
completion events.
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

Use separate **private** Blob stores/tokens for preview and production. Set the
server-only `BLOB_READ_WRITE_TOKEN`; never expose it with `NEXT_PUBLIC_`. The
installed SDK verifies provider callback signatures independently of browser
sessions. Normal token issuance requires both a valid owner session and explicit
website permission, including inside `onBeforeGenerateToken`. SDK callbacks must
be reachable through any preview deployment protection. Configure a callback
base URL through the SDK's `VERCEL_BLOB_CALLBACK_URL` only when its normal Vercel
URL selection is inappropriate.

After reviewed migrations, explicitly run `bun run db:seed` with the target
`DATABASE_URL` and private Blob token. This imports the existing concert original
from `scripts/media-import/christmas-concert.webp`, preserving the recorded
**CFFC, Hannah Oliv** credit. The photo is no longer in `public/`; the import
source and test fixtures are excluded from Next server file tracing. Import is a
workstation/administrative operation, never a normal build or deployment effect.
Existing concert/performance data and edited snapshots are preserved. The import
upgrades only legacy photo addresses across working/current/previous snapshots,
bumps their optimistic version and retains all copy and per-snapshot credits.
Repeating it preserves subsequent edits, including library defaults.

If upload transfer finishes but callback persistence fails, the UI reports a
pending check, not a successful usable image. **Check the original again** runs
an owner-authorized recovery: retrieve the server-recorded key, decode and check
the stored bytes, then complete the same pending version transactionally. It
accepts neither an arbitrary object URL nor an unsigned provider callback.
Retrying verified callbacks and owner recovery is idempotent under concurrent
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
**queued cleanup** from **original removed**: an already-issued upload permission
can remain valid for ten minutes, so cleanup waits until that permission expires.
Use **Försök slutföra borttagningen** after the stated time, or after a temporary
storage outage. No automatic background worker is required. The server retains
the original's private key in a nonusable tombstone after cleanup: a late verified
provider callback removes that object again rather than resurrecting the version.
Failed late cleanup resurfaces the same owner retry entry. Cleanup and callbacks
serialize on the retained row; metadata revision checks remain independent.

## Deliberate delivery policy

`/api/admin/media/<version>/` requires owner permission on every request.
`/media/<version>/` permits bytes only while an actual `image` reference exists in
a **current, visible** published snapshot. It does not accept storage keys or private
object URLs. Authorization precedes conditional ETag responses, including 304.
Owner previews send `Cache-Control: private, no-store, max-age=0`. Successful
public responses allow 120 seconds of browser caching and 60 seconds of shared
CDN caching. Cache misses recheck visibility; withdrawal may remain visible in
existing caches for several minutes. Drafts, missing images and failed responses
remain uncached. Both routes send `nosniff` and noindex headers. Immutable private
Blob versions are warmed into the provider's CDN during a database-backed build.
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

## Deterministic local verification

No Neon or production Blob credentials are required by `bun run test:server`.
It creates its own disposable PostgreSQL and test storage directory, applies
migrations/import twice, builds and serves public pages/images with authentication
configuration removed (using its disposable database and storage), then restarts
with local password authentication for real owner/services/HTTP and desktop/mobile
browser editing. Published-image warming uses content persistence directly and
requires no authentication configuration. Only the
external SDK's `get`/`put`/`del` exports are replaced by `tests/media/blob-preload.cjs`.
The installed client SDK still issues signed test tokens and verifies callback
HMACs with an explicitly disposable token. Application code has no request or
environment switch for accepting unsigned callbacks.

For a manual local editor, first create a disposable database and migrate it:

```sh
bun run local:up
bun --env-file=.local/runtime.env run db:migrate
bun run local:media seed
# Create a disposable owner using the documented owner command.
bun run local:media dev
```

The launcher clearly identifies simulated storage. Its fixtures live in a temp
directory keyed to the local database's ownership token. The library and retained concert photos in
private/public image delivery work with the curated imported original. Browser
upload to the real Blob network requires credentials and a reachable callback;
this fixture mode does not claim to verify that transport. Stop the task's server
before `bun run local:down`. Remove only that database's named temp fixture
directory when discarding local data; automated test-server teardown removes its
entire owned test directory.

## Deferred hosted pre-launch checklist

The user deferred hosted execution; the local results do **not** establish launch
readiness. Before launch, use an isolated Vercel preview database and private Blob
store to verify:

- Real direct browser upload, provider signature/callback reachability and DB
  completion; both normal completion and owner recovery after a callback failure.
- Anonymous/non-owner token denial; oversized, corrupt and disallowed file denial.
- Anonymous private-object denial, anonymous draft-image denial, owner preview.
- Publish/public delivery, hide/show without publishing a draft and withdraw
  a current reference, including conditional requests and response cache headers.
- Existing/prefetched browser behavior, and retained originals after hide/show.
- Explicit replacement selection leaves other placements unchanged; deletion
  refuses working/hidden-current references.
- Unused removal, expiry-queued cleanup, storage-outage retry, and a late signed
  callback after cleanup, using the real private store.

No production deployment, store provisioning or domain switch was performed.

Before the same preview is considered ready, configure its own HTTPS auth URL and
secret, isolated database and private store, and reachable callback; verify owner
login, non-owner denial, editing and publication across each editor, public URLs
and metadata at desktop/mobile widths. Record the deployment revision, test date,
results and named resources without credentials. Remove only those named preview
resources after retaining the agreed evidence. This checklist remains deferred.
