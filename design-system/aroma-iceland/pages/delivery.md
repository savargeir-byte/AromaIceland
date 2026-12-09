# Delivery — page rules (the WOW page)

Rendered by `contentPage('delivery')` from the Sanity `page` document. **Every block is editable and reorderable**:
`pageHero`, `pageInfoCards`, `pageImageFeature`, `pageImageBand`, `pageAnimatedMedia` and `pageGallery`.

Recommended composition (the owner can change it):

1. **`pageHero`**
   - full-bleed Icelandic landscape (road, coast or highlands) with a slow push-in
   - headline "Hratt og nærgætið um allt land"
2. **`pageInfoCards`** (three or four cards)
   - Pósturinn, Dropp, pick-up and "Ómerktar umbúðir"
   - each card shows an icon, the price as a `highlight` in tabular figures, and one sentence
   - stagger 40 ms
3. **`pageImageFeature`**
   - "Nærgætni" (discreet packaging), with the image alternating left and right
4. **`pageAnimatedMedia`**
   - a route line drawn over a map silhouette of Iceland
   - shows a static image when motion is reduced
5. **`pageImageBand`**
   - a closing line plus a "Hafa samband" CTA

Rules:

- Prices and delivery times live only in Sanity. The page is a draft until the owner confirms prices (BLOCKERS).
- Payment methods are shown only after the owner confirms them, because the old site had conflicting lists.
