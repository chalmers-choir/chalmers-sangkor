# Better Auth and publishing options

Researched 4 November 2026 for [Which architectures support Better Auth and editable content in this project?](../issues/05-better-auth-publishing-research.md). This establishes constraints and options; it does not choose the user's workflow, host or login method.

Research snapshot branch: `research/admin-content-auth`. The ticket records the resulting commit pointer.

## Existing project

`next.config.ts` enables `output: "export"`. `src/content/site.ts` and page/components provide public content. `src/db/schema.ts` contains unused concert/performance tables and draft/published status; `src/db/client.ts` uses Drizzle/Postgres. Better Auth is absent from `package.json`. A draft flag alone cannot preserve the currently published version while someone edits it: separate draft and published content, or revisions, must be designed if that workflow is selected.

The installed **Next.js 16.4.5** static-export guide says Server Components execute at build time; exported Route Handlers support static GET responses only. Request-dependent handlers, cookies, Server Actions, ISR and Draft Mode are unsupported. Thus authentication and editing cannot run inside the current export. This is a runtime requirement, not a requirement to abandon fast public pages. Source: [installed static-export guide](../../../node_modules/next/dist/docs/01-app/02-guides/static-exports.md).

## Supported architecture choices

| Approach                                         | Admin and auth                                                                                                     | Publishing and preview                                                                                                                                                                          | Operational implication                                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Server-backed Next.js application                | Run Better Auth handlers and protected admin on the same origin, connected to Postgres. Remove static-export mode. | Read published content on the server, optionally cache it and invalidate after publishing. Authenticated draft rendering can use the same components.                                           | One application runtime plus database; choose deployment and caching behavior explicitly.                           |
| Separate admin/backend plus static public export | A live service runs Better Auth, editing and the database; public output remains static.                           | Build public pages from a published snapshot and deploy on publication. Preview needs private backend rendering or a private preview build; it cannot use Next Draft Mode on the exported host. | Maintain a runtime plus a build/deploy pipeline. Publication has build latency and can fail after content is saved. |

These are architectural inferences from the installed export restrictions and Better Auth's request-based integration. A third variation—static browser UI fetching a live backend—is possible, but still needs that backend and introduces separate-origin/session considerations without removing server operation.

Next's installed [authentication guide](../../../node_modules/next/dist/docs/01-app/02-guides/authentication.md) requires authorization near data access/mutations; a layout or optimistic redirect is insufficient. Its [Draft Mode guide](../../../node_modules/next/dist/docs/01-app/02-guides/draft-mode.md) describes a cookie-based preview bypass, not draft storage or publishing. Its [caching guide for projects without Cache Components](../../../node_modules/next/dist/docs/01-app/02-guides/caching-without-cache-components.md) applies to the current configuration. The separate Cache Components revalidation guide must not be assumed applicable without adopting that flag.

## Better Auth integration requirements

The documented App Router integration mounts `GET` and `POST` at `/api/auth/[...all]` using `toNextJsHandler`. Server code gets sessions using `auth.api.getSession` with request headers. Cookie presence alone is only an optimistic navigation check. Each admin read/write needs a validated session and explicit permission to administer this website. If sign-in is invoked from Server Actions, the documented `nextCookies` plugin handles returned cookies. [Better Auth Next.js integration](https://better-auth.com/docs/integrations/next).

Current documentation uses the separately installed `@better-auth/drizzle-adapter`, with PostgreSQL provider `pg`. Generate auth schema from the chosen configuration, then review/apply migrations through this project's Drizzle workflow. Do not blindly paste an older import from the sibling project. [Drizzle adapter](https://better-auth.com/docs/adapters/drizzle). Core database-backed authentication includes user, session, account and verification records; plugins may add tables. Better Auth's direct migrate command is for its built-in Kysely adapter; Drizzle migrations belong to Drizzle. [Database documentation](https://better-auth.com/docs/concepts/database).

Use an explicit production base URL and configured trusted origins. These remain deployment configuration, never public browser secrets. [Configuration options](https://better-auth.com/docs/reference/options).

## Initial single-editor login options

- **Email/password:** supported directly. Provision the owner through a controlled server-side setup step and disable public password sign-up. Decide recovery before implementation: the library supports a password reset email callback. [Email/password](https://better-auth.com/docs/authentication/email-password), [sign-up configuration](https://better-auth.com/docs/reference/options#emailandpassword).
- **Email magic link:** avoids a password but needs functioning email delivery. Its plugin accepts `disableSignUp: true`; otherwise unknown users may be registered automatically. [Magic link](https://better-auth.com/docs/plugins/magic-link).
- **OIDC from the start:** possible only when a suitable provider and registered client exist. This is not established for csk-hub yet.

Recommendation for discussion: one preprovisioned owner with no public registration; choose password versus magic link based on the user's preference and email operations. Keep website administration permission independent of the login mechanism.

## Future csk-hub OIDC

Better Auth's Generic OAuth plugin supports OIDC providers using discovery, client ID/secret and provider identity. Current docs use standard `signIn.social`, default PKCE/issuer validation, callback `/api/auth/callback/:providerId`, and `linkSocial` for linking. A hub integration needs a real issuer/discovery document and signing keys, registered redirect URL, client credentials, scopes/claim contract, stable subject, verified-email semantics, and a decision about access eligibility and revocation. [Generic OAuth](https://better-auth.com/docs/plugins/generic-oauth).

The local sibling checkout at `/Users/liam/projects/csk/csk-hub/src/core/auth/auth.ts` uses Better Auth with local password/magic-link/OTP/passkey and other plugins. No OAuth/OIDC provider plugin is configured there. Its package manifest lists Better Auth `^1.7.4`. This is evidence about the inspected checkout only; it does not prove what is deployed or planned elsewhere. Becoming an OIDC provider remains separate work in the csk-hub project to establish before this website integrates with it.

Better Auth can implicitly link matching-email OAuth accounts when the provider verifies the email or is trusted. It also supports disabling implicit linking and explicitly linking from an existing authenticated account. Forced trusted-provider linking can bypass verified-email assurance. [Account linking](https://better-auth.com/docs/concepts/users-accounts#account-linking).

Recommendation for discussion: preserve the initial owner's internal user identity, explicitly link its future hub identity, and retain its existing website permission. Do not merge by mutable email alone, enable broad automatic linking merely for convenience, share hub database/session cookies, or equate hub membership with website administrator access. Whether a recovery login remains after OIDC rollout is a separate policy decision.

## Decisions this research unblocks

- Server-backed site versus separate backend/static publication, with hosting ownership and acceptable publication delay.
- Initial login method and owner provisioning/recovery.
- Draft/preview/publish behavior and the storage model it requires.
- Future hub identity contract and access mapping, when its provider capability exists.

No application code, dependencies, database, secrets or production services changed.
