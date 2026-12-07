import { describe, expect, it } from 'vitest';
import { absoluteUrl, alternatesFor, buildMetadata, robotsFor } from '@/lib/seo';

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
