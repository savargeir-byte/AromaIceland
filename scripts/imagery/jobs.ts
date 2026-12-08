export interface Job {
  file: string;
  scene: string;
  variant: string;
  width: number;
  height: number;
  alpha?: boolean;
  webpQuality?: number;
  avifQuality?: number;
}
export const JOBS: Job[] = [
  { file: 'tile-toys', scene: 'toys', variant: 'main', width: 1600, height: 1000 },
  { file: 'tile-toys-mobile', scene: 'toys', variant: 'mobile', width: 900, height: 1125 },
  { file: 'tile-lubes', scene: 'lubes', variant: 'main', width: 1000, height: 1400 },
  { file: 'tile-lubes-mobile', scene: 'lubes', variant: 'mobile', width: 900, height: 1125 },
  { file: 'tile-all', scene: 'all', variant: 'main', width: 1200, height: 1200 },
  { file: 'tile-delivery', scene: 'delivery', variant: 'main', width: 1800, height: 900 },
  { file: 'tile-delivery-mobile', scene: 'delivery', variant: 'mobile', width: 900, height: 1125 },
  { file: 'tile-faq', scene: 'faq', variant: 'main', width: 1200, height: 1200 },
  { file: 'tile-about', scene: 'about', variant: 'main', width: 1600, height: 1000 },
  { file: 'tile-about-mobile', scene: 'about', variant: 'mobile', width: 900, height: 1125 },
  { file: 'hero-steel-1', scene: 'hero1', variant: 'main', width: 2400, height: 1350 },
  { file: 'hero-steel-1-mobile', scene: 'hero1', variant: 'mobile', width: 1080, height: 1440 },
  { file: 'hero-steel-2', scene: 'hero2', variant: 'main', width: 2400, height: 1350 },
  { file: 'hero-steel-2-mobile', scene: 'hero2', variant: 'mobile', width: 1080, height: 1440 },
  { file: 'fg-steel-orb', scene: 'orb', variant: 'main', width: 800, height: 800, alpha: true },
  { file: 'fg-glass-flacon', scene: 'flacon', variant: 'main', width: 600, height: 900, alpha: true },
];
export const manifestEntry = (j: Job) => ({ file: j.file, width: j.width, height: j.height });
