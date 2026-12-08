'use client';

import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';

type RevealState = 'idle' | 'pending' | 'in';

/**
 * Scroll-triggered reveal. React owns the state, so nothing is mutated behind
 * its back (no hydration mismatches):
 *
 *  - server render / no JavaScript / reduced motion: `idle` – fully visible,
 *  - after mount, an element that is still BELOW the viewport becomes
 *    `pending` (hidden) and is revealed (`in`) when it scrolls into view.
 *    Elements already on screen are never hidden, so nothing flashes.
 */
export function Reveal({
  as = 'div',
  index = 0,
  className,
  style,
  children,
  ...rest
}: {
  as?: 'div' | 'li';
  index?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, 'className' | 'style' | 'children'> &
  Record<`data-${string}`, string | undefined>) {
  const ref = useRef<HTMLElement | null>(null);
  const [state, setState] = useState<RevealState>('idle');

  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    setState('pending');
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setState('in');
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const props = {
    ...rest,
    className,
    'data-reveal': state,
    style: { ...style, '--reveal-i': index } as CSSProperties,
  };
  return as === 'li' ? (
    <li ref={(n) => void (ref.current = n)} {...props}>
      {children}
    </li>
  ) : (
    <div ref={(n) => void (ref.current = n)} {...props}>
      {children}
    </div>
  );
}
