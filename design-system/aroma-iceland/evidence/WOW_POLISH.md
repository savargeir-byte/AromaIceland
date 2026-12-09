# WOW polish (v4): evidence

Branch `feat/v3-imagery`. This is the final visual polish pass on the Midnight Steel direction. It used UI/UX Pro Max throughout: the search outputs are in `wow-*.txt` next to this file, and the rules are in `../MASTER.md` §8 "Expressive layer (v4)" and in `../pages/home.md`, `../pages/delivery.md` and `../pages/content-pages.md`.

There are no new npm dependencies and no animation library. All motion is CSS (transform and opacity, plus scroll-driven animations behind `@supports`) and is switched off under `prefers-reduced-motion: reduce`.

## What changed

| Area | Change |
| --- | --- |
| Palette (P02) | The ink scale is deeper (`ink-950 #030509` up to `ink-700 #131a22`). New `sky #60a5fa` and `silver-bright #e9f0f8`. Brighter primary gradient (`#3a72b8 → #2a5d9f → #1f4a85`). The body has a third radial. New layers: light shafts, a grain overlay and `sb-*` section backdrops (steel / aurora / shafts / grain / photo). |
| Hero (P03) | Hero presets are deck / immersive / minimal, with intensity scaling the parallax. Added light shafts, an inner frame, a deck ring, a card rim light, a floor glint and the progressive `-webkit-box-reflect` card reflection. The next card is a tilted satellite frame. Scroll depth (atmos drift, deck rise, layers rise) uses `animation-timeline`. The LCP image keeps `priority` / `fetchPriority=high`. |
| Editorial (P04) | The About section is an asymmetric collage: an offset frame, a drifting photo, a vertical mark and overlapping glass copy. The delivery spotlight is a full-bleed photo band with diagonal clip-paths, light shafts and rule glows. The image band gets a glint sweep. |
| Bento (P05) | Each tile gets a treatment by index: plain / duotone / numeral / glass, and `feature` for the large tile. Also added: a rotating conic edge under a static ring mask, a pointer spotlight, index numerals, a depth reveal staggered by index, and tilt scaled by `data-intensity`. Descriptions are always visible (2-line clamp, extended on hover or focus), so no information is hover-only. Keyboard focus gets the same lift and edge. |
| Micro-interactions (P06) | The secondary button has a sheen and buttons press to `scale(.97)`. Footer and prose links get a `link-sweep` underline. Nav links glow. Form fields get a focus bloom. Cards press. |
| Human presence (P07) | Only the 9 authorized repo/Sanity photos are used. Gaps are recorded in BLOCKERS.md V14. |
| Repetition (P08) | Per-tile treatments, per-section backdrops and the About / delivery / image band compositions are all different, so no two adjacent sections share a layout. |
| Page headers (P09) | Delivery and content pages get a cinematic header: a feathered photo plane (78% wide on desktop) with scrim, light shafts and a drawn rule. When there is no hero image, a drawn Icelandic landscape (SVG: aurora, glacier ridges, mist) is used, so no stock photo is needed. Delivery uses `contentPage('delivery')` (D55). |
| Sanity (P10) | The new look fields are listed in the next section. |
| Mobile (P11) | Odd runs of half tiles on phones end in a full-row tile (`phoneFullRow`), and tiles get a column stagger (`phoneColumns`). The page hero has a mobile cover crop (4:4.5). The delivery band stacks photo-then-copy. 0 px horizontal overflow on every captured page at 390 and 1440. |

## Sanity fields (P10)

The `hero` object has the fieldset "Útlit og hreyfing", which points editors to the Presentation tool for desktop/mobile preview. `homeSection` has the fieldset "Útlit". Both carry the same three fields:

