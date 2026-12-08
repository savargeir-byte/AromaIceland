/**
 * Photographic post-processing on linear HDR float buffers:
 * glossy-reflection blur, depth of field, SVG light overlays (beams, haze,
 * bokeh, aurora), bloom, filmic tone mapping, colour grade with a blue-black
 * floor, vignette and seeded film grain.
 */
import sharp from 'sharp';
import { type V3, clamp, rng, smoothstep } from './math';

export type OverlayMode = 'add' | 'multiply' | 'over';
export interface Overlay {
  svg: string;
  mode: OverlayMode;
  strength?: number;
  /** apply before (default) or after depth of field */
  afterDof?: boolean;
}

export interface PostOpts {
  exposure?: number;
  /** glossy floor reflection blur, sigma in px per 1000px of the short side */
  reflBlur?: number;
  bloom?: { threshold: number; strength: number; radius?: number };
  dof?: { focus: number; range: number; maxBlur: number; nearRange?: number; /** depth band around focus that stays fully sharp */ margin?: number };
  overlays?: (w: number, h: number) => Overlay[];
  /** display-space black point colour (sRGB 0..1) */
  black?: V3;
  vignette?: number;
  grain?: number;
  saturation?: number;
  gain?: V3;
  contrast?: number;
  seed?: number;
}

// ---------- blur ----------
function boxesForGauss(sigma: number, n: number): number[] {
  const wIdeal = Math.sqrt((12 * sigma * sigma) / n + 1);
  let wl = Math.floor(wIdeal);
  if (wl % 2 === 0) wl--;
  const wu = wl + 2;
  const mIdeal = (12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4);
  const m = Math.round(mIdeal);
  const sizes: number[] = [];
  for (let i = 0; i < n; i++) sizes.push(i < m ? wl : wu);
  return sizes;
}

function boxH(src: Float32Array, dst: Float32Array, w: number, h: number, ch: number, r: number) {
  const iarr = 1 / (r + r + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w * ch;
    for (let c = 0; c < ch; c++) {
      const first = src[row + c]!, last = src[row + (w - 1) * ch + c]!;
      let val = (r + 1) * first;
      for (let j = 0; j < r; j++) val += src[row + Math.min(j, w - 1) * ch + c]!;
      for (let x = 0; x < w; x++) {
        const addI = x + r, subI = x - r - 1;
        val += (addI < w ? src[row + addI * ch + c]! : last) - (subI >= 0 ? src[row + subI * ch + c]! : first);
        dst[row + x * ch + c] = val * iarr;
      }
    }
  }
}
function boxV(src: Float32Array, dst: Float32Array, w: number, h: number, ch: number, r: number) {
  const iarr = 1 / (r + r + 1);
  const stride = w * ch;
  for (let x = 0; x < w; x++) {
    for (let c = 0; c < ch; c++) {
      const col = x * ch + c;
      const first = src[col]!, last = src[(h - 1) * stride + col]!;
      let val = (r + 1) * first;
      for (let j = 0; j < r; j++) val += src[Math.min(j, h - 1) * stride + col]!;
      for (let y = 0; y < h; y++) {
        const addI = y + r, subI = y - r - 1;
        val += (addI < h ? src[addI * stride + col]! : last) - (subI >= 0 ? src[subI * stride + col]! : first);
        dst[y * stride + col] = val * iarr;
      }
    }
  }
}

/** Approximate gaussian blur (3 box passes) of an interleaved float image. */
export function blur(src: Float32Array, w: number, h: number, ch: number, sigma: number): Float32Array {
  if (sigma < 0.3) return src.slice();
  const boxes = boxesForGauss(sigma, 3);
  let a = src.slice();
  let b = new Float32Array(src.length);
  for (const bs of boxes) {
    const r = (bs - 1) / 2;
    boxH(a, b, w, h, ch, r);
    boxV(b, a, w, h, ch, r);
  }
  b = a;
  return b;
}

