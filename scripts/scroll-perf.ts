/**
 * Mobile scroll-performance measurement (M10.2). Not Lighthouse: Chrome DevTools Protocol against a
 * production build (`next build && next start -p 3418`).
 *
 * Profile: Pixel 7 (412x915, touch, DPR 2.625), 4x CPU throttle, real touch scroll gestures
 * (Input.synthesizeScrollGesture, default wheel source; the touch source does not scroll under desktop Chrome emulation) from top to bottom of the page.
 * Per page it records, for the scroll window only:
 *  - long tasks (>50 ms, PerformanceObserver "longtask"): count, total, max, blocking time (sum of ms over 50)
 *  - frame pacing from requestAnimationFrame deltas: frames, >25 ms, >34 ms, >50 ms, p95, max
 *  - layout shift (CLS) during scroll
 *  - main-thread rendering work from a DevTools trace: Layout / UpdateLayoutTree / Paint / PrePaint /
 *    Layerize / Commit / composite durations (ms) summed over the window
 *
 *   npx tsx scripts/scroll-perf.ts [--base http://localhost:3418] [--out reports/scroll-perf.json] [--runs 3]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { devices } from '@playwright/test';
import { launchBrowser } from './lib/browser';

const args = process.argv.slice(2);
const arg = (n: string, d: string) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1]! : d);
const BASE = arg('base', 'http://localhost:3418');
const OUT = arg('out', 'reports/scroll-perf.json');
const RUNS = Number(arg('runs', '3'));
const CPU = Number(arg('cpu', '4'));
/** Optional experiment: CSS injected into every page (A/B test of a suspected cause). */
const EXTRA_CSS = arg('css', '');
const ONLY = arg('only', '');
const ALL_PAGES = [
  { name: 'home', path: '/is' },
  { name: 'category', path: '/is/flokkar/sleipiefni' },
  { name: 'product', path: '/is/vorur/swiss-navy-chocolate-bliss-lube' },
];

const PAGES = ONLY ? ALL_PAGES.filter((p) => p.name === ONLY) : ALL_PAGES;

const WORK = ['Layout', 'UpdateLayoutTree', 'Paint', 'PrePaint', 'Layerize', 'Commit', 'CompositeLayers', 'RasterTask', 'ImageDecodeTask', 'FunctionCall', 'EventDispatch'];

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};
const r1 = (n: number) => Math.round(n * 10) / 10;

type Result = Record<string, number>;

async function once(url: string): Promise<Result> {
  const browser = await launchBrowser();
  const pixel = devices['Pixel 7']!;
  const context = await browser.newContext({ ...pixel, locale: 'is-IS' });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  // Plain string: tsx/esbuild helper wrappers (__name) would break a serialized function.
  await page.addInitScript({
    content: `(() => {
      const longtasks = [], shifts = [], frames = [];
      try {
        new PerformanceObserver((l) => l.getEntries().forEach((e) => longtasks.push({ start: e.startTime, dur: e.duration }))).observe({ type: 'longtask', buffered: true });
        new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) shifts.push({ t: e.startTime, v: e.value }); })).observe({ type: 'layout-shift', buffered: true });
      } catch (_) {}
      let last = 0;
      const slow = [], ys = [];
      const tick = (t) => { if (last) { frames.push(t - last); ys.push(window.scrollY); } last = t; requestAnimationFrame(tick); };
      window.__perf = { longtasks, shifts, frames, ys, mark: () => { frames.length = 0; ys.length = 0; last = 0; return performance.now(); } };
      requestAnimationFrame(tick);
    })();`,
  });
  await page.goto(url, { waitUntil: 'load' });
  if (EXTRA_CSS) await page.addStyleTag({ content: EXTRA_CSS });
  await page.waitForTimeout(2500);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const t0 = (await page.evaluate('window.__perf.mark()')) as number;

  await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink', 'cc', 'gpu'] });
  const view = page.viewportSize()!;
  const x = view.width / 2;
  const y = view.height * 0.8;
  const step = Math.round(view.height * 0.55);
  const budgetEnd = Math.min(height, 9000);
  let scrolled = 0;
  while (scrolled < budgetEnd - view.height) {
    await cdp.send('Input.synthesizeScrollGesture', { x, y, yDistance: -step, speed: 1400 });
    scrolled += step;
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(600);
  const trace = JSON.parse((await browser.stopTracing()).toString('utf8')) as { traceEvents: { name: string; ph: string; dur?: number; ts: number; tid: number; pid: number }[] };
  const t1 = (await page.evaluate('performance.now()')) as number;
  const data = (await page.evaluate(
    `(() => { const p = window.__perf; return { longtasks: p.longtasks.filter((l) => l.start >= ${t0}), shifts: p.shifts.filter((s) => s.t >= ${t0}), frames: [...p.frames], ys: [...p.ys] }; })()`,
  )) as { longtasks: { start: number; dur: number }[]; shifts: { t: number; v: number }[]; frames: number[]; ys: number[] };

  // Frames while the page is actually scrolled (scrollY >= 50) vs frames of the idle page top before the first touch.
  const scrolling = data.frames.slice(1).filter((_, i) => (data.ys[i + 1] ?? 0) >= 50);
  const idle = data.frames.slice(1).filter((_, i) => (data.ys[i + 1] ?? 0) < 50);
  const frames = scrolling;
  const sorted = [...frames].sort((a, b) => a - b);
  const work: Record<string, number> = {};
  for (const e of trace.traceEvents) if (e.ph === 'X' && e.dur && WORK.includes(e.name)) work[e.name] = (work[e.name] ?? 0) + e.dur / 1000;

  const res: Result = {
    scrolledPx: scrolled,
    pageHeightPx: height,
    scrollWindowMs: Math.round(t1 - t0),
    longTasks: data.longtasks.length,
    longTaskTotalMs: r1(data.longtasks.reduce((a, l) => a + l.dur, 0)),
    longTaskMaxMs: r1(Math.max(0, ...data.longtasks.map((l) => l.dur))),
    blockingMs: r1(data.longtasks.reduce((a, l) => a + Math.max(0, l.dur - 50), 0)),
    frames: frames.length,
    framesOver25ms: frames.filter((f) => f > 25).length,
    framesOver34ms: frames.filter((f) => f > 34).length,
    framesOver50ms: frames.filter((f) => f > 50).length,
    frameP95Ms: r1(sorted[Math.floor(sorted.length * 0.95)] ?? 0),
    frameMaxMs: r1(sorted[sorted.length - 1] ?? 0),
    idleTopFrames: idle.length,
    idleTopFramesOver25ms: idle.filter((f) => f > 25).length,
    clsDuringScroll: Math.round(data.shifts.reduce((a, s) => a + s.v, 0) * 10000) / 10000,
  };
  for (const k of WORK) res[`trace_${k}_ms`] = r1(work[k] ?? 0);
  await browser.close();
  return res;
}

async function main() {
  const out: Record<string, { runs: Result[]; median: Result }> = {};
  for (const p of PAGES) {
    const runs: Result[] = [];
    for (let i = 0; i < RUNS; i++) runs.push(await once(BASE + p.path));
    const keys = Object.keys(runs[0]!);
    const med: Result = {};
    for (const k of keys) med[k] = r1(median(runs.map((r) => r[k]!)));
    out[p.name] = { runs, median: med };
    console.log(`\n${p.name} (${p.path}) median of ${RUNS}`);
    console.log(med);
  }
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ base: BASE, cpuThrottle: CPU, device: 'Pixel 7', runs: RUNS, pages: out }, null, 2));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