| Field | Label | Options (Icelandic titles in `src/lib/content/presets.ts`) | initialValue |
| --- | --- | --- | --- |
| `visualPreset` | Útlitssnið | hero: deck / immersive / minimal; section: signature / editorial / immersive / minimal | `deck` / `signature` |
| `animationIntensity` | Hreyfing | standard / subtle / expressive / off | `standard` |
| `backgroundTreatment` | Bakgrunnur | hero: auto / aurora / shafts / steel / none; section: auto / steel / aurora / shafts / grain / photo / none | `auto` |

How the fields flow through the code:

- `HOME_PAGE_QUERY` fetches the fields.
- `mapHero` and `mapHomeSection` normalize them through `normalizeHeroVisual` and `normalizeSectionVisual`. Unknown or missing values fall back to the defaults.
- The section `image` and `mobileImage` fields now also appear when Bakgrunnur is "Mynd hlutans" (photo).
- Tests: `tests/unit/home-visuals.test.ts` (13 tests).
- There is no Sanity write and no content change.

## Contrast (WCAG, measured)

| Text | on ink-900 | on ink-800 | on ink-700 |
| --- | --- | --- | --- |
| fg #f3f7fb | 18.6:1 | 17.2:1 | 16.3:1 |
| fg-soft #d3dbe5 | 14.3:1 | 13.3:1 | 12.5:1 |
| fg-muted #aab4c3 | 9.6:1 | 8.8:1 | 8.4:1 |
| fg-subtle #94a0b2 | 7.6:1 | 7.0:1 | 6.6:1 |
| accent-soft #93c0ee | 10.5:1 | 9.7:1 | 9.2:1 |
| sky #60a5fa | 7.9:1 | 7.3:1 | 6.9:1 |

White text on the button gradient stops:

| Stop | Ratio |
| --- | --- |
| #3a72b8 | 4.91:1 |
| #2a5d9f | 6.64:1 |
| #1f4a85 | 8.84:1 |

Every pair is at least 4.5:1.

## Lighthouse (`lighthouse@13`, Edge headless, dev server http://localhost:3417/is)

| Run | Perf | A11y | BP | SEO | LCP | CLS | TBT | FCP | SI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mobile, before | 90 | 100 | 100 | 69 | 2.3 s | 0 | 200 ms | 1.2 s | 6.0 s |
| Mobile, after | 89 | 100 | 100 | 69 | 2.3 s | 0 | 260 ms | 1.4 s | 5.3 s |
| Desktop, before | 96 | 100 | 100 | 69 | 0.5 s | 0 | 0 ms | 0.3 s | 2.0 s |
| Desktop, after | 96 | 100 | 100 | 69 | 0.5 s | 0 | 0 ms | 0.3 s | 2.2 s |

- SEO 69 is the intentional `noindex`.
- These are dev-server numbers (unminified), so a production build scores higher.
- Reports are in `reports/lighthouse/raw/wow-{before,after}-home-{mobile,desktop}.json` (local only: raw Lighthouse output is git-ignored; the numbers above are the record).

## Screenshots and recordings (P12)

- Before: `reports/screenshots/wow-before/`. After: `reports/screenshots/wow-after/`.
  - Pages: home, content-about, delivery, category and product, plus legal-terms (after only).
  - Each page has `-desktop` (1440) and `-mobile` (390) shots, full-page and `-fold`.
  - Script: `scripts/wow-screenshots.ts`.
- Recordings, made with `scripts/record.ts`:
  - `reports/recordings/wow/hero-desktop.webm`
  - `reports/recordings/wow/hero-mobile.webm`
  - `reports/recordings/wow/bento-hover-scroll.webm`

## Imagery gap (P07, BLOCKERS V14)

Only 9 authorized photos exist, all of people, and there are no pure Icelandic landscapes. No stock, AI-generated or unlicensed images were added.

- Content pages without a hero image get the drawn landscape header.
- Owner action: supply licensed landscape and lifestyle photos and upload them to the existing Studio slots:
  - page hero image;
  - section image / mobileImage, together with Bakgrunnur "Mynd hlutans".
