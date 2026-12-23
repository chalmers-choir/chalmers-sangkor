# Concerts come from Bookie

The website does not store or edit Concerts. Bookie owns them as Events, and the website reads Bookie's public feed and caches it under one tag. Bookie calls a revalidation endpoint here after an Organizer changes something the site shows. This removes a second copy of each concert and a second publish step. The full reasoning is in csk-bookie's [ADR 0001](https://github.com/chalmers-choir/csk-bookie/blob/main/docs/adr/0001-bookie-owns-choir-website-concerts.md) and [ADR 0002](https://github.com/chalmers-choir/csk-bookie/blob/main/docs/adr/0002-service-calls-use-hub-client-credentials.md).

## Consequences

- The concert admin, its publication units, the unused `concerts` and `performances` tables, and the Concert image placement are removed.
- A Bookie outage leaves the last cached Concerts on the site. Feed responses are validated at the boundary, so an unexpected shape fails loudly instead of rendering a broken page.
- Concert URLs use Bookie's Event slug, and ticket links point to Bookie's Event page.

## Amendments, December 2026

- The revalidation endpoint was open to unauthenticated calls while CSK Hub had no machine access. Hub now issues client-credentials tokens, and the endpoint requires one again.
- The last valid feed is kept in PostgreSQL. It was first kept in the container, so replacing the container during a Bookie outage emptied the site. The copy is derived and read-only; Bookie remains the only source.

[Integrations](../integrations.md#concerts-from-bookie) describes how it works today.
