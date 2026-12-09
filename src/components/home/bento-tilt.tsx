'use client';

import { useEffect, useRef } from 'react';

/**
 * Behaviour for the bento tiles of the enclosing section:
 *
 *  - marks the section `data-inview` while it is on screen, so the slow
 *    ambient image drift only runs when someone can see it (CSS pauses it
 *    otherwise; browsers already pause animations in hidden tabs),
 *  - a subtle 3D tilt, a moving light and a small image parallax that follow
 *    the pointer – fine pointers (desktop) only, never with reduced motion,
 *  - the tilt is scaled by the section's animation intensity (data-intensity,
 *    Studio: Útlit → Hreyfing); `off` keeps the cards flat. The pointer
 *    spotlight (--mx/--my) still follows, so hover feedback never disappears.
 *
 * One delegated listener per section, at most one style write per frame.
 */
/** Tilt/parallax multiplier per animation intensity. */
const TILT_K: Record<string, number> = { off: 0, subtle: 0.5, standard: 1, expressive: 1.5 };

export function BentoTilt({ card: cardSelector = '.bento-card' }: { card?: string } = {}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = ref.current?.closest('[data-bento], [data-tilt-group]') as HTMLElement | null;
    if (!section || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => section.toggleAttribute('data-inview', Boolean(e?.isIntersecting)), { threshold: 0 });
    io.observe(section);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const section = ref.current?.closest('[data-bento], [data-tilt-group]') as HTMLElement | null;
    if (!section) return;
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const k = TILT_K[section.closest<HTMLElement>('[data-intensity]')?.dataset.intensity ?? 'standard'] ?? 1;
    let frame = 0;
    let card: HTMLElement | null = null;
    let px = 0.5;
    let py = 0.5;
    const apply = () => {
      frame = 0;
      if (!card) return;
      card.style.setProperty('--ry', `${((px - 0.5) * 6 * k).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${((0.5 - py) * 5 * k).toFixed(2)}deg`);
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      card.style.setProperty('--tx', ((px - 0.5) * 2 * k).toFixed(3));
      card.style.setProperty('--ty', ((py - 0.5) * 2 * k).toFixed(3));
    };
    const reset = (el: HTMLElement) => {
      for (const p of ['--rx', '--ry', '--mx', '--my', '--tx', '--ty']) el.style.removeProperty(p);
    };
    const onMove = (e: PointerEvent) => {
      const target = (e.target as HTMLElement).closest(cardSelector) as HTMLElement | null;
      if (card && card !== target) reset(card);
      card = target;
      if (!card) return;
      const r = card.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width;
      py = (e.clientY - r.top) / r.height;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      if (card) reset(card);
      card = null;
    };
    section.addEventListener('pointermove', onMove);
    section.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
    };
  }, [cardSelector]);

  return <span ref={ref} hidden />;
}
