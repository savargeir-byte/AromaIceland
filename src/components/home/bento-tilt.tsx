'use client';

import { useEffect, useRef } from 'react';

/**
 * Subtle 3D tilt + moving light for the bento tiles of the enclosing section.
 * Fine pointers only, never with reduced motion. One delegated listener per
 * section, at most one style write per animation frame.
 */
export function BentoTilt() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const section = ref.current?.closest('[data-bento]') as HTMLElement | null;
    if (!section) return;
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let card: HTMLElement | null = null;
    let px = 0.5;
    let py = 0.5;
    const apply = () => {
      frame = 0;
      if (!card) return;
      card.style.setProperty('--ry', `${((px - 0.5) * 7).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${((0.5 - py) * 6).toFixed(2)}deg`);
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    };
    const reset = (el: HTMLElement) => {
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    };
    const onMove = (e: PointerEvent) => {
      const target = (e.target as HTMLElement).closest('.bento-card') as HTMLElement | null;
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
  }, []);
  return <span ref={ref} hidden />;
}
