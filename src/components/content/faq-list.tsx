import { Plus } from 'lucide-react';
import type { FaqItem } from '@/lib/content/types';

/** Accessible accordion using native <details>/<summary> – no client JavaScript. */
export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((f) => (
        <details key={f.id} className="group" data-testid="faq-item">
          <summary className="flex items-center justify-between gap-6 py-5 text-left text-fg transition-colors hover:text-white">
            <span className="font-medium">{f.question}</span>
            <Plus aria-hidden className="size-4 shrink-0 text-accent-soft transition-transform duration-300 group-open:rotate-45" />
          </summary>
          <p className="max-w-2xl pb-6 pr-10 text-fg-muted">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
