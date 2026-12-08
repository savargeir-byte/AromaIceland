/**
 * Aroma Iceland — restore the owner's original website imagery.
 *
 * The owner authorized reuse of the existing aromaiceland.com assets
 * (2026-12-08). This script converts the approved, non-explicit originals from
 * the git-ignored raw download (`content-import/raw/media/site/`, see
 * scripts/migration/fetch-assets.ts) into web-ready files in
 * `public/media/original/` and writes a provenance manifest.
 *
 * Stills become WebP at their native resolution (next/image resizes at request
 * time). Animated GIFs become a silent H.264 MP4 (ffmpeg) plus a WebP poster
 * that is shown instead of the animation to reduced-motion users.
 *
 * Every original that is NOT converted is listed in EXCLUDED with the reason,
 * so the manifest documents the whole old-site image set.
 *
 *   npx tsx scripts/imagery/originals.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const ROOT = path.resolve(__dirname, '..', '..');
const RAW = path.join(ROOT, 'content-import', 'raw', 'media', 'site');
const OUT = path.join(ROOT, 'public', 'media', 'original');
const RIGHTS = 'Owner-authorized reuse of aromaiceland.com website imagery (2026-12-08)';

interface Original {
  /** Output basename in public/media/original/. */
  name: string;
  /** Wix media id prefix (file in RAW). */
  id: string;
  /** Title / alt text on the old site. */
  originalTitle: string;
  /** Old-site page(s) where it appeared. */
  pages: string[];
  content: string;
  /** Where the new site uses it. */
  usedFor: string;
  /** Owner should look at this one before launch. */
  ownerReview?: string;
}

export const ORIGINALS: Original[] = [
  { name: 'hot-spring-day', id: 'c06b73_3442ec40fec446dd953fe8146003c695', originalTitle: 'Daylight Mountain Hot Spring Gathering.png', pages: ['/is', '/'], content: 'Group of adult men relaxing in a geothermal pool, mountains and waterfall in daylight', usedFor: 'Homepage hero scene 1, lifestyle band' },
  { name: 'hot-spring-night', id: 'c06b73_17c760a1a74345d392a589f4753610c3', originalTitle: 'Night hot spring (page background)', pages: ['/is', '/contact-us'], content: 'Group of adult men in a geothermal pool under the aurora and a full moon', usedFor: 'Homepage hero scene 2, contact page band' },
  { name: 'hot-spring-sunset', id: 'c06b73_8679ed8e0e0a428c8460456ae4f5214d', originalTitle: 'Sunset Hot Spring Portrait.png', pages: ['/contact-us'], content: 'Adult man in swim shorts at a hot spring at sunset', usedFor: 'Contact page hero' },
  { name: 'delivery-team', id: 'c06b73_a24b3a3b094a45bc9fa45b8af66199f2', originalTitle: 'Muscular Delivery Team with Packages.png', pages: ['/delivery'], content: 'Two delivery men in uniform tank tops holding parcels by a van', usedFor: 'Delivery page hero, homepage delivery tile and section' },
  { name: 'office-retreat', id: 'c06b73_c7e179e2324d4cc18d566c80481c8505', originalTitle: 'Iceland Office Mountain Retreat.png', pages: ['/about-us'], content: 'Office scene: a man at a computer showing aromaiceland.com, a colleague behind him, mountain view', usedFor: 'About page hero', ownerReview: 'Mildly suggestive (colleague wears a towel). Shown because it was the original About image; replace in Studio if unwanted' },
  { name: 'viking-pleasure', id: 'c06b73_a1b3eb1eda0d4dad83aa4854adb83a2b', originalTitle: 'Pleasure products (home category gallery)', pages: ['/'], content: 'Viking-styled man holding a box labelled "Pleasure products", snowy mountains', usedFor: 'Sex toys tile and category hero' },
  { name: 'viking-harness', id: 'c06b73_51a99eecde5442589524eff2285f1461', originalTitle: 'Sextoys category banner', pages: ['/services-8-1'], content: 'Viking-styled man in a leather harness and kilt, snow field', usedFor: 'Sex toys category editorial section' },
  { name: 'lubricants-sign', id: 'c06b73_8391ceb5d0b2418fb3000a1b290a8b9f', originalTitle: 'Lubricants (home category gallery)', pages: ['/'], content: 'Smiling man in jeans holding a cardboard "Lubricants" sign, lupine meadow', usedFor: 'Lubricants tile and category hero' },
  { name: 'highland-autumn', id: 'c06b73_30989b7ea5834021972dc214b899b2ea', originalTitle: 'Autumn highlands portrait (former Sex Boosters banner, /services-8-2)', pages: ['/services-8-2'], content: 'Smiling man in jeans resting against a rock among autumn heather, snowy mountains', usedFor: 'Homepage FAQ tile, FAQ page hero', ownerReview: 'The image shows no product, but it was the banner of an excluded category on the old site. It is used here only as landscape lifestyle imagery' },
  { name: 'delivery-handoff', id: 'c06b73_be9e2418af2b4f61a96c01ec945d4a8e', originalTitle: "Friendly Deliveryman's Animated Box Handoff.gif", pages: ['/delivery'], content: 'Animated: a delivery man hands over an Aroma Iceland box at a door', usedFor: 'Delivery page animated section' },
  { name: 'friends-call', id: 'c06b73_3f1ae374cb6e4f1783891e7211183b35', originalTitle: 'Muscular Friends Laughing on a Call.gif', pages: ['/contact-us'], content: 'Animated split screen: two men laughing on a phone call', usedFor: 'Contact page animated section' },
];

