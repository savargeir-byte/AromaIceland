import { defineArrayMember, defineField, defineType } from 'sanity';
import { APPROVAL_STATUSES, AVAILABILITY_OPTIONS } from '../constants';
import { isAdministrator, isUniqueAcrossType, slugifyIs, validateDateRange, validateSalePrice } from '../helpers';

const slugOptions = {
  source: 'title.is',
  maxLength: 96,
  slugify: (input: string) => slugifyIs(input),
  isUnique: isUniqueAcrossType,
};

const APPROVAL_LABEL: Record<string, string> = {
  pending: 'Pending approval',
  approved: 'Approved',
  rejected: 'Rejected',
};

/**
 * Product record. Only products with `approvalStatus == "approved"` are ever
 * queried by the website; anything else stays invisible to visitors even when
 * published in the Studio.
 */
export const product = defineType({
  name: 'product',
  title: 'Product (Vara)',
  type: 'document',
  groups: [
    { name: 'content', title: 'Content', default: true },
    { name: 'pricing', title: 'Price & stock' },
    { name: 'media', title: 'Images' },
    { name: 'approval', title: 'Approval' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'approvalStatus',
      title: 'Approval status (Staða samþykktar)',
      description:
        'New products are "Pending approval". Only "Approved" products appear on the website. Only administrators can change this.',
      type: 'string',
      group: 'approval',
      initialValue: 'pending',
      options: {
        list: APPROVAL_STATUSES.map((s) => ({ value: s.value, title: s.title })),
        layout: 'radio',
      },
      readOnly: ({ currentUser }) => !isAdministrator(currentUser),
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'approval',
      title: 'Server-verified approval (Staðfest samþykki)',
      description:
        'Set by the "Approve (server-verified)" action. Any later change to texts, prices, images, categories or SEO invalidates it automatically.',
      type: 'approvalRecord',
      group: 'approval',
      readOnly: true,
    }),
    defineField({
      name: 'reviewNote',
      title: 'Review note',
      description: 'Internal note, e.g. why a product was rejected. Never shown on the website.',
      type: 'text',
      rows: 2,
      group: 'approval',
    }),
    defineField({ name: 'title', title: 'Name (Heiti)', type: 'localeString', group: 'content', validation: (rule) => rule.required() }),
    defineField({
      name: 'slug',
      title: 'URL slug',
      description: 'Generated from the Icelandic name. Shared by both languages. Avoid changing it after launch.',
      type: 'slug',
      group: 'content',
      options: slugOptions,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'shortDescription',
      title: 'Short description',
      description: 'One or two sentences shown on product cards.',
      type: 'localeText',
      group: 'content',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'description',
      title: 'Full description',
      description: 'Separate paragraphs with an empty line.',
      type: 'localeText',
      group: 'content',
    }),
    defineField({
      name: 'categories',
      title: 'Categories (Flokkar)',
      type: 'array',
      group: 'content',
      of: [defineArrayMember({ type: 'reference', to: [{ type: 'category' }] })],
      validation: (rule) => rule.required().min(1).unique(),
    }),
    defineField({
      name: 'details',
      title: 'Details (Nánari upplýsingar)',
      description: 'e.g. Size → 200 ml, Scent → Birch & moss.',
      type: 'array',
      group: 'content',
      of: [defineArrayMember({ type: 'labelValue' })],
    }),
    defineField({
      name: 'price',
      title: 'Price (ISK)',
      description: 'Whole krónur including VAT, e.g. 4990.',
      type: 'number',
      group: 'pricing',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'salePrice',
      title: 'Sale price (ISK, optional)',
      description: 'Must be lower than the regular price. Leave empty when not on sale.',
      type: 'number',
      group: 'pricing',
      validation: (rule) =>
        rule.custom((value: number | undefined, context) =>
          validateSalePrice(value, (context.parent as { price?: number } | undefined)?.price),
        ),
    }),
    defineField({
      name: 'availability',
      title: 'Availability (Framboð)',
      type: 'string',
      group: 'pricing',
      initialValue: 'in_stock',
      options: { list: AVAILABILITY_OPTIONS.map((a) => ({ value: a.value, title: a.title })), layout: 'radio' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'images',
      title: 'Images (Myndir)',
      description: 'The first image is the main product image. Every image needs alt text.',
      type: 'array',
      group: 'media',
      of: [defineArrayMember({ type: 'accessibleImage' })],
      options: { layout: 'grid' },
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: 'featured',
      title: 'Featured (Valin vara)',
      description: 'Show in the "Featured products" section on the homepage.',
      type: 'boolean',
      group: 'content',
      initialValue: false,
    }),
    defineField({
      name: 'isNew',
      title: 'New (Ný vara)',
      description: 'Show the "New" badge and include in "New arrivals".',
      type: 'boolean',
      group: 'content',
      initialValue: true,
    }),
    defineField({
      name: 'publishedAt',
      title: 'Release date',
      type: 'datetime',
      group: 'content',
      initialValue: () => new Date().toISOString(),
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'seo', title: 'SEO', type: 'seo', group: 'seo' }),
  ],
  orderings: [
    { title: 'Newest first', name: 'publishedAtDesc', by: [{ field: 'publishedAt', direction: 'desc' }] },
    { title: 'Name', name: 'titleAsc', by: [{ field: 'title.is', direction: 'asc' }] },
  ],
  preview: {
    select: {
      title: 'title.is',
      price: 'price',
      salePrice: 'salePrice',
      status: 'approvalStatus',
      media: 'images.0',
    },
    prepare: ({
      title,
      price,
      salePrice,
      status,
      media,
    }: {
      title?: string;
      price?: number;
      salePrice?: number;
      status?: string;
      media?: unknown;
    }) => ({
      title: title ?? '(unnamed product)',
      subtitle: [
        APPROVAL_LABEL[status ?? 'pending'] ?? status,
        typeof price === 'number' ? `${(salePrice ?? price).toLocaleString('is-IS')} kr.` : 'No price',
      ].join(' · '),
      media: media as never,
    }),
  },
});

