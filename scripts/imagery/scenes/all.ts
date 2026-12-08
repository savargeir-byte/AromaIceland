/** tile-all: stacked steel blocks and plinths in a dark gallery with a luminous grid wall. */
import { type V3, deg, fbm2, rot, sdRoundBox } from '../lib/math';
import { Scene, obj } from '../lib/raymarch';
import { brushedSteel, darkSky, floorMat, haze, layers, linMask } from './common';
import type { SceneDef } from './types';

const sky = darkSky({ zenith: [0.001, 0.0014, 0.0025], horizon: [0.0025, 0.0035, 0.007] });

const WALL_Z = -2.7;
const CELL = 0.55;
function gridEmit(p: V3): V3 {
  const gx = Math.abs(((p[0] / CELL) % 1 + 1.5) % 1 - 0.5) * CELL;
  const gy = Math.abs(((p[1] / CELL) % 1 + 1.5) % 1 - 0.5) * CELL;
  const w = 0.0055;
  const line = Math.max(Math.exp(-((gx / w) ** 2)), Math.exp(-((gy / w) ** 2)));
  const glow = Math.max(Math.exp(-gx / 0.05), Math.exp(-gy / 0.05)) * 0.08;
  const node = Math.exp(-((gx * gx + gy * gy) / (0.018 * 0.018))) * 1.2;
  // brighter toward the upper right, falling off to the left and floor
  const f = 0.75 * Math.exp(-(((p[0] - 2.5) / 1.5) ** 2) - (((p[1] - 2.3) / 1.2) ** 2)) * (0.92 + 0.16 * fbm2(p[0] * 0.8, p[1] * 0.8, 2, 4));
  const k = (line + glow + node) * f;
  return [0.3 * k, 0.45 * k, 0.85 * k];
}

const steelY = { ...brushedSteel('y', 0.16, 80), rim: [0.02, 0.05, 0.13] as V3 };
const steelX = { ...brushedSteel('x', 0.14, 80), rim: [0.02, 0.05, 0.13] as V3 };
const darkBlock = { kind: 'diffuse' as const, albedo: [0.018, 0.028, 0.05] as V3, rough: 0.35, spec: 0.8 };

export const all: SceneDef = {
  build: (_v, w, h) =>
    new Scene({
      width: w,
      height: h,
      camera: { pos: [-1.9, 1.5, 5.2], target: [1.05, 0.75, -0.45], fov: 37, shiftX: -0.3, shiftY: -0.12 },
      sky,
      fog: { color: [0, 0, 0], density: 0.02, useBackground: true },
      ambient: 0.4,
      lights: [
        { dir: [0.1, 1, 0.3], su: 0.4, sv: 0.25, color: [1.5, 1.6, 1.75], diffuse: 0.55, shadow: true, shadowK: 6, pool: { c: [1.1, 0, -0.3], r: 2.2, floor: 0.06 } },
        { dir: [0.3, 0.25, -1], su: 0.9, sv: 0.5, color: [0.08, 0.13, 0.26], diffuse: 0.1, soft: 0.5 },
        { dir: [-1, 0.3, -0.4], su: 0.05, sv: 0.6, color: [0.8, 1.2, 2.4], diffuse: 0.05, soft: 0.2 },
        { dir: [1, 0.4, 0.2], su: 0.06, sv: 0.5, color: [1.2, 1.35, 1.7], diffuse: 0.03, soft: 0.2 },
        { dir: [-0.5, 0.4, 1], su: 0.5, sv: 0.3, color: [0.1, 0.12, 0.16], diffuse: 0.08, soft: 0.5 },
      ],
      objs: [
        obj((x, y) => y, [0, 0, 0], floorMat({ refl: 0.45, reflFade: 0.08, albedo: [0.03, 0.034, 0.042], tex: (p) => 0.85 + 0.3 * fbm2(p[0] * 3, p[2] * 3, 3, 8) })),
        obj((x, y, z) => z, [0, 0, WALL_Z], { kind: 'diffuse', albedo: [0.01, 0.012, 0.016], rough: 0.6, spec: 0.3, emitFn: (p) => gridEmit(p) }),
        // tall plinth + thin slab on top
        obj((x, y, z) => sdRoundBox(x, y, z, 0.28, 0.78, 0.28, 0.012), [0.3, 0.78, -0.75], steelY, { R: rot(0, deg(18), 0), bound: 0.95 }),
        obj((x, y, z) => sdRoundBox(x, y, z, 0.36, 0.028, 0.36, 0.01), [0.3, 1.588, -0.75], steelX, { R: rot(0, deg(42), 0), bound: 0.55 }),
        // low wide block with a rotated cube on it
        obj((x, y, z) => sdRoundBox(x, y, z, 0.58, 0.22, 0.42, 0.012), [1.3, 0.22, 0.2], steelX, { R: rot(0, deg(-14), 0), bound: 0.8 }),
        obj((x, y, z) => sdRoundBox(x, y, z, 0.25, 0.25, 0.25, 0.01), [1.22, 0.69, 0.14], steelY, { R: rot(0, deg(31), 0), bound: 0.45 }),
        // dark midnight block, back right
        obj((x, y, z) => sdRoundBox(x, y, z, 0.26, 0.5, 0.26, 0.012), [2.15, 0.5, -0.85], darkBlock, { R: rot(0, deg(8), 0), bound: 0.65 }),
        // small steel cube front right
        obj((x, y, z) => sdRoundBox(x, y, z, 0.14, 0.14, 0.14, 0.008), [1.98, 0.14, 0.8], steelY, { R: rot(0, deg(-24), 0), bound: 0.26 }),
      ],
    }),
  post: () => ({
    exposure: 1.05,
    reflBlur: 3.5,
    bloom: { threshold: 0.5, strength: 0.4 },
    dof: { focus: 5.6, range: 6, maxBlur: 4, nearRange: 3 },
    vignette: 0.5,
    grain: 2,
    overlays: (W, H) => [
      {
        mode: 'add',
        strength: 0.4,
        svg: layers(W, H, [haze('h1', W, H, { seed: 41, freqX: 1.4, freqY: 2.2, color: '#4069a8', opacity: 0.14, mask: linMask('h1', W, H, 0, 0.7, 0.6, 0.1, [[0, 0], [1, 1]]) })]),
      },
    ],
  }),
};
