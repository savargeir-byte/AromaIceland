/** tile-faq: interlocking rings and lines of light hanging in a deep, hazy void above a dark mirror floor. */
import { type M3, type V3, deg, mulMat, rot } from '../lib/math';
import { type Renderable, Scene } from '../lib/raymarch';
import { darkSky, dust, haze, layers, linMask } from './common';
import type { SceneDef } from './types';

interface Ring {
  c: V3;
  R: M3;
  /** major radius; 0 => segment of half-length `len` along local x */
  r: number;
  len?: number;
  col: V3;
  I: number;
  core: number;
  halo: number;
}

const ring = (c: V3, R: M3, r: number, col: V3, I: number, core = 0.006, halo = 0.06): Ring => ({ c, R, r, col, I, core, halo });
const line = (c: V3, R: M3, len: number, col: V3, I: number, core = 0.004, halo = 0.04): Ring => ({ c, R, r: 0, len, col, I, core, halo });

function chain(): Ring[] {
  // three interlocking rings: each passes through its neighbour's hole
  const base = rot(deg(-18), deg(28), deg(12));
  const R1 = base;
  const R2 = mulMat(base, rot(deg(90), 0, 0));
  const R3 = mulMat(base, rot(0, deg(14), 0));
  const off = (R: M3, x: number): V3 => [R[0] * x, R[3] * x, R[6] * x];
  const C: V3 = [0.75, 1.75, -0.4];
  const r = 0.78;
  const o1 = off(base, r);
  const o2 = off(base, 2 * r);
  return [
    ring(C, R1, r, [0.35, 0.6, 1.6], 1.5, 0.007, 0.07),
    ring([C[0] + o1[0], C[1] + o1[1], C[2] + o1[2]], R2, r, [0.85, 0.95, 1.3], 1.4, 0.007, 0.07),
    ring([C[0] + o2[0], C[1] + o2[1], C[2] + o2[2]], R3, r, [0.3, 0.55, 1.5], 1.1, 0.007, 0.07),
  ];
}

const RINGS: Ring[] = [
  ...chain(),
  ring([2.6, 2.3, -4.5], rot(deg(70), deg(-20), 0), 1.4, [0.25, 0.45, 1.2], 0.6, 0.01, 0.12),
  ring([3.4, 1.4, -2.2], rot(deg(20), deg(50), deg(70)), 0.55, [0.6, 0.75, 1.3], 0.8, 0.006, 0.06),
  ring([1.9, 3.2, -1.6], rot(deg(80), deg(10), deg(-30)), 0.9, [0.3, 0.5, 1.4], 0.7, 0.008, 0.09),
  ring([-0.6, 2.6, -6.5], rot(deg(60), deg(30), deg(10)), 1.9, [0.2, 0.35, 1.0], 0.35, 0.012, 0.15),
  ring([2.5, 0.55, 1.5], rot(deg(75), deg(-35), 0), 0.32, [0.7, 0.85, 1.4], 0.6, 0.005, 0.05),
  line([1.5, 2.4, -3.2], rot(0, deg(25), deg(-14)), 4.5, [0.3, 0.5, 1.3], 0.35),
  line([0.6, 0.9, -2.4], rot(0, deg(-12), deg(9)), 3.5, [0.55, 0.7, 1.2], 0.25),
  line([3.0, 1.2, -1.2], rot(0, deg(60), deg(-4)), 2.2, [0.3, 0.5, 1.3], 0.3),
];

function ringDist(g: Ring, x: number, y: number, z: number): number {
  const lx0 = x - g.c[0], ly0 = y - g.c[1], lz0 = z - g.c[2];
  const R = g.R;
  const lx = R[0] * lx0 + R[3] * ly0 + R[6] * lz0;
  const ly = R[1] * lx0 + R[4] * ly0 + R[7] * lz0;
  const lz = R[2] * lx0 + R[5] * ly0 + R[8] * lz0;
  if (g.r === 0) {
    const L = g.len ?? 1;
    const px = lx - Math.max(-L, Math.min(L, lx));
    return Math.sqrt(px * px + ly * ly + lz * lz);
  }
  // circle in local xz-plane
  const q = Math.sqrt(lx * lx + lz * lz) - g.r;
  return Math.sqrt(q * q + ly * ly);
}

const sky = darkSky({
  zenith: [0.001, 0.0014, 0.0028],
  horizon: [0.003, 0.005, 0.011],
  lobes: [{ dir: [0.4, 0.3, -1], color: [0.003, 0.007, 0.02], width: 0.6 }],
});

class Rings implements Renderable {
  width: number;
  height: number;
  alphaMode = false;
  private cam: Scene;
  private pos: V3;
  private acc = new Float64Array(RINGS.length);
  constructor(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.pos = [-1.1, 1.2, 4.9];
    this.cam = new Scene({ width: w, height: h, objs: [], lights: [], sky, camera: { pos: this.pos, target: [1.4, 1.7, -0.8], fov: 40, shiftX: -0.24, shiftY: -0.1 } });
  }

