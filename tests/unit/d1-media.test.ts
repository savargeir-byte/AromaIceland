import { afterEach, describe, expect, it, vi } from 'vitest';
import { isMediaUploadKey, isStaticMediaPath, mediaUploadUrl, mediaUploadVariantUrl, parseMediaUploadKey, sniffContentType } from '@/lib/d1/media';

const kv = new Map<string, { value: ArrayBuffer; metadata: unknown }>();
vi.mock('@/lib/d1/binding', () => ({
  mediaStore: async () => ({
    getWithMetadata: async (key: string) => kv.get(key) ?? { value: null, metadata: null },
  }),
}));

const H = 'b'.repeat(64);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 0, 0]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);

describe('media keys and paths on the D1 deployment', () => {
  it('serves only content-addressed upload keys (m/<sha256>/orig | <width>.webp)', () => {
    expect(parseMediaUploadKey(`m/${H}/orig`)).toEqual({ hash: H, variant: 'orig' });
    expect(parseMediaUploadKey(`m/${H}/640.webp`)).toEqual({ hash: H, variant: 640 });
    expect(parseMediaUploadKey(`m/${H}/orig.jpg`)).toEqual({ hash: H, variant: 'orig' });
    for (const bad of [`m/${H}/../x`, `m/${H.slice(1)}/orig`, `m/${H}/640.png`, 'session/abc', `x/${H}/orig`, '']) expect(isMediaUploadKey(bad)).toBe(false);
  });

  it('builds original and variant URLs', () => {
    expect(mediaUploadUrl(H)).toBe(`/media/u/m/${H}/orig`);
    expect(mediaUploadUrl(`m/${H}/640.webp`)).toBe(`/media/u/m/${H}/orig`);
    expect(mediaUploadUrl('../x')).toBeUndefined();
    expect(mediaUploadVariantUrl(`/media/u/m/${H}/orig`, 384)).toBe(`/media/u/m/${H}/384.webp`);
    expect(mediaUploadVariantUrl(`/media/u/m/${H}/orig.png`, 384)).toBe(`/media/u/m/${H}/384.webp`);
    expect(mediaUploadUrl(`m/${H}/orig.png`)).toBe(`/media/u/m/${H}/orig.png`);
    expect(mediaUploadVariantUrl('/media/cms/x.webp', 384)).toBe('/media/cms/x.webp');
  });

  it('static media must stay below /media and are not KV uploads', () => {
    expect(isStaticMediaPath('/media/cms/hero.webp')).toBe(true);
    expect(isStaticMediaPath('/media/../x')).toBe(false);
    expect(isStaticMediaPath('https://cdn.sanity.io/x')).toBe(false);
    expect(isStaticMediaPath('/media/u/abc')).toBe(false);
  });

  it('sniffs image types, never SVG/HTML', () => {
    expect(sniffContentType(WEBP)).toBe('image/webp');
    expect(sniffContentType(JPEG)).toBe('image/jpeg');
    expect(sniffContentType(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeUndefined();
  });
});

describe('GET /media/u/<key> (read-only KV binding)', () => {
  afterEach(() => kv.clear());

  async function get(key: string) {
    const { GET } = await import('@/app/media/u/[...key]/route');
    return GET(new Request(`http://localhost/media/u/${key}`), { params: Promise.resolve({ key: key.split('/') }) });
  }

  it('serves a variant with immutable caching and the declared type', async () => {
    kv.set(`m/${H}/640.webp`, { value: WEBP.buffer, metadata: { contentType: 'image/webp' } });
    const res = await get(`m/${H}/640.webp`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/webp');
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  });

  it('falls back to the original when a wider variant was not generated', async () => {
    kv.set(`m/${H}/orig.jpg`, { value: JPEG.buffer, metadata: null });
    const res = await get(`m/${H}/1920.webp`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/jpeg');
  });

  it('404 for unknown keys, non-addressed keys and active content', async () => {
    expect((await get(`m/${H}/orig`)).status).toBe(404);
    expect((await get('sessions/x')).status).toBe(404);
    kv.set(`m/${H}/orig`, { value: new TextEncoder().encode('<svg/>').buffer, metadata: { contentType: 'image/svg+xml' } });
    expect((await get(`m/${H}/orig`)).status).toBe(404);
  });
});

describe('/media/u/<key> at the Worker edge (P0 1102: never through Next.js)', () => {
  afterEach(() => kv.clear());

  it('answers from KV, stores a copy in the colo cache and serves the repeat from it', async () => {
    const { serveMediaUpload } = await import('@/lib/edge/media');
    const { mediaStore } = await import('@/lib/d1/binding');
    const store = await mediaStore();
    const cached = new Map<string, Response>();
    const cache = { match: async (r: Request) => cached.get(r.url)?.clone(), put: async (r: Request, res: Response) => void cached.set(r.url, res) };
    const work: Promise<unknown>[] = [];
    const url = `https://aromaiceland.is/media/u/m/${H}/640.webp`;
    kv.set(`m/${H}/640.webp`, { value: WEBP.buffer, metadata: { contentType: 'image/webp' } });

    const first = await serveMediaUpload(new Request(url), store, cache, (w) => void work.push(w));
    expect(first!.status).toBe(200);
    await Promise.all(work);
    kv.clear();
    const repeat = await serveMediaUpload(new Request(url), store, cache, () => undefined);
    expect(repeat!.headers.get('content-type')).toBe('image/webp');
    expect(new Uint8Array(await repeat!.arrayBuffer())).toEqual(WEBP);
    expect(await serveMediaUpload(new Request('https://aromaiceland.is/is'), store, cache, () => undefined)).toBeNull();
    expect((await serveMediaUpload(new Request('https://aromaiceland.is/media/u/sessions/x'), store, cache, () => undefined))!.status).toBe(404);
  });
});
