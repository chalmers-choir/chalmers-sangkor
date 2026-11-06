# Operations and recovery

Hosted verification was deferred on 4 November 2026. Local checks do not establish
launch readiness. No production deployment, domain switch or hosted restore has
been performed.

## Environments and deployment

Keep local, preview and production in separate databases, private Blob stores,
Hub clients, OIDC credentials and website cookie secrets. Each Hub client must
register exactly `https://<website-host>/api/auth/callback/` (including the final
slash), use the matching exact issuer and client ID, and enable the trusted-client
consent policy in CSK Hub. Configure the confidential client's secret with
`client_secret_basic`. The website requests `openid profile csk:website`, without
`offline_access` or a resource audience. Store `OIDC_ISSUER`, `OIDC_CLIENT_ID`,
`OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI`, `WEBSITE_URL` and a unique random
`WEBSITE_SESSION_SECRET` of at least 32 characters in the host's secret manager,
never in Git, logs or browser variables. Restrict access to each store, database
and deployment environment. Confirm the runtime role has the read/write
permissions required by the application and the migration role can apply the
reviewed DDL; validate grants in the target environment.

For Neon use a pooled connection for the server runtime and a separate direct
administrative connection for migrations. Drizzle reads **`DATABASE_URL`** for
both; inject the administrative URL as `DATABASE_URL` only into the protected
migration process, and inject the pooled URL into the application. Do not pass
connection strings on command lines or print them. The disposable local setup
uses the same variable with its own local connection.

Content persistence is initialized independently of authentication. Public pages,
published image delivery and public-image warming use the environment's
`DATABASE_URL` (and private Blob configuration for image bytes), without requiring
OIDC settings or `WEBSITE_SESSION_SECRET`. A lazy process-lifetime pool is shared
by server content stores. Authentication uses no local database adapter or auth
tables. CLI processes continue to create and close their own connections.

Administration uses the configured Hub client and validates fresh application
permissions at each protected service boundary. There are no local password
endpoints, account setup tools, auth adapter or local identity tables.

1. Back up the target database and matching private originals; record the
   revision and recovery point. Review migrations and establish rollback plans.
   The account-retirement migration permanently removes local identity rows.
2. Roll out and verify Hub-only server code while the old tables are still
   present. Builds need no Hub or cookie secrets and
   never migrate, seed or create an account. Content prerendering currently needs
   the runtime database and private Blob configuration; see the service-free-build
   blocker below. A rollback of application code does not
   reverse migrations or publications; restore to an isolated database first
   and assess data loss and schema compatibility before any recovery cutover.
3. On a first setup only, explicitly run `db:seed` with the target database and
   private Blob token in a protected operator environment. It imports initial
   content and originals, preserving existing edited publication units; it is
   not a normal build or deploy step.
4. Run the controlled-issuer HTTP and browser checks. Before cutover, complete
   the CSK Hub acceptance flow for fresh/two-factor and existing-session login,
   protected editing and upload, and permission withdrawal at the five-minute
   deadline. Wait for the Hub permission claim in `oidc-provider-spec.md` to be
   deployed; the website must not map Hub roles on its own.
5. Apply the named identity cleanup migration with the administrative
   connection only after the Hub-only deployment and its acceptance checks
   succeed. Verify that editorial rows, publication snapshots and media metadata
   are unchanged. This migration drops only local identity tables.
6. Complete the deferred real preview checklist in
   [private-media.md](private-media.md) before launch. After cleanup, do not
   redeploy password-based code against the migrated database. Recovery requires
   restoring the pre-cleanup backup into an isolated database, rehearsing a
   schema-compatible rollback there, checking intervening content/media writes,
   and planning an explicit operator-controlled cutover. Recreating empty auth
   tables does not recover deleted credentials or sessions.

## Backup and isolated restore drill

A PostgreSQL custom-format `pg_dump` is a consistent database snapshot. A
pre-cleanup backup may contain sensitive content, old password hashes and
sessions: encrypt it, restrict access, set retention, and test recovery. It does
**not** contain Blob bytes.
Keep a separately protected backup of every required original using its immutable
object key, including versions referenced by drafts, visible or hidden current
publications. Coordinate the database
snapshot and object backup with a write freeze or another verified consistent
recovery point; record the snapshot time and key inventory. Prevent deletion of
those originals for the backup retention period. Restore the matching originals
under the same keys into an isolated private store before exercising media. Do
not assume a provider retention or point-in-time capability without confirming
it for the chosen account. Loss of matching bytes cannot be repaired by a DB dump.

