/**
 * A compact, deterministic sphere-tracing renderer (signed distance fields).
 *
 * It is deliberately "photographic" rather than "illustrative": image-based
 * lighting from soft area lights, traced reflections, Fresnel, glass with
 * refraction + Beer-Lambert absorption, soft shadows and ambient occlusion.
 * Output is linear HDR; tone mapping, bloom, depth-of-field, haze overlays,
 * grain and vignette happen in post (see post.ts).
 */
import { type M3, type V3, clamp, cross, dot, norm, reflect, refract, smoothstep } from './math';

export interface AreaLight {
  dir: V3;
  up?: V3;
  /** angular half-size (radians) along the light's right / up axes */
  su: number;
  sv: number;
  color: V3;
  /** multiplier for diffuse illumination (0 = reflection-only "softbox") */
  diffuse?: number;
  /** multiplier for its appearance in reflections */
  spec?: number;
  shadow?: boolean;
  shadowK?: number;
  /** spotlight pool: diffuse falls off with horizontal distance from c (radius r) */
  pool?: { c: V3; r: number; floor?: number };
  soft?: number;
  right?: V3;
  upv?: V3;
}

export interface Material {
  kind: 'metal' | 'diffuse' | 'glass' | 'emissive' | 'floor';
  albedo: V3;
  rough: number;
  spec?: number;
  emissive?: V3;
  ior?: number;
  absorb?: V3;
  scatter?: V3;
  trace?: boolean;
  refl?: number;
  reflFade?: number;
  rim?: V3;
  rimPow?: number;
  diffuseK?: number;
  tex?: (p: V3, n: V3, o: Obj) => number;
  bump?: (p: V3, n: V3, o: Obj) => V3;
  emitFn?: (p: V3, o: Obj) => V3;
  reflTex?: (p: V3) => number;
}

export interface Obj {
  sdf: (x: number, y: number, z: number) => number;
  c: V3;
  R: M3 | null;
  mat: Material;
  bound: number;
  mask: number;
  noShadow?: boolean;
}

export interface Camera {
  pos: V3;
  target: V3;
  fov: number;
  up?: V3;
  shiftX?: number;
  shiftY?: number;
}

export interface Renderable {
  width: number;
  height: number;
  alphaMode: boolean;
  /** out = [r,g,b, reflR,reflG,reflB, depth, alpha, id] */
  sample(px: number, py: number, out: Float64Array): void;
}

export interface SceneOpts {
  objs: Obj[];
  lights: AreaLight[];
  camera: Camera;
  width: number;
  height: number;
  sky: (d: V3) => V3;
  background?: (d: V3) => V3;
  fog?: { color: V3; density: number; useBackground?: boolean };
  ambient?: number;
  maxDist?: number;
  maxSteps?: number;
  stepScale?: number;
  alphaMode?: boolean;
  aoScale?: number;
  shadowStart?: number;
  shadowOffset?: number;
  /** if the scene SDF clamps its step length, the clamp value (penumbra ignores clamped samples) */
  sdfCap?: number;
}

const NOSHADOW = 1 << 29;
export const GLASS_BIT = 1 << 28;

export function obj(sdf: Obj['sdf'], c: V3, mat: Material, opt: { R?: M3 | null; bound?: number; mask?: number; noShadow?: boolean } = {}): Obj {
  return { sdf, c, mat, R: opt.R ?? null, bound: opt.bound ?? 0, mask: opt.mask ?? 0, noShadow: opt.noShadow };
}

/** World point -> object-local point. */
export function toLocal(o: Obj, p: V3): V3 {
  const lx = p[0] - o.c[0], ly = p[1] - o.c[1], lz = p[2] - o.c[2];
  const R = o.R;
  if (!R) return [lx, ly, lz];
  return [R[0] * lx + R[3] * ly + R[6] * lz, R[1] * lx + R[4] * ly + R[7] * lz, R[2] * lx + R[5] * ly + R[8] * lz];
}

export class Scene implements Renderable {
  width: number;
  height: number;
  alphaMode: boolean;
  objs: Obj[];
  lights: AreaLight[];
  sky: (d: V3) => V3;
  background: (d: V3) => V3;
  fog?: { color: V3; density: number; useBackground?: boolean };
  ambient: number;
  maxDist: number;
  maxSteps: number;
  stepScale: number;
  aoScale: number;
  maxDepth = 6;
  shadowStart = 0.03;
  sdfCap = 1e9;
  shadowOffset = 0.01;

