/**
 * Non-photographic Icelandic landscape (P07/P09 fallback): layered basalt
 * ridges, a glacier cap, low mist and an aurora ribbon in Midnight Steel
 * tones. Pure SVG drawn in code – no third-party imagery, no network request.
 * Used behind headers of pages that have no authorized photograph yet (the
 * owner can add one in Studio: Síður → Forsíðumynd).
 */
export function LandscapeArt({ uid = 'ls', className }: { uid?: string; className?: string }) {
  const g = (n: string) => `${uid}-${n}`;
  return (
    <svg aria-hidden viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className={className} focusable="false">
      <defs>
        <linearGradient id={g('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#030509" />
          <stop offset="0.55" stopColor="#0b1a2c" />
          <stop offset="1" stopColor="#10263f" />
        </linearGradient>
        <linearGradient id={g('aur')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#60a5fa" stopOpacity="0" />
          <stop offset="0.35" stopColor="#60a5fa" stopOpacity="0.35" />
          <stop offset="0.6" stopColor="#9fd3d6" stopOpacity="0.28" />
          <stop offset="1" stopColor="#9fd3d6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={g('far')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a4a72" />
          <stop offset="1" stopColor="#13253b" />
        </linearGradient>
        <linearGradient id={g('mid')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a3250" />
          <stop offset="1" stopColor="#0c1726" />
        </linearGradient>
        <linearGradient id={g('near')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f1b2a" />
          <stop offset="1" stopColor="#06080d" />
        </linearGradient>
        <linearGradient id={g('snow')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9f0f8" stopOpacity="0.85" />
          <stop offset="1" stopColor="#93c0ee" stopOpacity="0.1" />
        </linearGradient>
        <radialGradient id={g('moon')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#e9f0f8" stopOpacity="0.9" />
          <stop offset="0.25" stopColor="#93c0ee" stopOpacity="0.25" />
          <stop offset="1" stopColor="#93c0ee" stopOpacity="0" />
        </radialGradient>
        <filter id={g('blur')} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="26" />
        </filter>
      </defs>
      <rect width="1600" height="900" fill={`url(#${g('sky')})`} />
      {/* stars */}
      <g fill="#e9f0f8">
        {[
          [120, 90, 1.2], [260, 160, 0.9], [410, 70, 1.4], [560, 130, 0.8], [700, 60, 1.1], [860, 110, 0.9], [1010, 50, 1.3],
          [1160, 140, 0.8], [1300, 80, 1.2], [1450, 150, 1], [1540, 60, 0.8], [330, 240, 0.7], [940, 220, 0.7], [1220, 250, 0.9],
        ].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} opacity={0.35 + (r! - 0.7) * 0.6} />
        ))}
      </g>
      <circle cx="1240" cy="190" r="120" fill={`url(#${g('moon')})`} />
      {/* aurora ribbon */}
      <g className="landscape-aurora" filter={`url(#${g('blur')})`}>
        <path d="M-50 330 C 250 180, 520 360, 820 240 S 1350 120, 1650 260 L 1650 330 C 1350 200, 1100 330, 820 320 S 300 280, -50 400 Z" fill={`url(#${g('aur')})`} />
      </g>
      {/* far ridge with glacier cap */}
      <path d="M0 560 L120 520 L210 540 L330 470 L420 500 L560 410 L640 440 L760 380 L880 450 L1000 420 L1110 470 L1240 400 L1360 450 L1480 420 L1600 470 L1600 900 L0 900 Z" fill={`url(#${g('far')})`} />
      <path d="M560 410 L640 440 L700 412 L760 380 L820 414 L790 420 L740 404 L690 432 L640 452 L600 430 Z M1240 400 L1300 428 L1270 432 L1240 418 L1205 436 L1185 428 Z" fill={`url(#${g('snow')})`} />
      {/* mist */}
      <rect className="landscape-mist" x="-100" y="500" width="1800" height="120" fill="#93c0ee" opacity="0.06" filter={`url(#${g('blur')})`} />
      {/* middle ridge */}
      <path d="M0 640 L140 600 L260 630 L400 560 L520 600 L660 540 L780 590 L930 550 L1060 610 L1200 560 L1330 610 L1460 580 L1600 620 L1600 900 L0 900 Z" fill={`url(#${g('mid')})`} />
      {/* near basalt shore */}
      <path d="M0 760 L180 720 L340 750 L520 700 L700 740 L880 705 L1060 745 L1240 710 L1420 742 L1600 720 L1600 900 L0 900 Z" fill={`url(#${g('near')})`} />
      {/* horizon glint */}
      <path d="M0 702 L1600 702" stroke="#93c0ee" strokeOpacity="0.18" strokeWidth="1" />
    </svg>
  );
}
