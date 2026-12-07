import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'accent' | 'sale' | 'demo' | 'warning';

const tones: Record<Tone, string> = {
  neutral: 'bg-white/[0.06] text-fg-muted border-line',
  accent: 'bg-accent/15 text-accent-soft border-accent/30',
  sale: 'bg-accent-soft text-ink-900 border-transparent',
  demo: 'bg-ink-900/70 text-fg-muted border-line-strong backdrop-blur-sm',
  warning: 'bg-warning/10 text-warning border-warning/30',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.7rem] font-medium uppercase tracking-[0.12em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
