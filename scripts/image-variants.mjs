/**
 * Pre-builds WebP width variants of the local photos (public/media/**\/*.webp) into
 * public/_img/<width>/media/... for src/lib/image-loader.ts. Run by scripts/cf-build.mjs
 * before `next build`; the output is generated (gitignored) and served as static assets,
 * so the Worker never resizes images. A width larger than the original is a copy of the
 * original (never upscaled). Unchanged files are skipped on re-runs.
 */
import { mkdir, readdir, stat, copyFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const WIDTHS = [96, 256, 384, 640, 828, 1080, 1280, 1920]; // keep in sync with IMAGE_WIDTHS
const ROOT = path.resolve('public');
const OUT = path.join(ROOT, '_img');

async function* webpFiles(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* webpFiles(full);
    else if (entry.name.endsWith('.webp')) yield full;
  }
}

let made = 0;
let files = 0;
for await (const file of webpFiles(path.join(ROOT, 'media'))) {
  files++;
  const rel = path.relative(ROOT, file);
  const source = await stat(file);
  const { width: original = 0 } = await sharp(file).metadata();
  for (const width of WIDTHS) {
    const target = path.join(OUT, String(width), rel);
    const existing = await stat(target).catch(() => null);
    if (existing && existing.mtimeMs >= source.mtimeMs) continue;
    await mkdir(path.dirname(target), { recursive: true });
    if (width >= original) await copyFile(file, target);
    else await sharp(file).resize({ width }).webp({ quality: 75 }).toFile(target);
    made++;
  }
}
console.log(`image-variants: ${files} photos, ${made} variants written to public/_img`);
