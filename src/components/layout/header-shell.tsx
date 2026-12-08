'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Sticky header: transparent over the hero, solid (blurred ink + hairline) once the page is scrolled. */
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
        'sticky top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter,box-shadow] duration-700 ease-[var(--ease-premium)]',
        scrolled
          ? 'border-line bg-ink-900/80 shadow-[0_20px_50px_-30px_rgb(4_2_9/0.9)] backdrop-blur-xl backdrop-saturate-150'
          : 'border-transparent bg-transparent',
      )}
    >
      {children}
    </header>
  );
}
