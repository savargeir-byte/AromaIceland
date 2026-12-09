# Aroma Iceland — Design System (MASTER)

Status: active · Direction: **Midnight Steel (v4, expressive)** · Applies to every public page; page files in `pages/` override it.
Last update: 2026-12-09, "FINAL VISUAL WOW POLISH" (§8 and `evidence/WOW_POLISH.md`).
Source of truth for tokens: `src/app/globals.css` (`@theme`). This document explains them and sets the rules.

## How this was produced (UI/UX Pro Max)

The `ui-ux-pro-max` skill (`~/.claude/skills/ui-ux-pro-max/scripts/search.py`) was run on 2026-12-09.
The raw output is kept in `evidence/`:

| Run | Command | Used |
| --- | --- | --- |
| Design-system generator | `--design-system -p "Aroma Iceland"` | **Rejected** (see below) |
| Style | `"dark cinematic editorial luxury" --domain style` | Parallax Storytelling, Dark Mode (OLED), Exaggerated Minimalism |
| Bento | `"bento grid" --domain style` | Bento grid rules (spans, hover scale, radius) |
| Colour | `"luxury dark navy premium" --domain color` | Contrast method only (its gold/light palette was not used) |
| Typography | `"editorial luxury serif" --domain typography` | Serif display + clean sans body |
| UX | `"parallax animation reduced motion" --domain ux` | Motion and reduced-motion rules |
| Landing | `"storytelling hero" --domain landing` | **No database match.** The closest terms were "Storytelling-Driven" and "Hero + Features + CTA". The hero rules below come from the style results instead. |
| Stack | `"image carousel performance" --stack nextjs` | next/image, priority, sizes |
| WOW: style | `"immersive dark parallax layered" --domain style` | Parallax Storytelling: 3–5 layers at 0.3 / 0.6 / 1.0, mobile alternative, reduced-motion fallback (`evidence/wow-style.txt`) |
| WOW: bento | `"bento grid hover spotlight" --domain style` | Bento Box Grid + Editorial Grid/Magazine (asymmetry, large images) (`evidence/wow-bento.txt`) |
| WOW: UX | `"hover only content touch"`, `"parallax reduced motion"`, `"focus state micro interaction button"` --domain ux | Hover vs Tap (High), Motion Sensitivity (High), Excessive Motion: 1–2 key elements per view (High), Focus States (High) (`evidence/wow-ux-*.txt`) |
| WOW: motion | `"scroll reveal stagger" --domain gsap` | Small offsets, stagger ≤ 40–70 ms, never hide content without a no-JS fallback (`evidence/wow-gsap.txt`); applied in CSS, no GSAP |
| WOW: landing | `"immersive hero photography" --domain landing` | Immersive/Interactive Experience, Scroll-Triggered Storytelling (`evidence/wow-landing.txt`) |
| WOW: stack | `"image priority lcp layout shift" --stack nextjs` | priority only on the LCP image, width/height or fill on every image (`evidence/wow-nextjs.txt`) |

