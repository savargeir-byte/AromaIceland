'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Sticky header: over the hero it sits on a soft top shade (legible on any
 * photograph); once the page scrolls it becomes solid blurred ink with a lit
 * steel hairline underneath.
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <header
      data-scrolled={scrolled || undefined}
      className={cn(
        'sticky top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter,box-shadow] duration-500 ease-[var(--ease-premium)]',
        scrolled
          ? 'border-line bg-ink-900/85 shadow-[0_18px_40px_-24px_rgb(0_0_0/0.95)] backdrop-blur-xl backdrop-saturate-150'
          : 'border-transparent bg-[linear-gradient(to_bottom,rgb(4_6_10/0.7),rgb(4_6_10/0))]',
      )}
    >
      {children}
      <div
        aria-hidden
        className={cn('rule-glow absolute inset-x-0 -bottom-px transition-opacity duration-500', scrolled ? 'opacity-60' : 'opacity-0')}
      />
    </header>
  );
}
