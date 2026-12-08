/**
 * Render worker: builds one scene and renders horizontal bands on request,
 * with adaptive anti-aliasing (extra rotated-grid samples on edges).
 */
import { parentPort, workerData } from 'node:worker_threads';
import { getScene } from './scenes';

const { scene, variant, w, h } = workerData as { scene: string; variant: string; w: number; h: number };
const R = getScene(scene).build(variant, w, h);

const SS4: [number, number][] = [
  [0.125, 0.375],
  [0.375, -0.125],
  [-0.125, -0.375],
  [-0.375, 0.125],
];
const SS8: [number, number][] = [
  ...SS4,
  [0.0625, -0.1875],
  [-0.1875, -0.0625],
  [0.1875, 0.0625],
  [-0.0625, 0.1875],
];

parentPort!.on('message', (msg: { y0: number; y1: number }) => {
  const { y0, y1 } = msg;
  const ya = Math.max(0, y0 - 1), yb = Math.min(h, y1 + 1);
  const rows = yb - ya;
  const tmp = new Float64Array(9);
  const base = new Float32Array(rows * w * 8);
  const ids = new Int32Array(rows * w);
  const lum = new Float32Array(rows * w);
  for (let y = ya; y < yb; y++) {
    for (let x = 0; x < w; x++) {
      R.sample(x + 0.5, y + 0.5, tmp);
      const k = (y - ya) * w + x;
      for (let c = 0; c < 8; c++) base[k * 8 + c] = tmp[c]!;
      ids[k] = tmp[8]!;
      const l = 0.2126 * (tmp[0]! + tmp[3]!) + 0.7152 * (tmp[1]! + tmp[4]!) + 0.0722 * (tmp[2]! + tmp[5]!);
      lum[k] = l / (1 + l);
    }
  }
  const out = new Float32Array((y1 - y0) * w * 8);
  const ss = R.alphaMode ? SS8 : SS4;
  const acc = new Float64Array(8);
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < w; x++) {
      const k = (y - ya) * w + x;
      let edge = false;
      const id = ids[k]!, l = lum[k]!;
      const nb = [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > ya ? k - w : -1, y < yb - 1 ? k + w : -1];
      for (const j of nb) {
        if (j < 0) continue;
        if (ids[j] !== id || Math.abs(lum[j]! - l) > 0.07) {
          edge = true;
          break;
        }
      }
      const o = ((y - y0) * w + x) * 8;
      if (!edge) {
        for (let c = 0; c < 8; c++) out[o + c] = base[k * 8 + c]!;
        continue;
      }
      for (let c = 0; c < 8; c++) acc[c] = base[k * 8 + c]!;
      for (const [dx, dy] of ss) {
        R.sample(x + 0.5 + dx, y + 0.5 + dy, tmp);
        for (let c = 0; c < 8; c++) if (c !== 6) acc[c] = acc[c]! + tmp[c]!;
      }
      const nS = ss.length + 1;
      for (let c = 0; c < 8; c++) out[o + c] = c === 6 ? acc[c]! : acc[c]! / nS;
    }
  }
  parentPort!.postMessage({ y0, y1, data: out }, [out.buffer]);
});