**Why the generator output was rejected.** The generator proposed "Liquid Glass" on a light background (#FAFAF9) with a gold accent (#A16207).
The brief fixes the direction as Midnight Steel: deep navy, charcoal, steel blue, silver and Icelandic landscape tones.
It also requires adult-male lifestyle photography. A light, gold, glass look contradicts that brief.
Per the skill's own rule, unverified generator output is not persisted. Only the matching domain results are used.

## 1. Colour

| Token | Value | Role | Contrast |
| --- | --- | --- | --- |
| `ink-950` | `#030509` | page edges, footer base | – |
| `ink-900` | `#06080d` | main background (charcoal-navy) | – |
| `ink-800` | `#0e141b` | alternate section background | – |
| `ink-700` | `#131a22` | cards, panels | – |
| `ink-600` / `ink-500` | `#19222d` / `#233140` | raised surfaces, inputs | – |
| `midnight` | `#10263f` | midnight-blue section tint | – |
| `steel` | `#1f3a5f` | deep steel fills, washes | – |
| `accent` | `#3b82f6` | cobalt light: fills, borders, glows (never small text) | – |
| `accent-strong` | `#2a5d9f` | fill under white text | white 6.6:1 |
| `accent-soft` | `#93c0ee` | text accent, links, focus ring | 9.2:1 on ink-700 |
| `sky` | `#60a5fa` | bright steel light: rims, shafts, large display accents only | 6.9:1 on ink-700 |
| `silver-bright` | `#e9f0f8` | specular highlights on edges and reflections (decorative) | – |
| `accent-pale` | `#dbe6f1` | display accent, silver highlight | – |
| `silver` | `#c9d6e4` | metallic rule lines, numerals | 12:1 |
| `glacier` | `#9fd3d6` | Icelandic glacier-ice highlight (sparingly) | 10.8:1 |
| `moss` | `#7e9a6b` | Icelandic moss (decorative only) | – |
| `ember` | `#c8643b` | lava ember: one warm spark per view, never text | – |
| `fg` | `#f3f7fb` | headings, primary text | 16.3:1 (ink-700) – 18.6:1 (ink-900) |
| `fg-soft` | `#d3dbe5` | body copy over photographs | 12.5:1 – 14.3:1 |
| `fg-muted` | `#aab4c3` | secondary text | 8.4:1 – 9.6:1 |
| `fg-subtle` | `#94a0b2` | captions, tertiary | 6.6:1 – 7.6:1 |

Contrast values are measured (WCAG 2.x relative luminance) on ink-700 / ink-900; the full table is in
`evidence/WOW_POLISH.md`. The primary button gradient (`#3a72b8 → #2a5d9f → #1f4a85`) keeps white text at ≥ 4.9:1.

Rules:

- Use semantic tokens in components. Raw hex values belong only in `globals.css`, `hero-art.tsx` (SVG art) and the OG image.
- Use at most one warm `ember` accent per viewport. Lava light appears only as a glow behind photographs.
- Photographs carry the colour; the UI stays cool and quiet around them.
- No generic purple/blue "AI gradients". Gradients are only used as light, never on text, except the steel display gradient on one hero word.

## 2. Typography

- **Display / editorial serif:** Instrument Serif (italic for a single emphasised word per headline). This is the role the skill's "Classic Elegant" and "Luxury Serif" pairings call for.
- **UI / body sans:** Geist, which plays the role of the skill's Inter/Montserrat. It is already self-hosted, so no extra font request is needed.
- **Scale:** `display-2xl` 44→100 px, `display-xl` 38→76, `display-lg` 32→54, `display-md` 26→38. Body is 16–18 px with line-height 1.6. The eyebrow is 11.5 px with 0.24 em tracking.
- **Measure:** body text 60–75 characters per line (`max-w-prose`).
- **Weights:** headings 600–700 in the sans, 400 in the serif. Body 400. Labels 500.

## 3. Layout and rhythm

- Use the container `container-page` (max 88 rem) with 20 px / 32 px / 48 px gutters.
- **Section rhythm:** 96–128 px between sections on desktop and 64–80 px on mobile. Never leave an empty band without imagery or type.
- **Sections should not repeat a layout.** Alternate full-bleed photography, asymmetric split, bento grid, rail and editorial text.
- **Breakpoints tested:** 360, 375, 390, 430, 768, 1024, 1440 and 1920 px. No horizontal overflow at any of them.
- **Radius:** 20 px for cards and 24 px for tiles. Image tiles are allowed 0 px when they bleed full-width.

## 4. Imagery

- Use only authorized original photography from the old site (`scripts/imagery/originals.ts`): adult men and Icelandic landscapes, non-explicit.
- Every image has IS/EN alt text and a hotspot, and is served through `next/image` with `sizes`.
- The hero image uses `priority`; everything else is lazy-loaded.
- Images should look cinematic: a soft vignette, steel-blue light from one side, and text placed over the quiet area of the image (the hotspot).

## 5. Motion (UI/UX Pro Max: Parallax Storytelling + UX rules)

| Token | Value | Use |
| --- | --- | --- |
| `--ease-premium` | `cubic-bezier(0.2,0.7,0.2,1)` | entrances (decelerate) |
| `--ease-cinema` | `cubic-bezier(0.65,0,0.35,1)` | crossfades, push-in |
| enter | 600–900 ms | section and hero entrances |
| exit | about 60–70 % of the enter time | dialogs, menus |
| stagger | 40 ms per item | bento tiles, grids |
| parallax | background 0.3, middle layer 0.6, foreground 1.0 | hero layers only |

Rules:

- Animate `transform` and `opacity` only.
- Animate 1–2 key elements per view.
- `prefers-reduced-motion: reduce` disables parallax, push-in, crossfade autoplay and staggering. Content is shown immediately.
- Auto-advancing content (the hero scenes) has a visible pause/play button and stops on hover, focus and reduced motion.
- Hover is never the only way to reach content. Touch devices get the same content without hover.
- **Owner intensity** (Studio, hero and every home section: *Hreyfing*): `off` = still (no ambient loops, no parallax,
  no reveal travel), `subtle` = half the tilt/parallax, 14 px reveals, slower light, `standard` = this table,
  `expressive` = 1.5× tilt/parallax, 56 px reveals, faster and brighter light. Reduced motion overrides all four.
- Continuous loops (light shafts, orbit light, rim light, glint) are **transform-only** (a rotating/translating layer
  under a static mask) and pause with the hero pause button and when off screen.

## 6. Components

- **Buttons:** pill shape, 44 px minimum height. Primary is a steel gradient with white text (≥ 6.9:1). Secondary is an outline with a silver hairline.
- **Cards:** `card-surface` (ink-700 with a hairline border). On hover they lift by `translateY(-4px)`, the image zooms to 1.04 and a steel edge-light appears.
- **Micro-interactions (v4):** buttons sweep a sheen on hover/focus (primary and secondary) and press to 0.97;
  text links draw a 1 px underline from the left (`.link-sweep`, prose links); nav items get a soft pill and a glowing
  underline that grows from the centre; form fields bloom a cobalt focus glow; lifted cards drop to −2 px on press.
- **Focus:** a 2 px `accent-soft` ring with a 2 px offset on every interactive element.
- **Touch targets:** at least 44 × 44 px, with at least 8 px between targets.
- **Empty and loading states:** an icon, one sentence and a recovery action. Skeletons match the final layout, so there is no layout shift (CLS).

## 7. Pre-delivery checklist (from the skill's Quick Reference)

- [ ] Contrast 4.5:1 for text and 3:1 for large text and UI.
- [ ] Visible focus rings, logical tab order and a skip link.
- [ ] Alt text on every meaningful image.
- [ ] Touch targets ≥ 44 px.
- [ ] No horizontal scroll at the 8 test widths.
- [ ] Reduced motion respected, and a pause control on auto-rotating content.
- [ ] Images in WebP/AVIF with `sizes`, the hero with `priority`, and CLS < 0.1.
- [ ] One primary CTA per view.
- [ ] Icons are SVG (lucide), never emoji.
- [ ] Noindex stays on until launch approval.

## 8. Expressive layer (WOW polish, v4 – 2026-12-09)

What makes v4 more expressive than v3, and the rules that keep it premium:

1. **Layered light, not flat colour.** Every hero, band and page header stacks: photograph → steel/aurora light →
   light shafts (two blurred diagonal beams, `.light-shafts`, screen blend) → grain → scrim. Shafts and aurora are
   light only: they never carry text and never sit between text and its scrim.
2. **Break the box.** At least one section per page leaves the container: the About collage bleeds its photograph off
   the screen edge with an offset silver frame and an overlapping glass copy plate; the home delivery section is a
   full-bleed band with a diagonal, silver-edged photo cut; image bands stay full-bleed.
3. **Depth in the hero.** Four planes move independently on scroll (backdrop sinks, light drifts, copy lifts,
   deck and floating objects rise fastest) and with the pointer. The waiting scene is a small **satellite frame**
   overlapping the main photograph's corner; on a scene change it grows into place. A rim light travels around the
   active frame, a light circles the orbit ring, and the frame is reflected on a lit "floor".
4. **No two neighbours alike (P08).** Bento tiles rotate treatments (feature / plain / steel duotone / engraved
   numeral / frosted glass); section reveals differ (bento rises out of depth, About slides in from the side,
   delivery from the other side, the rest fade up).
5. **Mobile is composed, not stacked.** Phones get: a framed hero cover (inset silver frame), a staggered
   two-column bento (right column offset 28 px; a lone half tile takes the full row), the About photo full-bleed
   with the copy plate rising over it, a diagonal-cut delivery band, and cover-style page headers with the title over
   the photo's lower third.
6. **Owner control without code.** Hero and every home section have *Útlitssnið* (visual preset), *Hreyfing*
   (animation intensity) and *Bakgrunnur* (background treatment): closed lists in `src/lib/content/presets.ts`;
   unknown or missing values fall back to the v3 look.
7. **Imagery rule.** Only owner-authorized photographs (`docs/IMAGE_INVENTORY.md`) or assets already in Sanity.
   Where none exists, use a drawn treatment (the Icelandic landscape SVG on legal page headers), never a stock or
   AI image. Gaps are tracked in `BLOCKERS.md` (V14).
8. **Budget.** No new dependencies or animation libraries; CSS + IntersectionObserver + the existing small client
   components (`HeroStage`, `BentoTilt`, `Reveal`). The LCP image keeps `fetchPriority="high"`; every new layer is
   absolutely positioned, so nothing shifts layout (CLS stays 0).
