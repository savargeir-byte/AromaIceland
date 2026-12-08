/**
 * Motion evidence (P19): short screen recordings of the cinematic hero and the
 * bento tiles, made with Playwright's built-in video recorder.
 *
 *   npx tsx scripts/record.ts [--base http://localhost:3417] [--out reports/recordings]
 *
 * Produces hero-desktop.webm, hero-mobile.webm and bento-hover-scroll.webm.
 * Playwright needs its bundled ffmpeg for video; when that is unavailable the
 * script falls back to a numbered JPEG frame sequence in <out>/<name>/.
 */
import type { Browser, BrowserContextOptions, Page } from '@playwright/test';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser } from './lib/browser';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback;
};
const BASE = arg('base', 'http://localhost:3417');
const OUT = arg('out', 'reports/recordings');

type Clip = {
  name: string;
  viewport: { width: number; height: number };
  run: (page: Page) => Promise<void>;
};

const clips: Clip[] = [
  {
    name: 'hero-desktop',
    viewport: { width: 1440, height: 900 },
    run: async (page) => {
      await page.goto(`${BASE}/is`, { waitUntil: 'networkidle' });
      // Parallax: sweep the pointer across the hero, then let a scene change happen.
      for (let i = 0; i <= 40; i++) {
        await page.mouse.move(300 + i * 25, 250 + Math.sin(i / 5) * 160);
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(8500);
      await page.getByTestId('hero-pause').click();
      await page.waitForTimeout(1200);
      await page.getByTestId('hero-pause').click();
      await page.waitForTimeout(1500);
    },
  },
  {
    name: 'hero-mobile',
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await page.goto(`${BASE}/is`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(11_000);
    },
  },
  {
    name: 'bento-hover-scroll',
    viewport: { width: 1440, height: 900 },
    run: async (page) => {
      await page.goto(`${BASE}/is`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      for (let y = 0; y <= 1000; y += 50) {
        await page.mouse.wheel(0, 50);
        await page.waitForTimeout(45);
      }
      await page.waitForTimeout(800);
      const tiles = page.getByTestId('bento-tile');
      const n = await tiles.count();
      for (let i = 0; i < n; i++) {
        const box = await tiles.nth(i).boundingBox();
        if (!box) continue;
        for (let s = 0; s <= 12; s++) {
          await page.mouse.move(box.x + (box.width * s) / 12, box.y + box.height * (0.3 + (s % 4) * 0.12));
          await page.waitForTimeout(40);
        }
        await page.waitForTimeout(500);
      }
      for (let y = 0; y <= 2400; y += 60) {
        await page.mouse.wheel(0, 60);
        await page.waitForTimeout(40);
      }
      await page.waitForTimeout(1000);
    },
  },
];

async function recordVideo(browser: Browser, clip: Clip): Promise<boolean> {
  const dir = path.join(OUT, `.tmp-${clip.name}`);
  const options: BrowserContextOptions = {
    viewport: clip.viewport,
    recordVideo: { dir, size: clip.viewport.width > 800 ? { width: 1280, height: 800 } : clip.viewport },
  };
  try {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await clip.run(page);
    await context.close();
    const file = readdirSync(dir).find((f) => f.endsWith('.webm'));
    if (!file) return false;
    renameSync(path.join(dir, file), path.join(OUT, `${clip.name}.webm`));
    rmSync(dir, { recursive: true, force: true });
    return true;
  } catch (e) {
    console.warn(`video recording unavailable for ${clip.name}: ${(e as Error).message.split('\n')[0]}`);
    rmSync(dir, { recursive: true, force: true });
    return false;
  }
}

/** Fallback: JPEG frames every ~250 ms while the clip runs. */
async function recordFrames(browser: Browser, clip: Clip) {
  const dir = path.join(OUT, clip.name);
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const context = await browser.newContext({ viewport: clip.viewport });
  const page = await context.newPage();
  let frame = 0;
  let stop = false;
  const grab = (async () => {
    while (!stop) {
      await page.screenshot({ path: path.join(dir, `${String(frame++).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 70 }).catch(() => undefined);
      await page.waitForTimeout(250).catch(() => undefined);
    }
  })();
  await clip.run(page);
  stop = true;
  await grab;
  await context.close();
  console.log(`${clip.name}: ${frame} frames in ${dir}`);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await launchBrowser();
  for (const clip of clips) {
    const ok = await recordVideo(browser, clip);
    if (ok) console.log(`${clip.name}: ${path.join(OUT, `${clip.name}.webm`)}`);
    else await recordFrames(browser, clip);
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
