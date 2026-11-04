# Existing site editing inventory

Repository inspection on 4 November 2026. These are current implementation facts and planning candidates, not a finalized content model.

| Area               | Current source                                                                                           | Editing candidates and gaps                                                                                                                                                                                |
| ------------------ | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concerts           | `src/content/site.ts`, `src/components/ConcertFeature.tsx`, `src/app/konserter/julkonsert-2026/page.tsx` | One hardcoded concert: title, copy, venue/address, ticket URL, image/credit, three performances and displayed prices. Some detailed copy, conductor names and display labels live outside the data file.   |
| Recruitment        | `src/content/site.ts`, `src/app/sok-till-koren/page.tsx`                                                 | Semester, status and copy exist; `isOpen` is unused and the action always links to Instagram. An application URL and consistent open/closed behavior need a decision. No application intake exists.        |
| Contacts/settings  | `src/content/site.ts`, `src/app/kontakta-oss/page.tsx`, `src/components/SiteFooter.tsx`                  | Named booking/concert contacts, email/phone, general and technical addresses, social links and postal address. Booking relies on the first contact's position; the footer duplicates the address.          |
| Choir details/FAQs | `src/content/site.ts`, `src/components/ChoirCards.tsx`, `src/components/Faq.tsx`                         | Three subchoirs with descriptions, voices, rehearsal day, photo/alt text and history. FAQs are an ordered question/answer list. Rehearsal days are repeated in FAQ prose.                                  |
| Front page         | `src/app/page.tsx`, `src/components/HeroMotion.tsx`, `src/components/JoinBanner.tsx`                     | Hero, concert feature, choir cards, recruitment banner and booking strip. Hero wording has animated/accessibility variants that should share a source. The recruitment banner is reused on the about page. |
| Media              | `public/images/`, `docs/asset-sources.json`                                                              | Local images and recorded source/credit information; no upload or media management system.                                                                                                                 |

The user chose core seasonal content plus choir details and FAQs, existing front page section controls, and one editor initially with future csk-hub OIDC integration. These preferences are recorded in the child tickets; detailed fields and behavior remain open.

## Technical baseline

- `next.config.ts` sets `output: "export"`; `README.md` describes uploading `out/` to static hosting.
- `src/db/schema.ts` already models concerts, performances and draft/published status, but the public pages read the code-based content.
- `package.json` includes PostgreSQL/Drizzle and Next.js 16.4.5, but no Better Auth dependency.
- `README.md` states that the public domain has not been switched from the existing WordPress site. No production provider is established by that document.
- Application intake and payments are absent; booking uses email and tickets use Nortic links.

## Shared content to account for

Edits to a shared fact should be reflected wherever it appears: concert details/featured concert, recruitment actions/banners, contact roles and booking email, rehearsal information/FAQs, site/footer details, and hero wording across animated and reduced-motion presentations. The editing UI must make shared effects understandable; the final model and behavior remain decisions for the map.
