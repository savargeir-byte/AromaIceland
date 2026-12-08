/**
 * Pure helpers behind the homepage image tools ("Forsíðuflísar" pane, the
 * tile list in the homepage editor and the dashboard). No React, no network.
 *
 * The homepage document stores the upper tiles inside a section of type
 * "bento" (`sections[_key=="…"].tiles`) and the hero images inside
 * `hero.scenes[_key=="…"]`. These helpers summarise that structure and build
 * the form paths the Studio uses to open a field directly.
 */

/** Any Sanity document (structurally the same as content-health's SanityDoc; kept local to avoid an import cycle). */
type SanityDoc = { _id: string; _type: string; [key: string]: unknown };

type ImageValue = { asset?: { _ref?: string }; hotspot?: { x?: number; y?: number }; alt?: unknown } | null | undefined;

export interface TileSummary {
  key: string;
  title: string;
  eyebrow?: string;
  size: string;
  visible: boolean;
  imageRef?: string;
  hotspot?: { x: number; y: number };
  hasMobileImage: boolean;
  hasForeground: boolean;
  /** An image is set but its alt text (Icelandic) is empty. */
  missingAlt: boolean;
}

export interface TileSectionSummary {
  key: string;
  title: string;
  visible: boolean;
  tiles: TileSummary[];
}

export interface SceneSummary {
  key: string;
  headline: string;
  imageRef?: string;
  hotspot?: { x: number; y: number };
  mobileImageRef?: string;
  missingAlt: boolean;
}

export interface HomeMediaSummary {
  scenes: SceneSummary[];
  sections: TileSectionSummary[];
  tileCount: number;
  hiddenTiles: number;
  tilesWithoutImage: number;
  scenesWithoutImage: number;
}

const text = (v: unknown): string | undefined => {
  if (typeof v === 'string') return v.trim() || undefined;
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const { is, en } = v as { is?: unknown; en?: unknown };
    const pick = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
    return pick(is) || pick(en) || undefined;
  }
  return undefined;
};

const refOf = (img: ImageValue) => (typeof img?.asset?._ref === 'string' ? img.asset._ref : undefined);
const hotspotOf = (img: ImageValue) =>
  typeof img?.hotspot?.x === 'number' && typeof img.hotspot.y === 'number' ? { x: img.hotspot.x, y: img.hotspot.y } : undefined;
const missingAlt = (img: ImageValue) => Boolean(refOf(img)) && !text(img?.alt);

type RawTile = {
  _key?: string;
  title?: unknown;
  eyebrow?: unknown;
  size?: string;
  visible?: boolean;
  image?: ImageValue;
  mobileImage?: ImageValue;
  foreground?: ImageValue;
};
type RawSection = { _key?: string; type?: string; title?: unknown; visible?: boolean; tiles?: RawTile[] };
type RawScene = { _key?: string; headline?: unknown; image?: ImageValue; mobileImage?: ImageValue };

export function summarizeTile(t: RawTile): TileSummary {
  const summary: TileSummary = {
    key: t._key ?? '',
    title: text(t.title) ?? '(titil vantar)',
    size: t.size ?? 'square',
    visible: t.visible !== false,
    hasMobileImage: Boolean(refOf(t.mobileImage)),
    hasForeground: Boolean(refOf(t.foreground)),
    missingAlt: missingAlt(t.image) || missingAlt(t.mobileImage) || missingAlt(t.foreground),
  };
  const eyebrow = text(t.eyebrow);
  const imageRef = refOf(t.image);
  const hotspot = hotspotOf(t.image);
  if (eyebrow) summary.eyebrow = eyebrow;
  if (imageRef) summary.imageRef = imageRef;
  if (hotspot) summary.hotspot = hotspot;
  return summary;
}

