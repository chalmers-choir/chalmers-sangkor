# Private image operations

The owner opens **Images** to upload a JPEG, PNG or WebP (maximum 12 MiB),
enter its image description and any known credit. Choirs, contacts and the front
page select images from the library. Image descriptions and credits
are captured from the library, while focal controls are not exposed. The browser sends original bytes directly to the site's
private bucket on the CSK storage service (S3-compatible; csk-infra ADR 1). The
application only signs an upload URL for an authorized owner and then checks the result.
A library image becomes available after the server retrieves its expected
private object and decodes all pixels: claimed MIME alone is insufficient.
Only still images up to 40 megapixels and 12,000 px per side are accepted.

Each library identity has a separate immutable version ID and unique object key.
Unknown credits remain blank; public captions appear only for recorded credits.
The original is retained. Saved snapshots retain their alt text, credit and
focal points until a different image is selected. Changing library defaults cannot rewrite those saved
snapshot values. Working and current snapshots retain their selected versions, including hidden
publications. Earlier publications do not retain otherwise unused image bytes.

## Configure and import

Each environment uses its own bucket and key: set the server-only `S3_ENDPOINT`,
`S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`; never expose them
with `NEXT_PUBLIC_`. The key may read and write only this bucket, and the bucket's CORS
allows only the site's own origins, so owners' browsers can upload to it.

An upload has two steps. **Prepare** (owner session and same origin) reserves the version and
returns a presigned URL, valid until the reservation expires (ten minutes), for one
_upload key_ (`uploads/<version id>`), never the published key. After the browser's PUT,
**check** (`recover`, the same owner checks) reads the upload key, checks size, type and every
pixel, writes exactly those bytes to the version's published key, and deletes the upload key.
Reusing the URL afterwards can only change the unpublished upload key.

After reviewed migrations, explicitly run `bun run db:seed` with the target
`DATABASE_URL` and storage settings. This imports the original front-page photo and
the choir photos from `scripts/media-import/`. The import source and test fixtures
are excluded from Next server file tracing. Import is a workstation/administrative
operation, never a normal build or deployment effect. Edited snapshots are
preserved, and repeating it preserves subsequent edits, including library
defaults.

If the transfer finishes but the check fails or never runs, the UI reports a
pending check, not a successful usable image. **Check the original again** runs
the same owner-authorized check on the server-recorded keys and completes the same
pending version transactionally. It accepts no object URL from the browser. Repeated
checks are idempotent under concurrent requests. Failed or unchecked uploads remain
unavailable. A server-side import writes the published key directly; the check then
reads it in place.

## Reuse, replacement and removal

Use **Ladda upp ny version** on a library card, or choose its version under
**Spara som**, to upload another original for the same library identity. The
usual byte/type/decoded-image checks still run before it is selectable. Each file
has its own address and numbered **filversion**; changing its description or
credit does not create a new file version. Deleted originals retain a small
server record, so later versions keep their numbers.

Uploading a replacement changes no saved placements. Select the desired version
explicitly in the choir, contacts or front-page editor, save and publish that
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
`/media/<version>/` permits bytes only while a **current, visible** published
snapshot uses that version in an image placement, including the conductor image
on a Subchoir About page. The route accepts Image Library version IDs.
Authorization precedes conditional ETag responses,
including 304.
Owner previews send `Cache-Control: private, no-store, max-age=0`. Successful
public responses allow 120 seconds of browser caching and 60 seconds of shared
CDN caching. Cache misses recheck visibility; withdrawal may remain visible in
existing caches for several minutes. Drafts, missing images and failed responses
remain uncached. Both routes send `nosniff` and noindex headers. A database-backed build
reads every published original, so a missing object fails the build.
Public photographs use responsive WebP sizes generated by Next.js on demand;
the optimizer caches them using the source lifetime with a 60-second minimum.
The first request for a size can therefore incur a conversion. A tiny cached
blur placeholder is generated from each published media version and embedded in
the rendered page; a replacement version generates a new placeholder. Static
photo placeholders are recorded in `src/features/media/static-placeholders.json`;
run `bun run media:placeholders` after changing files in `public/images`.
Authenticated previews bypass the optimizer and never expose a draft via its
shared cache.
Previously displayed/downloaded bytes cannot be recalled. Publication affects new server reads; anonymous tabs with an already
prefetched page may need to reload, as the editor states. Browser publication
checks cover previously prefetched navigation and fresh reads; amended media
checks cover retained imagery, private library metadata and visibility-based
delivery.

## Deterministic local verification

No Neon or production storage credentials are required by `bun run test:server`.
`local:up` starts a disposable PostgreSQL and a disposable Garage (the same S3-compatible
server as production) with a bucket, key and CORS for the local origin. The suite applies
migrations/import twice, builds with database/auth/storage credentials removed, then runs
real auth/services/HTTP, presigned uploads and desktop/mobile browser editing. Nothing is
simulated, and application code has no test switch.

For a manual local editor, first create a disposable database and migrate it:

```sh
bun run local:up
bun --env-file=.local/runtime.env run db:migrate
bun run local:media seed
bun run local:media dev
```

Uploads go to the disposable Garage, which keeps objects in memory: `local:down`
discards them with the database. Stop the task's server before `bun run local:down`.

## Deferred hosted pre-launch checklist

The user deferred hosted execution; the local results do **not** establish launch
readiness. Before launch, use an isolated database and bucket on the production storage
service to verify:

- Real browser upload through Traefik and CORS, and DB completion; both normal
  completion and owner recovery after a failed check.
- Anonymous/non-owner upload-signing denial; oversized, corrupt and disallowed file denial.
- Anonymous private-object denial, anonymous draft-image denial, owner preview.
- Publish/public delivery, hide/show without publishing a draft and withdraw
  a current reference, including conditional requests and response cache headers.
- Existing/prefetched browser behavior, and retained originals after hide/show.
- Explicit replacement selection leaves other placements unchanged; deletion
  refuses working/hidden-current references.
- Unused removal, expiry-queued cleanup, storage-outage retry, and a late upload
  after cleanup, using the real bucket.

No production deployment, store provisioning or domain switch was performed.

Before the same preview is considered ready, configure its own HTTPS `SITE_URL`, isolated database and bucket; verify owner
login, non-owner denial, editing and publication across each editor, public URLs
and metadata at desktop/mobile widths. Record the deployment revision, test date,
results and named resources without credentials. Remove only those named preview
resources after retaining the agreed evidence. This checklist remains deferred.
