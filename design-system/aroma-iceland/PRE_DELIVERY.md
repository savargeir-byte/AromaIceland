# Pre-delivery checklist: visual redesign (feat/v3-imagery)

Source: the UI/UX Pro Max skill's canonical checklist (`references/pro-rules.md`, "Pre-Delivery Checklist") plus MASTER.md §7.
The skill's checklist is written for native apps. Items that only make sense on a native platform are marked N/A, with the reason.

Status values: **PASS** (verified, evidence given), **PARTIAL** (verified, with a known gap), **FAIL**, **NOT VERIFIED** (not checked; status unknown), **N/A**.

Verification environment: dev server on http://localhost:3417 with the real Sanity dataset, Edge (Playwright `msedge` channel), Windows.
Screenshots: `reports/screenshots/final-before/` and `reports/screenshots/final-after/`. Recordings: `reports/recordings/hero-desktop.webm`, `hero-mobile.webm`, `bento-hover-scroll.webm`.
Search log: `design-system/aroma-iceland/evidence/final-audit.txt`.

## Process

| Item | Status | Evidence |
| --- | --- | --- |
| Ran only searches relevant to the interface | PASS | 13 `search.py` queries (hero/parallax, crossfade, spacing, image cards, trust/service sections, sticky aside, filters, touch targets, Next.js stack), each logged with its takeaway in `evidence/final-audit.txt`. |
| Reviewed quick-reference §1–§3 as a final pass | PASS | quick-reference.md §1–§6 read. Rules applied by name are listed in `final-audit.txt` line 19 (color-contrast, focus-states, reduced-motion, auto-rotation-controls, touch-target-size). |
| Tested at 375px and in landscape | PARTIAL | 375 px: no horizontal overflow on 15 pages (scripted `scrollWidth` check at 360/375/390/430/768/1024/1440/1920, all 0 px overflow). The `responsive.spec.ts` e2e passes. Phone landscape (e.g. 844×390) **not verified**. |
| Reduced motion and largest text size | PARTIAL | Reduced motion: verified by emulation. Hero copy is visible and static on scene 0, the deck has no tilt or crossfade, and there are no reveal transitions. This fixed a bug: entrance animations had been frozen at opacity 0. `motion.spec.ts` passes. Browser text zoom / 200% font size **not verified**. |
| Dark-mode contrast checked independently | PASS | The site is dark-only. Token contrast on the ink background: fg 18.8:1, fg-soft 14.4:1, fg-muted 8.5:1, fg-subtle 7.1:1, accent-soft 9.0:1, and white on accent-strong 6.9:1. For text over photos, sampling the worst background gave: hero 1440 12.1:1, hero 1920 11.7:1, hero mobile 5.8:1, 360 px scene 2 7.6:1, delivery spotlight 10.6:1, 1024 9.9:1. |
| Touch targets ≥44 and nothing under safe areas | PARTIAL | See Interaction → touch targets. No fixed bottom bars. The header is sticky and `scroll-padding-top` clears it. |

## Visual quality

| Item | Status | Evidence |
| --- | --- | --- |
| No emoji as icons | PASS | All icons are lucide-react SVG (ShieldCheck, Truck, LifeBuoy, ArrowUpRight, Pause/Play and others). |
| One icon family and style | PASS | lucide only, outline style throughout. |
| Official brand assets | PASS | Logo unchanged. All imagery comes from Sanity. |
| Pressed/hover states do not shift layout | PASS | Hover lift and tilt use `transform` only, so the layout box is unchanged. Measured CLS: home at 1440 0.0014, all other pages 0. |
| Semantic tokens, no ad-hoc colours | PASS | New CSS (deck, spotlight, service cards, filter panel) uses `--color-*` tokens and existing `rgb()` accent values from MASTER §1. No new palette. |

## Interaction

| Item | Status | Evidence |
| --- | --- | --- |
| Clear pressed/hover feedback | PASS | Buttons use the existing `.btn-*` hover/focus styles. Cards (bento, service, spotlight, contact, delivery summary) lift with the edge light on hover. |
| Touch targets (44 px) | PARTIAL | Hero pause and scene buttons are 44 px. Pagination items are 44 px. The mobile filter button is 44 px. TOC links are at least 44 px. Filter radio/checkbox rows are 40 px: they meet WCAG 2.2 AA (24 px) but not the skill's 44 px rule. `ButtonLink size="sm"` (36 px) is still used in existing places outside this change. |
| Timing uses shared tokens | PASS | `ease-cinema` and the existing duration scale. Reveal stagger reduced from 90 to 60 ms (MASTER §5). |
| Disabled states clear | N/A | No new disabled controls were added. Existing bag/catalog controls are unchanged. |
| Focus order matches visual order, labels descriptive | PASS | DOM order follows the visual order. The hero deck, scene counter and dust are `aria-hidden`. Scene buttons have `aria-label` and `aria-current`. The pause button has `aria-pressed` and a label. `a11y.spec.ts` passes (axe). |
| No conflicting gesture regions | PASS | Tilt is pointer-hover only, with no drag. The carousel rail keeps native scroll. |

## Light/Dark mode

| Item | Status | Evidence |
| --- | --- | --- |
| Primary text ≥4.5:1 | PASS (dark only) | See Process. Light mode does not exist (MASTER §1: dark-only). |
| Secondary text ≥4.5:1 | PASS (dark only) | fg-muted 8.5:1, fg-subtle 7.1:1. |
| Borders and states distinguishable | PASS (dark only) | `border-line` / `line-strong` plus the focus ring from `:focus-visible` in globals.css. |
| Scrim measured against the real background | PASS | Hero and spotlight scrims were measured with sampled pixels at several crossfade moments (numbers above). The mobile nav drawer is unchanged. |
| Both themes tested | N/A | Single theme by design. |

