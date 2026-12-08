/** tile-toys: sculptural brushed-steel + smoked-glass forms on a dark mirror floor, cool blue rim light. */
import { deg, rot, sdCapsuleX, sdEllipsoid, sdSphere } from '../lib/math';
import { type Camera, Scene, obj } from '../lib/raymarch';
import { beam, brushedSteel, darkSky, floorMat, haze, layers, linMask, polishedSteel, smokedGlass } from './common';
import type { SceneDef } from './types';

const sky = darkSky({
  zenith: [0.0015, 0.002, 0.0035],
  horizon: [0.0035, 0.005, 0.009],
  ground: [0.0035, 0.005, 0.009],
  lobes: [
    { dir: [0.5, 0.05, -1], color: [0.0015, 0.004, 0.012], width: 0.6 },
    { dir: [0.55, 0.12, -1], color: [0.003, 0.007, 0.016], width: 0.25 },
  ],
});

const cams: Record<string, Camera> = {
  main: { pos: [-1.2, 1.55, 6.2], target: [0.95, 0.6, 0], fov: 28, shiftX: -0.25, shiftY: -0.08 },
  mobile: { pos: [-0.3, 2.3, 8.6], target: [1.2, 0.6, 0], fov: 31, shiftX: -0.04, shiftY: -0.38 },
};

export const toys: SceneDef = {
  build: (v, w, h) =>
    new Scene({
      width: w,
      height: h,
      camera: cams[v] ?? cams.main!,
      sky,
      fog: { color: [0, 0, 0], density: 0.03, useBackground: true },
      ambient: 0.35,
      lights: [
        { dir: [0.2, 1, 0.35], su: 0.3, sv: 0.2, color: [2.2, 2.3, 2.45], diffuse: 0.4, shadow: true, shadowK: 7, soft: 0.1, pool: { c: [1.1, 0, 0.1], r: 1.9, floor: 0.04 } },
        { dir: [-1, 0.28, -0.7], su: 0.05, sv: 0.6, color: [0.9, 1.3, 2.6], diffuse: 0.03, soft: 0.2 },
        { dir: [1, 0.32, -0.5], su: 0.07, sv: 0.5, color: [1.4, 1.6, 2.0], diffuse: 0.02, soft: 0.25 },
        { dir: [0.75, 0.55, 0.75], up: [0.3, 1, 0], su: 0.045, sv: 0.5, color: [1.6, 1.7, 1.9], soft: 0.3 },
        { dir: [0.15, 0.2, -1], su: 0.8, sv: 0.12, color: [0.025, 0.055, 0.14], soft: 0.5 },
        { dir: [-0.5, 0.4, 1], su: 0.75, sv: 0.32, color: [0.42, 0.46, 0.53], diffuse: 0.0, soft: 0.45 },
        { dir: [-0.9, 0.75, 0.35], su: 0.55, sv: 0.32, color: [0.45, 0.5, 0.58], diffuse: 0.0, soft: 0.6 },
      ],
      objs: [
        obj((x, y) => y, [0, 0, 0], floorMat({ refl: 0.5, reflFade: 0.1, albedo: [0.03, 0.034, 0.042] })),
        // large brushed-steel pebble
        obj((x, y, z) => sdEllipsoid(x, y, z, 1.05, 0.4, 0.78), [0.95, 0.4, 0], { ...brushedSteel('x', 0.17, 70), rim: [0.015, 0.035, 0.1], rimPow: 4 }, { R: rot(0, deg(22), 0), bound: 1.1 }),
        // smoked-glass lens resting on it
        obj((x, y, z) => sdEllipsoid(x, y, z, 0.6, 0.27, 0.45), [1.08, 1.0, 0.04], smokedGlass(), { R: rot(0, deg(-24), deg(4)), bound: 0.62 }),
        // polished capsule lying behind, right
        obj((x, y, z) => sdCapsuleX(x, y, z, 0.62, 0.23), [2.5, 0.23, -0.3], polishedSteel(0.05), { R: rot(0, deg(-78), 0), bound: 0.9 }),
        // small steel sphere in front
        obj((x, y, z) => sdSphere(x, y, z, 0.17), [1.95, 0.17, 0.95], polishedSteel(0.03), { bound: 0.2 }),
        // smoked-glass pebble, back
        obj((x, y, z) => sdEllipsoid(x, y, z, 0.42, 0.22, 0.36), [-0.15, 0.22, -1.5], smokedGlass(), { R: rot(0, deg(40), 0), bound: 0.45 }),
      ],
    }),
  post: (v) => ({
    exposure: 1.0,
    reflBlur: 2.5,
    bloom: { threshold: 0.7, strength: 0.3 },
    dof: { focus: v === 'mobile' ? 6.9 : 6.1, range: 7, maxBlur: 5, nearRange: 3 },
    vignette: 0.5,
    grain: 2,
    overlays: (W, H) => [
      {
        mode: 'add',
        strength: 0.55,
        svg: layers(W, H, [
          beam('b1', W, H, { x: 0.95, y: -0.1, angle: 118, spread: 9, length: 1.1, color: '#5d8fd6', opacity: 0.16, blur: 0.03, startWidth: 0.02 }),
          haze('h1', W, H, { seed: 11, freqX: 1.6, freqY: 3.2, color: '#3a5f95', opacity: 0.12, mask: linMask('h1', W, H, 0, 0, 1, 0.3, [[0, 0], [0.55, 0.6], [1, 1]]) }),
        ]),
      },
    ],
  }),
};
