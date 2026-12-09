# Home — page rules (override MASTER where they differ)

Components: `src/components/home/{cinematic-hero,hero-stage,bento,bento-tilt,sections}.tsx`.
All content comes from the Sanity `homePage` singleton: hero scenes, the `sections[]` order and visibility, and bento tiles.

## Hero (Parallax Storytelling)

- **Scenes:** 2–5, each with its own image, optional mobile crop, headline, eyebrow and CTA. They crossfade (`--ease-cinema`, 1.2 s) every 7 s.
- **Layers:**
  - background photo, with a slow push-in from scale 1.0 to 1.06
  - steel-blue light and mist
  - an aurora ribbon in steel to glacier
  - floating foreground particles
  - Parallax speeds are 0.3, 0.6 and 1.0.
- **Headline entrance:** words rise 16 px and fade in, 60 ms apart. One serif-italic accent word.
- **Controls:** a pause/play button (44 px, labelled) and scene dots that work as buttons. Autoplay stops on hover, focus-within, a hidden tab and `prefers-reduced-motion`.
- **Wide screens (≥ 1024 px): layered deck.** The scene photograph is shown in a floating, steel-lit frame on the right
  (the middle parallax layer); behind it the same frame is a cool grayscale ghost (the backdrop layer) and a fine silver
  orbit line with pooled steel light; in front, a few points of cold light (the foreground layer). The next scene waits
  as a smaller, tilted card behind the active one; on a scene change the active card fades forward and out while the
  next one moves into place (transform + opacity, `--ease-cinema`, 1.3–1.6 s) and one light sweep crosses the frame.
  The copy column (eyebrow, headline, description, two CTAs) is vertically centred on the quiet left side.
  No new infinite loops: the halo, orbit and light points only follow the pointer. The backdrop reuses the card's
  `srcset` and `sizes`, so each photograph is downloaded once.
- **Tablet (768–1023 px):** the phone composition (full-bleed photograph, copy on the lower third).
- **Headline size:** long headlines (> 30 characters or a word > 13 characters, e.g. „höfuðborgarsvæðinu“) use a
  smaller fluid size so nothing overflows at 360 px.
- **Mobile (< 768 px):**
  - The mobile crop or the hotspot crop is used.
  - Text sits on the lower third over a gradient scrim.
  - Height is `min-h-[88svh]` and there is no parallax.
- One primary CTA ("Skoða vörur") and one secondary CTA.

## Bento (category grid)

- Asymmetric 6-column grid: tile spans come from Sanity (`size`: large 4×2, tall 2×2, wide 4×1, small 2×1).
- **Depth:**
  - pointer tilt up to 4°, only with `(hover:hover)` and when motion is allowed
  - hover lift of `-4px`
  - image zoom to 1.05
  - a steel edge-light (inset 1 px `accent-soft` / 0.35)
- Entrance staggers 40 ms per tile.
- **Holes:** on the 6-column desktop grid, `wide` tiles that would sit next to an empty 2-column hole are re-spanned
  in code (`src/lib/bento-layout.ts`): two of them share one row (3 + 3), a single one spans the full row.
- Every tile is a single link with a visible label. Touch users get the same label without hover.

## Section rhythm

The order is set by the owner. The default order is:

1. Hero
2. Bento
3. Offers rail
4. Image band (landscape)
5. Featured products
6. Delivery promise
7. About
8. FAQ
9. Contact

Rules:

- Section padding: `py-10 md:py-14 xl:py-16` (80 px between sections on phones, 112–128 px on desktop, MASTER §3);
  raised (tinted) sections `py-14 md:py-20 xl:py-24`.
- **Delivery `spotlight`:** an image-led card. The section image fills the right ~66 % of the frame, feathered into
  the copy side, drifts with scroll and zooms slightly on hover; on phones it is a band above the copy.
  Without an image the generated art is used.
- **Customer service:** heading and intro from Sanity on the left (with a lit shield emblem), the four service points
  (UI microcopy) as tilt cards with a lit icon tile, an engraved numeral and a top edge light, revealed in a stagger.
- Neighbouring sections must not share a layout; the defaults alternate.
- An image band must be full-bleed with a 40 % scrim and a maximum of two lines of text.
