/** hero-steel-1: cinematic midnight architecture of brushed-steel planes, volumetric beams and haze. */
import { type V3, deg, rot, sdRoundBox } from '../lib/math';
import { type Camera, type Obj, Scene, obj } from '../lib/raymarch';
import { beam, brushedSteel, darkSky, dust, floorMat, haze, layers, linMask } from './common';
import type { SceneDef } from './types';

const sky = darkSky({
  zenith: [0.001, 0.0013, 0.0025],
  horizon: [0.0035, 0.0055, 0.012],
  lobes: [{ dir: [0.75, 0.35, -1], color: [0.004, 0.009, 0.026], width: 0.45 }],
});

const cams: Record<string, Camera> = {
  main: { pos: [-2.6, 1.45, 6.0], target: [2.0, 1.55, -1.6], fov: 40, shiftX: -0.2, shiftY: 0.0 },
  mobile: { pos: [-1.2, 1.3, 6.6], target: [2.2, 2.0, -1.6], fov: 50, shiftX: -0.02, shiftY: -0.2 },
};

function fins(): Obj[] {
  const out: Obj[] = [];
  const steel = { ...brushedSteel('x', 0.14, 60), rim: [0.03, 0.07, 0.18] as V3 };
  const dark = { ...brushedSteel('x', 0.22, 40), albedo: [0.2, 0.25, 0.34] as V3 };
  const n = 6;
  for (let i = 0; i < n; i++) {
    const hgt = 4.2 + ((i * 37) % 7) * 0.25;
    const x = 0.9 + i * 0.95, z = -0.2 - i * 0.85;
    out.push(
      obj((a, b, c) => sdRoundBox(a, b, c, 1.25, hgt / 2, 0.022, 0.01), [x, hgt / 2, z], i % 2 ? dark : steel, {
        R: rot(0, deg(58 + i * 2.5), 0),
        bound: Math.hypot(1.25, hgt / 2) + 0.05,
      }),
    );
  }
  // a low plinth slab in the foreground right
  out.push(obj((a, b, c) => sdRoundBox(a, b, c, 0.9, 0.06, 0.5, 0.012), [2.2, 0.06, 0.9], steel, { R: rot(0, deg(20), 0), bound: 1.1 }));
  return out;
}

export const hero1: SceneDef = {
  build: (v, w, h) =>
    new Scene({
      width: w,
      height: h,
      camera: cams[v] ?? cams.main!,
      sky,
      fog: { color: [0, 0, 0], density: 0.04, useBackground: true },
      ambient: 0.4,
      lights: [
        // cold backlight raking through the fins
        { dir: [0.75, 0.45, -1], su: 0.06, sv: 0.4, color: [1.6, 2.2, 3.6], diffuse: 0.45, shadow: true, shadowK: 12, soft: 0.25 },
        { dir: [0.15, 1, 0.25], su: 0.35, sv: 0.2, color: [1.0, 1.08, 1.2], diffuse: 0.25, shadow: true, shadowK: 6, pool: { c: [2.2, 0, -0.8], r: 3.2, floor: 0.05 } },
        { dir: [-1, 0.3, 0.2], su: 0.05, sv: 0.7, color: [0.6, 0.9, 1.8], diffuse: 0.03, soft: 0.2 },
        { dir: [0.5, 0.25, -0.9], su: 0.35, sv: 0.7, color: [0.25, 0.35, 0.55], diffuse: 0.05, soft: 0.6 },
        { dir: [-0.4, 0.3, 1], su: 0.6, sv: 0.3, color: [0.05, 0.07, 0.1], diffuse: 0.06, soft: 0.5 },
      ],
      objs: [obj((x, y) => y, [0, 0, 0], floorMat({ refl: 0.5, reflFade: 0.07, albedo: [0.025, 0.03, 0.038] })), ...fins()],
    }),
  post: (v) => ({
    exposure: 1.1,
    reflBlur: 3,
    bloom: { threshold: 0.45, strength: 0.45, radius: 1.2 },
    dof: { focus: v === 'mobile' ? 7 : 7.4, range: 7, maxBlur: 4, nearRange: 3 },
    vignette: 0.55,
    grain: 2,
    overlays: (W, H) => {
      const mob = v === 'mobile';
      const bx = mob ? 0.98 : 0.9;
      return [
        {
          mode: 'add',
          strength: 0.75,
          svg: layers(W, H, [
            beam('b1', W, H, { x: bx, y: -0.12, angle: mob ? 112 : 124, spread: 5, length: 1.25, color: '#6f9be0', opacity: 0.2, blur: 0.012, startWidth: 0.01 }),
            beam('b2', W, H, { x: bx + 0.04, y: -0.05, angle: mob ? 118 : 130, spread: 3.5, length: 1.2, color: '#8eb2ea', opacity: 0.16, blur: 0.01, startWidth: 0.005 }),
            beam('b3', W, H, { x: bx - 0.08, y: -0.15, angle: mob ? 106 : 118, spread: 6, length: 1.2, color: '#4f7fcc', opacity: 0.12, blur: 0.02, startWidth: 0.01 }),
            haze('h1', W, H, { seed: 101, freqX: 0.9, freqY: 1.8, color: '#3d64a6', opacity: 0.15, mask: linMask('h1', W, H, 0, 0, 1, 0.2, [[0, 0.25], [0.5, 0.6], [1, 1]]) }),
            dust('d1', W, H, { seed: 13, count: 140, x0: 0.45, x1: 1, y0: 0, y1: 0.8, color: '#c3d4f2', size: 0.0011, opacity: 0.3 }),
          ]),
        },
      ];
    },
  }),
};
