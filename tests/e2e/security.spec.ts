import { test, expect } from './fixtures';

test.describe('security headers and endpoints', () => {
  test('pages send strict security headers', async ({ request }) => {
    const h = (await request.get('/is')).headers();
    expect(h['content-security-policy']).toContain("default-src 'self'");
    // Same-origin framing only (Studio Presentation preview); other origins are refused.
    expect(h['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(h['content-security-policy']).toContain("object-src 'none'");
    expect(h['content-security-policy']).not.toContain('unsafe-eval');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['x-frame-options']).toBe('SAMEORIGIN');
    expect(h['permissions-policy']).toContain('camera=()');
    expect(h['permissions-policy']).toContain('payment=()');
    expect(h['x-powered-by']).toBeUndefined();
  });

  test('studio has its own scoped policy and never renders inside the site', async ({ page, request, consoleErrors }) => {
    const h = (await request.get('/studio')).headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(h['x-robots-tag']).toContain('noindex');
    await page.goto('/studio');
    // Without a project id: the setup notice. With one: the Studio itself (login or tools).
    await expect(page.locator('body')).toContainText(/NEXT_PUBLIC_SANITY_PROJECT_ID|Sanity|Aroma Iceland|Studio/, { timeout: 30_000 });
    // The Studio talks to Sanity from the browser; on an origin that is not yet in the
    // project's CORS list it logs CORS errors by design. Those are not site errors.
    consoleErrors.splice(0, consoleErrors.length, ...consoleErrors.filter((e) => !/sanity|CORS|cors|Failed to load resource|ERR_FAILED/i.test(e)));
  });

  test('server endpoints refuse unauthenticated / unconfigured requests', async ({ request }) => {
    const reval = await request.post('/api/revalidate', { data: { _type: 'product' } });
    expect([401, 503]).toContain(reval.status());
    expect(reval.headers()['cache-control']).toContain('no-store');
    // A fake token can never approve: 401/403 when configured, 503 when not.
    const approve = await request.post('/api/approval', { data: { documentId: 'x', action: 'approve' }, headers: { Authorization: 'Bearer fake' } });
    expect([401, 403, 503]).toContain(approve.status());
    // No secret, or a forged one: never enabled, never a 500.
    const draft = await request.get('/api/draft-mode/enable');
    expect([401, 503]).toContain(draft.status());
    const forged = await request.get('/api/draft-mode/enable?sanity-preview-secret=forged&sanity-preview-pathname=/is', { maxRedirects: 0 });
    expect([401, 503]).toContain(forged.status());
    expect(forged.headers()['set-cookie'] ?? '').not.toContain('__prerender_bypass');
    // Studio revalidation: only signed-in project members; never a 500.
    const noToken = await request.post('/api/studio-revalidate', { data: { types: ['product'] } });
    expect([401, 503]).toContain(noToken.status());
    const fakeToken = await request.post('/api/studio-revalidate', { data: { types: ['product'] }, headers: { Authorization: 'Bearer fake' } });
    expect([401, 503]).toContain(fakeToken.status());
  });

  test('draft previews are never indexed or cached', async ({ request }) => {
    const res = await request.get('/is', { headers: { Cookie: '__prerender_bypass=preview-test' } });
    expect(res.headers()['x-robots-tag']).toContain('noindex');
    expect(res.headers()['cache-control']).toContain('no-store');
  });

  test('draft-mode disable only redirects to same-site paths', async ({ request }) => {
    const res = await request.get('/api/draft-mode/disable?redirect=https://evil.example', { maxRedirects: 0 });
    expect(res.headers()['location']).toMatch(/^http:\/\/localhost:\d+\/is$/);
  });
});
