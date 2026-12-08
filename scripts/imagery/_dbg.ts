import sharp from 'sharp';
import { getScene } from './scenes';
const [out, scene, variant, W, H, X0, Y0, w, h] = process.argv.slice(2);
(async () => {
  const s = getScene(scene!).build(variant!, Number(W), Number(H));
  const x0 = Number(X0), y0 = Number(Y0), ww = Number(w), hh = Number(h);
  const buf = Buffer.alloc(ww * hh * 3);
  const t = new Float64Array(9);
  for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) {
    s.sample(x0 + x + 0.5, y0 + y + 0.5, t);
    for (let c = 0; c < 3; c++) buf[(y * ww + x) * 3 + c] = Math.min(255, Math.round(Math.pow(Math.max(0, (t[c]! + t[c + 3]!) * 2.5), 1 / 2.2) * 255));
  }
  await sharp(buf, { raw: { width: ww, height: hh, channels: 3 } }).png().toFile(out!);
})();
