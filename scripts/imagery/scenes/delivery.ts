/** tile-delivery: a plain, unbranded dark parcel with a steel band on wet night asphalt under a cool street light. */
import { type V3, deg, fbm2, noise2, noise3, norm, rot, sdRoundBox, sdSphere, smoothstep } from '../lib/math';
import { type Camera, type Obj, Scene, obj, toLocal } from '../lib/raymarch';
import { beam, bokeh, brushed, darkSky, dust, haze, layers, linMask, polishedSteel } from './common';
import type { SceneDef } from './types';

const BX = 0.62, BY = 0.4, BZ = 0.46;
/** distant street lamps far behind (x, y, z, radius, intensity): out of focus, mirrored in puddles */
const LAMPS: [number, number, number, number, number][] = [
  [3.5, 1.3, -16, 0.16, 0.8],
  [7.5, 1.5, -22, 0.2, 0.6],
  [-1.5, 1.1, -19, 0.15, 0.4],
  [11, 1.9, -26, 0.24, 0.55],
  [1.6, 0.9, -28, 0.18, 0.35],
  [-5, 1.4, -24, 0.18, 0.3],
];
const sky = darkSky({
  zenith: [0.0012, 0.0016, 0.003],
  horizon: [0.004, 0.0065, 0.014],
  lobes: [{ dir: [0.8, 0.35, -0.6], color: [0.006, 0.014, 0.04], width: 0.5 }],
});

const cams: Record<string, Camera> = {
  main: { pos: [-2.2, 1.75, 5.6], target: [0.45, 0.38, 0], fov: 24, shiftX: -0.34, shiftY: 0.02 },
  mobile: { pos: [-1.4, 1.95, 6.0], target: [0.4, 0.42, 0], fov: 31, shiftX: -0.12, shiftY: -0.3 },
};

/** Fine paper-board texture + top seam for the carton. */
function cartonTex(p: V3, _n: V3, o: Obj) {
  const l = toLocal(o, p);
  let t = 0.9 + 0.2 * noise3(l[0] * 60, l[1] * 60, l[2] * 60, 5);
  t *= 0.93 + 0.14 * fbm2(l[0] * 4 + l[1] * 3, l[2] * 4, 3, 6);
  if (l[1] > BY - 0.01 && Math.abs(l[2]) < 0.006) t *= 0.35; // flap seam
  if (l[1] > BY - 0.01 && Math.abs(Math.abs(l[0]) - (BX - 0.08)) < 0.004) t *= 0.6;
  return t;
}

/** Wet asphalt: grain, puddle mask and micro-bump. */
const puddle = (p: V3) => smoothstep(0.44, 0.53, fbm2(p[0] * 0.8 + 3, p[2] * 1.1, 4, 12));
function asphaltBump(p: V3, n: V3): V3 {
  const pd = puddle(p);
  const k = 0.06 * (1 - pd) + 0.004;
  const e = 0.01;
  const hx = noise2((p[0] + e) * 40, p[2] * 40, 3) - noise2((p[0] - e) * 40, p[2] * 40, 3);
  const hz = noise2(p[0] * 40, (p[2] + e) * 40, 3) - noise2(p[0] * 40, (p[2] - e) * 40, 3);
  return norm([n[0] - hx * k * 4, n[1], n[2] - hz * k * 4]);
}

