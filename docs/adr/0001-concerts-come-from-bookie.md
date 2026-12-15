# Concerts come from Bookie

The website does not store or edit Concerts. Bookie owns them as Events, and the website reads Bookie's public feed and caches it under one tag. Bookie calls a revalidation endpoint here after an Organizer changes something the site shows. The endpoint is temporarily open to unauthenticated POST requests to test this flow. Re-enable CSK Hub access-token validation for Bookie's client-credentials grant and the revalidation scope when CSK Hub machine access is ready (csk-hub#15). This removes a second copy of each concert and a second publish step. The full reasoning is in csk-bookie's [ADR 0001](https://github.com/liamcco/csk-bookie/blob/main/docs/adr/0001-bookie-owns-choir-website-concerts.md) and [ADR 0002](https://github.com/liamcco/csk-bookie/blob/main/docs/adr/0002-service-calls-use-hub-client-credentials.md).

## Consequences

- The concert admin, its publication units, the unused `concerts` and `performances` tables, and the Concert image placement are removed.
- A Bookie outage leaves the last cached Concerts on the site. Feed responses are validated at the boundary, so an unexpected shape fails loudly instead of rendering a broken page.
- Concert URLs use Bookie's Event slug, and ticket links point to Bookie's Event page.
