/**
 * Aroma Iceland — high-DPI derivatives of the owner-approved bento tile artwork.
 *
 *   npx tsx scripts/imagery/bento.ts
 *
 * The originals (public/media/bento/NN-name.webp, from PIC/) are 488–756 px wide, while
 * the tiles render up to ~665 CSS px, i.e. 1330 device px on a 2× screen. The browser
 * would enlarge them with its fast scaler after next/image re-encodes them; instead this
 * writes `NN-name-2x.webp` (2× each side, Lanczos3, WebP q90) once, from the original.
 * That gives smoother edges and fewer compression blocks on high-DPI screens. It does
 * NOT add detail that the original artwork does not have: composition, colours and
 * cropping are unchanged, and a sharper original from the artist is still the real fix.
 * The originals are kept byte for byte; `bento-manifest.json` records both hashes.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const DIR = path.resolve(__dirname, '..', '..', 'public', 'media', 'bento');
const SCALE = 2;

const sha = (buf: Buffer) => crypto.createHash('sha256').update(buf).digest('hex');

async function main() {
  const originals = fs.readdirSync(DIR).filter((f) => /^\d\d-.+\.webp$/.test(f) && !f.endsWith('-2x.webp'));
  const manifest = [];
  for (const file of originals.sort()) {
    const input = fs.readFileSync(path.join(DIR, file));
    const { width, height } = await sharp(input).metadata();
    if (!width || !height) throw new Error(`${file}: unreadable`);
    const out = await sharp(input)
      .resize(width * SCALE, height * SCALE, { kernel: 'lanczos3' })
      .webp({ quality: 90, smartSubsample: true, effort: 6 })
      .toBuffer();
    const name = file.replace(/\.webp$/, '-2x.webp');
    fs.writeFileSync(path.join(DIR, name), out);
    manifest.push({ original: file, width, height, sha256: sha(input), derivative: name, derivativeWidth: width * SCALE, derivativeHeight: height * SCALE, derivativeSha256: sha(out), method: `lanczos3 ×${SCALE}, webp q90 (interpolation only, no detail added)` });
    console.log(`${file} ${width}×${height} → ${name} ${width * SCALE}×${height * SCALE} (${Math.round(out.length / 1024)} KB)`);
  }
  fs.writeFileSync(path.join(DIR, 'bento-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
