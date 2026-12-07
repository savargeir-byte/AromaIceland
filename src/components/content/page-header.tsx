import type { ReactNode } from 'react';
import type { Locale } from '@/i18n/routing';
import { Breadcrumbs, type Crumb } from '@/components/ui/breadcrumbs';

export function PageHeader({
  locale,
  crumbs,
  eyebrow,
  title,
  intro,
  children,
}: {
  locale: Locale;
  crumbs: Crumb[];
  eyebrow?: string;
  title: string;
  intro?: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden border-b border-line">
      <div aria-hidden className="glow-purple pointer-events-none absolute inset-0" />
      <div className="container-page relative pb-12 pt-10 md:pb-16 md:pt-14">
        <Breadcrumbs locale={locale} items={crumbs} />
        <div className="mt-10 max-w-3xl">
          {eyebrow ? <p className="eyebrow mb-4">{eyebrow}</p> : null}
          <h1 className="font-display text-display-lg text-fg">{title}</h1>
          {intro ? <p className="mt-5 text-lg text-fg-muted">{intro}</p> : null}
          {children}
        </div>
      </div>
    </div>
  );
}
