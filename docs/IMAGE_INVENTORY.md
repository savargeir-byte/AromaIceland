# Image inventory

Every image the website ships, where it came from and who owns it.

## 1. Editorial imagery (V3 homepage: hero, floating foreground, bento tiles)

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

## 2. Product images

| | |
| --- | --- |
| Location | `public/media/catalog/*.webp` (75 files, about 4.3 MB) |
| Source | The owner's old website (aromaiceland.com), migrated on the owner's instruction. Source URLs and hashes are in `content-import/inventory/image-register.json` |
| Rights | Supplier product photos. **The owner must confirm the usage rights** (see `BLOCKERS.md`) |
| Produced by | `scripts/migration/aroma/publish-catalog.ts` (WebP, longest edge 1600 px) |

## 3. Site images

| File | Source | Note |
| --- | --- | --- |
| `public/media/site/aroma-iceland-logo.jpg` | Old website | 812×472. A vector logo is still requested from the owner |

## 4. Images held back

- "Customer service" image from the old site: suggestive, not used.
- Delivery image from the old site: waiting for owner confirmation.
- Prescription-medicine (tier R) and poppers (tier U) product images were
  never downloaded.
