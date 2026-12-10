import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from '@/i18n/routing';
import { getContent } from '@/lib/content';
import { buildMetadata, metaDescription } from '@/lib/seo';
import { Link } from '@/i18n/navigation';
import { categoryTree, menuCategories } from '@/lib/content/category-tree';
import { Catalog } from '@/components/catalog/catalog';
import { PageHeader } from '@/components/content/page-header';
import { PageSections } from '@/components/content/page-sections';
import type { SlugParams } from '../../_lib/params';

export const dynamicParams = true;

export async function generateStaticParams() {
  const categories = await (await getContent()).getCategories(routing.defaultLocale);
  return routing.locales.flatMap((locale) => categories.map((c) => ({ locale, slug: c.slug })));
}

async function load(params: SlugParams['params']) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const content = await getContent();
  const category = await content.getCategory(locale, slug);
  if (!category) notFound();
  return { locale, category, content };
}

export async function generateMetadata({ params }: SlugParams): Promise<Metadata> {
  const { locale, category } = await load(params);
  return buildMetadata({
    locale,
    href: { pathname: '/categories/[slug]', params: { slug: category.slug } },
    title: category.seo.title ?? category.title,
    description: metaDescription(category.seo.description, category.description),
    noIndex: category.seo.noIndex,
    image: category.seo.ogImage ?? (category.heroImage?.url ? category.heroImage : category.image),
  });
}

export default async function CategoryPage({ params }: SlugParams) {
  const { locale, category, content } = await load(params);
  const t = await getTranslations({ locale, namespace: 'catalog' });
  const tc = await getTranslations({ locale, namespace: 'common' });
  const [products, categories, delivery] = await Promise.all([
    content.getProducts(locale),
    content.getCategories(locale),
    content.getPage(locale, 'delivery'),
  ]);
  // Editorial band after the products: the delivery page's own photo, title and intro.
  const deliveryBand = delivery?.hero
    ? [
        {
          key: 'delivery',
          type: 'imageBand' as const,
          title: delivery.title,
          body: [delivery.intro],
          image: delivery.hero.image,
          mobileImage: delivery.hero.mobileImage,
          cta: { label: tc('readMore'), href: { pathname: '/delivery' as const } },
        },
      ]
    : [];
  const parent = category.parentSlug ? categories.find((c) => c.slug === category.parentSlug) : undefined;
  const subcategories = categoryTree(menuCategories(categories)).find((n) => n.slug === category.slug)?.children ?? [];
  return (
    <>
      <PageHeader
        locale={locale}
        crumbs={[
          { label: t('title'), href: { pathname: '/products' } },
          ...(parent ? [{ label: parent.title, href: { pathname: '/categories/[slug]' as const, params: { slug: parent.slug } } }] : []),
          { label: category.title },
        ]}
        eyebrow={t('category')}
        title={category.title}
        intro={category.description}
        hero={category.heroImage ? { image: category.heroImage, mobileImage: category.heroMobileImage } : undefined}
      />
      <div className="container-page py-12 md:py-16">
        {subcategories.length ? (
          <nav aria-label={t('subcategories')} className="mb-10 flex flex-wrap gap-2" data-testid="subcategories">
            {subcategories.map((c) => (
              <Link
                key={c.slug}
                href={{ pathname: '/categories/[slug]', params: { slug: c.slug } }}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm text-fg-muted transition-colors hover:border-accent-soft/60 hover:text-fg"
              >
                {c.title}
              </Link>
            ))}
          </nav>
        ) : null}
        <Catalog products={products} categories={categories} fixedCategory={category.slug} />
      </div>
      {deliveryBand.length ? <PageSections sections={deliveryBand} /> : null}
    </>
  );
}
