# Operations and recovery

Hosted verification was deferred on 4 November 2026. Local checks do not establish
launch readiness. No production deployment, domain switch or hosted restore has
been performed.

## Environments and deployment

Keep local, preview and production in separate databases, private buckets
and site URLs. Preview must use isolated test content and an
HTTPS `SITE_URL` matching its deployment. Store credentials in the host's
secret manager, never in Git, logs or browser variables. Restrict access to each
store, database and deployment environment. Confirm the runtime role has the
read/write permissions required by the application and the migration role can
apply the reviewed DDL; validate grants in the target environment.

For Neon use a pooled connection for the server runtime and a separate direct
administrative connection for migrations. Drizzle reads **`DATABASE_URL`** for
both; inject the administrative URL as `DATABASE_URL` only into the protected
migration process, and inject the pooled URL into the application. Do not pass
connection strings on command lines or print them. The disposable local setup
uses the same variable with its own local connection.

1. Back up the target database and matching private originals; record the
   revision and recovery point. Review migrations and establish rollback plans.
2. Apply reviewed migrations with the administrative connection before rolling
   out compatible server code. Builds read published content from the database
   (and read every published image from storage) but never migrate, seed or create an owner. A rollback of application code does not
   reverse migrations or publications; restore to an isolated database first
   and assess data loss and schema compatibility before any recovery cutover.
3. On a first setup only, explicitly run `db:seed` with the target database and
   storage settings in a protected operator environment. It imports initial
   content and originals, preserving existing edited publication units; it is
   not a normal build or deploy step. Then create the first owner using the
   documented CLI, selecting the target environment deliberately.
   Alternatively, create the owner first and use **Importera och publicera** on the admin overview after deployment. This option appears when shared contacts are missing. It requires the same storage settings and skips the CLI’s legacy choir description repair.
4. Deploy the server with its runtime secrets; check login, owner permissions,
   public pages and publications. Complete the deferred real preview checklist
   in [private-media.md](private-media.md) before launch.

### CSK Hub sign-in

Create a client under **OIDC clients** in CSK Hub Admin. Register the exact
`SITE_URL` origin followed by `/api/admin/oidc/callback/`, including the final
slash. For `SITE_URL=https://chalmerssangkor.se`, register
`https://chalmerssangkor.se/api/admin/oidc/callback/`. Use separate clients for
production and preview, each with its own callback.

Set `OIDC_ISSUER` to the exact HTTPS `issuer` from the discovery metadata shown
in Hub, typically the Hub origin followed by `/api/auth`. Set `OIDC_CLIENT_ID`
and `OIDC_CLIENT_SECRET` from the client registration.

On the website client in Hub Admin → OIDC clients, turn on sign-in, Basic
profile and Website access control. The website requests only `openid profile`.
Hub then includes `https://chalmerssangkor.se/claims/website-roles` in UserInfo,
a list of role strings. Website Admin access requires `"admin"` in that list,
which Hub grants to active Hub Admins and current Webmästeriet members. Users
with no website role get no claim and are denied. Other role strings are
ignored.

Deploy the reworked Hub first and enable Website access control on the client.
Apply the website database migration before deploying the website code. Access
is checked at sign-in and lasts for the website session, up to eight hours. Hub
sessions created before this change require a fresh sign-in.

### Concerts from Bookie

Concerts come from Bookie ([ADR 0001](adr/0001-concerts-come-from-bookie.md)).
Set these on the website:

| Variable                    | Meaning                                                                                                                                                                                                        |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOOKIE_URL`                | Bookie's public origin, currently `https://csk-bookie.vercel.app`. The site reads `BOOKIE_URL/api/website/concerts`. Builds read it too, to allow Bookie's images in `next/image`; redeploy after changing it. |
| `REVALIDATION_TOKEN_ISSUER` | CSK Hub's exact `issuer` from its discovery metadata, the same value as `OIDC_ISSUER`. Hub's signing keys are found through its discovery document.                                                            |

