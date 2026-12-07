import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function SectionHeading({
  eyebrow,
  title,
  intro,
  action,
  id,
  as: Tag = 'h2',
  stacked = false,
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
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-6', !stacked && 'md:flex-row md:items-end md:justify-between', className)}>
      <div className="max-w-2xl">
        {eyebrow ? <p className="eyebrow mb-4">{eyebrow}</p> : null}
        <Tag id={id} className="font-display text-display-md text-fg">
          {title}
        </Tag>
        {intro ? <p className="mt-4 text-fg-muted">{intro}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
