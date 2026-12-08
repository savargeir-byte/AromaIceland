import type { Renderable } from '../lib/raymarch';
import type { PostOpts } from '../lib/post';

export interface SceneDef {
  build(variant: string, w: number, h: number): Renderable;
  post(variant: string, w: number, h: number): PostOpts;
}