Without `BOOKIE_URL` a build shows no Concerts and logs an error. Bookie's
image URLs must use the same origin as `BOOKIE_URL` (Bookie's `BOOKIE_ORIGIN`).

The feed is cached under the `bookie-concerts` tag and refreshed hourly. Bookie
calls `POST /api/revalidate/concerts` after an Organizer changes something the
site shows, which marks every page that shows Concerts stale: `/`,
`/konserter/`, every Concert page and the sitemap. The next visit to each gets
the old page while the new one renders, so the change shows from the visit
after. The call must carry a CSK Hub access token issued to Bookie with
the client-credentials grant: issuer `REVALIDATION_TOKEN_ISSUER`, audience this
site's `SITE_URL` origin, unexpired, and the `api:website.revalidate` scope. The
website verifies it against Hub's published keys without calling Hub for each
request. Missing, expired or foreign tokens get 401; a token without the scope
gets 403. Without `REVALIDATION_TOKEN_ISSUER` the endpoint answers 503.

On Bookie, set `CHOIR_WEBSITE_URL` to this site's `SITE_URL` origin, exactly,
and grant Bookie's Hub client the `api:website.revalidate` scope
(liamcco/csk-hub#15).

If Bookie is unreachable or sends something the site does not expect, the site
keeps serving the pages it last rendered, logs the failure and tries again on
a visit at least 30 seconds later. This holds on a fresh instance and after a revalidation call,
since the rendered pages live in the shared cache. A build that cannot reach
Bookie renders no Concerts and retries within minutes. A Concert page that was
never rendered cannot be shown while Bookie is down.

### CLI sign-in fallback

Owner creation and sign-in codes must be issued by an authorized operator in a
protected environment connected to the intended database. `owner create`
refuses a second owner; `owner sign-in-code` and `owner revoke-sessions` need the
exact existing owner email and never grant an unknown identity permission. Pass
a code to the owner over a channel you trust. It expires after 15 minutes.

### Release image

Pushing a `vX.Y.Z` tag runs the checks and publishes
`ghcr.io/<owner>/chalmers-sangkor`, tagged with the version and `sha-<commit>`
([release workflow](../.github/workflows/release.yml)). It also drafts a GitHub
pre-release with the changelog section and the image digest. Before tagging,
move the Unreleased entries in [CHANGELOG.md](../CHANGELOG.md) into a section
headed `## vX.Y.Z — YYYY-MM-DD`. Review the draft, then publish it.

The pages are pre-rendered from the database, so the image contains the code
and its dependencies but no content. On its first start a container runs
`next build` against its own `DATABASE_URL` and bucket, then serves on
port 3000 ([deploy/start.sh](../deploy/start.sh)). The first start takes a few
minutes; the health check (`/api/health/`, 200 once the database answers, with
the release's version) allows ten. A restarted container reuses its build.
A new container builds again, for example after a new image or a changed
environment variable. Set `BOOKIE_URL` and the optional `NEXT_PUBLIC_POSTHOG_*`
in the container's environment: they are read during that build.

Run migrations first, as a one-shot container from the same image with the
administrative URL: `bun run db:migrate`. The site's build fails if the
schema is behind. For a first setup, `bun scripts/seed.ts` runs in the same
image (step 3 above).

## Backup and isolated restore drill

A PostgreSQL custom-format `pg_dump` is a consistent database snapshot. It
contains sensitive content and session digests: encrypt it, restrict
access, set retention, and test recovery. It does **not** contain the images.
Back up the bucket too: on the CSK storage service that is the storage stack's
`garage_meta` and `garage_data` volumes (csk-infra `runbooks/storage.md`). It must hold
every required original under its immutable object key, including versions referenced by drafts, visible or hidden current
publications. Coordinate the database
snapshot and object backup with a write freeze or another verified consistent
recovery point; record the snapshot time and key inventory. Prevent deletion of
those originals for the backup retention period. Restore the matching originals
under the same keys into an isolated private store before exercising media. Do
not assume a provider retention or point-in-time capability without confirming
it for the chosen account. Loss of matching bytes cannot be repaired by a DB dump.

The following local drill uses two **new** disposable databases. It never targets
an existing database. The dump and fixture contain test data only. Run
from the repository with Docker running; retain the source's fixture token until
cleanup. The target must be empty: never restore over an existing database.

```sh
src=$(mktemp -d /tmp/choir-source.XXXXXX)
dst=$(mktemp -d /tmp/choir-restore.XXXXXX)
backup=$(mktemp /tmp/choir-backup.XXXXXX)
bun scripts/local-db.ts up "$src"
bun scripts/local-db.ts up "$dst"
bun --env-file="$src/runtime.env" run db:migrate
bun run local:media seed "$src"
bun --env-file="$src/runtime.env" run owner create owner@example.test
source_container=$(bun -e 'console.log(JSON.parse(await Bun.file(process.argv[1]).text()).container)' "$src/state.json")
target_container=$(bun -e 'console.log(JSON.parse(await Bun.file(process.argv[1]).text()).container)' "$dst/state.json")
fixture_token=$(bun -e 'console.log(JSON.parse(await Bun.file(process.argv[1]).text()).token)' "$src/state.json")
docker exec "$source_container" pg_dump -U choir -d choir -Fc --no-owner --no-privileges > "$backup"
docker exec -i "$target_container" pg_restore -U choir -d choir --exit-on-error --no-owner --no-privileges < "$backup"
bun --env-file="$dst/runtime.env" run db:check
docker exec "$source_container" pg_dump -U choir -d choir --no-owner --no-privileges | sed '/^\\restrict /d; /^\\unrestrict /d' > "$src/compare.sql"
docker exec "$target_container" pg_dump -U choir -d choir --no-owner --no-privileges | sed '/^\\restrict /d; /^\\unrestrict /d' > "$dst/compare.sql"
cmp "$src/compare.sql" "$dst/compare.sql"
bun --env-file="$dst/runtime.env" run owner sign-in-code owner@example.test
```

The comparison removes only PostgreSQL's random `\restrict` and `\unrestrict`
lines. It covers schema, publications, owner permission and
media-reference rows; it does not verify object bytes or browser delivery. Check
those separately with the matching private originals, login and public/owner media
requests in an isolated environment. The local drill has been exercised with
PostgreSQL 18, including identical normalized dumps and owner sign-in code issuance;
this is not a hosted restore test.

After stopping any drill server, remove only its owned resources and sensitive
artifacts (the token identifies the fixture created by the source):

```sh
bun scripts/local-db.ts down "$src"
bun scripts/local-db.ts down "$dst"
rm -rf "${TMPDIR:-/tmp}/choir-media-$fixture_token"
rm -f "$backup" "$src/compare.sql" "$dst/compare.sql"
rmdir "$src" "$dst"
```

For real recovery, use provider-supported backup/export tooling and an empty,
isolated target with compatible PostgreSQL tooling; do not copy the local Docker
credentials or restore blindly over production. Verify schema, content, owner
access and private/public media with the corresponding originals before an
explicitly planned cutover. Preserve the old system until recovery is accepted.

## Build trace inspection

After a fresh `bun run build`, inspect the route `.nft.json` manifests under
`.next/server/app` (or `.next-build/server/app` for `test:server`). The media
routes should trace `@aws-sdk/client-s3`, `sharp`, and the platform's native
sharp module and libvips; search all route manifests for `scripts/media-import/`
and `tests/`, which should be absent. This checks the local build's trace; the
release image runs the same build on Linux when the container first starts.

For example, inspect the media route and check all route manifests with:

```sh
rg 'node_modules/(@aws-sdk/client-s3|sharp|@img/sharp)' '.next/server/app/media/[id]/route.js.nft.json'
rg 'scripts/media-import/|tests/' .next/server/app --glob '*.nft.json'
```

The second command should print nothing. Inspect the native module and libvips
entries as well as the package names; a local trace is platform-specific.
