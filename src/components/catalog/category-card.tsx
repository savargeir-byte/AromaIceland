import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { Category } from '@/lib/content/types';
import { ContentImage } from '@/components/ui/content-image';

export function CategoryCard({ category }: { category: Category }) {
  return (
    <article className="group relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-ink-800">
      <div className="relative aspect-[3/4]">
        <ContentImage
          image={category.image}
          decorative
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="transition-transform duration-[1400ms] ease-[var(--ease-premium)] group-hover:scale-[1.04]"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/20 to-transparent" />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
        <div>
          <h3 className="font-display text-2xl text-fg">
            <Link
              href={{ pathname: '/categories/[slug]', params: { slug: category.slug } }}
              className="after:absolute after:inset-0 after:content-['']"
            >
              {category.title}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-2 text-xs text-fg-muted">{category.description}</p>
        </div>
        <span
          aria-hidden
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line-strong text-fg-muted transition-colors duration-300 group-hover:border-accent-soft/60 group-hover:text-accent-soft"
        >
          <ArrowUpRight className="size-4" />
        </span>
      </div>
    </article>
  );
}
