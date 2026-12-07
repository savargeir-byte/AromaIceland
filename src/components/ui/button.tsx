import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-wide whitespace-nowrap select-none ' +
  'transition-[background,color,border-color,box-shadow,transform] duration-300 ease-[var(--ease-premium)] ' +
  'disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45';

const variants: Record<ButtonVariant, string> = {
  primary:
    'text-white bg-[linear-gradient(135deg,#9333ea,#7e22ce)] shadow-[0_8px_30px_-12px_rgb(168_85_247/0.7)] ' +
    'hover:shadow-[0_10px_40px_-10px_rgb(168_85_247/0.85)] hover:brightness-110 active:translate-y-px',
  secondary:
    'text-fg border border-line-strong bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/25 active:translate-y-px',
  ghost: 'text-fg-muted hover:text-fg hover:bg-white/[0.05]',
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