## Layout

| Item | Status | Evidence |
| --- | --- | --- |
| Safe areas | N/A / PASS | Web page with no fixed bottom bars. The sticky header is accounted for by `scroll-padding-top`. |
| Scroll content not hidden behind sticky bars | PASS | The sticky aside and product gallery are offset by `--header-h`. TOC anchors land below the header via `scroll-padding-top`. |
| Small phone, large phone, tablet (portrait and landscape) | PARTIAL | Portrait: 360/375/390/430/768/1024 checked with screenshots and the overflow script (`is-home-mobile`, `is-home-tablet`, `is-catalog-mobile`, `is-product-mobile`, `is-bag-mobile`, `en-contact-mobile`, `is-mobile-navigation`). Landscape **not verified**. |
| Gutters adapt by size | PASS | Existing container gutters `clamp(1.25rem, 4.5vw, 3.5rem)`. Content pages gain an 18–19 rem aside at lg/xl. |
| 4/8 spacing rhythm | PASS | Section padding tiers are now py-10/14/16 (plain), py-14/20/24 (raised), py-12/16/20 (bento) and py-16/24/28 (contact), all on Tailwind's 4 px scale. Homepage height at 1440 went from 9282 to 8097 px. |
| Long-form text measure | PASS | The content-page reading column is capped at `max-w-[52rem]`, and the prose keeps its existing measure. |

## Accessibility

| Item | Status | Evidence |
| --- | --- | --- |
| Decorative icons hidden | PASS | New icons beside text carry `aria-hidden`, as do the deck, sheen, dust, halo, service numerals and the spotlight light layer. |
| Meaningful images have alt text | PASS | Hero, spotlight and gallery images take alt text from Sanity via `ContentImage` / `getImageProps`. Duplicate deck card images are `alt=""` and `aria-hidden` because the backdrop carries the alt. |
| Icon controls named, with state | PASS | Hero pause button (`aria-pressed`), scene buttons (`aria-current`), mobile filter button (existing `aria-expanded`). |
| Form labels, hints, errors | N/A | No forms changed. Search and filters keep their existing labels. |
| Colour not the only indicator | PASS | The active scene is shown by a progress bar fill and `aria-current`. The active filter uses a checked control. |
| Reduced motion and text size without breakage | PARTIAL | Reduced motion verified (see Process). Text size not verified. |
| Sticky UI does not obscure focus | PARTIAL | `scroll-padding-top: calc(var(--header-h) + 1rem)` clears the sticky header, and the sticky aside sits in its own column, so it cannot cover the reading column. No manual tab-through was done to confirm this. |
| Drag/swipe alternatives | PASS | The hero has scene buttons. The carousel rail scrolls natively and has buttons/links. |
| Password managers / auth | N/A | No authentication on the public site. |
| Auto-rotating content: pause, stop on focus and reduced motion | PASS | `hero-stage.tsx`: pause button (WCAG 2.2.2). Rotation stops while focus is inside the hero, while it is off screen or the tab is hidden, and under reduced motion. `motion.spec.ts` passes. |
| Failed forms keep errors | N/A | No forms in scope. |

## MASTER.md §7

| Item | Status | Evidence |
| --- | --- | --- |
| Contrast 4.5:1 text, 3:1 large/UI | PASS | See above. Axe in `a11y.spec.ts` passes. |
| Visible focus, logical tab order, skip link | PASS | `:focus-visible` ring in globals.css. Skip link in `src/app/[locale]/layout.tsx` (unchanged). |
| Alt text on meaningful images | PASS | See above. |
| Touch targets ≥44 px | PARTIAL | Filter rows 40 px. Existing `sm` buttons 36 px. |
| No horizontal scroll at the 8 widths | PASS | 15 pages × 8 widths, 0 px overflow. `responsive.spec.ts` passes. |
| Reduced motion and pause control | PASS | See above. |
| WebP/AVIF with `sizes`, priority on hero only, CLS < 0.1 | PASS | All images use next/image or `getImageProps` with `sizes`. Only the first hero scene is `priority`. The deck card reuses the backdrop's `srcset` and `sizes`, so each hero photo downloads once at one width (640) at 390/1440/1920. CLS ≤ 0.0014. Desktop LCP is the hero card image. |
| One primary CTA per view | PASS | Hero: one primary plus one secondary. The contact email card is the only primary on the contact page. |
| SVG icons, never emoji | PASS | lucide only. |
| Noindex until launch approval | PASS | `robotsFor()` is unchanged. `seo.spec.ts` passes against the dev server. |

## Known gaps (honest summary)

- Phone/tablet landscape and browser text scaling were not tested.
- Filter option rows are 40 px, and some existing `sm` buttons are 36 px. Both are below the skill's 44 px target, though they meet the WCAG 2.2 AA minimum.
- `imagery.spec.ts` › "original photographs download once, at one size" fails because a bento tile is served from `cdn.sanity.io`. It fails the same way against the deployed site (https://aroma-iceland.vercel.app), so the cause is content, not this change.
- The 404 page still uses the generated prism art. The catalog listing header has no photo because Sanity has no image for it.
- MASTER §5 keeps slow ambient loops (aurora, mist, sheen), although the skill flags continuous animation. They are paused off screen and removed under reduced motion.
- Sanity Studio styling was not reviewed.
