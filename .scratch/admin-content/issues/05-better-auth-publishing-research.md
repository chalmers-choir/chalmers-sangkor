# Which architectures support Better Auth and editable content in this project?

Parent: [Plan an editable choir website and admin](../map.md)
Labels: wayfinder:research
Type: research
Mode: AFK
Status: resolved
Assignee: auth-publishing-research
Blocked by: none

## Question

Using current official Better Auth documentation and the installed Next.js 16.4.5 guides, what supported integration options fit this static-export project with PostgreSQL and Drizzle already installed? Establish requirements for auth handlers, sessions, protected server mutations, account provisioning, schema/migrations, draft preview and publishing. Compare a server-backed Next.js app with a separate admin/backend plus static rebuilds, including hosting and update behavior. Record factual constraints and trade-offs; do not choose a provider or settle user workflow/preferences.

The user wants one editor initially and future csk-hub OIDC integration. Research Better Auth as an OIDC relying party, what must be known about csk-hub's provider capabilities, and implications of linking the initial account to the later identity. Do not assume csk-hub is already an OIDC provider or broaden initial access to all its members.

Capture findings with citations as a linked research asset and preserve a context pointer on a throwaway research branch. Do not modify application code, dependencies or secrets.

## Answer

4 November 2026 — [Better Auth and publishing options](../research/better-auth-publishing.md) records the official-source findings and architecture trade-offs. The current static export cannot run Better Auth handlers, cookies, Server Actions or Next Draft Mode; supported directions are a server-backed Next.js app or a separate live admin/backend with static publication builds. Drizzle/Postgres can support Better Auth with generated auth schema and reviewed Drizzle migrations. Login methods and editorial workflow remain user decisions.

Better Auth can act as the OIDC client through Generic OAuth. The inspected local csk-hub checkout does not configure an OIDC provider: enabling that capability belongs to a separate csk-hub effort. Preserve website permission separately from identity, and plan explicit linking of the initial owner to the later hub identity.

Research context: branch `research/admin-content-auth`, commit `9030d80ab0fdeaac005d0721f474a3673e0e4b12`, containing only the report addition on top of the existing HEAD. The current checkout and real index were not changed.
