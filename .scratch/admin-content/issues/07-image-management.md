# How should staff choose and manage images?

Parent: [Plan an editable choir website and admin](../map.md)
Labels: wayfinder:grilling
Type: grilling
Mode: HITL
Status: open
Assignee: unassigned
Blocked by: 01

## Question

Should editors only select existing photos or upload new ones? Determine the editing needs for photo selection, alt text, attribution and cropping, plus expectations for replacing or removing images used by multiple pages. If uploads are needed, graduate technical storage research or decisions once the requirements and hosting direction make those questions precise.

## Comments

4 November 2026 — User agreed to uploads plus a reusable image library, with alt text and photo credits. This supersedes an existing-images-only approach. Cropping, replacement/removal behavior for reused images and durable storage remain to be settled; no storage provider has been selected.

Research asset: [Database and media storage for Vercel](../research/vercel-database-media.md). It proposes Neon PostgreSQL plus Vercel Blob, authorized direct uploads and stable media IDs with immutable image versions retained for restore. Providers remain recommendations. Explicitly decide whether uploaded draft photos stay private until publication or may be readable by URL immediately; this determines store access and delivery behavior.

4 November 2026 — User agreed to private-until-publication photos, adding: "I don't see when a photo asset should be publicly available on a standalone url". Plan private storage and authorized draft previews, with application-controlled image delivery for published content. There is no requirement for a public media library, standalone photo/attachment pages, or a public storage bucket. A browser still requests an image address to display a published photo, and that address can be opened directly; do not promise that an image visible on a public page cannot be accessed separately.

Cropping and replacement/removal behavior for reused images remain open. The privacy policy and initial storage provider are now chosen; the earlier pending-provider/policy notes are superseded.