export const category = defineType({
  name: 'category',
  title: 'Category (Flokkur)',
  type: 'document',
  fields: [
    defineField({ name: 'title', title: 'Name (Heiti)', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({
      name: 'slug',
      title: 'URL slug',
      type: 'slug',
      options: slugOptions,
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'description', title: 'Description', type: 'localeText', validation: (rule) => rule.required() }),
    defineField({ name: 'image', title: 'Image', type: 'accessibleImage', validation: (rule) => rule.required() }),
    defineField({
      name: 'featured',
      title: 'Featured (Valinn flokkur)',
      description: 'Show in the "Featured categories" section on the homepage.',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'order',
      title: 'Sort order',
      description: 'Lower numbers come first.',
      type: 'number',
      initialValue: 10,
      validation: (rule) => rule.integer(),
    }),
    defineField({ name: 'seo', title: 'SEO', type: 'seo' }),
  ],
  orderings: [{ title: 'Sort order', name: 'orderAsc', by: [{ field: 'order', direction: 'asc' }] }],
  preview: {
    select: { title: 'title.is', subtitle: 'slug.current', media: 'image', featured: 'featured' },
    prepare: ({ title, subtitle, media, featured }: { title?: string; subtitle?: string; media?: unknown; featured?: boolean }) => ({
      title: title ?? '(unnamed category)',
      subtitle: `${subtitle ?? ''}${featured ? ' · Featured' : ''}`,
      media: media as never,
    }),
  },
});

export const faqItem = defineType({
  name: 'faqItem',
  title: 'FAQ item (Spurning)',
  type: 'document',
  fields: [
    defineField({ name: 'question', title: 'Question', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({ name: 'answer', title: 'Answer', type: 'localeText', validation: (rule) => rule.required() }),
    defineField({
      name: 'group',
      title: 'Group',
      description: 'e.g. "Afhending", "Greiðslur", "Vörur".',
      type: 'localeString',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'order',
      title: 'Sort order',
      type: 'number',
      initialValue: 10,
      validation: (rule) => rule.integer(),
    }),
  ],
  orderings: [{ title: 'Sort order', name: 'orderAsc', by: [{ field: 'order', direction: 'asc' }] }],
  preview: { select: { title: 'question.is', subtitle: 'group.is' } },
});

export const announcement = defineType({
  name: 'announcement',
  title: 'Announcement (Tilkynning)',
  type: 'document',
  fields: [
    defineField({ name: 'title', title: 'Title', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({ name: 'body', title: 'Text', type: 'localeText', validation: (rule) => rule.required() }),
    defineField({ name: 'cta', title: 'Button (optional)', type: 'cta' }),
    defineField({
      name: 'startsAt',
      title: 'Show from',
      description: 'Leave empty to show immediately.',
      type: 'datetime',
    }),
    defineField({
      name: 'endsAt',
      title: 'Show until',
      description: 'Leave empty to show until removed.',
      type: 'datetime',
      validation: (rule) =>
        rule.custom((value: string | undefined, context) =>
          validateDateRange((context.document as { startsAt?: string } | undefined)?.startsAt, value),
        ),
    }),
  ],
  orderings: [{ title: 'Start date', name: 'startsAtDesc', by: [{ field: 'startsAt', direction: 'desc' }] }],
  preview: {
    select: { title: 'title.is', startsAt: 'startsAt', endsAt: 'endsAt' },
    prepare: ({ title, startsAt, endsAt }: { title?: string; startsAt?: string; endsAt?: string }) => ({
      title: title ?? '(untitled announcement)',
      subtitle: [startsAt ? `from ${startsAt.slice(0, 10)}` : 'from now', endsAt ? `until ${endsAt.slice(0, 10)}` : 'no end date'].join(' '),
    }),
  },
});

export const catalogTypes = [product, category, faqItem, announcement];
