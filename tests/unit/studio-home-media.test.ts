import { describe, expect, it } from 'vitest';
import { LIGHTING_PRESETS as LIGHTING_VALUES, OVERLAY_STRENGTHS, TEXT_PLACEMENTS, TILE_ASPECTS } from '@/lib/content/presets';
import { computeDashboard, type SanityDoc } from '@/sanity/lib/content-health';
import { moveByKey, scenePath, summarizeHomeMedia, thumbnailUrl, tilePath } from '@/sanity/lib/home-media';
import { schemaTypes } from '@/sanity/schemaTypes';
import { LIGHTING_PRESETS, OVERLAY_OPTIONS, TEXT_PLACEMENT_OPTIONS, TILE_ASPECT_OPTIONS } from '@/sanity/schemaTypes/constants';
import { STRUCTURE_IDS } from '@/sanity/structure';

type Field = {
  name: string;
  type: string;
  initialValue?: unknown;
  fieldset?: string;
  options?: { hotspot?: boolean; list?: { value: string; title: string }[] };
  components?: Record<string, unknown>;
  validation?: unknown;
  of?: { type: string }[];
};
type TypeDef = { name: string; type: string; fields?: Field[]; components?: Record<string, unknown>; options?: { hotspot?: boolean } };
const typeDef = (name: string) => (schemaTypes as unknown as TypeDef[]).find((t) => t.name === name)!;
const field = (type: string, name: string) => typeDef(type).fields!.find((f) => f.name === name)!;

describe('Midnight Steel option lists', () => {
  it('lighting is Stál, Miðnætti, Grafít, Kóbalt – no purple presets', () => {
    expect(LIGHTING_PRESETS.map((o) => o.value)).toEqual([...LIGHTING_VALUES]);
    expect(LIGHTING_PRESETS[0]!.value).toBe('steel');
    expect(LIGHTING_PRESETS.map((o) => o.title.split(' ')[0])).toEqual(['Stál', 'Miðnætti', 'Grafít', 'Kóbalt']);
    expect(JSON.stringify(LIGHTING_PRESETS)).not.toMatch(/amethyst|nebula|dusk|fjólubl/i);
  });

  it('tile overlay, text placement and aspect lists cover every value with an Icelandic title', () => {
    expect(OVERLAY_OPTIONS.map((o) => o.value)).toEqual([...OVERLAY_STRENGTHS]);
    expect(TEXT_PLACEMENT_OPTIONS.map((o) => o.value)).toEqual([...TEXT_PLACEMENTS]);
    expect(TILE_ASPECT_OPTIONS.map((o) => o.value)).toEqual([...TILE_ASPECTS]);
    for (const o of [...OVERLAY_OPTIONS, ...TEXT_PLACEMENT_OPTIONS, ...TILE_ASPECT_OPTIONS]) expect(o.title.trim()).not.toBe('');
  });
});

