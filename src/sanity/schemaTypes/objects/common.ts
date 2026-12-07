import { defineArrayMember, defineField, defineType } from 'sanity';
import { SOCIAL_NETWORKS, STATIC_ROUTES } from '../constants';

/** Image with hotspot/crop and REQUIRED localized alt text. */
export const accessibleImage = defineType({
  name: 'accessibleImage',
  title: 'Image',
  type: 'image',
  options: { hotspot: true },
  fields: [
    defineField({
      name: 'alt',
      title: 'Alt text (Lýsing fyrir skjálesara)',
      description:
        'Describe what the image shows for people using screen readers, e.g. "Hvítt ilmkerti í glerkrukku". Required.',
      type: 'localeString',
      validation: (rule) => rule.required().error('Alt text is required for accessibility (Lýsing er nauðsynleg).'),
    }),
  ],
  preview: {
    select: { title: 'alt.is', media: 'asset' },
  },
});

export const seo = defineType({
  name: 'seo',
  title: 'SEO',
  type: 'object',
  options: { collapsible: true, collapsed: true },
  fields: [
    defineField({
      name: 'title',
      title: 'Search title',
      description: 'Shown in Google and browser tabs. Leave empty to use the page title. ~60 characters.',
      type: 'localeString',
    }),
    defineField({
      name: 'description',
      title: 'Search description',
      description: '~155 characters.',
      type: 'localeText',
    }),
    defineField({
      name: 'noIndex',
      title: 'Hide from search engines',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({ name: 'ogImage', title: 'Social sharing image', type: 'accessibleImage' }),
  ],
});

/**
 * Internal link. Stored as a route key or a reference so it localizes
 * automatically and never breaks when a slug changes.
 */
export const link = defineType({
  name: 'link',
  title: 'Link',
  type: 'object',
  fields: [
    defineField({
      name: 'kind',
      title: 'Link to',
      type: 'string',
      initialValue: 'route',
      options: {
        list: [
          { value: 'route', title: 'A page on the site' },
          { value: 'product', title: 'A product' },
          { value: 'category', title: 'A category' },
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'route',
      title: 'Page',
      type: 'string',
      options: { list: STATIC_ROUTES.map((r) => ({ value: r.value, title: r.title })) },
      hidden: ({ parent }) => (parent as { kind?: string } | undefined)?.kind !== 'route',
      validation: (rule) =>
        rule.custom((value, context) =>
          (context.parent as { kind?: string } | undefined)?.kind === 'route' && !value ? 'Choose a page' : true,
        ),
    }),
    defineField({
      name: 'product',
      title: 'Product',
      type: 'reference',
      to: [{ type: 'product' }],
      options: { filter: 'approvalStatus == "approved"' },
      hidden: ({ parent }) => (parent as { kind?: string } | undefined)?.kind !== 'product',
      validation: (rule) =>
        rule.custom((value, context) =>
          (context.parent as { kind?: string } | undefined)?.kind === 'product' && !value ? 'Choose a product' : true,
        ),
    }),
    defineField({
      name: 'category',
      title: 'Category',
      type: 'reference',
      to: [{ type: 'category' }],
      hidden: ({ parent }) => (parent as { kind?: string } | undefined)?.kind !== 'category',
      validation: (rule) =>
        rule.custom((value, context) =>
          (context.parent as { kind?: string } | undefined)?.kind === 'category' && !value ? 'Choose a category' : true,
        ),
    }),
  ],
  preview: {
    select: { kind: 'kind', route: 'route', product: 'product.title.is', category: 'category.title.is' },
    prepare: ({ kind, route, product, category }: Record<string, string | undefined>) => ({
      title: kind === 'product' ? product : kind === 'category' ? category : route,
      subtitle: kind,
    }),
  },
});

export const cta = defineType({
  name: 'cta',
  title: 'Button',
  type: 'object',
  fields: [
    defineField({ name: 'label', title: 'Label', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({ name: 'link', title: 'Link', type: 'link', validation: (rule) => rule.required() }),
    defineField({
      name: 'variant',
      title: 'Style',
      type: 'string',
      initialValue: 'primary',
      options: {
        list: [
          { value: 'primary', title: 'Primary' },
          { value: 'secondary', title: 'Secondary' },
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
  title: 'Menu link',
  type: 'object',
  fields: [
    defineField({ name: 'label', title: 'Label', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({ name: 'link', title: 'Link', type: 'link', validation: (rule) => rule.required() }),
  ],
  preview: { select: { title: 'label.is', subtitle: 'link.kind' } },
});

export const navItem = defineType({
  name: 'navItem',
  title: 'Menu item',
  type: 'object',
  fields: [
    defineField({ name: 'label', title: 'Label', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({ name: 'link', title: 'Link', type: 'link', validation: (rule) => rule.required() }),
    defineField({
      name: 'children',
      title: 'Sub-menu (optional)',
      type: 'array',
      of: [defineArrayMember({ type: 'navChildItem' })],
    }),
  ],
  preview: { select: { title: 'label.is', subtitle: 'link.kind' } },
});

export const footerColumn = defineType({
  name: 'footerColumn',
  title: 'Footer column',
  type: 'object',
  fields: [
    defineField({ name: 'title', title: 'Heading', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({
      name: 'links',
      title: 'Links',
      type: 'array',
      of: [defineArrayMember({ type: 'navChildItem' })],
      validation: (rule) => rule.min(1),
    }),
  ],
  preview: { select: { title: 'title.is' } },
});

/** Label/value pair, e.g. product details ("Ilmur" → "Sedrusviður") or opening hours. */
export const labelValue = defineType({
  name: 'labelValue',
  title: 'Label and value',
  type: 'object',
  fields: [
    defineField({ name: 'label', title: 'Label', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({ name: 'value', title: 'Value', type: 'localeString', validation: (rule) => rule.required() }),
  ],
  preview: { select: { title: 'label.is', subtitle: 'value.is' } },
});

export const socialLink = defineType({
  name: 'socialLink',
  title: 'Social link',
  type: 'object',
  fields: [
    defineField({
      name: 'network',
      title: 'Network',
      type: 'string',
      options: { list: SOCIAL_NETWORKS.map((n) => ({ value: n.value, title: n.title })) },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'url',
      title: 'URL',
      type: 'url',
      validation: (rule) => rule.required().uri({ scheme: ['https'] }),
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
  title: 'Server-verified approval',
  type: 'object',
  readOnly: true,
  options: { collapsible: true, collapsed: true },
  fields: [
    defineField({ name: 'approvedBy', title: 'Approved by', type: 'string' }),
    defineField({ name: 'approvedAt', title: 'Approved at', type: 'datetime' }),
    defineField({ name: 'contentHash', title: 'Content hash (SHA-256)', type: 'string' }),
    defineField({ name: 'signature', title: 'Signature (HMAC-SHA256)', type: 'string' }),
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