  /** integrate glow along a ray; returns rgb and the depth of the strongest contribution */
  glow(o: V3, d: V3, tmax: number, out: V3): number {
    let t = 0.05, best = 0, bestT = 1e9;
    out[0] = out[1] = out[2] = 0;
    for (let s = 0; s < 900 && t < tmax; s++) {
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
      let dmin = 1e9;
      let dens = 0;
      for (let k = 0; k < RINGS.length; k++) {
        const g = RINGS[k]!;
        const dd = ringDist(g, x, y, z);
        if (dd < dmin) dmin = dd;
        const core = g.core, halo = g.halo;
        const a = (g.I * 0.9) / core / (1 + (dd / core) ** 2) + (g.I * 0.06) / halo / (1 + (dd / halo) ** 2);
        dens += a;
        this.acc[k] = a;
      }
      const dt = Math.min(Math.max(dmin * 0.35, 0.0015), 0.25);
      for (let k = 0; k < RINGS.length; k++) {
        const g = RINGS[k]!;
        const a = this.acc[k]!;
        out[0] += g.col[0] * a * dt;
        out[1] += g.col[1] * a * dt;
        out[2] += g.col[2] * a * dt;
      }
      if (dens * dt > best) {
        best = dens * dt;
        bestT = t;
      }
      t += dt;
    }
    return bestT;
  }

  sample(px: number, py: number, out: Float64Array) {
    const d = this.cam.rayDir(px, py);
    const o = this.pos;
    const g: V3 = [0, 0, 0];
    let tmax = 30;
    const floorHit = d[1] < 0 ? -o[1] / d[1] : -1;
    if (floorHit > 0) tmax = floorHit;
    const depth = this.glow(o, d, tmax, g);
    const bg = sky(d);
    let r = bg[0] + g[0] * 0.05, gg = bg[1] + g[1] * 0.05, b = bg[2] + g[2] * 0.05;
    let rr = 0, rg = 0, rb = 0;
    if (floorHit > 0) {
      const p: V3 = [o[0] + d[0] * floorHit, 0, o[2] + d[2] * floorHit];
      const rd: V3 = [d[0], -d[1], d[2]];
      const g2: V3 = [0, 0, 0];
      this.glow(p, rd, 30, g2);
      const ndv = -d[1];
      const F = 0.08 + 0.6 * Math.pow(1 - ndv, 4);
      // soft light pooling on the floor from the rings above
      let pr = 0, pg = 0, pb = 0;
      for (const rg0 of RINGS) {
        const dx = p[0] - rg0.c[0], dz = p[2] - rg0.c[2], dy = rg0.c[1];
        const k = (rg0.I * (rg0.r || 0.6) * 0.012) / (dx * dx + dz * dz + dy * dy);
        pr += rg0.col[0] * k;
        pg += rg0.col[1] * k;
        pb += rg0.col[2] * k;
      }
      const fog = Math.exp(-floorHit * 0.05);
      r = (pr * 0.8 + bg[0] * 0.3) * fog + bg[0] * (1 - fog) + g[0] * 0.05;
      gg = (pg * 0.8 + bg[1] * 0.3) * fog + bg[1] * (1 - fog) + g[1] * 0.05;
      b = (pb * 0.8 + bg[2] * 0.3) * fog + bg[2] * (1 - fog) + g[2] * 0.05;
      rr = g2[0] * 0.05 * F * fog;
      rg = g2[1] * 0.05 * F * fog;
      rb = g2[2] * 0.05 * F * fog;
    }
    out[0] = r;
    out[1] = gg;
    out[2] = b;
    out[3] = rr;
    out[4] = rg;
    out[5] = rb;
    out[6] = depth;
    out[7] = 1;
    out[8] = 0;
  }
}

export const faq: SceneDef = {
  build: (_v, w, h) => new Rings(w, h),
  post: () => ({
    exposure: 1.0,
    reflBlur: 3,
    bloom: { threshold: 0.35, strength: 0.55, radius: 1.1 },
    dof: { focus: 5.2, range: 4, maxBlur: 7, nearRange: 2.2 },
    vignette: 0.5,
    grain: 2,
    overlays: (W, H) => [
      {
        mode: 'add',
        strength: 0.45,
        svg: layers(W, H, [
          haze('h1', W, H, { seed: 77, freqX: 1.1, freqY: 1.8, color: '#3c63a3', opacity: 0.14, mask: linMask('h1', W, H, 0.1, 0.9, 0.8, 0.2, [[0, 0], [0.6, 0.7], [1, 1]]) }),
          dust('d1', W, H, { seed: 21, count: 160, x0: 0.25, x1: 1, y0: 0, y1: 0.75, color: '#b8cdf2', size: 0.0012, opacity: 0.4 }),
        ]),
      },
    ],
  }),
};
