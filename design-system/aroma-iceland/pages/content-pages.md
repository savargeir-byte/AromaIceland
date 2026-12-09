# About, contact, FAQ, legal — page rules

- Use the shared `PageHeader` (eyebrow, `display-lg` title, intro). If there is an image, it bleeds behind the header with a 55 % scrim.
- Body text is at most `max-w-prose`, 17–18 px, with line-height 1.7. Headings follow h2 and h3 without skipping a level.
- **Aside (≥ 1024 px, sticky):** "On this page" links built from the body's own h2 headings (when there are two or more),
  and a help card (FAQ / contact, never the current page) in the same place on every content page. On phones the
  help card closes the page; the contents list is hidden.
- Section padding follows MASTER §3 (`py-10 md:py-14 xl:py-16`; raised info cards `py-12 md:py-20`).
- Sections are built from the same `page*` blocks as the delivery page, so each page can be given its own look in Sanity without code.
- **FAQ:** native `<details>` disclosure items with 44 px summaries and a chevron that rotates (and does not animate when motion is reduced).
- **Contact:** shows the address, email and social links as text, each in a lit card with a large value; the email
  card also has a "Send an email" (`mailto:`) button. No form (no customer data collection in this phase).
- **Legal pages** (terms, privacy, cookies, payment) stay drafts with a visible `DraftNotice` until they are approved.
- **Error and 404 pages** use the same scrimmed image, with one sentence and two recovery links (Forsíða, Vörur).
