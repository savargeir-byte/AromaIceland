import { describe, expect, it } from 'vitest';
import { absoluteUrl, alternatesFor, buildMetadata, robotsFor } from '@/lib/seo';
import { serializeJsonLd } from '@/lib/json-ld';

describe('SEO helpers', () => {
  it('builds localized absolute URLs from route keys', () => {
    expect(absoluteUrl('is', { pathname: '/products/[slug]', params: { slug: 'kerti' } })).toBe('http://localhost:3417/is/vorur/kerti');
    expect(absoluteUrl('en', { pathname: '/products/[slug]', params: { slug: 'kerti' } })).toBe('http://localhost:3417/en/products/kerti');
    expect(absoluteUrl('is', { pathname: '/terms' })).toBe('http://localhost:3417/is/skilmalar');
  });
  it('emits canonical + hreflang alternates incl. x-default (Icelandic)', () => {
    const a = alternatesFor('en', { pathname: '/about' });
    expect(a.canonical).toBe('http://localhost:3417/en/about');
    expect(a.languages).toEqual({
      is: 'http://localhost:3417/is/um-okkur',
      en: 'http://localhost:3417/en/about',
      'x-default': 'http://localhost:3417/is/um-okkur',
    });
  });
  it('never allows indexing outside production', () => {
    expect(robotsFor()).toMatchObject({ index: false, follow: false });
  });
  it('builds Open Graph metadata with locale', () => {
    const m = buildMetadata({ locale: 'is', href: { pathname: '/' }, title: 'T', description: 'D' });
    expect(m.openGraph).toMatchObject({ locale: 'is_IS', url: 'http://localhost:3417/is', title: 'T', siteName: 'Aroma Iceland' });
  });
});

describe('JSON-LD serialisation', () => {
  const LS = String.fromCharCode(0x2028);
  const PS = String.fromCharCode(0x2029);
  const hostile = { name: 'Kerti</script><script>alert(1)</script>', description: `<!-- a & b -->${LS}${PS}` };
  it('cannot close or comment out the surrounding script element', () => {
    const out = serializeJsonLd(hostile);
    for (const c of ['<', '>', '&', LS, PS]) expect(out.includes(c)).toBe(false);
    expect(out.toLowerCase()).not.toContain('</script');
  });
  it('stays valid JSON with identical data', () => {
    expect(JSON.parse(serializeJsonLd(hostile))).toEqual(hostile);
  });
});
