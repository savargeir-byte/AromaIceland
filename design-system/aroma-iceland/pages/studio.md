# Studio (Sanity) — UX rules

Files: `src/sanity/{theme.ts,structure.ts,tools/**}`.

- **Theme:** Midnight Steel (`src/sanity/theme.ts`). Secondary text is about #AAB4C3, roughly 8.5:1.
- **Language:** the whole interface is in Icelandic. Field descriptions say what happens on the website, not technical terms.
- **Dashboard ("Yfirlit"):**
  - shortcuts to Forsíða, Vörur, Flokkar, Síður, Myndir
  - drafts waiting for approval
  - a link to the website preview
- **Images:**
  - drag-and-drop and multi-upload in the media tool
  - every image needs Icelandic and English alt text and a hotspot
- **Homepage:**
  - `sections[]` is drag-and-drop with a visibility switch
  - bento tiles get their own visual editor (`TilesArrayInput`)
- **Categories:**
  - parent, "Sýna í valmynd", "Í geymslu", order
  - the preview shows "Parent › Title" and flags
  - the original Wix record is read-only
- **Safety:**
  - products appear on the website only when approved
  - drafts are never public
  - publishing triggers the webhook, so there is no redeploy
