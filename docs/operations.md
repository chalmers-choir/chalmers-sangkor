# Operations

How to configure, maintain and recover the website. Servers, deployment, secrets, PostgreSQL and storage are run from [csk-infra](https://github.com/chalmers-choir/csk-infra/blob/main/docs/README.md), which also holds this site's [stack](https://github.com/chalmers-choir/csk-infra/blob/main/base/chalmers-sangkor/compose.yml).

## Configuration

All settings are read when the container starts; restart it to change one. The same image runs in every environment. Each environment has its own database, bucket and `APP_ORIGIN`.

The names follow the [application contract](https://github.com/chalmers-choir/.github/blob/main/docs/application-contract.md#configuration).

| Setting                                                                             | Required | Meaning                                                                                                                                                                            |
| ----------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                      | Yes      | PostgreSQL, with a role that can read and write rows                                                                                                                               |
| `APP_ORIGIN`                                                                        | Yes      | The site's HTTPS origin: chalmerssangkor.se, staging.chalmerssangkor.se or dev.chalmerssangkor.se                                                                                  |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Yes      | The private image bucket. Set `S3_REGION` to `garage`                                                                                                                              |
| `ENVIRONMENT`                                                                       | Yes      | `production`, `staging` or `development`. Marks logs, hides release candidates in production, and elsewhere shows a badge and a test notice, and tells search engines not to index |
| `COOKIE_SECRET`                                                                     | Yes      | Independent random cookie key of at least 32 characters, including for emergency access                                                                                            |
| `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `BOOKIE_URL`                                | No       | [CSK Hub and Bookie](integrations.md)                                                                                                                                              |
| `API_CLIENT_ID`, `API_CLIENT_SECRET`                                                | No       | Independent website Service Client credentials for outbound machine calls; no grants or calls by default                                                                           |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`                               | No       | [Analytics](#analytics)                                                                                                                                                            |

The site refuses to start if a required setting is missing or any setting is malformed, and names it.

**Database.** Migrations run before the site starts, as a one-shot container from the same image with `bun run db:migrate` and a `DATABASE_URL` whose role owns the schema. The site itself never migrates or seeds.

**Storage.** Keep the bucket private. Configure all five S3 settings, including region garage. Allow only the site's scoped key. Verify paired restore retention fits 90 days, then monitor the shared storage feature checks and cleanup results. Eligible files are cleaned up at startup, without delaying the app; an operator can retry using `bun cli.ts storage cleanup --yes`. Stop the old application before an incompatible schema migration. Check delivery through the owner and public APIs after publishing a test image.

## First setup

After the first deployment, open a console in the app container and create the owner:

```sh
bun cli.ts owner create you@example.com --yes
bun cli.ts owner sign-in-code you@example.com --yes
```

Sign in at `/admin/` and choose **Importera och publicera** on the overview. It imports the initial texts and photos and keeps anything already edited. `bun cli.ts db seed --yes` does the same from the console; clear the cache afterwards. Shared dev runs the same import as `bun run db:seed:demo`, using the scoped development bucket from the reset migration container.

## Maintenance menu

Run `bun cli.ts` in the app container for a menu, or `bun cli.ts --simple` if the console cannot redraw it. Check the environment it shows before you confirm a change.

Changes are blocked when `APP_ORIGIN` is not production, staging or local, which includes the shared dev server. Check that you opened the right container, then run the command from the table with `--allow-unknown-target` before `--yes`:

```sh
bun cli.ts cache clear --allow-unknown-target --yes
```

| Command                                        | Purpose                                                                |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| `bun cli.ts features`                          | Show missing and invalid settings                                      |
| `bun cli.ts health`                            | Check the running server and its database connection                   |
| `bun cli.ts db check`                          | Check table access and show when Concerts were last fetched            |
| `bun cli.ts db status`                         | Check that recent migrations have been applied                         |
| `bun cli.ts db migration-help`                 | Explain how migrations run                                             |
| `bun cli.ts db seed --yes`                     | Import missing initial content                                         |
| `bun cli.ts auth cleanup --yes`                | Remove expired sessions and replay markers                             |
| `bun cli.ts storage cleanup --yes`             | Reclaim eligible expired uploads and retired files                     |
| `bun cli.ts cache clear --yes`                 | Rebuild public pages and Concerts on the next visit, without a restart |
| `bun cli.ts owner create EMAIL --yes`          | Create the local owner, once                                           |
| `bun cli.ts owner sign-in-code EMAIL --yes`    | Show a single-use sign-in code                                         |
| `bun cli.ts owner revoke-sessions EMAIL --yes` | Sign out the local owner and cancel their codes                        |
| `bun cli.ts owner revoke-all-sessions --yes`   | Sign out everyone, including Hub users, and cancel all codes           |

`cache clear` affects one container and leaves browser and CDN caches alone. Expired auth records are cleaned up at startup; `auth cleanup` can remove them during a long-running deployment. Expiry is enforced on access regardless of cleanup.

## Emergency owner access

Owners normally sign in through [CSK Hub](integrations.md#sign-in-with-csk-hub). Use a sign-in code only when Hub is unavailable, or before it is connected.

1. Run `owner sign-in-code` with the local owner's email in a private console. If there is no local owner yet, run `owner create` first; the site can only have one.
2. Send the code over a channel you trust. It works once, within 15 minutes, and gives an eight-hour session with full editing rights.
3. When Hub is back, run `owner revoke-sessions`.

Only someone with access to the container can issue a code. The log records each sign-in with its method, so `auth.signed_in` with `"method":"code"` should always match a known emergency.

The deployment must configure a distinct `COOKIE_SECRET` before rolling out the shared auth package. Rotating it invalidates signed session and login cookies, including emergency sessions; use a fresh sign-in code afterwards.

### Revoke sessions

`owner revoke-all-sessions` takes effect on the next request. Everyone who still has access signs in again. Use it when someone must lose access at once, after removing their role in Hub, or when a session may have leaked.

## Troubleshooting

`GET /api/health/` answers 200 with the version and environment once the database responds, and 503 before. It does not check the schema, images, Hub or Bookie.

CSK Ops polls the deployed site for checks of its database, public address, image storage, Hub sign-in and Bookie. These run on demand, not on an application timer, and never affect `/api/health/`.

The app logs one JSON object per line to standard output, in the [format all CSK apps share](https://github.com/chalmers-choir/.github/blob/main/docs/application-contract.md). Each request Next.js answers is logged as `request.completed` with its `route`, `status` and `durationMs`, except static files, resized images and health checks that succeed, and redirects to the sign-in page. A page visit can cause several, since Next.js also fetches the pages that visible links lead to. For problems, search for the `msg`:

| `msg`                                       | What to do                                                                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `concerts.bookie_unavailable`               | Check Bookie. The site is showing its [saved copy](integrations.md#when-bookie-is-down).                    |
| `concerts.bookie_not_configured`            | Set `BOOKIE_URL`                                                                                            |
| `concerts.snapshot_not_saved`, `…_not_read` | Check that migration 0010 has run (`db status`)                                                             |
| `concerts.revalidation_not_configured`      | Check `BOOKIE_URL` and the deployment runtime                                                               |
| `request.failed`                            | Read the error in the entry. `route` says where it happened                                                 |
| `auth.sign_in_failed`                       | Read `reason`. For `start_failed` and `exchange_failed`, check Hub, the issuer and the client's secret      |
| `auth.hub_keys_unavailable`                 | Check Hub                                                                                                   |
| `concerts.revalidation_refused`             | Read `reason`, then check the Hub settings in Bookie and here                                               |
| `content.refresh_failed`                    | The change is saved, but public pages may show the old version. Refresh from the editor                     |
| `auth.sign_in_denied`                       | For `hub`, the user lacks the website role. For `code`, it was wrong, used or expired.                      |
| `banner.not_read`                           | Check the database                                                                                          |
| `statistics.not_read`                       | Read the error. 401 or 403 means that `POSTHOG_API_KEY` or `POSTHOG_PROJECT_ID` is wrong or the key is gone |
| `media.operation_failed`                    | Check the bucket and its key                                                                                |

Unexpected browser errors appear as `browser.error`. Check the version, kind and optional bundle coordinates. Reports contain no messages, URLs or personal data.

Sign-ins, and changes to pages and images, are logged with IDs only, such as `content.published` and `media.uploaded`.

After a rollout, open the front page and check that images load.

## CSK Ops diagnostics

Grant a dedicated service client in this environment's Hub the `api:chalmers-sangkor.diagnostics.read` scope for the exact website origin (`APP_ORIGIN`). The receiver uses the existing, validated Hub issuer. It needs no separate client ID or secret, and never authorizes a browser session or delegated token. Without deployed runtime settings and the configured Hub issuer, it returns 503.

These GET endpoints use the website's canonical trailing slash:

- `/api/ops/feature-health/` reads feature checks with each observation's original `checkedAt` timestamp and `reuseMs` indicating how long the result can be reused. Successful observations are reusable for 15 seconds; failed and off observations are not cached. Failure reasons are generic, except an observed HTTP 4xx response from the production public-address check is reported as `http_4xx` for the existing domain-cutover alert exception.
- `/api/ops/diagnostics/` lists the read-only diagnostic descriptors.
- `/api/ops/diagnostics/storage/` returns live/non-live managed records and cleanup eligibility counts.
- `/api/ops/diagnostics/storage-inventory/` explicitly reads a bounded, approximate bucket inventory. Partial results expose observed subtotals, not full bucket totals. Unmatched objects are not necessarily safe to delete.
- `/api/ops/maintenance/` lists only explicitly registered maintenance commands, without executing them.

The separate `POST /api/ops/maintenance/storage-cleanup/` endpoint requires the exact machine scope
`api:chalmers-sangkor.maintenance.storage-cleanup.run` for this environment's website origin. It executes
only the shared managed-file cleanup, not the wider media reservation cleanup or CLI. It respects retention
and retry windows, returns only deleted and failed counts, and does not delete live files or unmanaged objects.
It accepts the version-confirmed request ID and asserted GitHub operator ID from Ops; replay and overlap are
guarded while the process is alive. The website verifies the service token and logs the verified service
identity separately from the operator identity asserted by that service. Ops must reauthorize the GitHub
operator and obtain explicit confirmation before writes. Do not retry an unknown outcome automatically.

Responses are not cacheable; no object keys, contents, credentials, arbitrary commands or user-session
writes are exposed. Public health and ordinary application logs stay unchanged.

## Backup and restore

Backups of the [database](https://github.com/chalmers-choir/csk-infra/blob/main/docs/postgres.md) and [storage](https://github.com/chalmers-choir/csk-infra/blob/main/docs/storage.md) belong to csk-infra. This site adds three requirements:

- **Back up both together.** The database holds references to images, and the bucket holds the images under fixed keys. Neither can be rebuilt from the other. Avoid edits between the two backups.
- **Restore into an empty database**, with the images under the same keys, and check sign-in, public pages and images before switching over. Never restore over a live database.
- **Treat a dump as sensitive.** It contains unpublished content and session digests. Run `owner revoke-all-sessions` after a restore, since old sessions come back with it.

Going back to an older image does not undo migrations or publications.

`bun run test:restore` rehearses a dump and restore between two disposable local databases and compares them. It covers the database only.

## Analytics

PostHog is optional, and has two parts:

| To                                | Set                                                                                                                               |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Count visits                      | `NEXT_PUBLIC_POSTHOG_KEY` (the project token) and `NEXT_PUBLIC_POSTHOG_HOST` (the region's ingestion host)                        |
| Show them under **Statistik** too | `POSTHOG_PROJECT_ID`, and `POSTHOG_API_KEY`: a key with only the scope Query Read, limited to the project. It stays on the server |

In PostHog, turn on **Settings → Project → Web analytics → Enable cookieless tracking**. Environments can share one project: the page counts only visits to its own `APP_ORIGIN`.

Public page views are counted without browser storage, without query strings or search terms, and not at all with Do Not Track. The admin area, automatic click capture and session replay are excluded. Clicks on ticket, recruitment and booking email links are recorded as intent; they do not prove a purchase, application or email.

Every website owner can read **Statistik** without a PostHog account. What the numbers mean:

- **Visitors are counted once per day.** PostHog can't recognise anyone the next day, so a person who visits on three days counts as three.
- **Bots** that say what they are aren't counted.
- **There is no geography.** PostHog removes the address before it could look it up.
- **History** goes back as far as PostHog keeps it: a year on its free plan.

Answers are kept for ten minutes. If PostHog doesn't answer, only this page and its card on the overview say so.

## Content security policy

`next.config.ts` lists where pages may load from: the site itself, PostHog's own hosts, and `*.chalmerssangkor.se` for compatibility during the storage transition. The list is written into the build. Preserve Bookie and analytics connectivity when retiring compatibility.
