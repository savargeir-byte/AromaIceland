import type { ReactNode } from 'react';
import type { HeroArt } from '@/lib/content/types';
import { cn } from '@/lib/cn';

/**
 * Generated, neutral artwork for the cinematic hero, bento tiles and section
 * imagery: perfume / aroma themed still-life objects rendered as pure SVG.
 * No photographs, no network requests, crisp at every size, a few KB each.
 *
 * Server component: gradient ids are namespaced with `uid` so several copies
 * of the same motif can share a page.
 */

type Props = { motif: HeroArt; uid: string; className?: string; title?: string };

export function HeroArtwork({ motif, uid, className, title }: Props) {
  const id = (s: string) => `${uid}-${s}`;
  const url = (s: string) => `url(#${id(s)})`;
  const a11y = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const };

  let viewBox = '0 0 400 500';
  let body: ReactNode;

  switch (motif) {
    case 'flacon':
      body = (
        <>
          <defs>
            <radialGradient id={id('glow')} cx="50%" cy="62%" r="50%">
              <stop offset="0" stopColor="#c084fc" stopOpacity="0.55" />
              <stop offset="0.45" stopColor="#9333ea" stopOpacity="0.18" />
              <stop offset="1" stopColor="#9333ea" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={id('glass')} x1="0" x2="1">
              <stop offset="0" stopColor="#1b0c30" stopOpacity="0.95" />
              <stop offset="0.16" stopColor="#6d28d9" stopOpacity="0.5" />
              <stop offset="0.42" stopColor="#e9d5ff" stopOpacity="0.16" />
              <stop offset="0.6" stopColor="#c084fc" stopOpacity="0.1" />
              <stop offset="0.86" stopColor="#581c87" stopOpacity="0.55" />
              <stop offset="1" stopColor="#12071f" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id={id('liquid')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#c084fc" stopOpacity="0.75" />
              <stop offset="0.35" stopColor="#9333ea" stopOpacity="0.72" />
              <stop offset="1" stopColor="#3b0764" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id={id('liquidSide')} x1="0" x2="1">
              <stop offset="0" stopColor="#12071f" stopOpacity="0.7" />
              <stop offset="0.3" stopColor="#12071f" stopOpacity="0" />
              <stop offset="0.75" stopColor="#12071f" stopOpacity="0" />
              <stop offset="1" stopColor="#12071f" stopOpacity="0.75" />
            </linearGradient>
            <linearGradient id={id('cap')} x1="0" x2="1">
              <stop offset="0" stopColor="#2e1065" />
              <stop offset="0.18" stopColor="#a78bfa" />
              <stop offset="0.3" stopColor="#f5f3ff" />
              <stop offset="0.46" stopColor="#7c3aed" />
              <stop offset="0.7" stopColor="#3b0764" />
              <stop offset="0.86" stopColor="#c4b5fd" />
              <stop offset="1" stopColor="#1e0b36" />
            </linearGradient>
            <linearGradient id={id('shine')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
              <stop offset="0.6" stopColor="#fff" stopOpacity="0.12" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={id('floor')} cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#c084fc" stopOpacity="0.45" />
              <stop offset="1" stopColor="#c084fc" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="200" cy="300" rx="200" ry="220" fill={url('glow')} />
          <ellipse cx="200" cy="468" rx="150" ry="18" fill={url('floor')} />
          {/* body */}
          <path d="M118 214c0-22 14-36 36-38h92c22 2 36 16 36 38l10 208c0 24-16 40-40 42H148c-24-2-40-18-40-42z" fill={url('glass')} />
          {/* liquid */}
          <path d="M113 282c30 8 60 10 87 10s57-2 87-10l5 140c0 22-14 36-36 38H144c-22-2-36-16-36-38z" fill={url('liquid')} />
          <path d="M113 282c30 8 60 10 87 10s57-2 87-10l5 140c0 22-14 36-36 38H144c-22-2-36-16-36-38z" fill={url('liquidSide')} />
          <ellipse cx="200" cy="286" rx="87" ry="9" fill="#e9d5ff" opacity="0.38" />
          {/* glass edge + rim light */}
          <path d="M118 214c0-22 14-36 36-38h92c22 2 36 16 36 38l10 208c0 24-16 40-40 42H148c-24-2-40-18-40-42z" fill="none" stroke="#e9d5ff" strokeOpacity="0.38" strokeWidth="1.5" />
          <path d="M276 204c6 8 7 18 7 28l9 190c0 16-8 28-20 34" fill="none" stroke="#f5f3ff" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
          {/* engraved panel */}
          <rect x="158" y="330" width="84" height="64" rx="4" fill="none" stroke="#f5f3ff" strokeOpacity="0.22" />
          <path d="M172 362h56" stroke="#f5f3ff" strokeOpacity="0.28" />
          {/* highlight strip */}
          <path d="M134 214c2-12 9-20 20-22l-4 248c-14-4-22-14-22-28z" fill={url('shine')} opacity="0.55" />
          <ellipse cx="150" cy="234" rx="6" ry="20" fill="#fff" opacity="0.45" />
          {/* neck */}
          <rect x="176" y="142" width="48" height="38" rx="6" fill={url('glass')} stroke="#e9d5ff" strokeOpacity="0.35" />
          {/* cap */}
          <path d="M150 74c0-8 6-14 14-14h72c8 0 14 6 14 14v62c0 6-4 10-10 10h-80c-6 0-10-4-10-10z" fill={url('cap')} />
          <path d="M150 92h100M150 120h100" stroke="#12071f" strokeOpacity="0.35" />
          <path d="M160 64h80" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
        </>
      );
      break;

    case 'orb':
      viewBox = '0 0 400 400';
      body = (
        <>
          <defs>
            <radialGradient id={id('aura')} cx="50%" cy="50%" r="50%">
              <stop offset="0.55" stopColor="#9333ea" stopOpacity="0.35" />
              <stop offset="1" stopColor="#9333ea" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={id('body')} cx="36%" cy="30%" r="78%">
              <stop offset="0" stopColor="#faf5ff" stopOpacity="0.95" />
              <stop offset="0.16" stopColor="#d8b4fe" stopOpacity="0.8" />
              <stop offset="0.48" stopColor="#7e22ce" stopOpacity="0.75" />
              <stop offset="0.8" stopColor="#3b0764" stopOpacity="0.92" />
              <stop offset="1" stopColor="#140621" />
            </radialGradient>
            <radialGradient id={id('caustic')} cx="66%" cy="76%" r="40%">
              <stop offset="0" stopColor="#f5d0fe" stopOpacity="0.75" />
              <stop offset="1" stopColor="#f5d0fe" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={id('spec')} cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="200" cy="200" r="198" fill={url('aura')} />
          <circle cx="200" cy="200" r="128" fill={url('body')} />
          <circle cx="200" cy="200" r="128" fill={url('caustic')} />
          <circle cx="200" cy="200" r="127" fill="none" stroke="#f3e8ff" strokeOpacity="0.4" strokeWidth="1.5" />
          <path d="M108 250a128 128 0 0 0 184 30" fill="none" stroke="#fae8ff" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="156" cy="146" rx="40" ry="24" transform="rotate(-32 156 146)" fill={url('spec')} opacity="0.85" />
          <circle cx="250" cy="122" r="5" fill="#fff" opacity="0.7" />
        </>
      );
      break;

    case 'silk':
      body = (
        <>
          <defs>
            <linearGradient id={id('s1')} x1="0" y1="0" x2="1" y2="0.6">
              <stop offset="0" stopColor="#2e1065" />
              <stop offset="0.28" stopColor="#a855f7" />
              <stop offset="0.44" stopColor="#f5f3ff" />
              <stop offset="0.56" stopColor="#c084fc" />
              <stop offset="0.78" stopColor="#581c87" />
              <stop offset="1" stopColor="#1e0b36" />
            </linearGradient>
            <linearGradient id={id('s2')} x1="1" y1="0" x2="0" y2="0.8">
              <stop offset="0" stopColor="#1e0b36" />
              <stop offset="0.4" stopColor="#7e22ce" />
              <stop offset="0.58" stopColor="#e9d5ff" />
              <stop offset="0.76" stopColor="#6b21a8" />
              <stop offset="1" stopColor="#12071f" />
            </linearGradient>
            <radialGradient id={id('fade')} cx="50%" cy="50%" r="50%">
              <stop offset="0.55" stopColor="#fff" />
              <stop offset="1" stopColor="#000" />
            </radialGradient>
            <mask id={id('m')} maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="500">
              <rect width="400" height="500" fill={url('fade')} />
            </mask>
            <radialGradient id={id('g')} cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#a855f7" stopOpacity="0.4" />
              <stop offset="1" stopColor="#a855f7" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="200" cy="250" rx="200" ry="240" fill={url('g')} />
          <g mask={url('m')}>
            <path d="M10 430C60 330 120 300 170 250S250 120 380 60c-60 70-90 140-150 190S120 380 60 470z" fill={url('s2')} opacity="0.8" />
            <path d="M0 360C70 300 150 330 200 270s80-170 200-200c-70 60-70 170-150 230S90 380 20 420z" fill={url('s1')} />
            <path d="M0 360C70 300 150 330 200 270s80-170 200-200" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.4" />
            <path d="M20 420C90 380 170 360 250 300" fill="none" stroke="#e9d5ff" strokeOpacity="0.35" strokeWidth="1" />
          </g>
        </>
      );
      break;
    case 'petals': {
      const petals = [0, 72, 144, 216, 288];
      body = (
        <>
          <defs>
            <linearGradient id={id('p')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fdf4ff" stopOpacity="0.95" />
              <stop offset="0.45" stopColor="#e879f9" stopOpacity="0.7" />
              <stop offset="1" stopColor="#6b21a8" stopOpacity="0.9" />
            </linearGradient>
            <radialGradient id={id('core')} cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#fff7ed" />
              <stop offset="0.5" stopColor="#f0abfc" stopOpacity="0.8" />
              <stop offset="1" stopColor="#a855f7" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={id('g')} cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#c084fc" stopOpacity="0.45" />
              <stop offset="1" stopColor="#c084fc" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="200" cy="240" r="200" fill={url('g')} />
          <g transform="translate(200 240)">
            {petals.map((r) => (
              <g key={r} transform={`rotate(${r})`}>
                <path d="M0 0C-38-40-46-118 0-170 46-118 38-40 0 0z" fill={url('p')} opacity="0.88" />
                <path d="M0-12C-6-60-4-120 0-160" stroke="#fff" strokeOpacity="0.45" fill="none" />
              </g>
            ))}
            <circle r="34" fill={url('core')} />
          </g>
          <circle cx="92" cy="96" r="7" fill="#f5d0fe" opacity="0.75" />
          <circle cx="318" cy="430" r="5" fill="#f5d0fe" opacity="0.6" />
          <circle cx="330" cy="88" r="3" fill="#fff" opacity="0.8" />
        </>
      );
      break;
    }

    case 'smoke':
      body = (
        <>
          <defs>
            <linearGradient id={id('w')} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#c084fc" stopOpacity="0" />
              <stop offset="0.3" stopColor="#c084fc" stopOpacity="0.55" />
              <stop offset="0.7" stopColor="#f5f3ff" stopOpacity="0.45" />
              <stop offset="1" stopColor="#f5f3ff" stopOpacity="0" />
            </linearGradient>
            <filter id={id('blur')} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <radialGradient id={id('g')} cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#9333ea" stopOpacity="0.5" />
              <stop offset="1" stopColor="#9333ea" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="200" cy="330" rx="200" ry="170" fill={url('g')} />
          <g filter={url('blur')} fill="none" strokeLinecap="round">
            <path d="M200 500c-40-80 60-120 20-200s-70-120 10-220" stroke={url('w')} strokeWidth="46" opacity="0.7" />
            <path d="M160 500c30-90-60-140-10-220s90-110 40-230" stroke={url('w')} strokeWidth="28" opacity="0.55" />
            <path d="M250 500c50-70-30-150 30-230s10-140 60-210" stroke={url('w')} strokeWidth="22" opacity="0.45" />
          </g>
          <g fill="none" strokeLinecap="round">
            <path d="M205 470c-30-70 50-110 18-190s-60-110 6-200" stroke="#f5f3ff" strokeOpacity="0.35" strokeWidth="1.4" />
            <path d="M168 480c24-80-50-130-8-210s76-100 36-220" stroke="#e9d5ff" strokeOpacity="0.25" strokeWidth="1" />
          </g>
        </>
      );
      break;

    case 'halo':
      viewBox = '0 0 400 400';
      body = (
        <>
          <defs>
            <radialGradient id={id('core')} cx="50%" cy="50%" r="50%">
              <stop offset="0.42" stopColor="#9333ea" stopOpacity="0" />
              <stop offset="0.6" stopColor="#c084fc" stopOpacity="0.42" />
              <stop offset="0.66" stopColor="#f5f3ff" stopOpacity="0.55" />
              <stop offset="0.72" stopColor="#c084fc" stopOpacity="0.3" />
              <stop offset="1" stopColor="#581c87" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={id('arc')} x1="0" x2="1">
              <stop offset="0" stopColor="#f5f3ff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#f5f3ff" stopOpacity="0.9" />
              <stop offset="1" stopColor="#f5f3ff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle cx="200" cy="200" r="196" fill={url('core')} />
          <circle cx="200" cy="200" r="150" fill="none" stroke="#e9d5ff" strokeOpacity="0.18" />
          <circle cx="200" cy="200" r="176" fill="none" stroke="#e9d5ff" strokeOpacity="0.1" strokeDasharray="2 10" />
          <path d="M70 160a136 136 0 0 1 200-90" fill="none" stroke={url('arc')} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M330 250a136 136 0 0 1-150 82" fill="none" stroke={url('arc')} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="270" cy="70" r="4" fill="#fff" />
          <circle cx="94" cy="290" r="2.5" fill="#f5f3ff" opacity="0.8" />
        </>
      );
      break;

    case 'prism':
      body = (
        <>
          <defs>
            <linearGradient id={id('f1')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f5f3ff" stopOpacity="0.9" />
              <stop offset="1" stopColor="#a855f7" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id={id('f2')} x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7e22ce" stopOpacity="0.85" />
              <stop offset="1" stopColor="#2e1065" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id={id('f3')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#c084fc" stopOpacity="0.7" />
              <stop offset="1" stopColor="#4c1d95" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id={id('beam')} x1="0" x2="1">
              <stop offset="0" stopColor="#f5d0fe" stopOpacity="0.7" />
              <stop offset="1" stopColor="#f5d0fe" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={id('g')} cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#a855f7" stopOpacity="0.45" />
              <stop offset="1" stopColor="#a855f7" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="200" cy="270" rx="200" ry="220" fill={url('g')} />
          <path d="M218 280l190-60v24z" fill={url('beam')} opacity="0.55" />
          <path d="M218 290l190 10v22z" fill={url('beam')} opacity="0.35" />
          <path d="M218 300l170 90v20z" fill={url('beam')} opacity="0.25" />
          <path d="M200 70l110 150-110 230L90 220z" fill={url('f2')} />
          <path d="M200 70l110 150-110 40z" fill={url('f1')} />
          <path d="M200 70L90 220l110 40z" fill={url('f3')} />
          <path d="M90 220l110 40v190z" fill={url('f2')} />
          <path d="M90 220l110 40v190z" fill={url('f1')} opacity="0.18" />
          <path d="M200 260l110-40-110 230z" fill={url('f3')} opacity="0.75" />
          <path d="M200 70l110 150-110 230L90 220z" fill="none" stroke="#f5f3ff" strokeOpacity="0.45" />
          <path d="M90 220l110 40 110-40M200 260v190M200 70v190" stroke="#f5f3ff" strokeOpacity="0.25" />
          <circle cx="230" cy="130" r="4" fill="#fff" />
        </>
      );
      break;
  }

  return (
    <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet" className={cn('h-auto w-full overflow-visible', className)} {...a11y}>
      {title ? <title>{title}</title> : null}
      {body}
    </svg>
  );
}

/** Ambient backdrop for an art-filled frame (tiles, section panels). */
export function ArtBackdrop({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'absolute inset-0 bg-[radial-gradient(90%_70%_at_70%_10%,var(--l1),transparent_70%),radial-gradient(80%_60%_at_0%_100%,var(--l3),transparent_70%),linear-gradient(160deg,#1e1132,#08060f)]',
        className,
      )}
    />
  );
}
