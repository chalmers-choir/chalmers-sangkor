# What should save, preview and publish mean for editors?

Parent: [Plan an editable choir website and admin](../map.md)
Labels: wayfinder:grilling
Type: grilling
Mode: HITL
Status: resolved
Assignee: root
Blocked by: none

## Question

Should saving make changes public immediately, or should editors save drafts, preview and explicitly publish? Define the expected delay before changes appear and how staff recover from a mistaken edit. Distinguish desired editorial behavior from its technical implementation. Do not assume scheduling, approval chains or revision history are required.

## Comments

4 November 2026 — User agreed to draft → preview → publish, including front page layout changes. Saving a draft must leave the published site unchanged. The editor explicitly publishes when ready.

4 November 2026 — User agreed to publish each concert, recruitment round or page independently, with the ability to restore its previous published version. The user also agreed to one server-backed Next.js app and selected Vercel as the initial host, rather than a static rebuild pipeline.

## Answer

Saving creates or updates an unpublished draft; it leaves the current published content intact. The editor can preview the draft and explicitly publish that content item. Publication is independent for each concert, recruitment round or page; unrelated drafts remain unpublished. Front page composition is edited and published as one page.

The editor can restore an item's previous published version. Draft state, current published state and the previous published version therefore need distinct preservation; the existing draft/published flag alone is insufficient.

The chosen server-backed architecture publishes without waiting for a static rebuild. Exact cache propagation behavior is an implementation detail to define and verify under [How should the admin and published site be hosted?](06-hosting-and-publishing-architecture.md); no numerical latency target has been requested or agreed. The admin must communicate publication failures and avoid claiming a failed operation succeeded.

No automatic publication schedule, approval chain or full revision-history browser was requested. These are not prerequisites for this workflow.
