import sharp from 'sharp';
import { getScene } from './scenes';
import type { Scene } from './lib/raymarch';
const [out, kStr] = process.argv.slice(2);
(async () => {
  const s = getScene('about').build('main', 1600, 1000) as Scene;
  const x0 = 0, y0 = 400, ww = 300, hh = 200;
  const buf = Buffer.alloc(ww * hh * 3);
  const L = s.lights[0]!.dir;
  for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) {
    const d = s.rayDir(x0 + x * 2 + 0.5, y0 + y * 2 + 0.5);
    const pos = (s as unknown as { cp: [number, number, number] }).cp;
    const t = s.trace(pos, d, 0, 60);
    let c = [0, 0, 0];
    if (t > 0) {
      const p: [number, number, number] = [pos[0] + d[0] * t, pos[1] + d[1] * t, pos[2] + d[2] * t];
      const n = s.normal(p);
      const ndl = n[0] * L[0] + n[1] * L[1] + n[2] * L[2];
      const sh = s.softShadow([p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, p[2] + n[2] * 0.02], L, Number(kStr));
      c = [sh, ndl > 0 ? ndl : 0, 0];
    }
    for (let k = 0; k < 3; k++) buf[(y * ww + x) * 3 + k] = Math.round(c[k]! * 255);
  }
  await sharp(buf, { raw: { width: ww, height: hh, channels: 3 } }).png().toFile(out!);
})();
