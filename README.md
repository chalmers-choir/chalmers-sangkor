# Chalmers Sångkör

The public website for Chalmers Sångkör, with an admin area where the owner edits and publishes the About and choir pages, temporary Announcement pages, the front page, FAQs, contacts and recruitment. Concerts come from Bookie, where tickets are also sold. Content is in Swedish. Bookings go by email.

Built with Next.js App Router, React, PostgreSQL (Drizzle), private S3-compatible storage (the CSK storage service), Tailwind CSS and shadcn/ui.

## Run locally

Requires Bun 1.4.3+, Node.js 22.14+ and Docker.

```sh
bun install --frozen-lockfile
bun run local:up
bun --env-file=.local/runtime.env run db:migrate
bun run local:media seed
bun run local:media dev
```

`local:up` starts a disposable PostgreSQL container and a disposable Garage (S3-compatible storage, as in production) for this checkout and writes `.local/runtime.env` with its ports and `SITE_URL`. Open that URL and go to `/admin/`. Under **Utvecklingsinloggning**, **Logga in som ägare** signs in as a local owner. `local:media` uses that local storage, so no credentials are needed.

```sh
bun run local:status
bun run local:down
```

`local:down` removes only this checkout's container. Its data is discarded.

## Checks

```sh
bun run check
bun run test:unit
bun run test:server
```

| Command          | What it runs                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `check`          | Type check, ESLint and Prettier                                                                                                 |
| `test:unit`      | Bun tests in `tests/unit` that need no database                                                                                 |
| `test:lifecycle` | The disposable database scripts themselves                                                                                      |
| `test:server`    | Fresh database, migrations, seed, integration tests, a production build, HTTP checks and Playwright desktop and mobile journeys |
| `test:e2e`       | Playwright only, against a server you started                                                                                   |

`test:server` builds into `.next-build`, so a running dev server keeps working. Failed browser runs leave traces in `test-results/`. Install a browser once with `bunx playwright install chromium`.

## Portainer maintenance

Open the app container console in `/app` and run `bun cli.ts`. Use the arrow keys and Enter, or choose Back. Check the environment shown before confirming a write. The label comes from `SITE_URL`, so verify the selected stack too. Without a terminal the CLI prints help by default.

If Portainer garbles the menu, run `bun cli.ts --simple`. Type a menu number and press Enter. All commands are available without cursor movement or inline updates. Leave the email blank to cancel. Only `y` or `yes` confirms a change.

| Command                                        | Purpose                                                                                                                           |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `bun cli.ts features`                          | Show configured features and missing or invalid setting names. This checks the environment, including runtime analytics settings. |
| `bun cli.ts health`                            | Check the running server and its database connection.                                                                             |
| `bun cli.ts db check`                          | Check access to the publication and media tables.                                                                                 |
| `bun cli.ts db migration-help`                 | Explain how to run migrations in the separate privileged job.                                                                     |
| `bun cli.ts db seed --yes`                     | Run the first-time seed, including legacy choir description repair.                                                               |
| `bun cli.ts cache clear --yes`                 | Refresh public pages, publication data and concerts on the next request.                                                          |
| `bun cli.ts owner create EMAIL --yes`          | Grant the first local owner access.                                                                                               |
| `bun cli.ts owner sign-in-code EMAIL --yes`    | Display a single-use code. Use a private console.                                                                                 |
| `bun cli.ts owner revoke-sessions EMAIL --yes` | Revoke the owner’s sessions and outstanding codes.                                                                                |

After seeding, select **Maintenance → Clear application cache** in each running app container. The CLI calls the local Next.js server on `PORT` using a private file rotated by `deploy/start.sh`. No rebuild is required. Reload open tabs. This does not purge external CDN caches or browser storage.

Run `bun scripts/test-maintenance.ts` with Docker available in a separate checkout to test the fresh-database flow. It builds into `.next` and starts disposable services.

## Admin sign-in

When CSK Hub sign-in is configured, active Hub Admins and current Webmästeriet members can sign in to Admin. See the [OIDC registration instructions](docs/operations.md#csk-hub-sign-in).

For CLI fallback, an operator creates the local owner once and issues single-use codes as needed.

```sh
bun --env-file=.local/runtime.env run owner create you@example.com
bun --env-file=.local/runtime.env run owner sign-in-code you@example.com
bun --env-file=.local/runtime.env run owner revoke-sessions you@example.com
```

Codes last 15 minutes and sessions 8 hours. Only SHA-256 digests are stored.

## Database migrations

```sh
bun --env-file=.local/runtime.env run db:generate --name=describe-your-change
bun --env-file=.local/runtime.env run db:migrate
```

Review the generated SQL before applying it.

## Project guides

| Guide                                                  | What it covers                                                         |
| ------------------------------------------------------ | ---------------------------------------------------------------------- |
| [Codebase architecture](docs/codebase-architecture.md) | Where code lives, publication, auth and a traced request               |
| [Code style](docs/code-style.md)                       | Naming, layout, validation, UI and tests                               |
| [Glossary](GLOSSARY.md)                                | Domain terms                                                           |
| [Design](docs/design.md)                               | Visual direction of the public site                                    |
| [Navigation](docs/navigation.md)                       | Prefetching, view transitions and cache invalidation                   |
| [Private media](docs/private-media.md)                 | Image uploads, retention, delivery and the hosted pre-launch checklist |
| [Operations](docs/operations.md)                       | Deployment, backup and recovery                                        |

The site has not been deployed yet. See [issue #12](https://github.com/chalmers-choir/chalmers-sangkor/issues/12) for the hosted verification that must happen first.

## Credits

Photos and choir marks belong to their original owners. Event imagery is credited to CFFC / Hannah Oliv and the Valborg photo to Eric Ljungberg / CFFC. Fonts are self-hosted from Fontsource. React Bits source is adapted under the license in `docs/licenses/react-bits.md`.

## Public site analytics

PostHog is optional. Set `NEXT_PUBLIC_POSTHOG_KEY` to the project token and
`NEXT_PUBLIC_POSTHOG_HOST` to the ingestion host for the project region when
starting the site. In PostHog, enable **Settings → Project → Web analytics →
Enable cookieless tracking**. Public pageviews are collected without browser
storage; admin pages, automatic interaction capture and session replay are
excluded. Ticket, recruitment and booking email link clicks are recorded as
intent events; they do not confirm a purchase, application or sent email. Query
strings are excluded from pageview URLs. Do Not Track is respected.
Restart with updated settings to change analytics. Configure them separately for each deployment environment.

## Releases

Change only `VERSION` to declare a release. Review the PR preview before merging.
Ordinary PRs need no release edits. See [releasing](https://github.com/chalmers-choir/.github/blob/main/docs/releasing.md)
and [deployment policy](https://github.com/chalmers-choir/csk-infra/blob/main/docs/deployment-policy.md).

[Archived technical history](docs/release-history.md)

### Owner release notes

Add `releases/v<version>.json` following the existing Swedish (`sv`) and English (`en`) examples. The owner overview shows the newest dated entry and remembers its version per owner in this browser. Opening the dialog or dismissing the summary marks it read. All entries appear at `/changelog/`. Adding notes does not publish a release.
