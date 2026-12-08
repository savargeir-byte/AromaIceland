/** fg-steel-orb: polished steel sphere, transparent background. */
import { type V3, sdSphere, smoothstep } from '../lib/math';
import { Scene, obj } from '../lib/raymarch';
import type { SceneDef } from './types';

function sky(d: V3): V3 {
  const y = d[1];
  const az = Math.atan2(d[0], -d[2]);
  // studio walls: brighter toward camera-left, darker behind
  const panels = 0.45 + 0.55 * smoothstep(-0.25, 0.35, Math.sin(az * 2 + 0.4));
  const wall = (2.8 + 1.3 * Math.cos(az + 1.2)) * panels;
  if (y >= 0) {
    const t = Math.pow(y, 0.55);
    const band = Math.exp(-((y / 0.09) ** 2));
    const k = wall * (1 - t) + 0.25 * t;
    return [0.085 * k + 0.12 * band, 0.11 * k + 0.16 * band, 0.16 * k + 0.24 * band];
  }
  const g = Math.pow(smoothstep(-1, 0, y), 2.2);
  const fl = 0.35 + 0.65 * g;
  return [0.012 + 0.05 * fl * wall, 0.016 + 0.064 * fl * wall, 0.024 + 0.092 * fl * wall];
}

export const orb: SceneDef = {
  build: (_v, w, h) =>
    new Scene({
      width: w,
      height: h,
      alphaMode: true,
      camera: { pos: [0, 1.3, 7.9], target: [0, 0, 0], fov: 16.6 },
      sky,
      lights: [
        { dir: [-0.42, 1, 0.5], su: 0.2, sv: 0.3, color: [1.6, 1.7, 1.85], soft: 0.08 },
        { dir: [-0.05, 1, 0.42], su: 0.14, sv: 0.3, color: [1.1, 1.2, 1.35], soft: 0.08 },
        { dir: [-1, 0.12, 0.35], su: 0.05, sv: 0.55, color: [0.25, 0.5, 1.2], soft: 0.2 },
        { dir: [1, 0.25, -0.1], su: 0.09, sv: 0.6, color: [0.6, 0.75, 1.1], soft: 0.25 },
        { dir: [0.15, 0.35, -1], su: 0.6, sv: 0.25, color: [0.12, 0.22, 0.5], soft: 0.4 },
        { dir: [0.4, -0.2, 1], su: 0.25, sv: 0.12, color: [0.08, 0.12, 0.22], soft: 0.4 },
      ],
      objs: [obj((x, y, z) => sdSphere(x, y, z, 1), [0, 0, 0], { kind: 'metal', albedo: [0.6, 0.61, 0.63], rough: 0.02, diffuseK: 0 })],
    }),
  post: () => ({ exposure: 1.1, bloom: { threshold: 0.9, strength: 0.15, radius: 0.6 }, grain: 1.0, saturation: 1.0 }),
};
