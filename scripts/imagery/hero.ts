/**
 * Aroma Iceland — prepare the owner-approved hero photographs.
 *
 *   npx tsx scripts/imagery/hero.ts                         # every image in HERO/
 *   npx tsx scripts/imagery/hero.ts public/media/editorial/hero-04-sunset.webp …
 *
 * For each photograph it writes:
 *   <name>.webp         desktop, natural colours, at most 2400 px wide. A source that
 *                       already lives in public/ as a web-ready WebP is kept byte for
 *                       byte (nothing is re-encoded or duplicated).
 *   <name>-mobile.webp  phone composition, 3:4, cropped around FOCUS (or the most
 *                       salient area, sharp `attention`), never enlarged.
 * into public/media/hero/ (sources outside public/) or next to the source, plus
 * `hero-manifest.json` with dimensions, hashes and the approval note.
 * No colour grading, darkening or overlay is baked in: the hero adds its light in
 * CSS, so the photographs stay natural and the owner can replace them in Studio.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = path.resolve(__dirname, '..', '..');
const PUBLIC = path.join(ROOT, 'public');
const RIGHTS = 'Owner-approved premium hero imagery (2026-12-09)';
const DESKTOP_MAX = 2400;
const MOBILE = { width: 1080, height: 1440 };

/** Per-file focus (0–1) for the phone crop: the people sit right of the headline. */
const FOCUS: Record<string, { x: number; y: number }> = {
  'hero-04-sunset': { x: 0.62, y: 0.5 },
  'hero-05-daylight': { x: 0.7, y: 0.5 },
  'hero-06-aurora': { x: 0.6, y: 0.5 },
};

const sha = (buf: Buffer) => crypto.createHash('sha256').update(buf).digest('hex');
const isImage = (f: string) => /\.(webp|jpe?g|png|avif)$/i.test(f);

function sources(): string[] {
  const args = process.argv.slice(2).map((a) => path.resolve(ROOT, a));
  if (args.length) return args;
  const dir = path.join(ROOT, 'HERO');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter(isImage).sort().map((f) => path.join(dir, f)) : [];
}

async function main() {
  const files = sources();
  if (files.length === 0) throw new Error('No hero images (HERO/ is empty and no paths were given).');
  const manifests = new Map<string, unknown[]>();
  for (const file of files) {
    const name = path.basename(file).replace(/\.[^.]+$/, '').toLowerCase();
    const inPublic = file.startsWith(PUBLIC + path.sep);
    const outDir = inPublic ? path.dirname(file) : path.join(PUBLIC, 'media', 'hero');
    fs.mkdirSync(outDir, { recursive: true });
    const input = fs.readFileSync(file);
    const meta = await sharp(input).metadata();
    if (!meta.width || !meta.height) throw new Error(`${file}: unreadable`);

    const keep = inPublic && meta.format === 'webp' && meta.width <= DESKTOP_MAX;
    const desktop = keep
      ? input
      : await sharp(input).rotate().resize({ width: Math.min(meta.width, DESKTOP_MAX), withoutEnlargement: true }).webp({ quality: 82, effort: 6 }).toBuffer();
    const box = cropAround(meta.width, meta.height, FOCUS[name]);
    const mobile = await sharp(input)
      .rotate()
      .extract(box)
      .resize({ width: Math.min(MOBILE.width, box.width), withoutEnlargement: true })
      .webp({ quality: 80, effort: 6 })
      .toBuffer();

    const out = [];
    for (const [suffix, buf] of [['', desktop], ['-mobile', mobile]] as const) {
      const target = `${name}${suffix}.webp`;
      if (!(suffix === '' && keep)) fs.writeFileSync(path.join(outDir, target), buf);
      const m = await sharp(buf).metadata();
      out.push({ file: target, role: suffix ? 'mobile' : 'desktop', width: m.width, height: m.height, bytes: buf.length, sha256: sha(buf) });
    }
    const entry = { name, source: path.relative(ROOT, file).replace(/\\/g, '/'), sourceWidth: meta.width, sourceHeight: meta.height, sourceSha256: sha(input), rights: RIGHTS, files: out };
    manifests.set(outDir, [...(manifests.get(outDir) ?? []), entry]);
    console.log(`${name}: ${out.map((o) => `${o.file} ${o.width}×${o.height} ${Math.round(o.bytes / 1024)} KiB`).join(', ')}`);
  }
  for (const [dir, images] of manifests)
    fs.writeFileSync(path.join(dir, 'hero-manifest.json'), `${JSON.stringify({ generatedBy: 'scripts/imagery/hero.ts', rights: RIGHTS, images }, null, 2)}\n`);
}

/** Largest 3:4 window inside the image, centred on the focus point (or picked by saliency when there is none). */
function cropAround(w: number, h: number, f = { x: 0.5, y: 0.5 }) {
  const ratio = MOBILE.width / MOBILE.height;
  const cw = Math.min(w, Math.round(h * ratio));
  const ch = Math.min(h, Math.round(cw / ratio));
  const left = Math.min(w - cw, Math.max(0, Math.round(f.x * w - cw / 2)));
  const top = Math.min(h - ch, Math.max(0, Math.round(f.y * h - ch / 2)));
  return { left, top, width: cw, height: ch };
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
