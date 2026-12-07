import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

/** Typographic wordmark placeholder until the owner supplies the official logo files. */
export function Logo({ className, label }: { className?: string; label: string }) {
  return (
    <Link href="/" aria-label={label} className={cn('group inline-flex flex-col leading-none', className)}>
      <span className="font-display text-[1.6rem] font-medium tracking-[0.18em] text-fg transition-colors group-hover:text-white">
        AROMA
      </span>
      <span className="mt-0.5 pl-0.5 text-[0.58rem] font-medium tracking-[0.62em] text-accent-soft/90">ICELAND</span>
    </Link>
  );
}
