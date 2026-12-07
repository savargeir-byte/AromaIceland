import type { ReactNode } from 'react';
import type { ArtMotif } from '@/lib/content/types';
import { cn } from '@/lib/cn';

/**
 * Generated demonstration artwork.
 *
 * Deterministic SVG "still life" renders used instead of stock photography until
 * the owner supplies real photos. Pure SVG: no network requests, no layout shift,
 * tiny payload, crisp at any size.
 */

function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function Art({
  seed,
  hue,
  motif,
  title,
  className,
  decorative = false,
  bare = false,
}: {
  seed: number;
  hue: number;
  motif: ArtMotif;
  title?: string;
  className?: string;
  decorative?: boolean;
  /** Omit background and floor so the object can be layered over other content. */
  bare?: boolean;
}) {
  const rand = rng(seed);
  const id = `a${seed}-${hue}-${motif}`;
  const lightX = r1(25 + rand() * 30);
  const lightY = r1(18 + rand() * 18);
  const W = 400;
  const H = 500;
  const floorY = 392;

  const objectHue = hue + (rand() - 0.5) * 20;
  const bodyLight = `hsl(${objectHue} 22% ${34 + rand() * 10}%)`;
  const bodyDark = `hsl(${objectHue} 30% ${7 + rand() * 4}%)`;
  const rim = `hsl(${objectHue} 40% 70% / 0.55)`;

  let shape: ReactNode;
  let shadowW = 110;

  switch (motif) {
    case 'vessel': {
      const top = r1(120 + rand() * 60);
      const neck = r1(22 + rand() * 18);
      const w = r1(70 + rand() * 40);
      const mid = r1(top + (floorY - top) * (0.45 + rand() * 0.15));
      const base = floorY;
      shadowW = w * 1.25;
      shape = (
        <g>
          <path
            d={`M ${200 - neck} ${top} C ${200 - neck} ${top + 40}, ${200 - w} ${mid - 50}, ${200 - w} ${mid} C ${200 - w} ${mid + 60}, ${200 - w * 0.72} ${base}, ${200 - w * 0.5} ${base} L ${200 + w * 0.5} ${base} C ${200 + w * 0.72} ${base}, ${200 + w} ${mid + 60}, ${200 + w} ${mid} C ${200 + w} ${mid - 50}, ${200 + neck} ${top + 40}, ${200 + neck} ${top} Z`}
            fill={`url(#${id}-body)`}
          />
          <ellipse cx="200" cy={top} rx={neck} ry={neck * 0.28} fill={bodyDark} stroke={rim} strokeWidth="1" />
          <path
            d={`M ${200 - w * 0.62} ${mid - 30} C ${200 - w * 0.7} ${mid + 10}, ${200 - w * 0.6} ${mid + 60}, ${200 - w * 0.45} ${base - 20}`}
            stroke="white"
            strokeOpacity="0.09"
            strokeWidth="10"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      );
      break;
    }
    case 'candle': {
      const cw = r1(58 + rand() * 30);
      const ch = r1(110 + rand() * 90);
      const top = floorY - ch;
      shadowW = cw * 1.5;
      shape = (
        <g>
          <ellipse cx="200" cy={top - 58} rx="70" ry="80" fill={`url(#${id}-flameglow)`} />
          <rect x={200 - cw} y={top} width={cw * 2} height={ch} rx="6" fill={`url(#${id}-body)`} />
          <ellipse cx="200" cy={top} rx={cw} ry={cw * 0.22} fill={`hsl(${objectHue} 25% 22%)`} stroke={rim} strokeWidth="1" />
          <line x1="200" y1={top} x2="200" y2={top - 14} stroke="#1a1a1f" strokeWidth="2.5" strokeLinecap="round" />
          <path
            d={`M 200 ${top - 50} C 210 ${top - 34}, 211 ${top - 22}, 200 ${top - 13} C 189 ${top - 22}, 190 ${top - 34}, 200 ${top - 50} Z`}
            fill={`url(#${id}-flame)`}
          />
        </g>
      );
      break;
    }
    case 'textile': {
      const layers = 3 + Math.floor(rand() * 2);
      const lw = r1(130 + rand() * 20);
      const lh = 26;
      shadowW = lw * 1.1;
      shape = (
        <g>
          {Array.from({ length: layers }, (_, i) => {
            const y = floorY - (i + 1) * lh;
            const off = r1((rand() - 0.5) * 14);
            const l = 18 + i * 5 + rand() * 6;
            return (
              <g key={i}>
                <rect x={200 - lw + off} y={y} width={lw * 2} height={lh} rx="12" fill={`hsl(${objectHue + i * 6} 18% ${l}%)`} />
                <rect
                  x={200 - lw + off}
                  y={y}
                  width={lw * 2}
                  height={lh}
                  rx="12"
                  fill={`url(#${id}-weave)`}
                  opacity="0.5"
                />
                <rect x={200 - lw + off} y={y} width={lw * 2} height="3" rx="1.5" fill="white" opacity="0.06" />
              </g>
            );
          })}
        </g>
      );
      break;
    }
    case 'stone': {
      const sw = r1(120 + rand() * 30);
      shadowW = sw * 1.05;
      shape = (
        <g>
          <path
            d={`M ${200 - sw} ${floorY - 6} Q ${200 - sw} ${floorY - 34}, ${200 - sw + 30} ${floorY - 36} L ${200 + sw - 30} ${floorY - 40} Q ${200 + sw} ${floorY - 38}, ${200 + sw} ${floorY - 10} Q ${200 + sw} ${floorY}, ${200 + sw - 20} ${floorY} L ${200 - sw + 20} ${floorY} Q ${200 - sw} ${floorY}, ${200 - sw} ${floorY - 6} Z`}
            fill={`url(#${id}-body)`}
          />
          <ellipse cx={r1(200 - sw * 0.2)} cy={floorY - 76} rx="28" ry="28" fill={`hsl(${objectHue} 18% 30%)`} />
          <ellipse cx={r1(200 + sw * 0.35)} cy={floorY - 58} rx="18" ry="16" fill={`hsl(${objectHue} 15% 20%)`} />
          <ellipse cx={r1(200 - sw * 0.2 - 9)} cy={floorY - 86} rx="9" ry="6" fill="white" opacity="0.08" />
        </g>
      );
      break;
    }
    case 'box': {
      const bw = r1(95 + rand() * 25);
      const bh = r1(95 + rand() * 40);
      const depth = 28;
      const top = floorY - bh;
      shadowW = bw * 1.3;
      shape = (
        <g>
          <path d={`M ${200 - bw} ${top} L ${200 - bw + depth} ${top - depth} L ${200 + bw + depth} ${top - depth} L ${200 + bw} ${top} Z`} fill={`hsl(${objectHue} 22% 30%)`} />
          <path d={`M ${200 + bw} ${top} L ${200 + bw + depth} ${top - depth} L ${200 + bw + depth} ${floorY - depth} L ${200 + bw} ${floorY} Z`} fill={bodyDark} />
          <rect x={200 - bw} y={top} width={bw * 2} height={bh} fill={`url(#${id}-body)`} />
          <rect x={196} y={top} width="12" height={bh} fill={`hsl(${hue + 10} 55% 72%)`} opacity="0.85" />
          <path d={`M 202 ${top} L ${202 + depth} ${top - depth}`} stroke={`hsl(${hue + 10} 55% 72%)`} strokeWidth="12" opacity="0.7" />
          <path
            d={`M 202 ${top - 4} C 170 ${top - 40}, 160 ${top - 6}, 202 ${top - 4} C 240 ${top - 40}, 250 ${top - 6}, 202 ${top - 4} Z`}
            fill="none"
            stroke={`hsl(${hue + 10} 55% 78%)`}
            strokeWidth="5"
          />
        </g>
      );
      break;
    }
    case 'bloom': {
      shadowW = 120;
      shape = (
        <g>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2 + rand();
            return (
              <ellipse
                key={i}
                cx={r1(200 + Math.cos(a) * 46)}
                cy={r1(250 + Math.sin(a) * 46)}
                rx={r1(58 + rand() * 18)}
                ry={r1(30 + rand() * 12)}
                transform={`rotate(${r1((a * 180) / Math.PI)} ${r1(200 + Math.cos(a) * 46)} ${r1(250 + Math.sin(a) * 46)})`}
                fill={`hsl(${hue + i * 7} 45% ${30 + i * 5}% / 0.55)`}
              />
            );
          })}
          <circle cx="200" cy="250" r="16" fill={`hsl(${hue + 20} 60% 80% / 0.8)`} />
          <line x1="200" y1="300" x2="200" y2={floorY} stroke={`hsl(${hue} 15% 30%)`} strokeWidth="3" />
        </g>
      );
      break;
    }
    case 'aurora':
    default: {
      shadowW = 0;
      shape = (
        <g filter={`url(#${id}-blur)`} opacity="0.9">
          {Array.from({ length: 3 }, (_, i) => {
            const y = 150 + i * 55 + rand() * 30;
            return (
              <path
                key={i}
                d={`M -40 ${r1(y)} C 80 ${r1(y - 80 - rand() * 60)}, 220 ${r1(y + 60)}, 440 ${r1(y - 40 - rand() * 50)}`}
                stroke={`hsl(${hue + i * 18} 70% ${55 - i * 8}% / ${0.55 - i * 0.12})`}
                strokeWidth={r1(40 + rand() * 30)}
                fill="none"
                strokeLinecap="round"
              />
            );
          })}
        </g>
      );
    }
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn('block h-full w-full', className)}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : title}
      focusable="false"
    >
      <defs>
        <radialGradient id={`${id}-bg`} cx={`${lightX}%`} cy={`${lightY}%`} r="85%">
          <stop offset="0%" stopColor={`hsl(${hue} 45% 24%)`} />
          <stop offset="45%" stopColor={`hsl(${hue} 30% 11%)`} />
          <stop offset="100%" stopColor="#0d0d11" />
        </radialGradient>
        <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={`hsl(${hue} 18% 13%)`} />
          <stop offset="100%" stopColor="#0b0b0e" />
        </linearGradient>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={bodyDark} />
          <stop offset="32%" stopColor={bodyLight} />
          <stop offset="62%" stopColor={`hsl(${objectHue} 22% 18%)`} />
          <stop offset="100%" stopColor={bodyDark} />
        </linearGradient>
        <radialGradient id={`${id}-shadow`}>
          <stop offset="0%" stopColor="black" stopOpacity="0.7" />
          <stop offset="100%" stopColor="black" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-flameglow`}>
          <stop offset="0%" stopColor="#fde7c3" stopOpacity="0.35" />
          <stop offset="40%" stopColor={`hsl(${hue} 80% 70%)`} stopOpacity="0.12" />
          <stop offset="100%" stopColor="black" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-flame`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#fff7e6" />
          <stop offset="60%" stopColor="#fcd9a8" />
          <stop offset="100%" stopColor={`hsl(${hue} 80% 75%)`} />
        </linearGradient>
        <pattern id={`${id}-weave`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 3 H6" stroke="white" strokeOpacity="0.07" strokeWidth="1" />
        </pattern>
        <filter id={`${id}-blur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="22" />
        </filter>
      </defs>
      {!bare ? (
        <>
          <rect width={W} height={H} fill={`url(#${id}-bg)`} />
          <rect y={floorY - 2} width={W} height={H - floorY + 2} fill={`url(#${id}-floor)`} />
          <line x1="0" y1={floorY - 2} x2={W} y2={floorY - 2} stroke="white" strokeOpacity="0.05" />
        </>
      ) : null}
      {shadowW > 0 ? <ellipse cx="206" cy={floorY + 4} rx={r1(shadowW)} ry="14" fill={`url(#${id}-shadow)`} /> : null}
      {shape}
    </svg>
  );
}
