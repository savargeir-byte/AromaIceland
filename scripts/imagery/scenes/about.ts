/** tile-about: Icelandic basalt-column geometry in steel and midnight blue, still water, a faint aurora-like glow. */
import { type V3, clamp, fbm2, hash2, noise2, norm, sdHex2, smoothstep } from '../lib/math';
import { type Camera, Scene, obj } from '../lib/raymarch';
import { haze, layers, linMask } from './common';
import type { SceneDef } from './types';

const S = 0.3; // hex circumradius
const RIN = S * 0.8660254;
const SQ3 = Math.sqrt(3);
const WATER = 0.06;

/** nearest hex-cell centre (flat-top lattice as union of two rectangular lattices) */
function cell(x: number, z: number): [number, number, number, number] {
  const ax = 3 * S, az = SQ3 * S;
  const c1x = Math.round(x / ax) * ax, c1z = Math.round(z / az) * az;
  const c2x = Math.round((x - 1.5 * S) / ax) * ax + 1.5 * S, c2z = Math.round((z - (SQ3 / 2) * S) / az) * az + (SQ3 / 2) * S;
  const d1 = (x - c1x) ** 2 + (z - c1z) ** 2, d2 = (x - c2x) ** 2 + (z - c2z) ** 2;
  return d1 < d2 ? [c1x, c1z, Math.round(c1x / (1.5 * S)), Math.round(c1z / (0.5 * az))] : [c2x, c2z, Math.round(c2x / (1.5 * S)), Math.round(c2z / (0.5 * az))];
}

/** signed distance inland from a diagonal shoreline (water is lower-left / in front) */
const inland = (cx: number, cz: number) => cx * 0.8 - cz * 0.6 - 0.45 + 0.35 * (fbm2(cx * 0.5, cz * 0.5, 2, 5) - 0.5);
function heightAt(cx: number, cz: number, i: number, j: number): number {
  const q = inland(cx, cz);
  if (q < 0) return -1;
  const steps = Math.floor(fbm2(cx * 0.55, cz * 0.55, 3, 2) * 6) / 6;
  const jitter = (hash2(i, j, 9) - 0.5) * 0.22;
  let hgt = 0.1 + Math.min(q, 1.4) * 0.28 + smoothstep(1.3, 2.6, q) * (1.7 + steps * 1.6) + smoothstep(3.2, 5, q) * 0.9 + jitter * (0.5 + smoothstep(1.3, 2.6, q));
  if (hash2(i, j, 17) < 0.1) hgt *= 0.8; // occasional broken column
  return Math.max(0.1, hgt);
}

const REG = { x0: -2.2, x1: 6.5, z0: -7, z1: 1.2 };
const NB: [number, number][] = [[0, 0]];
for (let k = 0; k < 6; k++) {
  const a = Math.PI / 6 + (k * Math.PI) / 3;
  NB.push([Math.cos(a) * 2 * RIN, Math.sin(a) * 2 * RIN]);
}
function column(x: number, y: number, z: number, cx: number, cz: number): number {
  const [, , i, j] = cell(cx, cz);
  if (cx < REG.x0 || cx > REG.x1 || cz < REG.z0 || cz > REG.z1) return 1e9;
  const lx = x - cx, lz = z - cz;
  const H = heightAt(cx, cz, i, j);
  if (H < 0) return 1e9;
  const tx = (hash2(i, j, 3) - 0.5) * 0.06, tz = (hash2(i, j, 4) - 0.5) * 0.06;
  const top = H + tx * lx + tz * lz;
  const d2 = sdHex2(lx, lz, RIN - 0.014) + 0.008;
  const dy = Math.max(y - top, -1 - y);
  return Math.min(Math.max(d2, dy), 0) + Math.hypot(Math.max(d2, 0), Math.max(dy, 0)) - 0.008;
}
function columns(x: number, y: number, z: number): number {
  const ox = Math.max(REG.x0 - 0.4 - x, 0, x - REG.x1 - 0.4), oz = Math.max(REG.z0 - 0.4 - z, 0, z - REG.z1 - 0.4);
  if (ox > 0 || oz > 0) return Math.hypot(ox, oz) + 0.05;
  const [cx, cz] = cell(x, z);
  let d = 1e9;
  for (const [ox2, oz2] of NB) d = Math.min(d, column(x, y, z, cx + ox2, cz + oz2));
  // columns further than one ring away are at least one edge length (S) away
  return Math.min(d, RIN) * 0.95;
}