describe('homepage tile and hero schema', () => {
  it('tiles have image (hotspot/crop + required alt), mobile image, foreground and the V3 look fields', () => {
    for (const name of ['image', 'mobileImage', 'foreground']) expect(field('bentoTile', name).type).toBe('accessibleImage');
    expect(field('bentoTile', 'image').options?.hotspot).toBe(true);
    expect(field('bentoTile', 'mobileImage').options?.hotspot).toBe(true);
    expect(typeDef('accessibleImage').options?.hotspot).toBe(true);
    expect(typeDef('accessibleImage').fields!.find((f) => f.name === 'alt')?.validation).toBeTypeOf('function');

    const list = (name: string) => field('bentoTile', name).options?.list?.map((o) => o.value);
    expect(list('overlay')).toEqual([...OVERLAY_STRENGTHS]);
    expect(list('textPlacement')).toEqual([...TEXT_PLACEMENTS]);
    expect(list('aspect')).toEqual([...TILE_ASPECTS]);
    expect(list('lighting')).toEqual([...LIGHTING_VALUES]);
    expect(field('bentoTile', 'overlay').initialValue).toBe('medium');
    expect(field('bentoTile', 'textPlacement').initialValue).toBe('bottom-left');
    expect(field('bentoTile', 'aspect').initialValue).toBe('auto');
    expect(field('bentoTile', 'lighting').initialValue).toBe('steel');
  });

  it('tiles can be hidden without deleting them (visible, default true) and show a custom row', () => {
    const visible = field('bentoTile', 'visible');
    expect(visible.type).toBe('boolean');
    expect(visible.initialValue).toBe(true);
    expect(typeDef('bentoTile').components?.item).toBeTypeOf('function');
  });

  it('the tile list is a native (sortable) array of tiles with the guided input on top', () => {
    const section = typeDef('homeSection');
    const tiles = section.fields!.find((f) => f.name === 'tiles')!;
    expect(tiles.type).toBe('array');
    expect(tiles.of?.map((m) => m.type)).toEqual(['bentoTile']);
    expect(tiles.components?.input).toBeTypeOf('function');
  });

  it('hero scenes have desktop and mobile images with hotspot/crop and alt text; lighting defaults to steel', () => {
    expect(field('heroScene', 'image').type).toBe('accessibleImage');
    expect(field('heroScene', 'mobileImage').type).toBe('accessibleImage');
    expect(field('heroScene', 'image').options?.hotspot).toBe(true);
    expect(field('heroScene', 'mobileImage').options?.hotspot).toBe(true);
    expect(field('heroScene', 'lighting').initialValue).toBe('steel');
  });

  it('no schema option list still offers a purple preset', () => {
    expect(JSON.stringify(schemaTypes, (_k, v: unknown) => (typeof v === 'function' ? undefined : v))).not.toMatch(/"amethyst"|"nebula"|"dusk"/);
  });
});

const tile = (key: string, extra: Record<string, unknown> = {}) => ({ _key: key, _type: 'bentoTile', title: { is: `Flís ${key}` }, size: 'square', ...extra });
const withImage = (ref = 'image-abc-1600x1000-webp', alt: unknown = { is: 'Lýsing', en: 'Alt' }) => ({
  asset: { _ref: ref },
  hotspot: { x: 0.3, y: 0.6 },
  alt,
});
const home = (extra: Record<string, unknown> = {}): SanityDoc => ({
  _id: 'homePage',
  _type: 'homePage',
  hero: {
    scenes: [
      { _key: 'welcome', headline: { is: 'Velkomin' }, image: withImage('image-h1-2400x1350-webp'), mobileImage: withImage('image-h1m-1080x1440-webp') },
      { _key: 'delivery', headline: { is: 'Afhending' } },
    ],
  },
  sections: [
    { _key: 'intro', type: 'about', title: { is: 'Um' } },
    {
      _key: 'discover',
      type: 'bento',
      title: { is: 'Vinsælir flokkar' },
      tiles: [
        tile('toys', { image: withImage(), mobileImage: withImage('image-m-900x1125-webp'), foreground: withImage('image-f-800x800-webp') }),
        tile('lubes', { image: withImage('image-l-1000x1400-webp', { is: '' }) }),
        tile('all'),
        tile('faq', { visible: false }),
      ],
    },
  ],
  ...extra,
});

