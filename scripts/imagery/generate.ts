/**
 * Aroma Iceland — original editorial imagery ("Midnight Steel").
 *
 * Every image is rendered from code: signed-distance-field ray marching for
 * the 3D subjects (steel, smoked glass, basalt, parcel), analytic shading for
 * silk, plus SVG light layers (beams, haze, bokeh, aurora) rasterised with
 * sharp, then tone-mapped, graded and encoded to AVIF + WebP.
 * All randomness is seeded, so reruns produce the same pixels.
 *
 *   npx tsx scripts/imagery/generate.ts                  # everything
 *   npx tsx scripts/imagery/generate.ts --only tile-faq  # one or more (comma separated)
 *   npx tsx scripts/imagery/generate.ts --only tile-faq --scale 0.4 --preview <dir>   # quick PNG preview
 */
import { Worker } from 'node:worker_threads';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { getScene } from './scenes';
import { post, type Frame } from './lib/post';
import { JOBS, manifestEntry } from './jobs';

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'public', 'media', 'editorial');

const args = process.argv.slice(2);
const arg = (n: string) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined);
const only = arg('only')?.split(',').map((s) => s.trim());
const scaleArg = Number(arg('scale') ?? '1');
const preview = arg('preview');
const threads = Number(arg('threads') ?? Math.max(1, Math.min(os.cpus().length - 1, 18)));

async function renderFrame(scene: string, variant: string, w: number, h: number): Promise<Frame> {
  const color = new Float32Array(w * h * 3);
  const refl = new Float32Array(w * h * 3);
  const depth = new Float32Array(w * h);
  const alpha = new Float32Array(w * h);
  const band = 6;
  const queue: [number, number][] = [];
  for (let y = 0; y < h; y += band) queue.push([y, Math.min(h, y + band)]);
  const total = queue.length;
  let done = 0;
  const workerUrl = pathToFileURL(path.join(__dirname, 'worker.ts'));
  await new Promise<void>((resolve, reject) => {
    const workers: Worker[] = [];
    const n = Math.min(threads, queue.length);
    for (let i = 0; i < n; i++) {
      const wk = new Worker(workerUrl, { workerData: { scene, variant, w, h } });
      workers.push(wk);
      const next = () => {
        const job = queue.shift();
        if (job) wk.postMessage({ y0: job[0], y1: job[1] });
      };
      wk.on('message', (m: { y0: number; y1: number; data: Float32Array }) => {
        const { y0, y1, data } = m;
        for (let y = y0; y < y1; y++)
          for (let x = 0; x < w; x++) {
            const s = ((y - y0) * w + x) * 8, i = y * w + x;
            color[i * 3] = data[s]!;
            color[i * 3 + 1] = data[s + 1]!;
            color[i * 3 + 2] = data[s + 2]!;
            refl[i * 3] = data[s + 3]!;
            refl[i * 3 + 1] = data[s + 4]!;
            refl[i * 3 + 2] = data[s + 5]!;
            depth[i] = data[s + 6]!;
            alpha[i] = data[s + 7]!;
          }
        done++;
        if (done === total) {
          workers.forEach((x) => void x.terminate());
          resolve();
        } else next();
      });
      wk.on('error', reject);
      next();
    }
  });
  return { w, h, color, refl, depth, alpha, alphaMode: false };
}

async function main() {
  const jobs = JOBS.filter((j) => !only || only.includes(j.file) || only.includes(j.scene));
  if (!preview) fs.mkdirSync(OUT, { recursive: true });
  for (const job of jobs) {
    const t0 = Date.now();
    const w = Math.round(job.width * scaleArg), h = Math.round(job.height * scaleArg);
    const def = getScene(job.scene);
    const frame = await renderFrame(job.scene, job.variant, w, h);
    frame.alphaMode = !!job.alpha;
    const opts = def.post(job.variant, w, h);
    const raw = await post(frame, { ...opts, seed: opts.seed ?? hashName(job.file) });
    const img = sharp(raw, { raw: { width: w, height: h, channels: job.alpha ? 4 : 3 } });
    if (preview) {
      fs.mkdirSync(preview, { recursive: true });
      await img.png().toFile(path.join(preview, `${job.file}.png`));
      console.log(`${job.file} preview ${w}x${h} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      continue;
    }
    const webp = path.join(OUT, `${job.file}.webp`), avif = path.join(OUT, `${job.file}.avif`);
    await img.clone().webp({ quality: job.webpQuality ?? 80, effort: 6, smartSubsample: true, alphaQuality: 90 }).toFile(webp);
    await img.clone().avif({ quality: job.avifQuality ?? 55, effort: 6 }).toFile(avif);
    const kb = (p: string) => (fs.statSync(p).size / 1024).toFixed(0);
    console.log(`${job.file} ${w}x${h}  webp ${kb(webp)} KB  avif ${kb(avif)} KB  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
  if (!preview && !only) {
    const manifest = JOBS.map(manifestEntry);
    fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(`manifest.json (${manifest.length} entries)`);
  }
}

function hashName(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
