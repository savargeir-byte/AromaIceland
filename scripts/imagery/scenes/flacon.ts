/** fg-glass-flacon: a generic, unlabelled glass flacon with a brushed-steel cap, transparent background. */
import { type V3, sdRoundBox, smin } from '../lib/math';
import { Scene, obj } from '../lib/raymarch';
import { brushedSteel, darkSky } from './common';
import type { SceneDef } from './types';

const BX = 0.5, BY = 0.6, BZ = 0.27;
const TH = 0.035;
const sdCyl = (x: number, y: number, z: number, r: number, h: number, rr: number) => {
  const dx = Math.hypot(x, z) - r + rr, dy = Math.abs(y) - h + rr;
  return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - rr;
};
const outer = (x: number, y: number, z: number) => {
  const body = sdRoundBox(x, y - BY, z, BX, BY, BZ, 0.13);
  const neck = sdCyl(x, y - 1.3, z, 0.1, 0.12, 0.02);
  return smin(body, neck, 0.06);
};
const cavity = (x: number, y: number, z: number) => {
  const c = Math.max(sdRoundBox(x, y - BY, z, BX - TH, BY - TH, BZ - TH, 0.1), 0.16 - y);
  return Math.min(c, sdCyl(x, y - 1.3, z, 0.062, 0.2, 0.01));
};
const flacon = (x: number, y: number, z: number) => Math.max(outer(x, y, z), -cavity(x, y, z));
const LIQ = 0.88;
const liquid = (x: number, y: number, z: number) => Math.max(cavity(x, y, z) + 0.005, y - LIQ);
const cap = (x: number, y: number, z: number) => sdCyl(x, y - 1.56, z, 0.17, 0.2, 0.03);

const sky = darkSky({ zenith: [0.01, 0.013, 0.02], horizon: [0.03, 0.04, 0.06], ground: [0.004, 0.005, 0.008] });

export const flaconScene: SceneDef = {
  build: (_v, w, h) =>
    new Scene({
      width: w,
      height: h,
      alphaMode: true,
      camera: { pos: [1.9, 1.5, 6.2], target: [0, 0.88, 0], fov: 20 },
      sky,
      ambient: 0.5,
      lights: [
        { dir: [-0.55, 0.2, -1], su: 0.1, sv: 0.8, color: [1.4, 2.1, 3.8], soft: 0.25, diffuse: 0.1 },
        { dir: [0.75, 0.25, -0.8], su: 0.1, sv: 0.8, color: [2.6, 2.9, 3.4], soft: 0.25, diffuse: 0.1 },
        { dir: [0.1, 1, 0.3], su: 0.3, sv: 0.2, color: [1.4, 1.5, 1.6], diffuse: 0.5, soft: 0.2 },
        { dir: [-0.9, 0.3, 0.6], su: 0.06, sv: 0.6, color: [0.9, 1.1, 1.5], soft: 0.25, diffuse: 0.1 },
      ],
      objs: [
        obj(flacon, [0, 0, 0], { kind: 'glass', albedo: [1, 1, 1], rough: 0.01, ior: 1.5, absorb: [0.5, 0.32, 0.15], scatter: [0.02, 0.04, 0.09], trace: true }, { bound: 1.5 }),
        obj(liquid, [0, 0, 0], { kind: 'glass', albedo: [1, 1, 1], rough: 0.01, ior: 1.34, absorb: [2.4, 1.2, 0.35], scatter: [0.02, 0.07, 0.24] as V3, trace: true }, { bound: 1.2 }),
        obj(cap, [0, 0, 0], { ...brushedSteel('y', 0.14, 120), rim: [0.04, 0.08, 0.18] }, { bound: 1.9 }),
      ],
    }),
  post: () => ({ exposure: 1.1, bloom: { threshold: 0.8, strength: 0.15, radius: 0.6 }, grain: 1.0 }),
};