  idx = -1;
  hitIdx = -1;
  ignore = 0;
  lastT = 1e9;
  reflAcc: V3 = [0, 0, 0];
  bgW = 0;
  primaryT = 1e9;
  primaryIdx = -1;

  private cp: V3;
  private cf: V3;
  private cr: V3;
  private cu: V3;
  private tanH: number;
  private aspect: number;
  private sx: number;
  private sy: number;

  constructor(o: SceneOpts) {
    this.width = o.width;
    this.height = o.height;
    this.alphaMode = !!o.alphaMode;
    this.objs = o.objs.map((ob) => (ob.noShadow ? { ...ob, mask: ob.mask | NOSHADOW } : ob));
    this.lights = o.lights.map((l) => {
      const d = norm(l.dir);
      let up = norm(l.up ?? [0, 1, 0]);
      if (Math.abs(dot(up, d)) > 0.98) up = [0, 0, 1];
      const right = norm(cross(d, up));
      const upv = norm(cross(right, d));
      return { ...l, dir: d, right, upv };
    });
    this.sky = o.sky;
    // lights are off-camera: the visible backdrop is the sky only (lights still show in reflections)
    this.background = o.background ?? ((d) => this.sky(d));
    this.fog = o.fog;
    this.ambient = o.ambient ?? 1;
    this.maxDist = o.maxDist ?? 60;
    this.maxSteps = o.maxSteps ?? 200;
    this.stepScale = o.stepScale ?? 1;
    this.aoScale = o.aoScale ?? 1;
    if (o.shadowStart) this.shadowStart = o.shadowStart;
    if (o.sdfCap) this.sdfCap = o.sdfCap;
    if (o.shadowOffset) this.shadowOffset = o.shadowOffset;
    const cam = o.camera;
    this.cp = cam.pos;
    this.cf = norm([cam.target[0] - cam.pos[0], cam.target[1] - cam.pos[1], cam.target[2] - cam.pos[2]]);
    this.cr = norm(cross(this.cf, cam.up ?? [0, 1, 0]));
    this.cu = cross(this.cr, this.cf);
    this.tanH = Math.tan((cam.fov * Math.PI) / 360);
    this.aspect = o.width / o.height;
    this.sx = cam.shiftX ?? 0;
    this.sy = cam.shiftY ?? 0;
  }

  rayDir(px: number, py: number): V3 {
    const x = ((2 * px) / this.width - 1) * this.aspect + this.sx;
    const y = 1 - (2 * py) / this.height + this.sy;
    const f = this.cf, r = this.cr, u = this.cu, t = this.tanH;
    return norm([f[0] + (r[0] * x + u[0] * y) * t, f[1] + (r[1] * x + u[1] * y) * t, f[2] + (r[2] * x + u[2] * y) * t]);
  }

  map(x: number, y: number, z: number): number {
    let best = 1e9, idx = -1;
    const objs = this.objs, ign = this.ignore;
    for (let i = 0; i < objs.length; i++) {
      const o = objs[i]!;
      if (o.mask & ign) continue;
      let lx = x - o.c[0], ly = y - o.c[1], lz = z - o.c[2];
      if (o.bound > 0) {
        const bd = Math.sqrt(lx * lx + ly * ly + lz * lz) - o.bound;
        if (bd >= best) continue;
      }
      const R = o.R;
      if (R) {
        const tx = R[0] * lx + R[3] * ly + R[6] * lz;
        const ty = R[1] * lx + R[4] * ly + R[7] * lz;
        const tz = R[2] * lx + R[5] * ly + R[8] * lz;
        lx = tx;
        ly = ty;
        lz = tz;
      }
      const d = o.sdf(lx, ly, lz);
      if (d < best) {
        best = d;
        idx = i;
      }
    }
    this.idx = idx;
    return best;
  }

  objDist(i: number, x: number, y: number, z: number): number {
    const o = this.objs[i]!;
    const l = toLocal(o, [x, y, z]);
    return o.sdf(l[0], l[1], l[2]);
  }

