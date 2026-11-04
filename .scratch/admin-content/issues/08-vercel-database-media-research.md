# Which database and image storage options fit Vercel and a later server?

Parent: [Plan an editable choir website and admin](../map.md)
Labels: wayfinder:research
Type: research
Mode: AFK
Status: resolved
Assignee: auth-publishing-research
Blocked by: none

## Question

Using current official documentation, establish practical database and media-storage options for this PostgreSQL/Drizzle Next.js app hosted on Vercel initially. The user wants uploaded photos in a reusable library, draft/preview/publish, and independent publication with restore. A dedicated server is only a distant possible move.

Determine Vercel runtime filesystem/upload limitations, persistent object storage and upload patterns, private draft media versus public published media implications, PostgreSQL connection/pooling needs, and what can be moved later without changing the content model. Compare the straightforward Vercel Blob path with S3-compatible object storage, and establish a reasonable hosted PostgreSQL default. Treat proposed providers as recommendations rather than user decisions; avoid unnecessary portability abstractions and exact price claims.

Write a short report with primary-source citations at `../research/vercel-database-media.md`, preserve it on a throwaway research branch without changing the current checkout/index, and record the context here. Do not provision services, alter app code/dependencies, or read secrets.

## Answer

4 November 2026 — [Database and media storage for Vercel](../research/vercel-database-media.md) establishes the runtime constraints, pooling/upload patterns, Blob/R2 comparison and modest portability approach. Recommended starting providers are Neon PostgreSQL plus Vercel Blob; this research does not settle the user's provider choice.

Use durable object storage and authorized direct browser uploads, rather than writing into the deployment filesystem or posting original photos through Vercel Functions' 4.5 MB body limit. Use pooled runtime DB connections and direct administrative connections. Keep stable media references and retain images used by restorable published revisions.

Private draft photos versus a public photo library remains a policy decision. If private draft images are wanted, one private Blob store with controlled delivery is viable; copying to public storage at publication is an alternative. No embargo requirement has been assumed.

Research context: branch `research/vercel-content-storage`, commit `23a86dc1339966fc8bf6dc5ba8d0ea7d6795040b`, containing only the report addition on top of the existing HEAD. The current checkout and real index were not changed. No services, dependencies, app code or secrets were changed.
