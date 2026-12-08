/** Shared palette, materials, skies and SVG light-layer helpers. */
import { type V3, clamp, fbm2, lin, noise2, rng } from '../lib/math';
import { type Material, type Obj, toLocal } from '../lib/raymarch';

// "Midnight Steel" palette (linear)
export const P = {
  bg: lin('#06080D'),
  bg2: lin('#0E141B'),
  card: lin('#131A22'),
  steel: lin('#1F3A5F'),
  midnight: lin('#10263F'),
  accent: lin('#3B82F6'),
  accentSteel: lin('#60A5FA'),
  silver: lin('#AAB4C3'),
  hi: lin('#F3F7FB'),
};
export const k3 = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];

/** Brushed-metal streak texture. axis: which local axis the brush strokes run along. */
export function brushed(axis: 'x' | 'y' | 'z', freq = 90, depth = 0.5, seed = 3) {
  return (p: V3, _n: V3, o: Obj): number => {
    const l = toLocal(o, p);
    const a = axis === 'x' ? l[0] : axis === 'y' ? l[1] : l[2];
    const b = axis === 'x' ? l[1] + l[2] * 0.73 : axis === 'y' ? l[0] + l[2] * 0.73 : l[0] + l[1] * 0.73;
    const s = fbm2(a * 1.3, b * freq, 3, seed) * 0.7 + noise2(a * 0.4, b * freq * 3.1, seed + 9) * 0.3;
    return 1 - depth / 2 + depth * s;
  };
}

export const polishedSteel = (rough = 0.04): Material => ({ kind: 'metal', albedo: [0.6, 0.62, 0.65], rough, diffuseK: 0.02 });
export const brushedSteel = (axis: 'x' | 'y' | 'z', rough = 0.2, freq = 90): Material => ({
  kind: 'metal',
  albedo: [0.55, 0.58, 0.62],
  rough,
  diffuseK: 0.06,
  tex: brushed(axis, freq),
});
export const smokedGlass = (): Material => ({
  kind: 'glass',
  albedo: [1, 1, 1],
  rough: 0.02,
  ior: 1.5,
  absorb: [1.9, 1.7, 1.35],
  scatter: [0.003, 0.006, 0.014],
  trace: true,
});
export const clearGlass = (absorb: V3 = [0.18, 0.12, 0.06]): Material => ({
  kind: 'glass',
  albedo: [1, 1, 1],
  rough: 0.01,
  ior: 1.5,
  absorb,
  trace: true,
});
export const floorMat = (o: Partial<Material> = {}): Material => ({
  kind: 'floor',
  albedo: [0.012, 0.015, 0.021],
  rough: 0.25,
  refl: 0.55,
  reflFade: 0.12,
  ...o,
});

/** Dark sky with a horizon lift and optional soft glow lobes (for backdrops). */
export function darkSky(o: { zenith: V3; horizon: V3; ground?: V3; lobes?: { dir: V3; color: V3; width: number }[] }) {
  const lobes = (o.lobes ?? []).map((l) => {
    const d = l.dir, n = Math.hypot(d[0], d[1], d[2]);
    return { d: [d[0] / n, d[1] / n, d[2] / n] as V3, c: l.color, w: l.width };
  });
  const ground = o.ground ?? o.horizon;
  return (d: V3): V3 => {
    const y = d[1];
    const t = y >= 0 ? Math.pow(clamp(y), 0.5) : 0;
    let r: number, g: number, b: number;
    if (y >= 0) {
      r = o.horizon[0] + (o.zenith[0] - o.horizon[0]) * t;
      g = o.horizon[1] + (o.zenith[1] - o.horizon[1]) * t;
      b = o.horizon[2] + (o.zenith[2] - o.horizon[2]) * t;
    } else {
      const u = Math.pow(clamp(-y), 0.5);
      r = o.horizon[0] + (ground[0] - o.horizon[0]) * u;
      g = o.horizon[1] + (ground[1] - o.horizon[1]) * u;
      b = o.horizon[2] + (ground[2] - o.horizon[2]) * u;
    }
    for (const l of lobes) {
      const c = d[0] * l.d[0] + d[1] * l.d[1] + d[2] * l.d[2];
      const ang = Math.acos(clamp(c, -1, 1));
      const f = Math.exp(-((ang / l.w) ** 2));
      r += l.c[0] * f;
      g += l.c[1] * f;
      b += l.c[2] * f;
    }
    return [r, g, b];
  };
}

