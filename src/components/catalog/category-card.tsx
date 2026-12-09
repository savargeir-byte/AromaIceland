import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { Category } from '@/lib/content/types';
import { ContentImage } from '@/components/ui/content-image';

export function CategoryCard({ category }: { category: Category }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-[linear-gradient(180deg,rgb(255_255_255/0.04),transparent_40%),var(--color-ink-700)] p-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] transition-[border-color,box-shadow,translate] duration-500 hover:-translate-y-1.5 hover:border-accent-soft/45 hover:shadow-[0_34px_60px_-30px_rgb(91_141_184/0.5)] focus-within:border-accent-soft/45 motion-reduce:hover:translate-y-0">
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
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong text-fg-muted transition-[color,background-color,border-color,transform] duration-500 group-hover:-rotate-45 group-hover:border-accent-strong group-hover:bg-accent-strong group-hover:text-white"
        >
          <ArrowUpRight className="size-4" />
        </span>
      </div>
    </article>
  );
}
