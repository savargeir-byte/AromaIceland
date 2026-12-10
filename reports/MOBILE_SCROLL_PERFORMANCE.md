# Mobile scroll performance (M10.2)

Measured on a local production build (`next build && next start -p 3418`), Chrome via Playwright/CDP,
Pixel 7 emulation (412x915, touch, DPR 2.625), **4x CPU throttle**, a real scroll from the top to the
bottom of the page in 55 %-viewport steps (`Input.synthesizeScrollGesture`; the `touch` source does not
scroll under desktop-Chrome emulation, so the default wheel source is used and `scrollY` is sampled to
confirm the page really moved). Median of 3 runs per page. Tool: `scripts/scroll-perf.ts`
(`PLAYWRIGHT_CHANNEL=chrome npx tsx scripts/scroll-perf.ts --runs 3`). Raw data:
`reports/scroll-perf-before.json`, `reports/scroll-perf-after.json`.

"Before" = the same build with the two old behaviours put back by injected CSS (endless `accent-sheen`
animation, hero animations running while off screen). "After" = the shipped CSS/JS. Absolute values move
with machine load (another agent was running builds at the same time), so compare the pairs, not runs.

## Findings (what actually hurt)

1. **`.display-accent` endless `background-position` animation** on text clipped to its background
   (`background-clip: text`). Every frame the text had to be repainted on the main thread, on every page
   that has an accent word. Fixed: static gradient position (no animation).
2. **Hero ambient animations kept running while the hero was off screen or only partly visible**
   (aurora, mist, light drift, shafts, card rim). Fixed: `HeroStage` toggles `data-calm` when less than 70 %
   of the hero is visible and CSS pauses everything except the scroll-linked layers.
3. Checked and **not** a measurable cause (A/B by injected CSS): `backdrop-filter`/`filter`/`mix-blend`,
   box/text shadows, `background-attachment: fixed` (none present), the passive header scroll listener,
   scroll-timeline parallax layers, bento mirror/edge layers, individual home sections.
4. Remaining cost on the home page at 4x CPU is the sheer amount of layered, animated imagery (UpdateLayoutTree
   and Layerize from ~20 running transform/opacity animations plus reveal transitions). `content-visibility: auto`
   on the home sections cut slow frames by roughly 40 % but changed the rendering of decorative overflow
   (about 10 % of pixels differed in a full-page diff), so it was **not** shipped.
   `prefers-reduced-motion` already disables the ambient animations (unchanged, still respected).

## Before / after (median of 3, 4x CPU, scroll top to bottom)

| Page | Metric | Before | After |
| --- | --- | ---: | ---: |
| Home `/is` (7.7k px) | long tasks (>50 ms) | 106 | 65 |
| | long-task total ms | 9433 | 4623 |
| | blocking time ms | 3833 | 1378 |
| | frames over 25 ms / over 50 ms | 271 / 108 | 163 / 68 |
| | frame p95 ms | 133.3 | 83.2 |
| | main-thread Paint ms | 3515 | 787 |
| Category `/is/flokkar/sleipiefni` | frames over 25 ms | 67 | 63 |
| | frame p95 ms | 50 | 50 |
| | long tasks | 5 | 3 |
| Product `/is/vorur/swiss-navy-chocolate-bliss-lube` | frames over 25 ms / 50 ms | 45 / 14 | 16 / 3 |
| | frame p95 ms | 50 | 17.2 |
| | Paint ms | 709 | 227 |

CLS during scroll: 0 on all three pages, before and after.

Lighthouse mobile (default throttling) on the final build, home `/is`: performance 0.73, TBT 340 ms,
LCP 5.0 s, CLS 0, FCP 1.1 s, Speed Index 3.1 s. No Lighthouse "before" was taken (it cannot be re-created
by CSS injection); the trace numbers above are the before/after evidence.

## Honest status

Product and category pages scroll cleanly after the fix. The home page is much better (paint -78 %, blocking
time -64 %) but at 4x CPU throttle still drops frames in the bento/hero sections; the next step would be to
lighten those sections visually (owner decision), not more engineering tricks.
