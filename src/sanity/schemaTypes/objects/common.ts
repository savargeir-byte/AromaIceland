import { defineArrayMember, defineField, defineType } from 'sanity';
import { SeoInput } from '../../components/inputs/SeoInput';
import { SOCIAL_NETWORKS, STATIC_ROUTES } from '../constants';

/** Image with hotspot/crop and REQUIRED localized alt text. */
export const accessibleImage = defineType({
  name: 'accessibleImage',
  title: 'Mynd',
  type: 'image',
  options: { hotspot: true },
  fields: [
    defineField({
      name: 'alt',
      title: 'Lýsing myndar (fyrir skjálesara)',
      description:
        'Lýstu því sem sést á myndinni fyrir fólk sem notar skjálesara, t.d. „Fjólublá flaska á svörtum grunni“. Nauðsynlegt.',
      type: 'localeString',
      validation: (rule) => rule.required().error('Lýsingu myndar vantar (nauðsynleg fyrir aðgengi).'),
    }),
  ],
  preview: {
    select: { title: 'alt.is', media: 'asset' },
  },
});

export const seo = defineType({
  name: 'seo',
  title: 'Leitarvélar (SEO)',
  type: 'object',
  options: { collapsible: true, collapsed: false },
  components: { input: SeoInput },
  fields: [
    defineField({
      name: 'title',
      title: 'Titill í leitarvél (valfrjálst)',
      description: 'Birtist í Google og flipa vafrans. Skildu eftir tómt til að nota heiti síðunnar. Mest um 60 stafir.',
      type: 'localeString',
    }),
    defineField({
      name: 'description',
      title: 'Lýsing í leitarvél (valfrjálst)',
      description: 'Mest um 155 stafir. Skildu eftir tómt til að nota stuttu lýsinguna.',
      type: 'localeText',
    }),
    defineField({
      name: 'noIndex',
      title: 'Fela fyrir leitarvélum',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'ogImage',
      title: 'Mynd þegar síðu er deilt (valfrjálst)',
      description: 'Birtist t.d. á Facebook. Best 1200 × 630 px.',
      type: 'accessibleImage',
    }),
  ],
});

/**
 * Internal link. Stored as a route key or a reference so it localizes
 * automatically and never breaks when a slug changes.
 */
