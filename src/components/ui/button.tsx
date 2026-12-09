import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[0.01em] whitespace-nowrap select-none ' +
  'transition-[background,color,border-color,box-shadow,transform,translate,scale] duration-300 ease-[var(--ease-premium)] ' +
  'focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent-soft ' +
  'disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45';

/**
 * `btn-primary` / `btn-secondary` (globals.css) carry the lit edge, glow and the
 * hover sheen; they are shared with plain <button>s styled via `buttonClasses`.
 */
const variants: Record<ButtonVariant, string> = {
  primary: 'btn-primary active:translate-y-px active:scale-[0.97]',
  secondary: 'btn-secondary active:translate-y-px active:scale-[0.97]',
  ghost: 'text-fg-muted hover:text-fg hover:bg-white/[0.06]',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-6 text-sm',
  lg: 'h-13 px-8 text-[0.95rem]',
};

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonProps = ComponentProps<'button'> & { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize };

export function ButtonLink({ variant = 'primary', size = 'md', className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
