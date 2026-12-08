import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { Category } from '@/lib/content/types';
import { ContentImage } from '@/components/ui/content-image';

export function CategoryCard({ category }: { category: Category }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-ink-800/70 p-2.5 transition-[border-color,box-shadow] duration-500 hover:border-accent-soft/35 hover:shadow-[0_30px_60px_-30px_rgb(147_51_234/0.55)]">
      <div className="photo-plate relative aspect-[4/3.4] rounded-[calc(var(--radius-card)-0.5rem)]">
        <ContentImage
          image={category.image}
          decorative
          sizes="(min-width: 1024px) 30vw, 50vw"
          className="transition-transform duration-[1400ms] ease-[var(--ease-premium)] group-hover:scale-[1.05]"
        />
      </div>
      <div className="flex items-end justify-between gap-3 px-3 pb-3 pt-5">
        <div className="min-w-0">
          <h3 className="font-display text-2xl text-fg md:text-3xl">
            <Link
              href={{ pathname: '/categories/[slug]', params: { slug: category.slug } }}
              className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent-soft"
            >
              {category.title}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-2 text-sm text-fg-muted">{category.description}</p>
        </div>
        <span
          aria-hidden
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong text-fg-muted transition-[color,background-color,transform] duration-500 group-hover:-rotate-45 group-hover:bg-fg group-hover:text-ink-900"
        >
          <ArrowUpRight className="size-4" />
        </span>
      </div>
    </article>
  );
}