export const link = defineType({
  name: 'link',
  title: 'Tengill',
  type: 'object',
  fields: [
    defineField({
      name: 'kind',
      title: 'Tengist við',
      type: 'string',
      initialValue: 'route',
      options: {
        list: [
          { value: 'route', title: 'Síðu á vefnum' },
          { value: 'product', title: 'Vöru' },
          { value: 'category', title: 'Flokk' },
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'route',
      title: 'Síða',
      type: 'string',
      options: { list: STATIC_ROUTES.map((r) => ({ value: r.value, title: r.title })) },
      hidden: ({ parent }) => (parent as { kind?: string } | undefined)?.kind !== 'route',
      validation: (rule) =>
        rule.custom((value, context) =>
          (context.parent as { kind?: string } | undefined)?.kind === 'route' && !value ? 'Veldu síðu.' : true,
        ),
    }),
    defineField({
      name: 'product',
      title: 'Vara',
      description: 'Aðeins samþykktar vörur eru í boði.',
      type: 'reference',
      to: [{ type: 'product' }],
      options: { filter: 'approvalStatus == "approved" && archived != true' },
      hidden: ({ parent }) => (parent as { kind?: string } | undefined)?.kind !== 'product',
      validation: (rule) =>
        rule.custom((value, context) =>
          (context.parent as { kind?: string } | undefined)?.kind === 'product' && !value ? 'Veldu vöru.' : true,
        ),
    }),
    defineField({
      name: 'category',
      title: 'Flokkur',
      type: 'reference',
      to: [{ type: 'category' }],
      hidden: ({ parent }) => (parent as { kind?: string } | undefined)?.kind !== 'category',
      validation: (rule) =>
        rule.custom((value, context) =>
          (context.parent as { kind?: string } | undefined)?.kind === 'category' && !value ? 'Veldu flokk.' : true,
        ),
    }),
  ],
  preview: {
    select: { kind: 'kind', route: 'route', product: 'product.title.is', category: 'category.title.is' },
    prepare: ({ kind, route, product, category }: Record<string, string | undefined>) => ({
      title: kind === 'product' ? product : kind === 'category' ? category : (STATIC_ROUTES.find((r) => r.value === route)?.title ?? route),
      subtitle: kind === 'product' ? 'Vara' : kind === 'category' ? 'Flokkur' : 'Síða',
    }),
  },
});

export const cta = defineType({
  name: 'cta',
  title: 'Hnappur',
  type: 'object',
  fields: [
    defineField({ name: 'label', title: 'Texti á hnappi', type: 'localeString', validation: (rule) => rule.required().error('Texta vantar.') }),
    defineField({ name: 'link', title: 'Tengill', type: 'link', validation: (rule) => rule.required().error('Tengil vantar.') }),
    defineField({
      name: 'variant',
      title: 'Útlit',
      type: 'string',
      initialValue: 'primary',
      options: {
        list: [
          { value: 'primary', title: 'Aðal (fylltur)' },
          { value: 'secondary', title: 'Auka (útlína)' },
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
    }),
  ],
  preview: { select: { title: 'label.is', subtitle: 'link.route' } },
});

/** Second-level navigation item (no further nesting). */
export const navChildItem = defineType({
  name: 'navChildItem',
  title: 'Tengill í valmynd',
  type: 'object',
  fields: [
    defineField({ name: 'label', title: 'Texti', type: 'localeString', validation: (rule) => rule.required().error('Texta vantar.') }),
    defineField({ name: 'link', title: 'Tengill', type: 'link', validation: (rule) => rule.required().error('Tengil vantar.') }),
  ],
  preview: { select: { title: 'label.is', subtitle: 'link.kind' } },
});

export const navItem = defineType({
  name: 'navItem',
  title: 'Valmyndaratriði',
  type: 'object',
  fields: [
    defineField({ name: 'label', title: 'Texti', type: 'localeString', validation: (rule) => rule.required().error('Texta vantar.') }),
    defineField({ name: 'link', title: 'Tengill', type: 'link', validation: (rule) => rule.required().error('Tengil vantar.') }),
    defineField({
      name: 'children',
      title: 'Undirvalmynd (valfrjálst)',
      type: 'array',
      of: [defineArrayMember({ type: 'navChildItem' })],
    }),
  ],
  preview: {
    select: { title: 'label.is', children: 'children' },
    prepare: ({ title, children }: { title?: string; children?: unknown[] }) => ({
      title: title ?? '(texta vantar)',
      subtitle: children?.length ? `${children.length} undirtenglar` : undefined,
    }),
  },
});

export const footerColumn = defineType({
  name: 'footerColumn',
  title: 'Dálkur í síðufæti',
  type: 'object',
  fields: [
    defineField({ name: 'title', title: 'Fyrirsögn', type: 'localeString', validation: (rule) => rule.required().error('Fyrirsögn vantar.') }),
    defineField({
      name: 'links',
      title: 'Tenglar',
      type: 'array',
      of: [defineArrayMember({ type: 'navChildItem' })],
      validation: (rule) => rule.min(1).error('Bættu við að minnsta kosti einum tengli.'),
    }),
  ],
  preview: { select: { title: 'title.is' } },
});

/** Label/value pair, e.g. product details ("Stærð" → "200 ml") or opening hours. */
export const labelValue = defineType({
  name: 'labelValue',
  title: 'Merki og gildi',
  type: 'object',
  fields: [
    defineField({ name: 'label', title: 'Merki', type: 'localeString', validation: (rule) => rule.required().error('Merki vantar.') }),
    defineField({ name: 'value', title: 'Gildi', type: 'localeString', validation: (rule) => rule.required().error('Gildi vantar.') }),
  ],
  preview: { select: { title: 'label.is', subtitle: 'value.is' } },
});

export const socialLink = defineType({
  name: 'socialLink',
  title: 'Samfélagsmiðill',
  type: 'object',
  fields: [
    defineField({
      name: 'network',
      title: 'Miðill',
      type: 'string',
      options: { list: SOCIAL_NETWORKS.map((n) => ({ value: n.value, title: n.title })) },
      validation: (rule) => rule.required().error('Veldu miðil.'),
    }),
    defineField({
      name: 'url',
      title: 'Vefslóð (https://…)',
      type: 'url',
      validation: (rule) => rule.required().uri({ scheme: ['https'] }).error('Sláðu inn vefslóð sem byrjar á https://'),
    }),
  ],
  preview: { select: { title: 'network', subtitle: 'url' } },
});

/**
 * Server-signed approval record. Written ONLY by POST /api/approval after the
 * caller is verified as a project administrator; read-only for everyone in the
 * Studio. The website verifies the signature and that `contentHash` still
 * matches the current content, so editing an approved record (or forging this
 * field through the API) hides it until it is approved again.
 */
export const approvalRecord = defineType({
  name: 'approvalRecord',
  title: 'Staðfest samþykki (tæknilegt)',
  type: 'object',
  readOnly: true,
  options: { collapsible: true, collapsed: true },
  fields: [
    defineField({ name: 'approvedBy', title: 'Samþykkt af', type: 'string' }),
    defineField({ name: 'approvedAt', title: 'Samþykkt þann', type: 'datetime' }),
    defineField({ name: 'contentHash', title: 'Fingrafar efnis (SHA-256)', type: 'string' }),
    defineField({ name: 'signature', title: 'Undirskrift (HMAC-SHA256)', type: 'string' }),
  ],
});

export const commonTypes = [
  accessibleImage,
  seo,
  link,
  cta,
  navChildItem,
  navItem,
  footerColumn,
  labelValue,
  socialLink,
  approvalRecord,
];
