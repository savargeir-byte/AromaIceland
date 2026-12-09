import { Info, TriangleAlert } from 'lucide-react';
import type { PortableBlock } from '@/lib/content/types';
import { cn } from '@/lib/cn';

/** Anchor id of the i-th block when it is a level-2 heading (used by the page's table of contents). */
export const headingId = (i: number) => `section-${i + 1}`;

/** Level-2 headings of a body, for the "On this page" navigation. */
export function bodyHeadings(blocks: PortableBlock[]): { id: string; text: string }[] {
  return blocks.flatMap((b, i) => (b.type === 'heading' && b.level === 2 ? [{ id: headingId(i), text: b.text }] : []));
}

export function PageBody({ blocks }: { blocks: PortableBlock[] }) {
  return (
    <div className="prose-aroma">
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'heading':
            return b.level === 2 ? (
              <h2 key={i} id={headingId(i)}>
                {b.text}
              </h2>
            ) : (
              <h3 key={i}>{b.text}</h3>
            );
          case 'paragraph':
            return <p key={i}>{b.text}</p>;
          case 'list':
            return (
              <ul key={i}>
                {b.items.map((it, j) => (
                  <li key={j}>{it}</li>
                ))}
              </ul>
            );
          case 'notice': {
            const Icon = b.tone === 'warning' ? TriangleAlert : Info;
            return (
              <div
                key={i}
                role="note"
                className={cn(
                  'my-6 flex gap-3 rounded-2xl border p-5 text-sm',
                  b.tone === 'warning' ? 'border-warning/30 bg-warning/5 text-warning' : 'border-accent/25 bg-accent/5 text-accent-soft',
                )}
              >
                <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
                <p>{b.text}</p>
              </div>
            );
          }
          default:
            return null;
        }
      })}
    </div>
  );
}
