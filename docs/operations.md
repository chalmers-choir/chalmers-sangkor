# Operations and recovery

Hosted verification was deferred on 4 November 2026. Local checks do not establish
launch readiness. No production deployment, domain switch or hosted restore has
been performed.

## Environments and deployment

Keep local, preview and production in separate databases, private Blob stores,
auth secrets and auth base URLs. Preview must use isolated test content and an
HTTPS `BETTER_AUTH_URL` matching its deployment. Store credentials in the host's
secret manager, never in Git, logs or browser variables. Use unique random
`BETTER_AUTH_SECRET` values of at least 32 characters. Restrict access to each
store, database and deployment environment. Confirm the runtime role has the
read/write permissions required by the application and the migration role can
apply the reviewed DDL; validate grants in the target environment.

For Neon use a pooled connection for the server runtime and a separate direct
administrative connection for migrations. Drizzle reads **`DATABASE_URL`** for
both; inject the administrative URL as `DATABASE_URL` only into the protected
migration process, and inject the pooled URL into the application. Do not pass
connection strings on command lines or print them. The disposable local setup
uses the same variable with its own local connection.

Content persistence is initialized independently of authentication. Public pages,
published image delivery and public-image warming use the environment's
`DATABASE_URL` (and private Blob configuration for image bytes), without requiring
`BETTER_AUTH_URL` or `BETTER_AUTH_SECRET`. A lazy process-lifetime pool is shared
by all server content stores and the existing local auth adapter, with the same
five-connection limit and connection timeout as before. CLI processes continue
to create and close their own connections.

Administration still requires both Better Auth settings and the existing local
password/owner records in that same database. Hub login is not available yet.
No account/content schema changes or data cleanup accompany this separation.

1. Back up the target database and matching private originals; record the
   revision and recovery point. Review migrations and establish rollback plans.
2. Apply reviewed migrations with the administrative connection before rolling
   out compatible server code. Builds need no auth secrets and never migrate, seed or create an owner.
   Content prerendering currently needs the runtime database and private Blob
   configuration; see the service-free-build blocker below. A rollback of application code does not
   reverse migrations or publications; restore to an isolated database first
   and assess data loss and schema compatibility before any recovery cutover.
3. On a first setup only, explicitly run `db:seed` with the target database and
   private Blob token in a protected operator environment. It imports initial
   content and originals, preserving existing edited publication units; it is
   not a normal build or deploy step. Then create the first owner using the
   documented CLI, selecting the target environment deliberately.
4. Deploy the server with its runtime secrets; check login, owner permissions,
   public pages and publications. Complete the deferred real preview checklist
   in [private-media.md](private-media.md) before launch.

Owner creation and password recovery must be performed by an authorized operator
in a protected environment connected to the intended database. `owner create`
refuses a second owner; `owner reset-password` needs the exact existing email,
revokes sessions and does not grant an unknown user permission. Passwords are
prompted without echo; do not put passwords in arguments or environment variables.
The optional `--password-stdin` is for a protected pipe. There is no email-based
recovery yet; protect access to the administrative connection and backup.

## Backup and isolated restore drill

A PostgreSQL custom-format `pg_dump` is a consistent database snapshot. It
contains sensitive content, password hashes and sessions: encrypt it, restrict
access, set retention, and test recovery. It does **not** contain Blob bytes.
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
bun --env-file="$dst/runtime.env" run owner reset-password owner@example.test
```

The comparison removes only PostgreSQL's random `\restrict` and `\unrestrict`
lines. It covers schema, publications, owner permission and
media-reference rows; it does not verify object bytes or browser delivery. Check
those separately with the matching private originals, login and public/owner media
requests in an isolated environment. The local drill has been exercised with
PostgreSQL 18, including identical normalized dumps and owner password recovery;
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
  `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET` explicitly empty fails while collecting
  concert page data. Changing build/prerender behavior needs separate work.
  Removing authentication configuration alone now succeeds with isolated content
  storage. No build performs migrations, seeding or account creation.
- **Combined server suite (observed, attribution unresolved):** after HTTP tests change concert visibility and
  replace a choir image, `check:server` can find stale prerendered pages linking
  to the now-hidden concert or withdrawn media after a server restart. The link
  check and browser workflows should also be run against fresh disposable
  fixtures to distinguish this cache/fixture problem from authorization failures.
  Do not treat a passing isolated run as a passing combined pipeline.

- **Browser workflows:** unchanged `main` and this branch both time out in
  `tests/choirs.spec.ts` while looking for the former “Redigera körer →” admin
  link. The current admin shell labels that link “Körer”; other editorial browser
  tests also use former shell labels. The existing HTTP tests cover protected
  owner editing, while the browser suite needs separate selector maintenance.
