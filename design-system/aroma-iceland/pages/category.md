# Category and catalogue — page rules

Files: `src/app/[locale]/categories/[slug]/page.tsx`, `src/components/catalog/*`.

- **Header:**
  - category hero image (desktop and mobile from Sanity) with a 50 % scrim
  - breadcrumb: Home › Parent › Category
  - title in `display-lg`
- **Subcategories:** pill chips (`data-testid="subcategories"`), 44 px high, that wrap and never scroll horizontally.
- **Filters:**
  - derived from the live category tree (`menuCategories` + `categoryTree`)
  - subcategories indented with a left hairline
  - on mobile, a bottom sheet with a visible "Sýna N vörur" button
- **Product grid:** 2 columns below 640 px, 3 from 1024 px and 4 from 1440 px. Cards follow the MASTER card rules. Images are on a cool `plate` background at a 4:5 ratio.
- **Empty state:** an icon, the sentence "Engar vörur í þessum flokki enn", and a link to all products.
- Never hardcode category names or restrictions. Everything comes from Sanity (published and not archived).
