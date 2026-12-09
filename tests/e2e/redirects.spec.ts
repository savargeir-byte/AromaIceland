import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

/** Every old Wix URL answers with ONE permanent redirect to a page that loads (no chains, no 404). */
type Redirect = { source: string; destination: string; permanent: boolean };
const redirects: Redirect[] = JSON.parse(readFileSync(path.join(process.cwd(), 'content-import', 'redirects.json'), 'utf8'));

test('old Wix URLs redirect permanently in one hop to a live page', async ({ request }) => {
  test.setTimeout(240_000); // ~190 requests; product pages may render on first visit
  const check = async (r: Redirect): Promise<string | null> => {
    const hop = await request.get(r.source, { maxRedirects: 0 });
    const location = hop.headers()['location'] ?? '';
    if (hop.status() !== 308 || new URL(location, 'http://x').pathname !== r.destination) return `${r.source}: ${hop.status()} → ${location}`;
    const page = await request.get(r.destination, { maxRedirects: 0 });
    return page.status() === 200 ? null : `${r.destination}: ${page.status()}`;
  };
  const problems: string[] = [];
  for (let i = 0; i < redirects.length; i += 8) {
    for (const p of await Promise.all(redirects.slice(i, i + 8).map(check))) if (p) problems.push(p);
  }
  expect(problems).toEqual([]);
});
