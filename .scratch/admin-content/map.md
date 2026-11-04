# Plan an editable choir website and admin

Labels: wayfinder:map
Status: open

## Destination

An agreed, implementation-ready plan for a Better Auth protected admin that lets choir staff update regularly changing public content and control the front page layout.
The destination is the plan; implementation follows as a separate effort.

## Notes

- Handoff draft: [Choir website admin — implementation spec](spec.md). It consolidates confirmed requirements, separates proposed defaults and gives a build sequence; it does not mark the remaining decision tickets complete.
- The user confirmed planning first on 4 November 2026. Better Auth is a requirement.
- Use wayfinder, grilling and domain-modeling. Use prototype for visual/interaction decisions and research for external technical facts. Read the installed Next.js guides before framework work.
- The local Markdown tracker follows `/Users/liam/.agents/skills/setup-matt-pocock-skills/issue-tracker-local.md`. Child issues live in `issues/`; open/unassigned issues with all blockers resolved form the frontier, ordered by filename. Claim by recording an assignee and `Status: claimed`; resolve with `## Answer` and `Status: resolved`.
- This is a planning map: never treat recommendations or unanswered interview choices as agreed requirements. Resolve at most one non-research ticket per session; charting resolves none.
- Existing site: static Next.js export; public data in `src/content/site.ts` and page/components; unused PostgreSQL/Drizzle concert and performance foundation. See `README.md`, `next.config.ts`, `src/db/schema.ts`.
- Grounding asset: [Existing site editing inventory](research/site-inventory.md), including current content sources and duplicated/shared facts.
- Confirmed starting scope: core seasonal content plus choir details and FAQs; controls for existing front page sections; one editor initially, with future csk-hub OIDC integration. Capture the answers in the respective child tickets; remaining details stay open.
- Media recommendations are answered in [How should staff choose and manage images?](issues/07-image-management.md); cropping, reuse and storage details remain open.
- Vercel is the initial hosting preference, with a dedicated server only a far-future possibility. Keep the plan practical for Vercel; preserve ordinary content/data boundaries without building the future migration now.
- Preserve the established choir identity and existing public URLs when evaluating options. Any broader redesign needs its own explicit decision.

## Decisions so far

<!-- Closed decision tickets only: link each title and give a one-line gist. -->

- [Which database and image storage options fit Vercel and a later server?](issues/08-vercel-database-media-research.md): Hosted PostgreSQL and durable object storage fit Vercel; direct uploads avoid function body limits, and controlled private-store delivery supports draft media.

- [Which architectures support Better Auth and editable content in this project?](issues/05-better-auth-publishing-research.md): Better Auth needs a live backend; a server-backed app or separate admin/static build pipeline can provide it, and future hub OIDC also requires provider capability in csk-hub.
- [Which public content should staff edit in the first admin version?](issues/01-editable-content.md): Seasonal content plus choir details/FAQs, multiple upcoming concerts and a public archive, and one joint recruitment round linking to an external form.
- [What should save, preview and publish mean for editors?](issues/04-publishing-workflow.md): Save drafts, preview, explicitly publish each item independently, and restore its previous published version.
- [How should the admin and published site be hosted?](issues/06-hosting-and-publishing-architecture.md): One Next.js app on Vercel, Neon PostgreSQL and private Vercel Blob storage; a dedicated-server move is a distant option.

## Not yet specified

- The detailed forms and validation will depend on which content becomes editable and what staff workflows actually require.
- Concert lifecycle and front page behavior between seasons may expose further choices after the content and layout scope is agreed.
- Shared content across pages needs investigation as the model sharpens: recruitment banners on home/about, rehearsal facts in FAQs, contact roles, footer details, and animated hero copy.
- Migration and rollout detail will emerge from the chosen publishing architecture and media approach, including how to retain the existing content and links.
- The eventual admin navigation and screens need to reflect the agreed editing tasks; their shape is not clear yet.

## Out of scope

- Building, deploying or switching the production domain during this planning effort.
- Replacing Better Auth with another authentication library.
- General page/history editing and a full page builder in the initial admin scope, based on the selected content and layout options.
- Collecting, storing or reviewing recruitment applications: the user confirmed an external form initially; this admin manages website content and the application link.
- Separate recruitment availability per subchoir: recruitment is joint across all three choirs simultaneously.
