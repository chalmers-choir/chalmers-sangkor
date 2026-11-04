# How should the admin and published site be hosted?

Parent: [Plan an editable choir website and admin](../map.md)
Labels: wayfinder:grilling
Type: grilling
Mode: HITL
Status: resolved
Assignee: root
Blocked by: 04, 05

## Question

Given the desired publishing workflow and researched technical constraints, should the project become a server-backed Next.js app or retain a statically published public site with a separate admin/backend? Agree production ownership, database operation, relevant hosting constraints and how successful or failed publication is communicated to editors. Ask for preferences and resources that cannot be established from the repository; do not ask the user to research technical facts.

## Comments

4 November 2026 — User agreed to one server-backed Next.js app and expects to host on Vercel initially, potentially moving to a dedicated server in the far future. Plan for normal PostgreSQL and durable media storage; evaluate portability without building a second deployment system now. No production database or storage provider has been chosen and no service provisioning is authorized by this planning effort.

Database/storage constraints and options are being checked in [Which database and image storage options fit Vercel and a later server?](08-vercel-database-media-research.md).

Research is complete in [Database and media storage for Vercel](../research/vercel-database-media.md). Proposed initial providers: Neon PostgreSQL and Vercel Blob. The app could later move to a dedicated server while retaining those services; provider choices are not yet agreed. Media access policy is being settled separately in [How should staff choose and manage images?](07-image-management.md).

4 November 2026 — User agreed to the proposed setup and private-until-publication media policy, while questioning the need for standalone public asset URLs. Distinguish the browser's image delivery address from a public photo/attachment page; the latter is not required.

## Answer

Run one server-backed Next.js app on Vercel initially, with Neon PostgreSQL and Vercel Blob. Retain Drizzle and Better Auth in this app. Public registration is disabled; initial login is email/password for the owner, with future csk-hub OIDC linking as recorded in [Who can edit and how should Better Auth login work?](03-editor-access.md).

Use durable private object storage and authorized direct uploads for the image library. The application's delivery policy, rather than a publicly readable storage bucket, makes images available for published content. Details of media reuse, cropping and deletion remain in [How should staff choose and manage images?](07-image-management.md).

Publication does not rebuild the site. Preserve the previously published version, commit the new published content, refresh affected public caches, and report completion or failure to the editor. Retries must not silently create inconsistent publication state. No specific numerical propagation target has been agreed; verify the resulting behavior as part of implementation.

A dedicated server is a distant possible move, not a deployment target to build now. Standard PostgreSQL data and stable media references keep that route practical. The server could initially continue using Neon and Blob; no multi-provider framework is required.

This is a planning decision only: no service accounts, credentials, resources or production deployment have been created.
