import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

/**
 * Typographic wordmark. The official logo from the old site is a small blue-on-white
 * raster (public/media/site/aroma-iceland-logo.jpg, used in structured data); a vector
 * version for the dark header is an owner review item.
 */
export function Logo({ className, label }: { className?: string; label: string }) {
  return (
    <Link href="/" className={cn('group inline-flex flex-col rounded-md leading-none', className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden className="text-[1.3rem] font-semibold tracking-[0.3em] text-fg transition-colors group-hover:text-white">
        AROMA
      </span>
      <span aria-hidden className="mt-1 flex items-center gap-1.5 pl-px text-[0.52rem] font-semibold tracking-[0.62em] text-accent-soft">
        <span className="h-px w-3 bg-accent-soft/70" />
        ICELAND
      </span>
    </Link>
  );
}
