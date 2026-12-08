/**
 * Offline performance measurement (NOT Lighthouse).
 *
 * Lighthouse could not be installed in the offline development environment, so
 * this script measures comparable lab metrics with Playwright + Chrome DevTools
 * Protocol against a production build:
 *  - LCP (largest-contentful-paint), CLS (layout-shift), FCP
 *  - TBT approximation: sum of (long task duration - 50 ms) after FCP
 *  - transferred JS / total bytes
 * Mobile profile: 390×844, 4× CPU slowdown, ~1.6 Mbps / 150 ms RTT (similar to Lighthouse "slow 4G").
 *
 *   npx tsx scripts/perf.ts [--base http://localhost:3418] [--out reports/performance.json]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser } from './lib/browser';

const args = process.argv.slice(2);
const arg = (n: string, d: string) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1]! : d);
const BASE = arg('base', 'http://localhost:3418');
const OUT = arg('out', 'reports/performance.json');
const PAGES = ['/is', '/en', '/is/vorur', '/is/vorur/swiss-navy-chocolate-bliss-lube', '/en/categories/sleipiefni', '/is/skilmalar'];
const RUNS = 3;

type Metrics = { lcp: number; cls: number; fcp: number; tbt: number; jsKB: number; totalKB: number };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};

async function measure(profile: 'mobile' | 'desktop', url: string): Promise<Metrics> {
  const browser = await launchBrowser();
  const context = await browser.newContext(
    profile === 'mobile'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 900 } },
  );
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (profile === 'mobile') {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
  }
  let jsBytes = 0;
  let totalBytes = 0;
  const types = new Map<string, string>();
  cdp.on('Network.responseReceived', (e) => types.set(e.requestId, e.type));
  cdp.on('Network.loadingFinished', (e) => {
    totalBytes += e.encodedDataLength;
    if (types.get(e.requestId) === 'Script') jsBytes += e.encodedDataLength;
  });

  await page.addInitScript(() => {
    const w = window as unknown as { __perf: { lcp: number; cls: number; long: { start: number; dur: number }[] } };
    w.__perf = { lcp: 0, cls: 0, long: [] };
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) w.__perf.lcp = e.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!e.hadRecentInput) w.__perf.cls += e.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) w.__perf.long.push({ start: e.startTime, dur: e.duration });
    }).observe({ type: 'longtask', buffered: true });
  });

  await page.goto(BASE + url, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const w = window as unknown as { __perf: { lcp: number; cls: number; long: { start: number; dur: number }[] } };
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
    const tbt = w.__perf.long.filter((t) => t.start >= fcp).reduce((s, t) => s + Math.max(0, t.dur - 50), 0);
    return { lcp: w.__perf.lcp, cls: w.__perf.cls, fcp, tbt };
  });
  await browser.close();
  return { ...m, jsKB: Math.round(jsBytes / 1024), totalKB: Math.round(totalBytes / 1024) };
}

async function main() {
  const results: Record<string, Record<string, Metrics>> = { mobile: {}, desktop: {} };
  for (const profile of ['mobile', 'desktop'] as const) {
    for (const url of PAGES) {
      const runs: Metrics[] = [];
      for (let i = 0; i < RUNS; i++) runs.push(await measure(profile, url));
      const med: Metrics = {
        lcp: Math.round(median(runs.map((r) => r.lcp))),
        fcp: Math.round(median(runs.map((r) => r.fcp))),
        cls: Number(median(runs.map((r) => r.cls)).toFixed(3)),
        tbt: Math.round(median(runs.map((r) => r.tbt))),
        jsKB: median(runs.map((r) => r.jsKB)),
        totalKB: median(runs.map((r) => r.totalKB)),
      };
      results[profile]![url] = med;
      console.log(`${profile.padEnd(8)} ${url.padEnd(32)} FCP ${med.fcp}ms  LCP ${med.lcp}ms  CLS ${med.cls}  TBT≈${med.tbt}ms  JS ${med.jsKB}KB  total ${med.totalKB}KB`);
    }
  }
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(
    OUT,
    JSON.stringify(
      { tool: 'Playwright + CDP (not Lighthouse)', base: BASE, runsPerPage: RUNS, measuredAt: new Date().toISOString(), results },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