/** Old-site images that are deliberately not restored. */
export const EXCLUDED: { id: string; originalTitle: string; reason: string }[] = [
  { id: 'c06b73_17a115926a58477fb0159cfc4038864b', originalTitle: 'SMALL BOTTLES (home gallery)', reason: 'Poppers promotion (tier U, excluded category)' },
  { id: 'c06b73_2ab55efd0a7f409c815e4b4d6ae27027', originalTitle: 'BIG BOTTLES (home gallery)', reason: 'Poppers promotion (tier U, excluded category)' },
  { id: 'c06b73_86409323b0c5481dbecf506bd593c5c5', originalTitle: 'SEX BOOSTERS (home gallery)', reason: 'Restricted category promotion (tier R): the phone shows "SEX BOOSTERS". The same scene without the product is restored as highland-autumn' },
  { id: 'c06b73_3560cc22dabc4746ab327e1f669317f9', originalTitle: 'All Poppers banner (/services-8)', reason: 'Poppers category banner; rear view in a thong (oversexualized)' },
  { id: 'c06b73_60706f3a9aa246a489cd99d36c6f0757', originalTitle: 'Lubes category banner (/services-8-3)', reason: 'Thong pose (oversexualized); replaced by the "Lubricants" sign image' },
  { id: 'c06b73_a72258270f7147e9aa5f076665c91e61', originalTitle: 'Offers (home gallery)', reason: 'Bedroom pose in briefs (oversexualized) and an offer claim' },
  { id: 'c06b73_a193a5542f2e4a44b19b14d54c4071ba', originalTitle: 'Poppers pack banner', reason: 'Kneeling on a bed in briefs (oversexualized); poppers page' },
  { id: 'c06b73_4cae75ed3f6143ddbdca1cba139c712c', originalTitle: 'Product animation (dildo)', reason: 'Explicit' },
  { id: 'c06b73_2ff75b7531b04406b95b7fbaeb0425e9', originalTitle: 'Night hot spring (second copy)', reason: 'Byte-identical duplicate of hot-spring-night' },
  { id: 'c06b73_aefcfd8e0272445e9c393846b8ffa203', originalTitle: 'Logo', reason: 'Already in public/media/site/aroma-iceland-logo.jpg' },
  { id: '11062b_f43b98062efe46e183f16141a1a26a2c', originalTitle: 'Blue Skies', reason: 'Wix stock image, licensed only for use on Wix; not the owner\'s asset' },
  { id: '11062b_dcc3 (Paper Heart)', originalTitle: 'Paper Heart', reason: 'Wix stock image, licensed only for use on Wix; not the owner\'s asset' },
];

const sha = (buf: Buffer) => crypto.createHash('sha256').update(buf).digest('hex');

function rawFile(id: string) {
  const file = fs.readdirSync(RAW).find((f) => f.startsWith(id));
  if (!file) throw new Error(`Raw original ${id} is missing. Run scripts/migration/fetch-assets.ts first.`);
  return path.join(RAW, file);
}

async function main() {
  const rawManifest = JSON.parse(fs.readFileSync(path.join(RAW, 'manifest.json'), 'utf8')) as { mediaId: string; sourceUrl: string; sha256: string }[];
  fs.mkdirSync(OUT, { recursive: true });
  const entries = [];
  for (const o of ORIGINALS) {
    const src = rawFile(o.id);
    const source = rawManifest.find((m) => m.mediaId.startsWith(o.id));
    const meta = await sharp(src, { animated: true }).metadata();
    const animated = (meta.pages ?? 1) > 1;
    const files: Record<string, unknown>[] = [];
    // Still (or the poster frame of an animation).
    const still = await sharp(src, { page: animated ? Math.floor((meta.pages ?? 1) / 3) : 0 })
      .webp({ quality: 82, effort: 6 })
      .toBuffer();
    const stillName = animated ? `${o.name}-poster.webp` : `${o.name}.webp`;
    fs.writeFileSync(path.join(OUT, stillName), still);
    const sm = await sharp(still).metadata();
    files.push({ file: stillName, role: animated ? 'poster' : 'image', width: sm.width, height: sm.height, bytes: still.length, sha256: sha(still) });
    if (animated) {
      const mp4 = path.join(OUT, `${o.name}.mp4`);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-movflags', '+faststart', '-pix_fmt', 'yuv420p', '-an',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', mp4]);
      const buf = fs.readFileSync(mp4);
      files.push({ file: `${o.name}.mp4`, role: 'animation', width: meta.width, height: meta.pageHeight ?? meta.height, frames: meta.pages, bytes: buf.length, sha256: sha(buf) });
    }
    entries.push({
      name: o.name,
      originalTitle: o.originalTitle,
      sourceUrl: source?.sourceUrl,
      sourceSha256: source?.sha256,
      oldSitePages: o.pages,
      content: o.content,
      usedFor: o.usedFor,
      rights: RIGHTS,
      classification: 'non-explicit',
      ...(o.ownerReview ? { ownerReview: o.ownerReview } : {}),
      files,
    });
    console.log(`${o.name}: ${files.map((f) => `${f.file} ${Math.round(Number(f.bytes) / 1024)} KB`).join(', ')}`);
  }
  fs.writeFileSync(
    path.join(OUT, 'manifest.json'),
    JSON.stringify({ generatedBy: 'scripts/imagery/originals.ts', rights: RIGHTS, originals: entries, excluded: EXCLUDED }, null, 2) + '\n',
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
