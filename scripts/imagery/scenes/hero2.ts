/** hero-steel-2: dark silk folds in steel blue with specular highlights (ray-marched height-field cloth). */
import { type V3, fbm2, smoothstep } from '../lib/math';
import { type Camera, Scene, obj } from '../lib/raymarch';
import { P, darkSky } from './common';
import type { SceneDef } from './types';

/** cloth height at (x, z) in world units; folds relax toward the camera-left (text area) */
function cloth(x: number, z: number, mobile: boolean): number {
  const th = mobile ? 0.95 : 0.62;
  const c = Math.cos(th), s0 = Math.sin(th);
  let s = x * c + z * s0;
  const t = -x * s0 + z * c;
  s += 0.55 * (fbm2(x * 0.35 + 4, z * 0.35, 3, 1) - 0.5) + 0.12 * Math.sin(t * 0.9 + 1);
  const f = 1.5 + 0.9 * fbm2(t * 0.3 + 2, s * 0.25, 2, 3);
  const ph = s * f * Math.PI;
  let p = Math.sin(ph + 0.7 * Math.sin(ph));
  p = p * 0.85 + 0.15 * Math.sin(2.1 * ph + 0.4);
  const calm = smoothstep(-1.6, 1.4, x * 0.9 - z * 0.6 + (mobile ? 0.3 : 0));
  const A = 0.2 * (0.1 + 0.9 * calm) * (0.35 + 0.9 * smoothstep(0.2, 0.75, fbm2(t * 0.35 + 5, s * 0.3, 2, 4)));
  const s2 = x * Math.cos(2.2) + z * Math.sin(2.2);
  const big = 0.22 * Math.sin(s2 * 0.9 + 2.5 * fbm2(x * 0.25, z * 0.25, 2, 7));
  return A * p + big;
}

const foldDir = (mobile: boolean): V3 => {
  const th = mobile ? 0.95 : 0.62;
  return [-Math.sin(th), 0, Math.cos(th)];
};

const sky = darkSky({ zenith: [0.002, 0.003, 0.006], horizon: [0.004, 0.006, 0.012] });

const cams: Record<string, Camera> = {
  main: { pos: [-0.3, 2.7, 2.9], target: [0.55, 0.0, -0.5], fov: 44 },
  mobile: { pos: [-0.1, 2.9, 2.7], target: [0.5, 0.0, -0.6], fov: 50 },
};

export const hero2: SceneDef = {
  build: (v, w, h) => {
    const mobile = v === 'mobile';
    return new Scene({
      width: w,
      height: h,
      camera: cams[v] ?? cams.main!,
      sky,
      fog: { color: [0, 0, 0], density: 0.06, useBackground: true },
      ambient: 0.6,
      maxSteps: 260,
      shadowStart: 0.04,
      shadowOffset: 0.015,
      lights: [
        // raking key from the right: carves the folds
        { dir: [0.85, 0.42, -0.35], su: 0.12, sv: 0.12, color: [1.6, 1.7, 1.9], diffuse: 1.0, shadow: true, shadowK: 10, spec: 0.3, pool: { c: [1.4, 0, -1.0], r: 2.6, floor: 0.08 } },
        // long overhead strips aligned with the folds: elongated satin highlights
        { dir: [0.3, 1, 0.35], up: foldDir(mobile), su: 0.03, sv: 1.1, color: [4.6, 5.0, 5.6], diffuse: 0.1, soft: 0.5 },
        { dir: [-0.25, 1, -0.2], up: foldDir(mobile), su: 0.025, sv: 1.1, color: [0.9, 1.4, 2.6], diffuse: 0.0, soft: 0.5 },
        // cool rim from back-left
        { dir: [-0.8, 0.35, -0.6], su: 0.06, sv: 0.5, color: [0.5, 0.8, 1.8], diffuse: 0.12, soft: 0.3 },
        { dir: [-0.3, 0.5, 1], su: 0.4, sv: 0.3, color: [0.06, 0.08, 0.12], diffuse: 0.05, soft: 0.5 },
      ],
      objs: [
        obj((x, y, z) => (y - cloth(x, z, mobile)) * 0.42, [0, 0, 0], {
          kind: 'diffuse',
          albedo: [P.steel[0] * 1.7, P.steel[1] * 1.7, P.steel[2] * 1.7],
          rough: 0.22,
          spec: 3.2,
          rim: [0.012, 0.03, 0.08],
          rimPow: 3,
        }),
      ],
    });
  },
  post: (v) => ({
    exposure: 1.15,
    bloom: { threshold: 0.6, strength: 0.25 },
    dof: { focus: v === 'mobile' ? 4.9 : 5.0, range: 4, maxBlur: 3, nearRange: 2 },
    vignette: 0.5,
    grain: 2.2,
    saturation: 0.78,
  }),
};