/** Summarise the homepage's hero images and every tile section (bento). */
export function summarizeHomeMedia(doc: SanityDoc | undefined | null): HomeMediaSummary {
  const hero = (doc?.hero ?? {}) as { scenes?: RawScene[] };
  const rawSections = Array.isArray(doc?.sections) ? (doc.sections as RawSection[]) : [];
  const scenes: SceneSummary[] = (Array.isArray(hero.scenes) ? hero.scenes : []).map((s, i) => {
    const scene: SceneSummary = {
      key: s._key ?? '',
      headline: text(s.headline) ?? `Sena ${i + 1}`,
      missingAlt: missingAlt(s.image) || missingAlt(s.mobileImage),
    };
    const imageRef = refOf(s.image);
    const mobileImageRef = refOf(s.mobileImage);
    const hotspot = hotspotOf(s.image);
    if (imageRef) scene.imageRef = imageRef;
    if (mobileImageRef) scene.mobileImageRef = mobileImageRef;
    if (hotspot) scene.hotspot = hotspot;
    return scene;
  });
  const sections: TileSectionSummary[] = rawSections
    .filter((s) => s?.type === 'bento')
    .map((s) => ({
      key: s._key ?? '',
      title: text(s.title) ?? 'Forsíðuflísar',
      visible: s.visible !== false,
      tiles: (Array.isArray(s.tiles) ? s.tiles : []).map(summarizeTile),
    }));
  const tiles = sections.flatMap((s) => s.tiles);
  return {
    scenes,
    sections,
    tileCount: tiles.length,
    hiddenTiles: tiles.filter((t) => !t.visible).length,
    tilesWithoutImage: tiles.filter((t) => t.visible && !t.imageRef).length,
    scenesWithoutImage: scenes.filter((s) => !s.imageRef).length,
  };
}

/* -------------------------------------------------------------------------- */
/* Form paths (opened with the "edit" intent's `path` parameter)                */
/* -------------------------------------------------------------------------- */

const keyed = (key: string) => `[_key=="${key.replace(/[^a-zA-Z0-9_-]/g, '')}"]`;

/** Path of a tile section's tile list, or of one tile / one field in a tile. */
export function tilePath(sectionKey: string, tileKey?: string, field?: 'image' | 'mobileImage' | 'foreground' | 'visible'): string {
  let path = `sections${keyed(sectionKey)}.tiles`;
  if (tileKey) path += keyed(tileKey);
  if (tileKey && field) path += `.${field}`;
  return path;
}

/** Path of a hero scene, or one of its image fields. */
export function scenePath(sceneKey: string, field?: 'image' | 'mobileImage'): string {
  return `hero.scenes${keyed(sceneKey)}${field ? `.${field}` : ''}`;
}

/* -------------------------------------------------------------------------- */
/* Reordering                                                                  */
/* -------------------------------------------------------------------------- */

/** Move the item with `key` one step up (-1) or down (+1). Returns a new array (same array if not movable). */
export function moveByKey<T extends { _key?: string }>(items: readonly T[], key: string, direction: -1 | 1): T[] {
  const from = items.findIndex((i) => i._key === key);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= items.length) return [...items];
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

/* -------------------------------------------------------------------------- */
/* Thumbnails                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Sanity CDN thumbnail URL for an image asset reference, cropped around the
 * image's hotspot (focal point) – the same area the website keeps in view.
 */
export function thumbnailUrl(
  ref: string | undefined,
  o: { projectId: string; dataset: string; width: number; height: number; hotspot?: { x: number; y: number } },
): string | undefined {
  if (!ref) return undefined;
  const m = /^image-([a-zA-Z0-9]+)-(\d+x\d+)-([a-z0-9]+)$/.exec(ref);
  if (!m) return undefined;
  const params = new URLSearchParams({ w: String(o.width), h: String(o.height), fit: 'crop', auto: 'format' });
  if (o.hotspot) {
    params.set('crop', 'focalpoint');
    params.set('fp-x', o.hotspot.x.toFixed(3));
    params.set('fp-y', o.hotspot.y.toFixed(3));
  }
  return `https://cdn.sanity.io/images/${o.projectId}/${o.dataset}/${m[1]}-${m[2]}.${m[3]}?${params.toString()}`;
}