  trace(o: V3, d: V3, tmin: number, tmax: number): number {
    let t = tmin;
    const ss = this.stepScale;
    for (let s = 0; s < this.maxSteps; s++) {
      const h = this.map(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
      if (h < 0.00025 * (1 + t)) {
        this.hitIdx = this.idx;
        return t;
      }
      t += h * ss;
      if (t > tmax) break;
    }
    return -1;
  }

  normal(p: V3): V3 {
    const h = 0.0006;
    const [x, y, z] = p;
    const a = this.map(x + h, y - h, z - h), b = this.map(x - h, y - h, z + h);
    const c = this.map(x - h, y + h, z - h), d = this.map(x + h, y + h, z + h);
    return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
  }

  objNormal(i: number, p: V3): V3 {
    const h = 0.0006;
    const [x, y, z] = p;
    const a = this.objDist(i, x + h, y - h, z - h), b = this.objDist(i, x - h, y - h, z + h);
    const c = this.objDist(i, x - h, y + h, z - h), d = this.objDist(i, x + h, y + h, z + h);
    return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
  }

  softShadow(p: V3, l: V3, k: number): number {
    const prev = this.ignore;
    this.ignore = prev | NOSHADOW;
    // improved soft shadows (Aaltonen / Quilez): fewer banding artefacts
    let res = 1, t = this.shadowStart, ph = 1e20;
    for (let s = 0; s < 96; s++) {
      const h = this.map(p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t);
      if (h < 0.0004) {
        res = 0;
        break;
      }
      if (h < this.sdfCap) {
        // (distances clamped by the scene's SDF are not real proximity: skip them)
        const y = (h * h) / (2 * ph);
        const d = Math.sqrt(Math.max(h * h - y * y, 0));
        res = Math.min(res, (k * d) / Math.max(0.0001, t - y));
      }
      ph = h;
      t += clamp(h, 0.006, 0.25);
      if (res < 0.002 || t > 12) break;
    }
    this.ignore = prev;
    res = clamp(res);
    return res * res * (3 - 2 * res);
  }

  ao(p: V3, n: V3): number {
    let occ = 0, sca = 1;
    const k = this.aoScale;
    for (let i = 0; i < 5; i++) {
      const h = (0.015 + 0.08 * i) * k;
      const d = this.map(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h);
      occ += (h - d) * sca;
      sca *= 0.82;
    }
    return clamp(1 - (2.4 * occ) / k);
  }

  /** Image-based lighting: sky gradient + soft rectangular area lights, widened by roughness. */
  env(d: V3, rough: number): V3 {
    const s = this.sky(d);
    let r = s[0], g = s[1], b = s[2];
    for (const L of this.lights) {
      const c = d[0] * L.dir[0] + d[1] * L.dir[1] + d[2] * L.dir[2];
      if (c <= 0.02) continue;
      const R = L.right!, U = L.upv!;
      const a = Math.atan2(d[0] * R[0] + d[1] * R[1] + d[2] * R[2], c);
      const bb = Math.atan2(d[0] * U[0] + d[1] * U[1] + d[2] * U[2], c);
      const su = L.su + rough * 0.45, sv = L.sv + rough * 0.45;
      const ax = Math.abs(a) / su, by = Math.abs(bb) / sv;
      const ax2 = ax * ax, by2 = by * by;
      const m = Math.sqrt(Math.sqrt(ax2 * ax2 + by2 * by2));
      const soft = (L.soft ?? 0.15) + rough * 0.9;
      const f = 1 - smoothstep(1 - soft, 1 + soft, m);
      if (f <= 0) continue;
      const e = ((f * (L.su * L.sv)) / (su * sv)) * (L.spec ?? 1);
      r += L.color[0] * e;
      g += L.color[1] * e;
      b += L.color[2] * e;
    }
    return [r, g, b];
  }

  directLight(p: V3, n: V3): V3 {
    let r = 0, g = 0, b = 0;
    for (const L of this.lights) {
      const k = L.diffuse ?? 0;
      if (k <= 0) continue;
      const ndl = dot(n, L.dir);
      if (ndl <= 0) continue;
      const so = this.shadowOffset;
      const sh = L.shadow ? this.softShadow([p[0] + n[0] * so, p[1] + n[1] * so, p[2] + n[2] * so], L.dir, L.shadowK ?? 10) : 1;
      let f = ndl * sh * k;
      if (L.pool) {
        const dx = p[0] - L.pool.c[0], dz = p[2] - L.pool.c[2];
        const fl = L.pool.floor ?? 0;
        f *= fl + (1 - fl) * Math.exp(-(dx * dx + dz * dz) / (L.pool.r * L.pool.r));
      }
      r += L.color[0] * f;
      g += L.color[1] * f;
      b += L.color[2] * f;
    }
    return [r, g, b];
  }

  insideMarch(i: number, p: V3, d: V3): number {
    let t = 0, tPrev = 0;
    const f = (u: number) => -this.objDist(i, p[0] + d[0] * u, p[1] + d[1] * u, p[2] + d[2] * u);
    for (let s = 0; s < 160; s++) {
      const h = f(t);
      if (h < 0) {
        // overshot the far surface (approximate SDFs): bisect back to the crossing
        let a = tPrev, b = t;
        for (let k = 0; k < 24; k++) {
          const m = (a + b) / 2;
          if (f(m) > 0) a = m;
          else b = m;
        }
        return (a + b) / 2;
      }
      if (h < 0.0003) return t;
      tPrev = t;
      t += Math.max(h * 0.8, 0.0004);
      if (t > 20) break;
    }
    return t;
  }

  radiance(o: V3, d: V3, depth: number, w: number, primary: boolean, missIsBg: boolean, rough: number): V3 {
    const t = this.trace(o, d, 0, this.maxDist);
    if (t < 0) {
      this.lastT = 1e9;
      if (missIsBg) {
        if (this.alphaMode) {
          this.bgW += w;
          return [0, 0, 0];
        }
        return this.background(d);
      }
      return this.env(d, rough);
    }
    const i = this.hitIdx;
    const ob = this.objs[i]!;
    const m = ob.mat;
    const p: V3 = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    let n = this.normal(p);
    if (m.bump) n = m.bump(p, n, ob);
    if (primary) {
      this.primaryT = t;
      this.primaryIdx = i;
    }
    const ndv = clamp(-dot(n, d), 0, 1);
    const fres = Math.pow(1 - ndv, 5);
    const tex = m.tex ? m.tex(p, n, ob) : 1;
    const eps = 0.002;
    const po: V3 = [p[0] + n[0] * eps, p[1] + n[1] * eps, p[2] + n[2] * eps];
    let col: V3 = [0, 0, 0];

    if (m.kind === 'emissive') {
      const e = m.emitFn ? m.emitFn(p, ob) : (m.emissive ?? [1, 1, 1]);
      col = [e[0] * tex, e[1] * tex, e[2] * tex];
    } else if (m.kind === 'metal') {
      const a = m.albedo;
      const F: V3 = [a[0] + (1 - a[0]) * fres, a[1] + (1 - a[1]) * fres, a[2] + (1 - a[2]) * fres];
      const r = reflect(d, n);
      const spec = m.trace !== false && depth < 2 ? this.radiance(po, r, depth + 1, w * F[1], false, false, m.rough) : this.env(r, m.rough);
      const dk = m.diffuseK ?? 0.03;
      const dl = dk > 0 ? this.directLight(p, n) : ([0, 0, 0] as V3);
      for (let c = 0; c < 3; c++) col[c] = F[c]! * spec[c]! * tex + a[c]! * dl[c]! * dk * tex;
      if (m.rim) {
        const rp = Math.pow(1 - ndv, m.rimPow ?? 3);
        for (let c = 0; c < 3; c++) col[c] = col[c]! + m.rim[c]! * rp;
      }
    } else if (m.kind === 'diffuse' || m.kind === 'floor') {
      const dl = this.directLight(p, n);
      const ao = this.ao(p, n);
      const sk = this.sky(n);
      const amb = this.ambient * ao;
      const r = reflect(d, n);
      const F = m.kind === 'floor' ? (m.refl ?? 0.5) * (0.12 + 0.88 * Math.pow(1 - ndv, 3)) : (m.spec ?? 1) * (0.04 + 0.96 * fres);
      const a = m.albedo;
      for (let c = 0; c < 3; c++) col[c] = a[c]! * tex * (dl[c]! * ao + sk[c]! * amb) * (1 - F);
      let spec: V3;
      if (m.kind === 'floor' || m.trace) {
        spec = depth < 2 ? this.radiance(po, r, depth + 1, w * F, false, false, m.rough) : this.env(r, m.rough);
        const fade = m.reflFade ? Math.exp(-this.lastT * m.reflFade) : 1;
        const rt = m.reflTex ? m.reflTex(p) : 1;
        spec = [spec[0] * F * fade * rt * ao, spec[1] * F * fade * rt * ao, spec[2] * F * fade * rt * ao];
      } else {
        const e = this.env(r, m.rough);
        spec = [e[0] * F * ao, e[1] * F * ao, e[2] * F * ao];
      }
      if (m.kind === 'floor' && primary) this.reflAcc = spec;
      else for (let c = 0; c < 3; c++) col[c] = col[c]! + spec[c]!;
      if (m.emitFn) {
        const e = m.emitFn(p, ob);
        for (let c = 0; c < 3; c++) col[c] = col[c]! + e[c]!;
      }
      if (m.rim) {
        const rp = Math.pow(1 - ndv, m.rimPow ?? 3);
        for (let c = 0; c < 3; c++) col[c] = col[c]! + m.rim[c]! * rp;
      }
    } else if (m.kind === 'glass') {
      const ior = m.ior ?? 1.5;
      const f0 = ((ior - 1) / (ior + 1)) ** 2;
      const F = f0 + (1 - f0) * fres;
      const r = reflect(d, n);
      const spec = depth === 0 && m.trace ? this.radiance(po, r, depth + 1, w * F, false, false, m.rough) : this.env(r, m.rough);
      let trans: V3 = [0, 0, 0];
      let ab: V3 = [1, 1, 1];
      if (depth < this.maxDepth) {
        const din = refract(d, n, 1 / ior) ?? d;
        // the march stops slightly outside the surface; push robustly inside before the interior march
        const push = Math.max(this.objDist(i, p[0], p[1], p[2]), 0) + 0.0015;
        const pin: V3 = [p[0] - n[0] * push, p[1] - n[1] * push, p[2] - n[2] * push];
        const tin = this.insideMarch(i, pin, din);
        const pe: V3 = [pin[0] + din[0] * tin, pin[1] + din[1] * tin, pin[2] + din[2] * tin];
        const ne = this.objNormal(i, pe);
        const dout = refract(din, [-ne[0], -ne[1], -ne[2]], ior) ?? din;
        const k = m.absorb ?? [0, 0, 0];
        ab = [Math.exp(-k[0] * tin), Math.exp(-k[1] * tin), Math.exp(-k[2] * tin)];
        const pout: V3 = [pe[0] + ne[0] * eps * 1.5, pe[1] + ne[1] * eps * 1.5, pe[2] + ne[2] * eps * 1.5];
        trans = this.radiance(pout, dout, depth + 1, w * (1 - F) * ((ab[0] + ab[1] + ab[2]) / 3), false, missIsBg, 0);
        if (primary) {
          this.primaryT = t;
          this.primaryIdx = i;
        }
      }
      const sc = m.scatter ?? [0, 0, 0];
      for (let c = 0; c < 3; c++) col[c] = spec[c]! * F * tex + trans[c]! * ab[c]! * (1 - F) + sc[c]! * (1 - ab[c]!) * (1 - F);
      if (m.rim) {
        const rp = Math.pow(1 - ndv, m.rimPow ?? 3);
        for (let c = 0; c < 3; c++) col[c] = col[c]! + m.rim[c]! * rp;
      }
    }

    if (this.fog && m.kind !== 'emissive') {
      const f = Math.exp(-t * this.fog.density);
      const fc = this.fog.useBackground ? this.background(d) : this.fog.color;
      col = [col[0] * f + fc[0] * (1 - f), col[1] * f + fc[1] * (1 - f), col[2] * f + fc[2] * (1 - f)];
      if (primary && m.kind === 'floor') this.reflAcc = [this.reflAcc[0] * f, this.reflAcc[1] * f, this.reflAcc[2] * f];
    } else if (this.fog) {
      const f = Math.exp(-t * this.fog.density * 0.5);
      col = [col[0] * f, col[1] * f, col[2] * f];
    }
    this.lastT = t;
    return col;
  }

  sample(px: number, py: number, out: Float64Array): void {
    this.reflAcc = [0, 0, 0];
    this.bgW = 0;
    this.primaryT = 1e9;
    this.primaryIdx = -1;
    this.ignore = 0;
    const d = this.rayDir(px, py);
    const c = this.radiance(this.cp, d, 0, 1, true, true, 0);
    out[0] = c[0];
    out[1] = c[1];
    out[2] = c[2];
    out[3] = this.reflAcc[0];
    out[4] = this.reflAcc[1];
    out[5] = this.reflAcc[2];
    out[6] = this.primaryT;
    out[7] = this.alphaMode ? clamp(1 - this.bgW) : 1;
    out[8] = this.primaryIdx;
  }
}
