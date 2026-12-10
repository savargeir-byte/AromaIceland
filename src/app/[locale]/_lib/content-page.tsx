import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { getContent } from '@/lib/content';
import type { InternalHref, Page, PageKey } from '@/lib/content/types';
import { buildMetadata, metaDescription } from '@/lib/seo';
import { Badge } from '@/components/ui/badge';
import { DraftNotice } from '@/components/content/draft-notice';
import { PageBody, bodyHeadings } from '@/components/content/page-body';
import { PageAside } from '@/components/content/page-aside';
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
  options?: { /** Render only `extra`, not the CMS body (used by the code-owned draft legal text). */ replaceBody?: boolean },
) {
  async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
    const locale = await resolveLocale(params);
    const page = await (await getContent()).getPage(locale, key);
    if (!page) return {};
    return buildMetadata({
      locale,
      href: { pathname } as InternalHref,
      title: page.seo.title ?? page.title,
      description: metaDescription(page.seo.description, page.intro),
      noIndex: page.status === 'draft' || page.seo.noIndex,
      image: page.seo.ogImage ?? page.hero?.image,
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
        {/* Pages without an authorized photograph yet get the drawn Icelandic landscape header (no invented photo). */}
        <PageHeader locale={locale} crumbs={[{ label: page.title }]} title={page.title} intro={page.intro} hero={page.hero} landscape={!page.hero?.image.url}>
          {draft ? (
            <div className="mt-6">
              <Badge tone="warning">{t('common.draftBadge')}</Badge>
            </div>
          ) : null}
        </PageHeader>
        {page.sections.length > 0 ? <PageSections sections={page.sections} /> : null}
        <div className="container-page py-12 md:py-16 xl:py-20">
          {/* Reading column on the left; on wide screens a sticky aside (contents + help) fills the right. */}
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-14 xl:grid-cols-[minmax(0,1fr)_19rem] xl:gap-20">
            <div className="min-w-0 max-w-[52rem]">
              {draft ? <DraftNotice /> : null}
              {page.body.length > 0 && !options?.replaceBody ? <PageBody blocks={page.body} /> : null}
              {extra ? await extra({ locale, page }) : null}
              <p className="mt-12 text-xs text-fg-subtle">{t('legal.updated', { date: format.dateTime(new Date(page.updatedAt), { dateStyle: 'long' }) })}</p>
            </div>
            <PageAside locale={locale} pageKey={key} headings={options?.replaceBody ? [] : bodyHeadings(page.body)} />
          </div>
        </div>
      </article>
    );
  }

  return { generateMetadata, ContentPage };
}
