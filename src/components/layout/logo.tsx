import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

/**
 * Typographic wordmark. The official logo from the old site is a small blue-on-white
 * raster (public/media/site/aroma-iceland-logo.jpg, used in structured data); a vector
 * version for the dark header is an owner review item.
 */
export function Logo({ className, label }: { className?: string; label: string }) {
  return (
    <Link href="/" className={cn('group inline-flex flex-col leading-none', className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden className="font-display text-[1.6rem] font-medium tracking-[0.18em] text-fg transition-colors group-hover:text-white">
        AROMA
      </span>
      <span aria-hidden className="mt-0.5 pl-0.5 text-[0.58rem] font-medium tracking-[0.62em] text-accent-soft/90">ICELAND</span>
    </Link>
  );
}
