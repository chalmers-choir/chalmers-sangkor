# Self-hosted Portainer deployment

The stack runs the website and PostgreSQL 18 on your Docker host. Image originals
live in a private named Docker volume, served through the application's existing
publication/permission checks. No Vercel deployment, Blob account, Neon database,
S3 service or production service credentials are needed to build an image.
CSK Hub remains the identity provider; its deployment is separate from this repo.

Target: **Portainer Docker Standalone, one Linux amd64 server, one app replica**,
with an existing HTTPS reverse proxy. Portainer manages your server; it does not
supply the server, DNS, TLS or off-host backups. Swarm and ARM require changes.

## Images and GitHub Actions

The root Dockerfile uses Bun 1.4.3 for dependency installation/build and Node 22
for the non-root standalone application. `BUILD_STANDALONE=1` selects standalone
output; normal local/test builds continue to use `next start`. Static assets and
native sharp dependencies are included. The `tooling` target contains migrations,
initial import and database bootstrap commands, with the same UID 1000 as the app.

`.github/workflows/docker.yml` builds on pushes to `main` or manual runs on `main`.
It runs the existing checks and full disposable database/server/browser suite,
then publishes operator tooling and smoke-tests the standalone app before pushing
it to GHCR. No production secrets are passed to the build. Every tag includes the
commit, workflow run number and attempt; the workflow summary gives digest
references for the application and tooling. Pin those digests in Portainer.
A tooling image alone does not indicate the application passed its build/test.

Before publishing, enable Actions and GHCR publishing with `GITHUB_TOKEN`, confirm
`main` is the intended release branch and require CI in branch protection.
For private packages, configure Portainer's `ghcr.io` registry with a credential
that can read the package. Verify package visibility explicitly.

Public database-backed reads and image placeholders now start at runtime, outside
the static shell. Their existing tagged caches remain available after requests;
no environment's content is baked into the image. Header/footer, the concert-list introduction and loading UI
can prerender without services. Metadata resolves before the response starts so
missing and hidden detail pages retain HTTP 404 status. Builds never migrate or seed.

## Configure the stack

Copy [`.env.example`](.env.example) to a private file outside Git and replace all
placeholders. Generate **each** database password independently with
`openssl rand -hex 32`; bootstrap requires 64 lowercase hex characters. Use a
separate random session secret of at least 32 characters. Changing password
variables later does not rotate existing database roles; perform an explicit,
coordinated PostgreSQL password rotation instead.

The app uses the restricted `website` role. `choir` owns migrations and is used
only by operator tooling. PostgreSQL is not published on a host port. The media
volume is mounted at `/data/media`, outside `public/`; never add a proxy alias or
public file server for it. Named volumes are initialized with UID 1000 ownership
by the application/tooling images. Existing restored volumes must preserve that
ownership and private file permissions.

Set `WEBSITE_URL` to the HTTPS origin and register the exact matching
`OIDC_REDIRECT_URI`, including `/api/auth/callback/` and its trailing slash, in
CSK Hub. Configure issuer, confidential client credentials, grants and trusted
consent as described in [operations](../docs/operations.md).

## First installation

Do this on the Docker host with the repository and a permission-restricted
`/secure/choir.env`. Choose the final Portainer stack name now (examples use
`choir`); keep it stable so Compose reuses its network and named volumes.

After the first successful image publication:

```sh
docker compose -p choir --env-file /secure/choir.env -f infrastructure/compose.yaml config --quiet
docker compose -p choir --env-file /secure/choir.env -f infrastructure/compose.yaml up -d --wait db
docker compose -p choir --env-file /secure/choir.env -f infrastructure/compose.yaml run --rm tooling bun scripts/bootstrap-database.ts
docker compose -p choir --env-file /secure/choir.env -f infrastructure/compose.yaml run --rm tooling
docker compose -p choir --env-file /secure/choir.env -f infrastructure/compose.yaml run --rm tooling bun run db:seed
```

Bootstrap creates the runtime role once and sets default privileges for future
migrated tables. The tooling image's default command applies reviewed migrations.
Seed explicitly imports initial content/images and preserves existing edits.
It is not a routine update step. Never seed a database you intend to replace by
an existing database restore. Bootstrap refuses to change an existing role.

In Portainer, add a Docker Standalone **Stack named `choir`**, using the web editor
or this Git repository with Compose path `infrastructure/compose.yaml`. Import
variables from your private environment file. Explicit `environment:` mappings
are provided, so no `stack.env` mount or host-relative bind paths are needed.
Deploy without enabling the `tools` profile. The one-off tooling service must not
run on every application startup. Use the same project/stack name and Compose
file for later CLI operations so they address the same volumes.