export const delivery: SceneDef = {
  build: (v, w, h) => {
    const R = rot(0, deg(20), 0);
    const carton = (x: number, y: number, z: number) => sdRoundBox(x, y, z, BX, BY, BZ, 0.022);
    const band = (x: number, y: number, z: number) => Math.max(sdRoundBox(x, y, z, BX + 0.006, BY + 0.006, BZ + 0.006, 0.026), Math.abs(x - 0.24) - 0.034);
    return new Scene({
      width: w,
      height: h,
      camera: cams[v] ?? cams.main!,
      sky,
      fog: { color: [0, 0, 0], density: 0.05, useBackground: true },
      ambient: 0.5,
      lights: [
        // street light: high, to the right, slightly in front: lights the top and long face
        { dir: [0.55, 0.78, 0.35], su: 0.04, sv: 0.04, color: [2.2, 2.8, 4.2], diffuse: 0.85, shadow: true, shadowK: 14, soft: 0.3, pool: { c: [0.7, 0, 0.2], r: 2.0, floor: 0.05 } },
        // cool rim from back-left on the shadow side
        { dir: [-0.85, 0.3, -0.45], su: 0.06, sv: 0.3, color: [0.6, 0.95, 1.9], diffuse: 0.18, soft: 0.3 },
        { dir: [-0.6, 0.4, 0.8], su: 0.4, sv: 0.25, color: [0.06, 0.08, 0.12], diffuse: 0.05, soft: 0.5 },
      ],
      objs: [
        obj((x, y) => y, [0, 0, 0], {
          kind: 'floor',
          albedo: [0.02, 0.022, 0.027],
          rough: 0.3,
          refl: 0.85,
          reflFade: 0.06,
          tex: (p) => (0.88 + 0.24 * noise2(p[0] * 140, p[2] * 140, 21)) * (1 - 0.5 * puddle(p)),
          reflTex: (p) => 0.1 + 0.9 * puddle(p),
          bump: asphaltBump,
        }),
        obj(carton, [0, BY + 0.001, 0], { kind: 'diffuse', albedo: [0.02, 0.024, 0.032], rough: 0.4, spec: 1.0, tex: cartonTex }, { R, bound: 0.9 }),
        obj(band, [0, BY + 0.001, 0], { ...polishedSteel(0.16), albedo: [0.5, 0.54, 0.6], diffuseK: 0.07, rim: [0.04, 0.08, 0.18], tex: brushed('y', 120, 0.4) }, { R, bound: 0.9 }),
        ...LAMPS.map(([x, y, z, r, k]) => obj((a, b, c) => sdSphere(a, b, c, r), [x, y, z], { kind: 'emissive', albedo: [0, 0, 0], rough: 0, emissive: [1.6 * k, 2.2 * k, 3.6 * k] }, { bound: r + 0.01, noShadow: true })),
      ],
    });
  },
  post: (v) => ({
    exposure: 1.1,
    reflBlur: 1.4,
    bloom: { threshold: 0.45, strength: 0.45, radius: 1.2 },
    dof: { focus: v === 'mobile' ? 6.7 : 6.3, range: 8, maxBlur: 11, nearRange: 3, margin: 1 },
    vignette: 0.55,
    grain: 2.2,
    overlays: (W, H) => {
      const mob = v === 'mobile';
      return [
        {
          mode: 'add',
          strength: 0.9,
          svg: layers(W, H, [
            bokeh('bk', W, H, { seed: 5, count: 12, x0: mob ? 0.0 : 0.2, x1: 1, y0: mob ? 0.08 : 0.12, y1: mob ? 0.3 : 0.38, rMin: 0.004, rMax: 0.018, colors: ['#5b8fe0', '#8fb3ea', '#3d6fc2', '#c9d6ea'], opacity: [0.04, 0.16], blur: 0.003 }),
          ]),
        },
        {
          mode: 'add',
          strength: 0.6,
          svg: layers(W, H, [
            beam('b1', W, H, { x: mob ? 0.95 : 0.86, y: -0.08, angle: mob ? 108 : 122, spread: mob ? 11 : 9, length: 1.05, color: '#7aa4e0', opacity: 0.12, blur: 0.025, startWidth: 0.01 }),
            haze('h1', W, H, { seed: 3, freqX: 1.2, freqY: 2.6, color: '#4a74b4', opacity: 0.16, mask: linMask('h1', W, H, 0, 0, 1, 0.1, [[0, 0], [0.5, 0.4], [1, 1]]) }),
            dust('d1', W, H, { seed: 8, count: 90, x0: mob ? 0.5 : 0.6, x1: 0.98, y0: 0.0, y1: 0.55, color: '#b9cdf0', size: 0.0012, opacity: 0.35 }),
          ]),
        },
      ];
    },
  }),
};
