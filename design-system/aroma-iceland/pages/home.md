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

- Neighbouring sections must not share a layout; the defaults alternate.
- An image band must be full-bleed with a 40 % scrim and a maximum of two lines of text.
