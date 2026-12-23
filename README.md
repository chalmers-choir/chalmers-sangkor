# Chalmers Sångkör

The public website of Chalmers Sångkör, with an admin area where owners edit and publish its content: the About and choir pages, temporary Announcements, the front page, FAQs, contacts and recruitment. Concerts and tickets come from [Bookie](https://github.com/chalmers-choir/csk-bookie). The site and the admin area are in Swedish.

Built with Next.js, PostgreSQL (Drizzle), private S3-compatible storage, Tailwind CSS and shadcn/ui.

## Quick start

Requires Bun 1.4.5+, Node.js 22.14+ and Docker.

```sh
bun install --frozen-lockfile
bun run local:up
bun --env-file=.local/runtime.env run db:migrate
bun run local:media seed
bun run local:media dev
```

`local:up` starts a disposable PostgreSQL and image store and prints the site's port; the full address is `APP_ORIGIN` in `.local/runtime.env`. Open it, go to `/admin/` and choose **Logga in som ägare** under **Utvecklingsinloggning**. No credentials are needed. `bun run local:down` removes everything again.

Then read [Architecture](docs/architecture.md): it gives you the map of the code and follows one publish from click to page.

## Where to go

| I want to…                                    | Read                                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------- |
| Understand the code, publishing and images    | [Architecture](docs/architecture.md)                                               |
| Develop, test and contribute                  | [Development](docs/development.md)                                                 |
| Change how the site looks or moves            | [Design](docs/design.md)                                                           |
| Configure or debug CSK Hub or Bookie          | [Integrations](docs/integrations.md)                                               |
| Configure, maintain or recover a running site | [Operations](docs/operations.md)                                                   |
| Look up a term                                | [Glossary](GLOSSARY.md)                                                            |
| Know why something was decided                | [Decision records](docs/adr/)                                                      |
| Release a version                             | [Releasing](https://github.com/chalmers-choir/.github/blob/main/docs/releasing.md) |
| See what changed                              | [GitHub Releases](https://github.com/chalmers-choir/chalmers-sangkor/releases)     |
| Deploy, or manage servers and secrets         | [csk-infra](https://github.com/chalmers-choir/csk-infra/blob/main/docs/README.md)  |
| Find or report work                           | [Issues](https://github.com/chalmers-choir/chalmers-sangkor/issues)                |

## Credits

Photos and choir marks belong to their original owners. Event imagery is credited to CFFC / Hannah Oliv and the Valborg photo to Eric Ljungberg / CFFC. Sources are listed in [asset-sources.json](docs/asset-sources.json) and [source-inventory.json](docs/source-inventory.json). Fonts are self-hosted from Fontsource. React Bits source is adapted under [its license](docs/licenses/react-bits.md).