// ---------- svg overlays ----------
async function rasterSvg(svg: string, w: number, h: number): Promise<Buffer> {
  return sharp(Buffer.from(svg), { density: 72 }).resize(w, h, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
}
const s2l = new Float32Array(256).map((_, i) => {
  const u = i / 255;
  return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
});

function aces(x: number): number {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
}
function l2s(u: number): number {
  return u <= 0.0031308 ? 12.92 * u : 1.055 * Math.pow(u, 1 / 2.4) - 0.055;
}

export interface Frame {
  w: number;
  h: number;
  /** rgb, reflection rgb, depth, alpha */
  color: Float32Array;
  refl: Float32Array;
  depth: Float32Array;
  alpha: Float32Array;
  alphaMode: boolean;
}

export async function post(f: Frame, o: PostOpts): Promise<Buffer> {
  const { w, h } = f;
  const n = w * h;
  const unit = Math.min(w, h) / 1000;
  let c = f.color;

  // glossy reflection layer
  if (o.reflBlur !== undefined) {
    const rb = blur(f.refl, w, h, 3, o.reflBlur * unit);
    for (let i = 0; i < n * 3; i++) c[i] = c[i]! + rb[i]!;
  } else {
    for (let i = 0; i < n * 3; i++) c[i] = c[i]! + f.refl[i]!;
  }

  const overlays = o.overlays ? o.overlays(w, h) : [];
  const applyOverlays = async (after: boolean) => {
    for (const ov of overlays) {
      if (!!ov.afterDof !== after) continue;
      const px = await rasterSvg(ov.svg, w, h);
      const s = ov.strength ?? 1;
      for (let i = 0; i < n; i++) {
        const a = (px[i * 4 + 3]! / 255) * s;
        if (a <= 0) continue;
        for (let k = 0; k < 3; k++) {
          const v = s2l[px[i * 4 + k]!]!;
          const j = i * 3 + k;
          if (ov.mode === 'add') c[j] = c[j]! + v * a;
          else if (ov.mode === 'multiply') c[j] = c[j]! * (1 - Math.min(a, 1) + Math.min(a, 1) * v);
          else c[j] = c[j]! * (1 - Math.min(a, 1)) + v * Math.min(a, 1);
        }
      }
    }
  };
  await applyOverlays(false);

  // depth of field
  if (o.dof) {
    const { focus, range, maxBlur } = o.dof;
    const near = o.dof.nearRange ?? range;
    const margin = o.dof.margin ?? 0;
    const b1 = blur(c, w, h, 3, maxBlur * unit * 0.4);
    const b2 = blur(c, w, h, 3, maxBlur * unit);
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const d = f.depth[i]!;
      const coc = d < focus ? clamp((focus - d - margin) / near) : clamp((d - focus - margin) / range);
      for (let k = 0; k < 3; k++) {
        const j = i * 3 + k;
        out[j] = coc < 0.5 ? c[j]! + (b1[j]! - c[j]!) * (coc * 2) : b1[j]! + (b2[j]! - b1[j]!) * ((coc - 0.5) * 2);
      }
    }
    c = out;
  }
  await applyOverlays(true);

  // bloom
  if (o.bloom) {
    const { threshold, strength } = o.bloom;
    const rad = o.bloom.radius ?? 1;
    const br = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = c[i * 3]!, g = c[i * 3 + 1]!, b = c[i * 3 + 2]!;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const k = l > threshold ? (l - threshold) / Math.max(l, 1e-6) : 0;
      br[i * 3] = r * k;
      br[i * 3 + 1] = g * k;
      br[i * 3 + 2] = b * k;
    }
    const s1 = blur(br, w, h, 3, 6 * unit * rad);
    const s2 = blur(br, w, h, 3, 28 * unit * rad);
    for (let i = 0; i < n * 3; i++) c[i] = c[i]! + strength * (0.55 * s1[i]! + 0.45 * s2[i]!);
  }

  const exposure = o.exposure ?? 1;
  const vig = o.vignette ?? 0.35;
  const black = o.black ?? [6 / 255, 8 / 255, 13 / 255];
  const sat = o.saturation ?? 1;
  const gain = o.gain ?? [1, 1, 1];
  const contrast = o.contrast ?? 1;
  const grain = o.grain ?? 2.2;
  const rand = rng(o.seed ?? 7);
  const ch = f.alphaMode ? 4 : 3;
  const out = Buffer.alloc(n * ch);
  const aspect = w / h;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let a = f.alphaMode ? f.alpha[i]! : 1;
      // vignette (elliptical, in linear light)
      const nx = ((x + 0.5) / w - 0.5) * 2, ny = ((y + 0.5) / h - 0.5) * 2;
      const rr = Math.sqrt(nx * nx * (aspect > 1 ? 1 : aspect) + ny * ny * (aspect > 1 ? 1 / aspect : 1));
      const v = f.alphaMode ? 1 : 1 - vig * smoothstep(0.45, 1.5, rr);
      let r = c[i * 3]! * exposure * v * gain[0];
      let g = c[i * 3 + 1]! * exposure * v * gain[1];
      let b = c[i * 3 + 2]! * exposure * v * gain[2];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = Math.max(0, l + (r - l) * sat);
      g = Math.max(0, l + (g - l) * sat);
      b = Math.max(0, l + (b - l) * sat);
      let R = l2s(aces(r)), G = l2s(aces(g)), B = l2s(aces(b));
      if (contrast !== 1) {
        const cf = (u: number) => clamp(0.5 + (u - 0.5) * contrast);
        R = cf(R);
        G = cf(G);
        B = cf(B);
      }
      if (f.alphaMode) {
        a = clamp(Math.max(a, R, G, B));
        if (a > 0.0001) {
          R /= a;
          G /= a;
          B /= a;
        }
      } else {
        R = black[0] + R * (1 - black[0]);
        G = black[1] + G * (1 - black[1]);
        B = black[2] + B * (1 - black[2]);
      }
      // grain: stronger in mid-tones, nearly absent in the deepest blacks
      const lum = 0.2126 * R + 0.7152 * G + 0.0722 * B;
      const gn = (rand() + rand() + rand() - 1.5) * grain * (0.35 + 0.65 * Math.sqrt(lum)) * 2;
      const o8 = i * ch;
      out[o8] = clamp(Math.round(R * 255 + gn), 0, 255);
      out[o8 + 1] = clamp(Math.round(G * 255 + gn), 0, 255);
      out[o8 + 2] = clamp(Math.round(B * 255 + gn * 1.05), 0, 255);
      if (f.alphaMode) out[o8 + 3] = clamp(Math.round(a * 255), 0, 255);
    }
  }
  return out;
}
