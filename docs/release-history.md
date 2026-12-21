# Chalmers Sångkör changelog

## Unreleased

- After [shared dev setup](https://github.com/chalmers-choir/csk-infra/blob/main/docs/dev.md),
  maintainers with write access can deploy a trusted PR from this repository by posting
  a new `/deploy` comment or running **Deploy PR to shared dev** on main.

Operators can check schema changes from migrations 0008 and 0009 with `bun cli.ts db status`.

CI now builds the release image once. Containers load published content, Bookie and optional analytics settings at runtime. Run migrations before startup as usual. No new settings are required.

Use `bun cli.ts --simple` for a numbered plain-text maintenance menu in Portainer consoles that cannot redraw lines.

## v0.0.7-beta.1 — 2026-12-20

Operators can run `bun cli.ts` in Portainer to inspect configured features, manage the owner, seed content and clear the running app’s cache. After seeding, choose **Maintenance → Clear application cache** to refresh public pages without restarting. The container generates its own cache credential at startup. No new stack settings are required.

Owners can import and publish initial content from the admin overview when shared contacts are missing. Existing edits are preserved. The import requires configured image storage.

## v0.0.6 — 2026-12-19

The site runs on Bun and serves the health check every CSK app shares.

Nothing changes for members or administrators.

### Before upgrading

- **Migrations run with `bun run db:migrate`.** The image now runs on Bun and has no Node.js, so
  `npx drizzle-kit migrate` no longer works in it. Update the stack's `migrate` command (csk-infra
  does this) before deploying this version.
- **A health endpoint.** `GET /api/health/` answers 200 with `{"status":"ok","version":…}` once the
  database answers, and 503 before. The image's healthcheck uses it.

## v0.0.5 — 2026-12-19

The first release from the `chalmers-choir` organization. Nothing changes for members or
administrators.

### Before upgrading

- **The image moves.** The repository now lives in the `chalmers-choir` organization, so releases
  publish `ghcr.io/chalmers-choir/chalmers-sangkor`. Earlier versions stay under
  `ghcr.io/liamcco/chalmers-sangkor`. Releases no longer tag a moving `latest`.

## v0.0.4 — 2026-12-18

A maintenance release for the first deployment on CSK's own server. Nothing changes for members
or administrators, and it needs the same configuration as v0.0.3.

## v0.0.3 — 2026-12-18

Images are stored in the CSK storage service instead of Vercel Blob.

### Before upgrading

- **Breaking: images move from Vercel Blob to S3-compatible storage.** Set `S3_ENDPOINT`,
  `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` (the site's bucket on
  the CSK storage service), and remove `BLOB_READ_WRITE_TOKEN`. The bucket's CORS must allow the
  site's origin. Images already in Vercel Blob are not copied.

### For website owners

- Uploading an image works as before. The browser sends it straight to storage, and the check
  that follows runs immediately instead of waiting for a callback.

## v0.0.2 — 2026-12-18

The first release published as container images, for running on CSK's own server. Nothing
changes for members or administrators.

### Before upgrading

- **New images.** Each release is published as `ghcr.io/<owner>/chalmers-sangkor`, tagged with its version. The container builds the site when it first starts, which takes a few minutes, and reuses that build on restarts.

## v0.0.1 — 2026-12-18

The first beta brings the choir’s Swedish public website and its editorial tools together. Visitors can discover the three choirs, find a concert, apply to sing or get in touch. Website owners can publish changes without editing source files.

### For visitors

- Explore Chalmers Sångkör, Kammarkören, Manskören and Damkören, their conductors and choir history. Find current announcements and featured content on the front page.
- Browse published concerts and performance dates from CSK Bookie. Follow the Event link for tickets or read free-entry details.
- Check recruitment information and frequently asked questions, find the right contact and send a booking enquiry by email.

### For website owners

- Sign in to the administration area, edit drafts, preview changes and publish the front page, choir presentations, contact information, FAQs and recruitment details.
- Use **Sidor** for rich text with headings, links, lists, quotations and images. Give temporary announcements their own URLs and decide how long they appear in **Aktuellt**.
- Reuse image library versions with placement-specific credits and alternative text. Position images beside text or across the page.
- Publish a temporary banner and switch the booking and contact page to its Lucia variant. Coordinate recruitment for all three choirs.
- Read Swedish release notes in **Översikt** after owner authentication. Visitors and the login page do not receive the release announcement.

### Publishing and integration

Bookie owns concert information and ticket sales. The website validates and caches its feed and supports refreshes after publication. History pages remain maintained in code. The admin statistics panel is not connected to analytics yet.

Before production, verify owner access, PostgreSQL, media storage and Bookie refresh authentication. Use the [website setup guide](https://github.com/liamcco/chalmers-sangkor/blob/v0.0.1/README.md) for local development and configuration.
