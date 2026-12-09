import { describe, expect, it } from 'vitest';
import imageLoader, { variantWidth } from '@/lib/image-loader';

const SANITY = 'https://cdn.sanity.io/images/iwtlvc0i/production/abc-1600x900.jpg';

describe('Cloudflare image loader', () => {
  it('resizes Sanity images on the Sanity CDN and keeps the crop', () => {
    const url = new URL(imageLoader({ src: `${SANITY}?rect=10,20,800,450&auto=format`, width: 640, quality: 60 }));
    expect(url.origin + url.pathname).toBe(SANITY);
    expect(url.searchParams.get('rect')).toBe('10,20,800,450');
    expect(url.searchParams.get('w')).toBe('640');
    expect(url.searchParams.get('q')).toBe('60');
    expect(url.searchParams.get('auto')).toBe('format');
  });

  it('scales a fixed height with the width', () => {
    const url = new URL(imageLoader({ src: `${SANITY}?w=1200&h=600&fit=crop`, width: 600 }));
    expect(url.searchParams.get('h')).toBe('300');
    expect(url.searchParams.get('q')).toBe('75');
  });

  it('maps local photos to pre-built width variants', () => {
    expect(imageLoader({ src: '/media/original/hero.webp', width: 700 })).toBe('/_img/828/media/original/hero.webp');
    expect(imageLoader({ src: '/media/original/hero.webp', width: 3840 })).toBe('/_img/1920/media/original/hero.webp');
    expect(variantWidth(96)).toBe(96);
  });

  it('leaves other hosts and projects untouched (no open image proxy)', () => {
    const other = 'https://cdn.sanity.io/images/otherproject/production/x-1x1.jpg';
    expect(imageLoader({ src: other, width: 640 })).toBe(other);
    expect(imageLoader({ src: 'https://example.com/a.jpg', width: 640 })).toBe('https://example.com/a.jpg');
  });
});
