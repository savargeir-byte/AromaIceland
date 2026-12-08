import { Plus } from 'lucide-react';
import type { FaqItem } from '@/lib/content/types';

/** Accessible accordion using native <details>/<summary> – no client JavaScript. */
export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((f) => (
        <details key={f.id} className="group" data-testid="faq-item">
          <summary className="flex items-center justify-between gap-6 py-5 text-left text-fg transition-colors hover:text-white">
            <span className="text-[1.05rem] font-semibold tracking-[-0.01em]">{f.question}</span>
            <span
              aria-hidden
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line-strong text-accent-soft transition-[background-color,border-color,color,transform] duration-300 group-open:rotate-45 group-open:border-accent-strong group-open:bg-accent-strong group-open:text-white group-hover:border-accent-soft/60"
            >
              <Plus className="size-4" />
            </span>
          </summary>
          <p className="max-w-2xl pb-6 pr-12 leading-relaxed text-fg-muted">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