describe('homepage media summary', () => {
  it('summarises hero scenes and tiles with real counts', () => {
    const s = summarizeHomeMedia(home());
    expect(s.scenes.map((x) => [x.key, Boolean(x.imageRef), Boolean(x.mobileImageRef)])).toEqual([
      ['welcome', true, true],
      ['delivery', false, false],
    ]);
    expect(s.sections).toHaveLength(1);
    expect(s.sections[0]!.tiles.map((t) => t.key)).toEqual(['toys', 'lubes', 'all', 'faq']);
    expect(s.tileCount).toBe(4);
    expect(s.hiddenTiles).toBe(1);
    expect(s.tilesWithoutImage).toBe(1); // 'all' – the hidden 'faq' does not count
    expect(s.scenesWithoutImage).toBe(1);
    const toys = s.sections[0]!.tiles[0]!;
    expect(toys).toMatchObject({ visible: true, hasMobileImage: true, hasForeground: true, missingAlt: false, hotspot: { x: 0.3, y: 0.6 } });
    expect(s.sections[0]!.tiles[1]!.missingAlt).toBe(true);
  });

  it('handles a missing homepage and a homepage without tiles', () => {
    expect(summarizeHomeMedia(undefined)).toMatchObject({ scenes: [], sections: [], tileCount: 0 });
    expect(summarizeHomeMedia({ _id: 'homePage', _type: 'homePage', sections: [{ _key: 'x', type: 'faq' }] }).sections).toEqual([]);
  });

  it('builds form paths that open a tile, a tile image or a hero image directly', () => {
    expect(tilePath('discover')).toBe('sections[_key=="discover"].tiles');
    expect(tilePath('discover', 'toys')).toBe('sections[_key=="discover"].tiles[_key=="toys"]');
    expect(tilePath('discover', 'toys', 'image')).toBe('sections[_key=="discover"].tiles[_key=="toys"].image');
    expect(scenePath('welcome', 'mobileImage')).toBe('hero.scenes[_key=="welcome"].mobileImage');
    // Keys never break out of the path expression.
    expect(tilePath('a"]x', 'b')).toBe('sections[_key=="ax"].tiles[_key=="b"]');
  });

  it('moveByKey reorders one step and leaves the ends alone', () => {
    const items = [{ _key: 'a' }, { _key: 'b' }, { _key: 'c' }];
    expect(moveByKey(items, 'b', -1).map((i) => i._key)).toEqual(['b', 'a', 'c']);
    expect(moveByKey(items, 'b', 1).map((i) => i._key)).toEqual(['a', 'c', 'b']);
    expect(moveByKey(items, 'a', -1).map((i) => i._key)).toEqual(['a', 'b', 'c']);
    expect(moveByKey(items, 'zz', 1)).toEqual(items);
    expect(items.map((i) => i._key)).toEqual(['a', 'b', 'c']);
  });

  it('thumbnailUrl crops around the hotspot', () => {
    const url = thumbnailUrl('image-abc-1600x1000-webp', { projectId: 'p', dataset: 'production', width: 480, height: 360, hotspot: { x: 0.3, y: 0.6 } })!;
    expect(url.startsWith('https://cdn.sanity.io/images/p/production/abc-1600x1000.webp?')).toBe(true);
    expect(url).toContain('crop=focalpoint');
    expect(url).toContain('fp-x=0.300');
    expect(thumbnailUrl('image-local:/media/editorial/x.webp', { projectId: 'p', dataset: 'd', width: 1, height: 1 })).toBeUndefined();
  });
});

describe('dashboard homepage indicators', () => {
  it('counts tiles, hidden tiles and missing images from the dataset and links the first hero scene', () => {
    const stats = computeDashboard([home(), { ...home(), _id: 'drafts.homePage' }, { _id: 'category-a', _type: 'category', title: { is: 'A' } }]);
    expect(stats.homePage).toBe('changed');
    expect(stats.siteSettings).toBeNull();
    expect(stats.categories).toBe(1);
    expect(stats.home).toEqual({ scenes: 2, scenesWithoutImage: 1, firstSceneKey: 'welcome', tiles: 4, hiddenTiles: 1, tilesWithoutImage: 1 });
    const reasons = stats.attention.filter((a) => a.type === 'homePage' && ['Forsíðumynd', 'Forsíðuflísar'].includes(a.title)).map((a) => a.reason);
    expect(reasons).toEqual(['Vantar forsíðumynd', '1 flís án myndar']);
  });

  it('an empty dataset reports zeros and nothing to set up yet', () => {
    const stats = computeDashboard([]);
    expect(stats.homePage).toBeNull();
    expect(stats.pages).toBe(0);
    expect(stats.home).toEqual({ scenes: 0, scenesWithoutImage: 0, tiles: 0, hiddenTiles: 0, tilesWithoutImage: 0 });
  });

  it('pages count general pages only (legal drafts are listed separately)', () => {
    const stats = computeDashboard([
      { _id: 'page-about', _type: 'page', isLegal: false },
      { _id: 'page-terms', _type: 'page', isLegal: true },
    ]);
    expect(stats.pages).toBe(1);
  });
});

describe('Forsíðuflísar pane', () => {
  it('is reachable at /studio/efni/forsiduflisar (dashboard and the tile list link there)', () => {
    expect(STRUCTURE_IDS.homeImages).toBe('forsiduflisar');
  });
});
