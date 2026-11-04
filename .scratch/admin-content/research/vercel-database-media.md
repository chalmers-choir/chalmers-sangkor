# Database and media storage for Vercel

Researched 4 November 2026 for [Which database and image storage options fit Vercel and a later server?](../issues/08-vercel-database-media-research.md). Provider recommendations below remain proposals. No services were provisioned.

Research snapshot branch: `research/vercel-content-storage`; the ticket records its commit.

## Practical starting point

Recommend **hosted Neon PostgreSQL plus Vercel Blob** for the initial Vercel deployment, keeping Drizzle and ordinary PostgreSQL content/auth tables. It is a straightforward fit for this small editorial application. Vercel's original Postgres product is discontinued; current projects connect an external provider such as Neon through Marketplace or ordinary connection configuration. [Vercel Postgres documentation](https://vercel.com/docs/postgres).

Keep Better Auth within this app as already agreed. Selecting Neon for its database does not imply adopting Neon's separate managed authentication product.

## Database connections and later movement

Use a pooled connection URL for runtime traffic and a direct URL for migrations and `pg_dump`. Neon recommends small per-instance pools, globally initialized for reuse, because serverless instance counts multiply connection demand. Its current pooling guide supports protocol-level prepared statements, so do not blindly apply old advice that every PgBouncer connection requires disabling them. [Neon serverless pooling](https://neon.com/docs/guides/serverless-connection-pooling), [connection pooling details](https://neon.com/docs/connect/connection-pooling).

The existing `createDatabase()` uses Postgres.js with `max: 5`; server implementation must give that client an appropriate runtime lifetime and pool configuration. Prefer retaining a transaction-capable Drizzle/PostgreSQL driver for independently publishing content and revisions atomically. Neon documents several Drizzle driver options, including Postgres.js; driver choice need not force a content-model change. [Neon and Drizzle](https://neon.com/docs/guides/drizzle). Vercel's Fluid Compute connection guide describes reusable pools and lifecycle cleanup; verify the selected driver's integration rather than assuming its `pg.Pool` example applies unchanged to Postgres.js. [Vercel connection pooling](https://vercel.com/kb/guide/connection-pooling-with-functions).

A future server can keep connecting to the same hosted database. Moving the database later means PostgreSQL export/restore plus configuration and operational work, rather than rewriting concert/recruitment/page models. Backups and independent content restore solve different problems; keep both in the implementation plan.

## Durable images and upload path

Vercel Functions have a read-only application filesystem and temporary `/tmp` scratch space. Writing uploaded photos into `public/images` or `/tmp` is not durable media storage. [Vercel runtimes](https://vercel.com/docs/functions/runtimes). Function request/response payloads are limited to **4.5 MB**, so original photos should not be posted through a normal application handler. [Function limits](https://vercel.com/docs/functions/limitations#request-body-size).

Use browser-to-object-storage uploads. The application first checks the Better Auth session and website editing permission, then authorizes a restricted upload. Vercel Blob's client-upload flow provides a server token callback with file-type/size restrictions and an upload-completed callback. Complete the library record after verified completion; make completion idempotent because callbacks can retry. Do not expose storage-wide credentials to the browser. [Blob client uploads](https://vercel.com/docs/vercel-blob/client-upload).

## Blob compared with S3-compatible storage

| Choice                                    | Why it fits                                                                                 | Trade-off                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel Blob                               | Integrated project setup and browser-upload flow; public photo delivery or private storage. | Uses the Blob API and storage URLs. A later storage-provider move requires copying objects and updating media locations.                                                    |
| S3-compatible storage, e.g. Cloudflare R2 | Standard S3 client tooling; direct browser PUTs through short-lived signed URLs.            | Additional bucket credentials, CORS, upload completion/validation and public-delivery setup. S3 compatibility covers supported operations, not identical provider behavior. |

Blob public stores allow anyone with a URL to read; private stores require authenticated storage access. Access mode is chosen per store and cannot be changed after creation. Writes require authentication in either mode. [Blob storage model](https://vercel.com/docs/vercel-blob). R2 supports server-generated presigned URLs scoped to an object and operation; browser use requires CORS, and signed content-type constraints are available. [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/). Production public R2 delivery should use a custom domain rather than its development-only `r2.dev` endpoint. [R2 public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/).

## Draft media policy still needs a choice

Draft pages being private does **not** automatically make photos uploaded to a public store private: someone with a photo URL can fetch it before its page publishes. The user has not requested strict prepublication image secrecy.

- If that exposure is acceptable for ordinary choir photos, one public photo library is the simplest option; drafts remain excluded from public content queries.
- If uploaded photos must remain private until publication, use private storage with an authorized preview route, then a deliberate public-delivery step on publication. One option is private originals plus public copies; another is controlled application delivery. These add lifecycle and delivery work and must be selected deliberately. [Blob private storage](https://vercel.com/docs/vercel-blob/private-storage).

Recommendation: settle this policy explicitly before choosing the store access mode; draft page editing alone does not demand private originals. If private draft media is desired, start with one private store and an application route that serves an object only to the owner or when a published revision references it. Cache immutable published image responses, while private previews must avoid shared caching. This is an application design inferred from Blob's documented SDK retrieval, application delivery and configurable response caching. Copying approved files into a public store is an alternative when direct public delivery is preferred; it adds copy tracking and cleanup rather than being mandatory for publication. [Private delivery and caching](https://vercel.com/docs/vercel-blob/private-storage#delivering-private-blobs).

Hiding or unpublishing a page cannot retract copies of images already publicly downloaded. Do not describe content restore as an image secrecy mechanism.

## Keep portability modest

Use stable media IDs in content revisions. Store object locations and photo metadata in a media table: key/URL, file type, dimensions, attribution and relevant alt/crop defaults or overrides. Keep storage calls in a small module; a generic provider framework is unnecessary.

Treat uploaded image versions as immutable and retain objects referenced by either current content or restorable published revisions. Otherwise restoring an older concert/page could bring back a broken image. Prefer new object keys when replacing a photo; overwriting URLs can leave cached old bytes. [Blob update/caching guidance](https://vercel.com/docs/vercel-blob#caching).

A future dedicated server can continue using Blob: its SDK supports read-write tokens for code outside Vercel. Moving the application therefore does not require moving images immediately. [Blob SDK authentication](https://vercel.com/docs/vercel-blob/using-blob-sdk#authentication). If storage moves later, copy objects and remap their locations while preserving media IDs and revisions.

Implementation must keep production and preview/test credentials and data boundaries explicit. No speculative server migration, multi-provider abstraction, pricing commitment or service provisioning is needed for the current plan.
