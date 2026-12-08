import type { SceneDef } from './types';
import { orb } from './orb';
import { toys } from './toys';
import { lubes } from './lubes';
import { all } from './all';
import { delivery } from './delivery';
import { faq } from './faq';
import { about } from './about';
import { hero1 } from './hero1';
import { hero2 } from './hero2';
import { flaconScene } from './flacon';

const REGISTRY: Record<string, SceneDef> = { orb, toys, lubes, all, delivery, faq, about, hero1, hero2, flacon: flaconScene };

export function getScene(name: string): SceneDef {
  const s = REGISTRY[name];
  if (!s) throw new Error(`Unknown scene ${name}`);
  return s;
}
