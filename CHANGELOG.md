# Chalmers Sångkör changelog

## Unreleased

## v0.0.2 — 2026-12-18

The first release published as container images, for running on CSK's own server. Nothing
changes for members or administrators.

### Before upgrading

- **New images.** Each release is published as `ghcr.io/<owner>/chalmers-sangkor`, tagged with its version. The container builds the site when it first starts, which takes a few minutes, and reuses that build on restarts.

## v0.0.1 — 2026-12-18

The first beta brings the choir’s Swedish public website and its editorial tools together. Visitors can discover the three choirs, find a concert, apply to sing or get in touch. Website owners can publish changes without editing source files.

### For visitors

- Explore Chalmers Sångkör, Kammarkören, Manskören and Damkören, their conductors and choir history. Find current announcements and featured content on the front page.
- Browse published concerts and performance dates from CSK Bookie. Follow the Event link for tickets or read free-entry details.
- Check recruitment information and frequently asked questions, find the right contact and send a booking enquiry by email.

### For website owners

- Sign in to the administration area, edit drafts, preview changes and publish the front page, choir presentations, contact information, FAQs and recruitment details.
- Use **Sidor** for rich text with headings, links, lists, quotations and images. Give temporary announcements their own URLs and decide how long they appear in **Aktuellt**.
- Reuse image library versions with placement-specific credits and alternative text. Position images beside text or across the page.
- Publish a temporary banner and switch the booking and contact page to its Lucia variant. Coordinate recruitment for all three choirs.
- Read Swedish release notes in **Översikt** after owner authentication. Visitors and the login page do not receive the release announcement.

### Publishing and integration

Bookie owns concert information and ticket sales. The website validates and caches its feed and supports refreshes after publication. History pages remain maintained in code. The admin statistics panel is not connected to analytics yet.

Before production, verify owner access, PostgreSQL, media storage and Bookie refresh authentication. Use the [website setup guide](https://github.com/liamcco/chalmers-sangkor/blob/v0.0.1/README.md) for local development and configuration.
