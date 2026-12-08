import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { getContent } from '@/lib/content';
import type { InternalHref, Page, PageKey } from '@/lib/content/types';
import { buildMetadata } from '@/lib/seo';
import { Badge } from '@/components/ui/badge';
import { DraftNotice } from '@/components/content/draft-notice';
import { PageBody } from '@/components/content/page-body';
import { PageHeader } from '@/components/content/page-header';
import { PageSections } from '@/components/content/page-sections';
import { resolveLocale, type LocaleParams } from './params';

type StaticPathname = Extract<InternalHref, { pathname: string; params?: never }>['pathname'];

/**
 * Factory for simple CMS-driven pages (about, policies, ...). Draft pages render a
 * prominent "not in effect" notice and are excluded from indexing and the sitemap.
 */
export function contentPage(
  key: PageKey,
  pathname: StaticPathname,
  extra?: (args: { locale: Locale; page: Page }) => Promise<ReactNode> | ReactNode,
) {
  async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
    const locale = await resolveLocale(params);
    const page = await (await getContent()).getPage(locale, key);
    if (!page) return {};
    return buildMetadata({
      locale,
      href: { pathname } as InternalHref,
      title: page.seo.title ?? page.title,
      description: page.seo.description ?? page.intro,
      noIndex: page.status === 'draft' || page.seo.noIndex,
    });
  }

  async function ContentPage({ params }: LocaleParams) {
    const locale = await resolveLocale(params);
    const page = await (await getContent()).getPage(locale, key);
    if (!page) notFound();
    const t = await getTranslations({ locale });
    const format = await getFormatter({ locale });
    const draft = page.status === 'draft';
    return (
      <article>
        <PageHeader locale={locale} crumbs={[{ label: page.title }]} title={page.title} intro={page.intro} hero={page.hero}>
          {draft ? (
            <div className="mt-6">
              <Badge tone="warning">{t('common.draftBadge')}</Badge>
            </div>
          ) : null}
        </PageHeader>
        {page.sections.length > 0 ? <PageSections sections={page.sections} /> : null}
        <div className="container-page py-14 md:py-20">
          <div className="max-w-3xl">
            {draft ? <DraftNotice /> : null}
            {page.body.length > 0 ? <PageBody blocks={page.body} /> : null}
            {extra ? await extra({ locale, page }) : null}
            <p className="mt-16 text-xs text-fg-subtle">
              {t('legal.updated', { date: format.dateTime(new Date(page.updatedAt), { dateStyle: 'long' }) })}
            </p>
          </div>
        </div>
      </article>
    );
  }

  return { generateMetadata, ContentPage };
}
