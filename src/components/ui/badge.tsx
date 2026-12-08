import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'accent' | 'solid' | 'sale' | 'demo' | 'warning';

const tones: Record<Tone, string> = {
  neutral: 'bg-white/[0.06] text-fg-muted border-line-strong',
  accent: 'bg-accent/15 text-accent-pale border-accent-soft/40',
  /** Dark and opaque: legible on light product photographs. */
  solid: 'bg-ink-900/90 text-fg border-white/10 shadow-[0_4px_14px_-6px_rgb(0_0_0/0.6)]',
  /** White on accent-strong (6.7:1). */
  sale: 'bg-accent-strong text-white border-accent-soft/50 shadow-[0_4px_16px_-6px_rgb(139_92_246/0.7)]',
  demo: 'bg-ink-900/85 text-fg-muted border-line-strong',
  warning: 'bg-warning/10 text-warning border-warning/30',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.68rem] font-semibold uppercase leading-none tracking-[0.14em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
