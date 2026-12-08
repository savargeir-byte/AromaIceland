import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { AccentTitle } from './accent-title';
import { Reveal } from './reveal';

export function SectionHeading({
  eyebrow,
  title,
  intro,
  action,
  id,
  as: Tag = 'h2',
  stacked = false,
  size = 'lg',
  align = 'start',
  className,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  action?: ReactNode;
  id?: string;
  as?: 'h1' | 'h2';
  /** Keep the action below the heading on every breakpoint. */
  stacked?: boolean;
  size?: 'md' | 'lg';
  align?: 'start' | 'center';
  className?: string;
}) {
  return (
    <Reveal
      className={cn(
        'flex flex-col gap-6',
        !stacked && align === 'start' && 'md:flex-row md:items-end md:justify-between',
        align === 'center' && 'items-center text-center',
        className,
      )}
    >
      <div className={cn('max-w-3xl', align === 'center' && 'mx-auto')}>
        {eyebrow ? <p className={cn('eyebrow mb-5', align === 'start' && 'eyebrow-rule')}>{eyebrow}</p> : null}
        <Tag id={id} className={cn('font-display text-fg', size === 'lg' ? 'text-display-lg' : 'text-display-md')}>
          <AccentTitle text={title} />
        </Tag>
        {intro ? <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">{intro}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </Reveal>
  );
}
