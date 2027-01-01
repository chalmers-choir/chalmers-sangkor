# Development

Set up with the [quick start](../README.md#quick-start).

## Local services

`bun run dev` runs `local:up`, the migrations, `local:media seed` and `local:media dev`. `local:up` starts PostgreSQL and Garage, the same S3-compatible storage as production, in containers that belong to this checkout, and writes `.local/runtime.env`. All their data is disposable: it survives a restart of the site, but not of Docker. Put `bun --env-file=.local/runtime.env run` before a script that needs the database.

| Command              | What it does                                                     |
| -------------------- | ---------------------------------------------------------------- |
| `local:status`       | Shows this checkout's containers and ports                       |
| `local:up`           | Starts the containers, or keeps those that already run           |
| `local:media seed`   | Imports the initial content and photos that are missing          |
| `local:media dev`    | Starts `next dev` with the local settings                        |
| `local:down`         | Removes this checkout's containers and their data                |
| `media:placeholders` | Rebuilds the blur placeholders after a change in `public/images` |

Development sign-in works only under `next dev` with a local database. The disposable environment creates its own `COOKIE_SECRET`; it is reused until the local services are reset. To use a sign-in code as in production, see [owner access](operations.md#emergency-owner-access).

`BOOKIE_URL` is not set locally, so the site shows no Concerts. To see those of a Bookie on your computer, run `BOOKIE_URL=http://127.0.0.1:5174 bun run dev`.

## Database migrations

```sh
bun --env-file=.local/runtime.env run db:generate --name=describe-your-change
bun --env-file=.local/runtime.env run db:migrate
```

Change `src/db/schema.ts` first, and review the generated SQL. The previous release keeps serving while a migration runs, so make each one work with both versions.

## Tests

```sh
bun run check
bun run test
```

`check` runs the type check, Oxlint and Oxfmt. `test` runs every category below. Install a browser once with `bunx playwright install chromium`.

| Command            | What it covers                                                                                                                                | Needs Docker |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `test:unit`        | Pure rules and component rendering (`tests/unit`)                                                                                             | No           |
| `test:lifecycle`   | The disposable database scripts                                                                                                               | Yes          |
| `test:integration` | `test:lifecycle`, then stores, images, owner commands and access checks against real PostgreSQL and storage, and a production build over HTTP | Yes          |
| `test:e2e`         | A production build in a browser, desktop and mobile (`tests/e2e`)                                                                             | Yes          |
| `test:server`      | The last two in one run, with one build                                                                                                       | Yes          |

To run a single stage, name it: `bun scripts/test-server.ts smoke`. The [shared CI](https://github.com/chalmers-choir/.github/blob/main/docs/continuous-integration.md) runs `check`, `test:unit`, `test:integration`, `test:e2e` and a build on every pull request, and again before a release.

Desktop and mobile run side by side. Each has its own database and storage, removed afterwards, and its own copy of the build. CI runs the browser tests in two shards (`bun run test:e2e --shard=1/2` and `--shard=2/2`), with both projects and both regular and recovery phases split between the runners. The build goes to `.next-build`, so a running dev server keeps working. The build does not need runtime settings; the production server validates them on startup. The test runner explicitly opts into disposable loopback runtime settings when it starts a production build. Shared DEV always uses its hosted HTTPS origin. While you change only tests, skip the build with `bun run test:e2e --reuse-build`. Failed browser tests leave traces in `test-results/`.

More checks run on their own:

- `docker build -f deploy/Dockerfile -t choir-release-test .` and then `bun scripts/test-release.ts choir-release-test` run one image as two environments. CI does this on every pull request and before a release.
- `bun run db:check` fails if the committed migrations are inconsistent. CI runs it.
- `bun --env-file=.local/runtime.env run db:verify` checks that a database is migrated, and when concerts were last fetched from Bookie.
- `bun run test:restore` rehearses a [database restore](operations.md#backup-and-restore), and `bun scripts/test-maintenance.ts` rehearses the maintenance menu on a fresh database. Run them when you change the schema or those commands.

### Writing tests

- Name a test after the behavior it checks. In browser tests, prefer roles and labels over CSS selectors.
- Drive editors through `tests/support/content-actions.ts`, which calls the same Server Actions as the browser. Do not add an HTTP endpoint for a test.
- Add new integration files to a stage in `scripts/test-server.ts`.

## Code style

Write code for the next human reader first. Prefer a few plain lines over a clever one, and stop when the code is clear. Do not add layers, options or abstractions that no current caller needs.

Run `bun run format` before committing, and `bun run check` to type check, lint and check formatting.

### Layout

- Put a blank line after the imports and between top-level declarations. Short related constants can sit together.
- Group imports: packages, then `@/` imports, then relative imports, with a blank line between groups.
- Inside a function, separate the steps (check input, do the work, build the result) with blank lines.
- Use braces and early returns rather than long `&&`/`||` chains or nested ternaries. Move a long condition into a named function or variable.
- Keep functions small enough to read in one screen. Split a long component into named subcomponents in the same file before creating new files.

### Names and files

- Name things after what they do in the domain, using [glossary](../GLOSSARY.md) terms: `readPublishedFaqs`, `ownerContacts`, `ImageSelect`.
- Component files are PascalCase and export a named component. Other files are kebab-case. Keep tool-defined names such as `page.tsx`, `route.ts` and shadcn files as they are.
- Use named exports. Next.js route files are the only default exports.
- Use `@/` for imports across folders and `./` within one feature.

### Where code goes

- Routes in `src/app` stay thin: read data, check access, render a feature component.
- Code for one kind of content lives in its `src/features/<name>/` folder. Move code to `src/lib` or `src/components` only when two or more features use it.
- Check the owner beside the data access, never only in a layout or the proxy.

### Validation

- Describe content with a Zod schema in `contract.ts` and infer the type from it. Build the contract with `schemaContract()`.
- Data from another service is the exception: validate it with a plain Zod schema where it enters, as `concerts/feed.ts` does for Bookie's feed, and mirror that service's published schema.
- Give user-facing fields a Swedish error message where the default would be unclear.
- Handle older stored shapes with an explicit `.transform` and a comment that says which data still has that shape.

### UI

- Admin screens use shadcn components from `src/components/ui` and Tailwind classes. Do not add admin CSS files.
- Build editors on `PublicationForm`. Use `EditDialogCard` for fields edited together, `ImageSelect` for library images and `SwitchField` for switches.
- The public site keeps its stylesheets in `src/app/styles/` and follows [the design guide](design.md).
- Every control needs a visible label or an accessible name. Use semantic elements and keep keyboard focus visible.

### Comments

- Comment the why, not the what: a constraint, a non-obvious decision, a legacy shape. A short JSDoc on exported functions helps when the name alone does not say enough.
- Delete comments that restate the code.

### Tooling

Oxlint and Oxfmt check and format the code, as in the other CSK apps. Oxlint includes the rules for Next.js and the React Compiler.

## Releases

Follow [the shared release guide](https://github.com/chalmers-choir/.github/blob/main/docs/releasing.md). A release changes `VERSION`; no other pull request touches it.

Add the owners' announcement in the same pull request, as `releases/v<version>.json` in Swedish and English ([format](https://github.com/chalmers-choir/csk-shared/tree/main/packages/release-notes)). If owners won't notice the change, a reviewer can exempt the release with the label `skip-whats-new`. The Release check validates both.

The admin overview announces the running version until the owner dismisses it, and `/changelog/` keeps the history. Release candidates show outside production only.