/** night sky with a restrained, cool aurora curtain */
function sky(d: V3): V3 {
  const y = d[1];
  const az = Math.atan2(d[0], -d[2]);
  const base: V3 = [0.0014 + 0.003 * (1 - clamp(y * 3)), 0.0022 + 0.005 * (1 - clamp(y * 3)), 0.0045 + 0.011 * (1 - clamp(y * 3))];
  if (y < -0.05) return base;
  const e0 = 0.1 + 0.05 * Math.sin(az * 2.1 + 0.6) + 0.05 * (fbm2(az * 1.6, 0.3, 3, 31) - 0.5);
  const below = y < e0 ? Math.exp(-(((y - e0) / 0.035) ** 2)) : Math.exp(-(y - e0) / 0.22);
  const rays = 0.55 + 0.45 * fbm2(az * 22, y * 1.5, 3, 33);
  const reach = smoothstep(-1.3, -0.2, az) * (1 - smoothstep(0.9, 1.6, az));
  const k = below * rays * reach * 0.15;
  const t = clamp((y - e0) / 0.3);
  return [base[0] + k * (0.06 + 0.22 * t), base[1] + k * (0.55 - 0.3 * t), base[2] + k * (0.75 + 0.1 * t)];
}

const cams: Record<string, Camera> = {
  main: { pos: [-2.4, 1.55, 3.7], target: [1.4, 1.0, -1.6], fov: 44, shiftX: -0.26, shiftY: -0.06 },
  mobile: { pos: [-2.1, 1.6, 4.0], target: [1.5, 1.25, -1.6], fov: 52, shiftX: 0.02, shiftY: -0.12 },
};

export const about: SceneDef = {
  build: (v, w, h) =>
    new Scene({
      width: w,
      height: h,
      camera: cams[v] ?? cams.main!,
      sky,
      fog: { color: [0, 0, 0], density: 0.045, useBackground: true },
      ambient: 0.35,
      maxSteps: 320,
      aoScale: 0.8,
      shadowStart: 0.05,
      shadowOffset: 0.02,
      sdfCap: RIN * 0.9,
      lights: [
        { dir: [-0.85, 0.5, 0.3], su: 0.05, sv: 0.05, color: [0.8, 1.05, 1.5], diffuse: 0.26, shadow: true, shadowK: 160 },
        { dir: [-0.1, 0.25, -1], su: 0.9, sv: 0.15, color: [0.05, 0.22, 0.3], diffuse: 0.25, soft: 0.6 },
        { dir: [0.6, 0.6, 0.6], su: 0.4, sv: 0.3, color: [0.08, 0.1, 0.16], diffuse: 0.1, soft: 0.5 },
        { dir: [-0.9, 0.25, 0.3], su: 0.05, sv: 0.5, color: [0.4, 0.6, 1.1], diffuse: 0.04, soft: 0.3 },
        { dir: [0.1, 1, -0.35], su: 0.6, sv: 0.4, color: [0.3, 0.45, 0.7], diffuse: 0.5, soft: 0.5 },
      ],
      objs: [
        obj((x, y) => y, [0, WATER, 0], {
          kind: 'floor',
          albedo: [0.006, 0.008, 0.012],
          rough: 0.15,
          refl: 0.8,
          reflFade: 0.05,
          bump: (p, n) => {
            const e = 0.02;
            const f = (a: number, b: number) => noise2(a * 2.2, b * 7, 5) * 0.6 + noise2(a * 6, b * 16, 6) * 0.4;
            const hx = f(p[0] + e, p[2]) - f(p[0] - e, p[2]);
            const hz = f(p[0], p[2] + e) - f(p[0], p[2] - e);
            return norm([n[0] - hx * 0.35, n[1], n[2] - hz * 0.35]);
          },
        }),
        obj(columns, [0, 0, 0], {
          kind: 'metal',
          albedo: [0.16, 0.2, 0.28],
          rough: 0.32,
          trace: false,
          diffuseK: 0.5,
          tex: (p) => {
            const [, , i, j] = cell(p[0], p[2]);
            const tone = 0.62 + 0.55 * hash2(i, j, 21);
            const streak = 0.93 + 0.14 * noise2(p[1] * 1.5, (p[0] + p[2]) * 40, 7);
            return tone * streak;
          },
          rim: [0.01, 0.04, 0.07],
        }),
      ],
    }),
  post: (v) => ({
    exposure: 1.0,
    reflBlur: 2.5,
    contrast: 1.06,
    bloom: { threshold: 0.5, strength: 0.35 },
    dof: { focus: v === 'mobile' ? 5.0 : 4.8, range: 7, maxBlur: 3.5, nearRange: 3 },
    vignette: 0.5,
    grain: 2,
    overlays: (W, H) => [
      {
        mode: 'add',
        strength: 0.35,
        svg: layers(W, H, [haze('h1', W, H, { seed: 19, freqX: 0.9, freqY: 3.5, color: '#2f6f8f', opacity: 0.12, mask: linMask('h1', W, H, 0, 0.8, 0, 0.3, [[0, 0], [0.7, 0.8], [1, 0.2]]) })]),
      },
    ],
  }),
};
