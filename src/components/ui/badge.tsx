import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'accent' | 'solid' | 'sale' | 'demo' | 'warning';

const tones: Record<Tone, string> = {
  neutral: 'bg-white/[0.06] text-fg-muted border-line',
  accent: 'bg-accent/20 text-accent-pale border-accent/40',
  /** Dark and opaque: legible on light product photographs. */
  solid: 'bg-ink-900/90 text-fg border-white/10',
  sale: 'bg-accent text-white border-transparent',
  demo: 'bg-ink-900/85 text-fg-muted border-line-strong',
  warning: 'bg-warning/10 text-warning border-warning/30',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.68rem] font-medium uppercase leading-none tracking-[0.14em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
