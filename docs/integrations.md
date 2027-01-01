# Integrations

The website depends on two other CSK apps. It signs owners in through **CSK Hub** and shows Concerts from **CSK Bookie**. `bun cli.ts features` lists which settings are missing or invalid in a running container.

## Sign-in with CSK Hub

Hub decides who may edit the website: active Hub Admins and current members of Webmästeriet. The website keeps no list of its own.

1. Create a client in Hub under **Admin → OIDC clients**, one per environment. Turn on sign-in, **Basic profile** and **Website access control**.
2. Register the callback `<APP_ORIGIN>/api/admin/oidc/callback/`, with the final slash.
3. Set `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET`. The shared runtime derives the exact Hub issuer for the deployed environment. Configure a separate, random `COOKIE_SECRET` (at least 32 characters); it is required even for emergency code sign-in and must not equal the OIDC client secret.

At sign-in, Hub's UserInfo must contain `"admin"` in the claim `https://chalmerssangkor.se/claims/website-roles`. Without it, sign-in is denied. Unknown roles are ignored.

**Losing access can still take up to eight hours.** The role is checked at sign-in and the session then lasts eight hours, also if Hub goes down. To remove someone at once, first remove their role in Hub, then [end all sessions](operations.md#revoke-sessions). [ADR 0002](adr/0002-hub-sign-in-with-emergency-access.md) explains the trade-off.

The shared `@chalmers-choir/auth` package validates the website's public origin and matching Hub issuer for its environment. Omit both Login Client credentials to disable Hub sign-in; incomplete credentials prevent startup. Isolated local login fixtures require an explicit `HUB_ISSUER`. Login state is signed, expires after ten minutes, and is cleared after a callback. Its digest is consumed once in PostgreSQL. Session cookies hold signed opaque tokens; the shared package owns the session, consumed login and logout replay tables. The website stores only a validated actor ID in the session payload and checks its existing actor and permission records. Hub sessions carry the verified Hub identity, while emergency sessions do not. Back-channel logout delivery and the receiver remain disabled. Keep the current eight-hour cap until Hub logout is verified.

If Hub is down, nobody new can sign in through it. Use [emergency owner access](operations.md#emergency-owner-access) if something must be published.

## Website Service Client

The website can have its own Service Client in each environment, distinct from its Login Client. Set the pair `API_CLIENT_ID` and `API_CLIENT_SECRET` only in the server runtime, or omit both. The shared API package validates the pair and derives the Hub issuer and destination from the website's runtime. The website currently makes no authenticated machine calls, so grant no scopes by default. Its existing inbound revalidation and diagnostics do not require this pair.

## Concerts from Bookie

Bookie owns every Concert; the website reads its public feed and never edits it ([ADR 0001](adr/0001-concerts-come-from-bookie.md)).

| Setting      | Meaning                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| `BOOKIE_URL` | Bookie's public origin. The feed is `/api/website/concerts`, and images must come from the same origin. |

The feed is validated against `src/features/concerts/feed.ts`, cached, and fetched again every hour.

### Showing changes at once

When an Organizer changes something, Bookie calls `POST /api/revalidate/concerts/` (canonical trailing slash). The next visit starts a refresh, and the change shows from the visit after. [`contracts/openapi.json`](../contracts/openapi.json) describes the route. It is written by hand, so update it when the route changes.

The call needs a Hub machine access token from the client-credentials grant with the scope `api:website.revalidate` and this site's exact `APP_ORIGIN` as audience. Shared API verifies the same-environment Hub issuer, signed machine identity and scope; login or delegated tokens cannot refresh concerts. The receiver is enabled when `BOOKIE_URL` configures the feed; it derives the issuer and audience from the validated deployment environment. It needs no credentials or particular client ID, and does not depend on the website's optional Login Client. Isolated local API tests require an explicit loopback issuer. In Hub, grant that scope to Bookie's dedicated Service Client, not its Login Client. In Bookie, set `CHOIR_WEBSITE_URL` to exactly the `APP_ORIGIN` origin.

| Answer | Meaning                                                                 |
| ------ | ----------------------------------------------------------------------- |
| 204    | Accepted                                                                |
| 401    | No valid machine token for this site and issuer                         |
| 403    | A valid token without the scope                                         |
| 503    | Revalidation is not configured, or Hub's signing keys cannot be fetched |

If the calls fail, Concerts still update within the hour.

### When Bookie is down

Every feed that validates is saved in the website's database with the time it was fetched. If Bookie does not answer, or sends something invalid, the site shows that copy and tries again about every minute.

- The copy survives restarts, new containers and new releases.
- It has no age limit: old Concerts are better than none. Past Concerts still move to the archive by date, but prices and ticket links can be outdated.
- It belongs to one Bookie origin. A site pointed at another Bookie never shows the old one's Concerts.

Without a `BOOKIE_URL` the site shows no Concerts, even if it has a saved copy, because that is a settings mistake rather than an outage. The log tells the two apart: `concerts.bookie_not_configured` or `concerts.bookie_unavailable`, the latter followed by `concerts.serving_snapshot` with the copy's time. `bun cli.ts db check` also prints the time of the last successful fetch.