For an isolated preview use a different stack name, database passwords, media
volume, Hub client and session secret. Protect preview from indexing/access.

## HTTPS and network setup

Default application binding: `127.0.0.1:3000`, for a reverse proxy running directly
on the Docker host. A containerized proxy cannot reach that loopback binding:
attach it and `website` to an explicitly configured shared Docker network and
proxy to `website:3000`, or use a private host interface and matching firewall
rules. Keep the application port and PostgreSQL off the public network.

Preserve `Host`, set trusted `X-Forwarded-Host` and `X-Forwarded-Proto: https`, allow
12 MiB raw upload bodies and suitable upload timeouts, and preserve streaming.
Do not cache admin/auth/API responses. Media delivery checks current references
before issuing bytes/304s; respect its short cache lifetime after withdrawal.
Redirect HTTP and alternate hostnames to `https://chalmerssangkor.se`. Canonicals
and sitemap currently use that hostname in `src/content/site.ts`, independently
of `WEBSITE_URL`. Add the legacy `?page_id=73` redirect to `/om-oss/` at the proxy.

The app needs outbound HTTPS to CSK Hub and its discovery/token/UserInfo endpoints.
Restrict Portainer and Docker access; stack variables and container environment
are visible to privileged operators. Tune resource limits from observed usage.
Next.js caches are writable and ephemeral; content and originals use the volumes.
Keep one app replica until shared cache invalidation and Server Action encryption
coordination are implemented and tested.

## Updates, backups and recovery

Before changes, record application/tooling digests, migration revision, database
and media backup recovery point. Take a coordinated backup with website writes
stopped: use `pg_dump -Fc --no-owner --no-privileges` through the db container,
and archive the **matching** media volume, including all originals referenced by
working/visible/hidden snapshots. Restart after both snapshots finish. Encrypt
backups, copy them off this host, set retention and test isolated restore. A named
volume on the same host is persistence, not a backup.

On later releases, review migrations and compatibility with the currently running
image; use a maintenance window if necessary. Update `TOOLING_IMAGE`, run its
migration command explicitly, then update `APP_IMAGE` and redeploy in Portainer.
Expect brief downtime on this one-container setup. Do not run bootstrap again.
Check real public pages, media, login, editing and publication through HTTPS.

Reverting an image does not undo migrations or editorial writes. Confirm schema
compatibility before using the previous digest. For data recovery restore the DB
and matching originals into a **new isolated stack**, recreate/grant the runtime
role as needed, check schema/content/Hub/media, then plan cutover. Preserve the
original stack until recovery is accepted. Never use `down -v`, volume prune or
an in-place overwrite as a recovery shortcut. See [operations](../docs/operations.md).

If any content already exists in an external database/storage service, export the
DB and copy every required original to its existing `images/<uuid>.<extension>`
key under the private volume, preserving bytes and verifying checksums before
cutover. No external accounts or data have been deleted by these code changes.

## Public release gates

- [ ] Clean full CI and Linux image build. The local test issuer now decodes
      form-encoded Basic credentials; require the complete combined test suite.
- [ ] Real Hub login/two-factor/consent, logout and permission-withdrawal acceptance.
- [ ] Real upload through HTTPS, replacement, preview privacy, publication/hide,
      conditional image reads and sharp optimization on the deployed image.
- [ ] Off-host backups and a hosted isolated restore drill of both DB and media;
      named recovery owner, retention and recovery target.
- [ ] HTTPS renewal, firewall, proxy limits/headers, canonical URLs, robots,
      sitemap, social metadata and old-site redirects verified.
- [ ] Dependency/application security review, proxy auth/upload rate limits,
      external uptime and image checks, error alerts, disk/memory/TLS monitoring.
      Container health only checks a static route; Docker does not restart an
      unhealthy but still running process automatically.
- [ ] Current concert/ticket/recruitment/contact copy, image rights/credits,
      privacy information and mobile/keyboard accessibility reviewed.
- [ ] Preview release/rollback rehearsed; old public site retained until acceptance.

References: [Portainer stacks](https://docs.portainer.io/user/docker/stacks/add),
[PostgreSQL image](https://hub.docker.com/_/postgres),
[Docker volumes](https://docs.docker.com/engine/storage/volumes/).
