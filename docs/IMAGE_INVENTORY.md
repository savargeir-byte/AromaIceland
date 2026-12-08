# Image inventory

Every image the website ships, where it came from and who owns it.

## 1. Original lifestyle imagery (owner's old website)

The owner authorized reuse of the aromaiceland.com imagery on 2026-12-08.
These photographs are now the primary imagery: homepage hero and bento tiles,
the full-width "aurora" band, page headers (delivery, about, contact, FAQ, payment),
category headers and the delivery/contact animations.

| | |
| --- | --- |
| Location | `public/media/original/` (9 WebP stills, 2 MP4 animations + WebP posters, `manifest.json`) |
| Source | Wix media library of aromaiceland.com (ids, original titles and source pages in `manifest.json`) |
| Rights | Owner-authorized reuse (2026-12-08). AI-generated lifestyle images made for the old site |
| Produced by | `scripts/imagery/originals.ts` (WebP at native size; GIF → silent H.264 MP4 + poster) |
| In Sanity | Uploaded as assets (source `aroma-migration`) by `scripts/sanity/import-visuals.ts`; every one is replaceable in Studio |

| File | Content | Used for |
| --- | --- | --- |
| hot-spring-day | Adult men in a geothermal pool, mountains, daylight | Homepage hero scene 1, FAQ tile, about "welcome" section, payment page header |
| hot-spring-night | Men in a pool under the aurora | Hero scene 3 (contact), aurora band, contact and delivery page bands |
| hot-spring-sunset | Man in swim shorts at a hot spring | Homepage "about" section, contact page header |
| delivery-team | Two delivery men with parcels by a van | Hero scene 2 (delivery), homepage delivery section, delivery page header, the delivery band on category pages (reuses the delivery header) |
| office-retreat | Office scene with aromaiceland.com on screen | About tile, about page header (**owner review**: colleague wears a towel) |
| viking-pleasure | Viking-styled man holding a "Pleasure products" box | Sex toys tile, about gallery |
| viking-harness | Viking-styled man in a leather harness | "All products" tile, sex toys category header |
| lubricants-sign | Man holding a "Lubricants" sign | Lubricants tile, lubricants category header, about gallery |
| highland-autumn | Man resting in autumn heather | Delivery tile, FAQ page header, about gallery (**owner review**: old banner of an excluded category; no product shown) |
| delivery-handoff (mp4) | Animated parcel handoff at a door | Delivery page animation |
| friends-call (mp4) | Animated split-screen phone call | Contact page animation |

Animations load only when in view and motion is allowed; reduced-motion
visitors and visitors without JavaScript see the still poster.

### Old-site images NOT used

| Original | Reason |
| --- | --- |
| SMALL BOTTLES, BIG BOTTLES (home gallery) | Poppers promotion (tier U, excluded category) |
| SEX BOOSTERS (home gallery) | Restricted category (tier R); the same scene without the product is used as highland-autumn |
| All Poppers banner (/services-8) | Poppers category; rear view in a thong |
| Lubes banner (/services-8-3) | Thong pose; replaced by the "Lubricants" sign image |
| Offers (home gallery) | Bedroom pose in briefs, and an offer claim |
| Poppers pack banner | Kneeling on a bed in briefs; poppers page |
| Product animation (dildo) | Explicit |
| Night hot spring (second copy) | Byte-identical duplicate |
| Logo | Already in `public/media/site/` |
| Blue Skies, Paper Heart | Wix stock images, licensed for use on Wix only |

## 2. Editorial imagery (abstract Midnight Steel renders)

These were the V3 placeholders before the originals were restored. They stay
in the repository as fallback art; the live Sanity dataset no longer uses them
(placeholders were replaced or removed by `import-visuals.ts`; owner-chosen
images are never replaced).

| | |
| --- | --- |
| Location | `public/media/editorial/*.webp` (16 files, about 420 KB) |
| Provenance record | `public/media/editorial/manifest.json`: size, bytes, SHA-256, scene, variant, source, rights and content for each file |
| How they are made | Procedural raymarch renderer in `scripts/imagery/`, seeded and deterministic. Regenerate with `npx tsx scripts/imagery/generate.ts` |
| Rights | Original work created for Aroma Iceland. No third-party photographs, models, textures or AI-generated images |
| Content | Non-explicit abstract still lifes (steel, glass, light) |
| Format | WebP masters. `next/image` serves AVIF/WebP at request time (`next.config.ts` `images.formats`) |
| Used from | `src/data/site/content.ts` (`ed()` helper), and seeded into Sanity by `scripts/sanity/import.ts` so the owner can replace them in Studio |

| File | Size (px) | KB | Used for |
| --- | --- | --- | --- |
| hero-steel-1.webp | 2400×1350 | 25 | Hero slide 1, desktop |
| hero-steel-1-mobile.webp | 1080×1440 | 22 | Hero slide 1, mobile |
| hero-steel-2.webp | 2400×1350 | 46 | Hero slide 2, desktop |
| hero-steel-2-mobile.webp | 1080×1440 | 34 | Hero slide 2, mobile |
| fg-steel-orb.webp | 800×800 | 16 | Floating hero foreground (orb) |
| fg-glass-flacon.webp | 600×900 | 32 | Floating hero foreground (flacon) |
| tile-toys.webp | 1600×1000 | 20 | Bento tile: Sex toys |
| tile-toys-mobile.webp | 900×1125 | 12 | Bento tile: Sex toys, mobile |
| tile-lubes.webp | 1000×1400 | 22 | Bento tile: Lubricants |
| tile-lubes-mobile.webp | 900×1125 | 17 | Bento tile: Lubricants, mobile |
| tile-all.webp | 1200×1200 | 16 | Bento tile: All products |
| tile-delivery.webp | 1800×900 | 16 | Bento tile: Delivery |
| tile-delivery-mobile.webp | 900×1125 | 11 | Bento tile: Delivery, mobile |
| tile-faq.webp | 1200×1200 | 16 | Bento tile: FAQ |
| tile-about.webp | 1600×1000 | 33 | Bento tile: About |
| tile-about-mobile.webp | 900×1125 | 23 | Bento tile: About, mobile |

The temporary V3 renders in `public/media/_v3tmp/` were removed. Nothing
references them.

## 3. Product images

| | |
| --- | --- |
| Location | `public/media/catalog/*.webp` (75 files, about 4.3 MB) |
| Source | The owner's old website (aromaiceland.com), migrated on the owner's instruction. Source URLs and hashes are in `content-import/inventory/image-register.json` |
| Rights | Supplier product photos. **The owner must confirm the usage rights** (see `BLOCKERS.md`) |
| Produced by | `scripts/migration/aroma/publish-catalog.ts` (WebP, longest edge 1600 px) |

## 4. Site images

| File | Source | Note |
| --- | --- | --- |
| `public/media/site/aroma-iceland-logo.jpg` | Old website | 812×472. A vector logo is still requested from the owner |

## 5. Images held back

- "Customer service" image from the old site: suggestive, not used.
- Prescription-medicine (tier R) and poppers (tier U) product images were
  never downloaded.
- See "Old-site images NOT used" above for the rest of the old-site set.
