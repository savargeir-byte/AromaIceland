/** tile-lubes: a generic, unlabelled glass flask with a steel stopper, liquid droplets on a dark mirror floor (dark-field lighting). */
import { type V3, sdEllipsoid, sdSphere, smin } from '../lib/math';
import { type Camera, Scene, obj } from '../lib/raymarch';
import { beam, darkSky, floorMat, haze, layers, linMask, polishedSteel } from './common';
import type { SceneDef } from './types';

const sdRect2 = (x: number, y: number, bx: number, by: number, r: number) => {
  const qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
const TH = 0.024;
/** Outer flask silhouette (solid of revolution about local y). */
function outer(r: number, y: number) {
  const body = sdRect2(r, y - 0.62, 0.52, 0.62, 0.17);
  const neck = sdRect2(r, y - 1.56, 0.135, 0.36, 0.03);
  let d = smin(body, neck, 0.26);
  const lip = Math.hypot(r - 0.14, y - 1.9) - 0.038;
  d = smin(d, lip, 0.02);
  return d;
}
function cavity(r: number, y: number) {
  let c = outer(r, y) + TH;
  c = Math.max(c, 0.14 - y); // thick glass base
  const hole = sdRect2(r, y - 1.9, 0.1, 0.3, 0.01);
  return Math.min(c, hole);
}
const flask = (x: number, y: number, z: number) => {
  const r = Math.hypot(x, z);
  return Math.max(outer(r, y), -cavity(r, y));
};
const LIQ = 0.74;
const liquid = (x: number, y: number, z: number) => {
  const r = Math.hypot(x, z);
  return Math.max(cavity(r, y) + 0.004, y - LIQ, -(y - 0.145));
};
const stopper = (x: number, y: number, z: number) => {
  const r = Math.hypot(x, z);
  const plug = sdRect2(r, y - 1.88, 0.094, 0.14, 0.02);
  return smin(sdSphere(x, y - 2.12, z, 0.2), plug, 0.05);
};

const sky = darkSky({
  zenith: [0.0012, 0.0016, 0.003],
  horizon: [0.003, 0.0045, 0.009],
  lobes: [{ dir: [0.1, 0.25, -1], color: [0.0015, 0.004, 0.013], width: 0.5 }],
});

const cams: Record<string, Camera> = {
  main: { pos: [-0.9, 1.35, 6.4], target: [0.25, 1.0, 0], fov: 31, shiftX: -0.3, shiftY: -0.1 },
  mobile: { pos: [-0.9, 1.4, 6.6], target: [0.3, 1.0, 0], fov: 33, shiftX: -0.2, shiftY: -0.18 },
};

const drops: [number, number, number][] = [
  [0.5, 0.85, 0.075],
  [0.74, 0.62, 0.05],
  [0.3, 1.2, 0.04],
  [0.85, 1.05, 0.062],
  [0.1, 1.45, 0.028],
  [0.62, 1.38, 0.034],
  [1.0, 0.75, 0.03],
  [0.22, 0.98, 0.022],
];

export const lubes: SceneDef = {
  build: (v, w, h) => {
    const glass = { kind: 'glass' as const, albedo: [1, 1, 1] as V3, rough: 0.01, ior: 1.5, absorb: [0.35, 0.22, 0.1] as V3, trace: true };
    const liq = { kind: 'glass' as const, albedo: [1, 1, 1] as V3, rough: 0.01, ior: 1.34, absorb: [1.1, 0.6, 0.25] as V3, scatter: [0.002, 0.006, 0.016] as V3, trace: true };
    return new Scene({
      width: w,
      height: h,
      camera: cams[v] ?? cams.main!,
      sky,
      fog: { color: [0, 0, 0], density: 0.03, useBackground: true },
      ambient: 0.3,
      lights: [
        { dir: [-0.5, 0.15, -1], su: 0.1, sv: 0.8, color: [1.6, 2.4, 4.4], diffuse: 0.02, soft: 0.25 },
        { dir: [0.55, 0.2, -1], su: 0.1, sv: 0.8, color: [3.0, 3.3, 3.9], diffuse: 0.02, soft: 0.25 },
        { dir: [0.05, 1, 0.2], su: 0.22, sv: 0.22, color: [1.4, 1.5, 1.65], diffuse: 0.5, shadow: true, shadowK: 8, pool: { c: [0.5, 0, 0.3], r: 1.5, floor: 0.03 } },
        { dir: [0.05, 0.12, -1], su: 0.3, sv: 0.55, color: [0.02, 0.05, 0.13], soft: 0.6 },
        { dir: [-0.5, 0.5, 1], su: 0.2, sv: 0.6, color: [0.25, 0.3, 0.38], soft: 0.4 },
      ],
      objs: [
        obj((x, y) => y, [0, 0, 0], floorMat({ refl: 0.55, reflFade: 0.12, albedo: [0.03, 0.034, 0.042] })),
        obj(flask, [0, 0.0015, 0], glass, { bound: 1.25 }),
        obj(liquid, [0, 0.0015, 0], liq, { bound: 1.0 }),
        obj(stopper, [0, 0.0015, 0], polishedSteel(0.04), { bound: 2.4 }),
        ...drops.map(([x, z, r]) =>
          obj((a, b, c) => sdEllipsoid(a, b, c, r * 1.5, r * 0.8, r * 1.35), [x, 0, z], { ...liq, absorb: [0.4, 0.2, 0.08] as V3 }, { bound: r * 1.6 }),
        ),
        obj((a, b, c) => sdEllipsoid(a, b, c, 0.34, 0.01, 0.16), [0.62, 0, 0.95], { ...liq, absorb: [0.4, 0.2, 0.08] as V3 }, { bound: 0.36 }),
      ],
    });
  },
  post: (v) => ({
    exposure: 1.05,
    reflBlur: 2,
    bloom: { threshold: 0.6, strength: 0.35 },
    dof: { focus: v === 'mobile' ? 6.6 : 6.4, range: 6, maxBlur: 5, nearRange: 2.5 },
    vignette: 0.5,
    grain: 2,
    overlays: (W, H) => [
      {
        mode: 'add',
        strength: 0.5,
        svg: layers(W, H, [
          beam('b1', W, H, { x: 0.82, y: -0.05, angle: 95, spread: 8, length: 1.0, color: '#6c95d0', opacity: 0.12, blur: 0.03, startWidth: 0.03 }),
          haze('h1', W, H, { seed: 23, freqX: 2.2, freqY: 1.4, color: '#3a5f95', opacity: 0.1, mask: linMask('h1', W, H, 0, 0, 0.8, 0.5, [[0, 0.2], [0.6, 0.6], [1, 1]]) }),
        ]),
      },
    ],
  }),
};
