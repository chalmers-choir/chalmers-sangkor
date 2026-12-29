# Sign in through Hub, with a local emergency owner

CSK Hub decides who may edit the website. The website also keeps one local owner who can sign in with a single-use code issued from the container's console, so the site can still be corrected while Hub is down. Bookings, recruitment and concert information are time-sensitive, and both apps can fail together after a bad deployment. The first sign-in on a new environment also happens before Hub is connected.

The emergency path stays deliberately small: one owner, no password, no self-service, and codes that only an operator with container access can issue. It shares sessions and access checks with Hub sign-in, so removing it would save little code.

Hub access is checked at sign-in and holds for the eight-hour session. We accept that delay instead of asking Hub on every request, which would make editing depend on Hub being up. When eight hours is too long, an operator ends every session with `owner revoke-all-sessions`.

## Considered options

- **Remove emergency access.** Rejected: a Hub outage would leave SQL as the only way to correct the site.
- **Check Hub periodically or before publishing.** Rejected for now: it needs stored refresh tokens or a new Hub endpoint, to protect content that can be corrected afterwards. Reconsider if the website starts to hold personal data.
- **Share the OIDC client code between CSK apps.** The shared package handles OIDC, cookies, session records and one-time login state. Back-channel logout activation is a separate future change; its shared schema is ready. Website still owns its permission checks, actor records and emergency sign-in. Keep the eight-hour session until Hub delivery and role-change revocation are verified; extending it before that would increase the existing access-removal delay.
