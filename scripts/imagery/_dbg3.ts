import sharp from 'sharp';
import { getScene } from './scenes';
import type { Scene } from './lib/raymarch';
const out = process.argv[2]!;
const variants: Record<string, (s: Scene) => void> = {
  noTex: (s) => { s.objs[1]!.mat = { ...s.objs[1]!.mat, tex: undefined }; },
  noShadow: (s) => { s.lights.forEach((l) => (l.shadow = false)); },
  noAO: (s) => { s.ao = () => 1; },
};
(async () => {
  for (const [k, fn] of Object.entries(variants)) {
    const s = getScene('about').build('main', 1600, 1000) as Scene;
    fn(s);
    const x0 = 0, y0 = 400, ww = 300, hh = 200;
    const buf = Buffer.alloc(ww * hh * 3);
    const t = new Float64Array(9);
    for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) {
      s.sample(x0 + x * 2 + 0.5, y0 + y * 2 + 0.5, t);
      for (let c = 0; c < 3; c++) buf[(y * ww + x) * 3 + c] = Math.min(255, Math.round(Math.pow(Math.max(0, (t[c]! + t[c + 3]!) * 2.5), 1 / 2.2) * 255));
    }
    await sharp(buf, { raw: { width: ww, height: hh, channels: 3 } }).png().toFile(`${out}/${k}.png`);
  }
})();
