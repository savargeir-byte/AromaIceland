import { test, expect } from './fixtures';

test.describe('security headers and endpoints', () => {
  test('pages send strict security headers', async ({ request }) => {
    const h = (await request.get('/is')).headers();
    expect(h['content-security-policy']).toContain("default-src 'self'");
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['content-security-policy']).toContain("object-src 'none'");
    expect(h['content-security-policy']).not.toContain('unsafe-eval');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['permissions-policy']).toContain('camera=()');
    expect(h['permissions-policy']).toContain('payment=()');
    expect(h['x-powered-by']).toBeUndefined();
  });

  test('studio has its own scoped policy and setup notice without credentials', async ({ page, request }) => {
    const h = (await request.get('/studio')).headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(h['x-robots-tag']).toContain('noindex');
    await page.goto('/studio');
    await expect(page.locator('body')).toContainText('NEXT_PUBLIC_SANITY_PROJECT_ID');
  });

  test('server endpoints refuse unauthenticated / unconfigured requests', async ({ request }) => {
    const reval = await request.post('/api/revalidate', { data: { _type: 'product' } });
    expect([401, 500, 503]).toContain(reval.status());
    expect(reval.headers()['cache-control']).toContain('no-store');
    const approve = await request.post('/api/approval', { data: { documentId: 'x', action: 'approve' }, headers: { Authorization: 'Bearer fake' } });
    expect(approve.status()).toBe(503);
    const draft = await request.get('/api/draft-mode/enable');
    expect(draft.status()).toBe(503);
  });

  test('draft-mode disable only redirects to same-site paths', async ({ request }) => {
    const res = await request.get('/api/draft-mode/disable?redirect=https://evil.example', { maxRedirects: 0 });
    expect(res.headers()['location']).toMatch(/^http:\/\/localhost:\d+\/is$/);
  });
});