The following local drill uses two **new** disposable databases. It never targets
an existing Compose volume. The dump and fixture contain test data only. Run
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
source_container=$(bun -e 'console.log(JSON.parse(await Bun.file(process.argv[1]).text()).container)' "$src/state.json")
target_container=$(bun -e 'console.log(JSON.parse(await Bun.file(process.argv[1]).text()).container)' "$dst/state.json")
fixture_token=$(bun -e 'console.log(JSON.parse(await Bun.file(process.argv[1]).text()).token)' "$src/state.json")
docker exec "$source_container" pg_dump -U choir -d choir -Fc --no-owner --no-privileges > "$backup"
docker exec -i "$target_container" pg_restore -U choir -d choir --exit-on-error --no-owner --no-privileges < "$backup"
bun --env-file="$dst/runtime.env" run db:check
docker exec "$source_container" pg_dump -U choir -d choir --no-owner --no-privileges | sed '/^\\restrict /d; /^\\unrestrict /d' > "$src/compare.sql"
docker exec "$target_container" pg_dump -U choir -d choir --no-owner --no-privileges | sed '/^\\restrict /d; /^\\unrestrict /d' > "$dst/compare.sql"
cmp "$src/compare.sql" "$dst/compare.sql"
```

The comparison removes only PostgreSQL's random `\restrict` and `\unrestrict`
lines. It covers schema, publications and media-reference rows and confirms the
pre-cleanup database restores intact. It does not verify object bytes or browser
delivery. Check those separately with the matching private originals, Hub login
and public/private media requests in an isolated environment. This is not a
hosted restore test.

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
credentials or restore blindly over production. Verify schema, editorial
content, Hub access and private/public media with the corresponding originals
before an explicitly planned cutover. A backup restoration must precede any
rollback to password-based code because that code requires the dropped schema
and old identity rows. Preserve the backup and originals until recovery is
accepted.

## Build trace inspection

After a fresh `bun run build`, inspect the route `.nft.json` manifests under
`.next/server/app` (or `.next-build/server/app` for `test:server`). The media and
upload routes should trace `@vercel/blob`, `sharp`, and the platform's native
sharp module and libvips; search all route manifests for `scripts/media-import/`
and `tests/`, which should be absent. This checks the local build's trace, not a
Vercel Linux deployment. On the local macOS arm64 build the manifests included
Blob, sharp, the Darwin arm64 `.node` binary and libvips; hosted packaging and
runtime remain to be verified on the actual preview deployment.

For example, inspect the media route and check all route manifests with:

```sh
rg 'node_modules/(@vercel/blob|sharp|@img/sharp)' '.next/server/app/media/[id]/route.js.nft.json'
rg 'scripts/media-import/|tests/' .next/server/app --glob '*.nft.json'
```

The second command should print nothing. Inspect the native module and libvips
entries as well as the package names; a local trace is platform-specific.

## Known verification blockers

Ticket 01 separates content persistence from authentication. The service-free-build requirement remains outside this focused refactor, as
agreed during implementation on 6 November 2026. Verification also exposed the
following pipeline limitations:

- **Service-free builds:** `generateStaticParams` for concert details calls
  `warmPublicImages` and reads published concerts; public rendering also reads
  published database snapshots. A build with `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`,
  OIDC and website-cookie settings explicitly empty fails while collecting
  concert page data. Changing build/prerender behavior needs separate work.
  Removing authentication configuration alone now succeeds with isolated content
  storage. No build performs migrations, seeding or account creation.
- **Combined server suite (observed, attribution unresolved):** after HTTP tests change concert visibility and
  replace a choir image, `check:server` can find stale prerendered pages linking
  to the now-hidden concert or withdrawn media after a server restart. The link
  check and browser workflows should also be run against fresh disposable
  fixtures to distinguish this cache/fixture problem from authorization failures.
  Do not treat a passing isolated run as a passing combined pipeline.

- **Hub acceptance:** this change has not yet been exercised against the deployed
  CSK Hub provider. Complete the cross-repository login, two-factor, consent,
  permission withdrawal and real upload acceptance flow before production
  cutover. Local controlled-issuer checks are not a substitute.
