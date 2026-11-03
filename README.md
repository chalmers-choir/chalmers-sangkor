# Chalmers Sångkör

A new public website for Chalmers Sångkör. Swedish content, the shared black
identity, and blue (KK), green (MK), and yellow (DK) subchoir accents. Built with
Next.js App Router, React, shadcn/ui, Tailwind CSS, Motion, and an adapted React
Bits BlurText animation.

The public site is **fully statically exported**. It needs neither a running
Postgres server nor secrets to build or serve. There is no admin, authentication,
application intake, payment processing, or database-backed content yet. Ticket
purchases go to the existing Nortic event; booking uses email.

## Run locally

Requires Bun 1.4.3+ and Node.js 22.14+. Docker Compose is optional until you work
on the database.

```sh
bun install --frozen-lockfile
bun run dev
```

Open http://localhost:3000. To use another port: `bun run dev --port 3011`.

## Production and checks

```sh
bun run check
bun run build
bun run check:static
bun run preview
```

Upload the generated `out/` directory to a static host. Use a root/custom domain,
serve directory index files for trailing-slash routes, and configure the host to
serve `404.html` for missing URLs. `next start` does not serve a static export.
The domain has not been switched and the WordPress site is unchanged.

The build uses local fonts and photos; it does not fetch WordPress or Google
Fonts. Stop the development server before running a production build.

`check:static` inspects every exported page for local asset/link failures, missing
anchors, Swedish language, and heading/landmark structure. CI runs the checks,
production export, desktop/mobile navigation tests, and database migration/connection smoke check.

### TypeScript 7

`bunx tsc --version` reports **7.0.2**. `bun run typecheck` uses that native
compiler. Microsoft’s [side-by-side setup](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0)
installs TypeScript 7 as `@typescript/native` and aliases `typescript` to the
TypeScript 6 compatibility API needed by ESLint and Next.js integrations. The
compatibility package does not replace the native `tsc` command.

## Optional local database

```sh
cp .env.example .env
bun run db:up
bun run db:migrate
bun run db:check
```

PostgreSQL 18 runs in Docker on **127.0.0.1:55439**. Data survives restarts in a
named Docker volume. `bun run db:down` stops the service and retains its data.
If you change the port, update `POSTGRES_PORT` and `DATABASE_URL` together in
`.env`. Example credentials are for local development only.

```sh
bun run db:generate --name=describe-your-change
bun run db:migrate
bun run db:studio
```

The Drizzle foundation contains concerts and their performance times, with a
foreign key, unique slugs, publication status, and timezone-aware timestamps.
`src/db/client.ts` creates a connection only when called; importing content or
building the static website never connects to Postgres. Future server modules
must keep it server-side. Local `.env` files are ignored; only `.env.example` is
tracked. Use environment variables and appropriate TLS for a future hosted DB.

## Content and structure

- `src/app/`: home, concert listing/detail, recruitment, booking/contacts, about,
  three choir histories, sitemap, robots, and 404.
- `src/content/site.ts`: curated public copy, links, event details, contacts,
  recruitment state, and subchoir information. Edit here and rebuild to publish.
- `src/components/`: shared site sections, responsive navigation, accessible FAQ,
  shadcn primitives, Motion interactions, and React Bits text animation.
- `src/app/globals.css`: responsive design and KK/MK/DK color tokens.
- `src/db/`, `drizzle/`: future database integration and the initial migration.
- `docs/source-inventory.json`: public URLs, image references and links captured
  from the live WordPress site on 3 November 2026.
- `docs/asset-sources.json`: origin of each reused choir image/logo.

Existing current page paths are preserved, including `/om-oss/*-historia/` and
`/konserter/julkonsert-2026/`. The old WordPress `?page_id=73` URL needs a redirect
to `/om-oss/` in the eventual host configuration; static exports cannot implement
query-based redirects. Older unpublished posts, media attachments, WordPress
backend/plugins and historical concert URLs were not migrated.

The source snapshot contains the November 27–28, 2026 Christmas concert and the
closed autumn recruitment period. This is editorial content, not a live feed;
update it as the season changes. Choir history pages contain concise edited
summaries of the old site’s longer historical texts.

## Design, accessibility and assets

The interface supports mobile layouts, keyboard navigation, a skip link, visible
focus, current-page indicators, descriptive image text and reduced-motion
preferences. The mobile menu uses shadcn’s focus-managed dialog. The headline
remains visible without JavaScript. No analytics, tracking embeds, or third-party
browser font requests are included.

Photos and choir marks remain the property of their original owners. Preserve
credits and confirm the recorded attribution before launch. Event imagery is
credited to CFFC / Hannah Oliv; the Valborg photo to Eric Ljungberg / CFFC as on
the source homepage. Other photo credits were not specified on the source pages.

Bricolage Grotesque and DM Sans are self-hosted through their Fontsource packages;
license notices are included in those packages. React Bits source is adapted for
this website; its full license is in `docs/licenses/react-bits.md`. shadcn/ui
components were generated with the official CLI. Design notes: `docs/design.md`.

## Navigation and mobile browser styling

Native React View Transitions animate route changes and matching choir/concert
photos. All nine static destinations are prefetched immediately after hydration,
including the current page and closed mobile menu, with a Save-Data/slow-connection opt-out. Reduced-motion and
unsupported browsers retain normal navigation. A black browser canvas and
safe-area padding extend the header/footer into mobile edges.

```sh
bun run build
bunx playwright install chromium
bun run test:navigation
```

The navigation tests run against the production static export. Details and the
navigation map are in `docs/navigation.md`.
