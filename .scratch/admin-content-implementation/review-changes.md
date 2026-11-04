# Owner review corrections — 4 November 2026

Status: authorized for implementation; supersedes conflicting earlier spec/backlog details.

The user reviewed the local application and requested these corrections first, then continuation through the remaining implementation backlog. Preserve the historical wayfinder decisions; do not reopen an approval interview.

## Concerts

- Manage a collection of concert entries: create individual concerts, save private drafts, preview the selected draft, publish and temporarily hide/show each published concert independently.
- The only editable concert copy is concert name, short description, long description (one field), and payment information. Keep the existing venue/address/ticket-link, performances and displayed-prices groups. Presentation headings, button labels, feature labels and slugs are fixed or derived; do not expose them as additional content fields.
- Defer concert image, image-text, credit and focal-point controls. Preserve existing photo/content data and privacy boundaries; new concerts must work without an image. Do not reintroduce these controls later merely because the older spec listed them.
- Publishing replaces the live concert. No concert restore/previous-publication action in the UI or direct API. Hide preserves the entry and live content for later showing; neither hide nor show publishes a separate working draft.
- Derive upcoming/archive classification from the final performance calendar day in Europe/Stockholm. Only published, visible concerts appear publicly. Automatically include all upcoming concerts in the existing front-page concert section, soonest first: the next one can be featured prominently with a simple list for additional entries. A newly published later concert must not disappear merely because another one is sooner. Use an archive-link fallback if none are upcoming. Time passing requires no republish.
- Preserve the original Christmas concert URL and existing edited copy during compatibility/import changes. Do not copy old conductor names, dates or ticket links into newly created entries as purported facts.

## Contacts

- Edit only name, email and optional phone per fixed booking/concert purpose. Keep captions/roles such as Konsertmästare and Boka ett framträdande fixed in presentation. No role/title or ordering controls needed.
- Empty phone values are valid and render no telephone action. Booking resolution stays independent of list position; the same email can serve both purposes.

## Recruitment

- Edit period/term and status, plus two independent sets of explanatory text and HTTPS link: open applications and closed interest form.
- No editable headline. Open status selects application text/link; closed selects interest-form text/link, consistently on detail/banners/preview.
- No real interest-form URL has been supplied; do not invent one or silently replace it with Instagram. Import existing copy without overwriting owner edits; allow an unconfigured inactive link in a draft, but require the selected mode link before publishing that mode. Initial legacy publication may display safe information until owner configures the form.

## Execution and tests

- Bring ticket 05 forward for concert collection/simplification; ticket 12 addresses contact/recruitment corrections independently. Complete both before resuming remaining feature work.
- TDD at the already approved CLI import, public/protected HTTP/service, real desktop/mobile browser workflow seams; real disposable PostgreSQL and isolated ports/resources. Preserve existing local databases and review data.
- Hosted Vercel verification remains explicitly deferred. Final integration-branch code review remains required. Keep at most two independent implementers.