// ---------------- SVG light layers ----------------
export const svg = (w: number, h: number, defs: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;

const f1 = (n: number) => n.toFixed(1);

/** Volumetric light beam: a soft wedge from an apex, fading along its length. Coordinates are fractions of w/h. */
export function beam(
  id: string,
  w: number,
  h: number,
  o: { x: number; y: number; angle: number; spread: number; length: number; color: string; opacity: number; blur: number; startWidth?: number },
) {
  const L = o.length * Math.max(w, h);
  const ax = o.x * w, ay = o.y * h;
  const a = (o.angle * Math.PI) / 180, s = (o.spread * Math.PI) / 180;
  const sw = (o.startWidth ?? 0) * Math.max(w, h);
  const px = -Math.sin(a), py = Math.cos(a);
  const p0 = [ax + px * sw, ay + py * sw];
  const p1 = [ax - px * sw, ay - py * sw];
  const e1 = [ax + Math.cos(a - s) * L, ay + Math.sin(a - s) * L];
  const e2 = [ax + Math.cos(a + s) * L, ay + Math.sin(a + s) * L];
  const ex = ax + Math.cos(a) * L, ey = ay + Math.sin(a) * L;
  const blur = o.blur * Math.min(w, h);
  const defs = `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(ex)}" y2="${f1(ey)}">
    <stop offset="0" stop-color="${o.color}" stop-opacity="${o.opacity}"/>
    <stop offset="0.35" stop-color="${o.color}" stop-opacity="${o.opacity * 0.55}"/>
    <stop offset="1" stop-color="${o.color}" stop-opacity="0"/></linearGradient>
    <filter id="${id}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f1(blur)}"/></filter>`;
  const body = `<polygon filter="url(#${id}f)" fill="url(#${id}g)" points="${[p0, e1, e2, p1].map((p) => `${f1(p[0]!)},${f1(p[1]!)}`).join(' ')}"/>`;
  return { defs, body };
}

/** Drifting haze / mist via feTurbulence, faded by a gradient mask. */
export function haze(
  id: string,
  w: number,
  h: number,
  o: { seed: number; freqX: number; freqY: number; color: string; opacity: number; mask?: string; octaves?: number },
) {
  const fx = o.freqX / Math.max(w, h) * 1000, fy = o.freqY / Math.max(w, h) * 1000;
  const defs = `<filter id="${id}f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${(fx / 1000).toFixed(5)} ${(fy / 1000).toFixed(5)}" numOctaves="${o.octaves ?? 4}" seed="${o.seed}" result="t"/>
    <feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.45"/>
    <feComposite in="SourceGraphic" operator="in"/>
  </filter>${o.mask ?? ''}`;
  const body = `<rect width="${w}" height="${h}" fill="${o.color}" opacity="${o.opacity}" filter="url(#${id}f)" ${o.mask ? `mask="url(#${id}m)"` : ''}/>`;
  return { defs, body };
}

/** Linear mask helper for haze(): opaque around `stops`. */
export function linMask(id: string, w: number, h: number, x1: number, y1: number, x2: number, y2: number, stops: [number, number][]) {
  return `<linearGradient id="${id}mg" gradientUnits="userSpaceOnUse" x1="${x1 * w}" y1="${y1 * h}" x2="${x2 * w}" y2="${y2 * h}">${stops
    .map(([o, a]) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${a}"/>`)
    .join('')}</linearGradient><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#${id}mg)"/></mask>`;
}

/** Soft out-of-focus light discs (bokeh). Region in fractions. */
export function bokeh(
  id: string,
  w: number,
  h: number,
  o: { seed: number; count: number; x0: number; x1: number; y0: number; y1: number; rMin: number; rMax: number; colors: string[]; opacity: [number, number]; blur: number },
) {
  const r = rng(o.seed);
  const u = Math.min(w, h);
  let body = '';
  for (let i = 0; i < o.count; i++) {
    const x = (o.x0 + (o.x1 - o.x0) * r()) * w;
    const y = (o.y0 + (o.y1 - o.y0) * r()) * h;
    const rad = (o.rMin + (o.rMax - o.rMin) * Math.pow(r(), 1.6)) * u;
    const ci = Math.floor(r() * o.colors.length);
    const c = o.colors[ci]!;
    const op = o.opacity[0] + (o.opacity[1] - o.opacity[0]) * r();
    body += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rad)}" fill="url(#${id}rg${ci})" opacity="${op.toFixed(3)}" stroke="${c}" stroke-opacity="${(op * 0.35).toFixed(3)}" stroke-width="${f1(rad * 0.06)}"/>`;
  }
  const grads = o.colors
    .map((c, i) => `<radialGradient id="${id}rg${i}"><stop offset="0" stop-color="${c}" stop-opacity="0.55"/><stop offset="0.8" stop-color="${c}" stop-opacity="0.8"/><stop offset="1" stop-color="${c}" stop-opacity="0.95"/></radialGradient>`)
    .join('');
  const defs = `${grads}
  <filter id="${id}f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f1(o.blur * u)}"/></filter>`;
  return { defs, body: `<g filter="url(#${id}f)">${body}</g>` };
}

/** Fine floating dust motes (lit particles) for beams. */
export function dust(id: string, w: number, h: number, o: { seed: number; count: number; x0: number; x1: number; y0: number; y1: number; color: string; size: number; opacity: number }) {
  const r = rng(o.seed);
  const u = Math.min(w, h);
  let body = '';
  for (let i = 0; i < o.count; i++) {
    const x = (o.x0 + (o.x1 - o.x0) * r()) * w, y = (o.y0 + (o.y1 - o.y0) * r()) * h;
    const s = (0.4 + r() * 1.2) * o.size * u;
    body += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${s.toFixed(2)}" fill="${o.color}" opacity="${(o.opacity * (0.3 + 0.7 * r())).toFixed(3)}"/>`;
  }
  return { defs: `<filter id="${id}f"><feGaussianBlur stdDeviation="${(o.size * u * 0.6).toFixed(2)}"/></filter>`, body: `<g filter="url(#${id}f)">${body}</g>` };
}

export const layers = (w: number, h: number, parts: { defs: string; body: string }[]) =>
  svg(w, h, parts.map((p) => p.defs).join(''), parts.map((p) => p.body).join(''));
