import { defineArrayMember, defineField, defineType } from 'sanity';

/**
 * Singleton documents. Each has exactly one document whose `_id` equals the
 * type name (see `SINGLETONS` in constants.ts and the Studio structure).
 * They cannot be created, duplicated or deleted from the Studio menus.
 */

export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Site settings (Stillingar)',
  type: 'document',
  fields: [
    defineField({ name: 'siteName', title: 'Site name', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({ name: 'tagline', title: 'Tagline', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({
      name: 'description',
      title: 'Default description',
      description: 'Used for search engines when a page has no own description.',
      type: 'localeText',
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'seo', title: 'Default SEO', type: 'seo' }),
  ],
  preview: {
    select: { title: 'siteName.is', subtitle: 'tagline.is' },
  },
});

export const navigation = defineType({
  name: 'navigation',
  title: 'Navigation (Valmynd)',
  type: 'document',
  fields: [
    defineField({
      name: 'main',
      title: 'Main menu',
      description: 'Drag to reorder.',
      type: 'array',
      of: [defineArrayMember({ type: 'navItem' })],
      validation: (rule) => rule.required().min(1),
    }),
  ],
  preview: {
    select: { items: 'main' },
    prepare: ({ items }: { items?: unknown[] }) => ({
      title: 'Navigation',
      subtitle: `${items?.length ?? 0} menu items`,
    }),
  },
});

export const footer = defineType({
  name: 'footer',
  title: 'Footer (Síðufótur)',
  type: 'document',
  fields: [
    defineField({
      name: 'columns',
      title: 'Link columns',
      type: 'array',
      of: [defineArrayMember({ type: 'footerColumn' })],
      validation: (rule) => rule.max(4),
    }),
    defineField({
      name: 'note',
      title: 'Footer note',
      description: 'Short text at the bottom of every page, e.g. copyright line.',
      type: 'localeText',
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { subtitle: 'note.is' },
    prepare: ({ subtitle }: { subtitle?: string }) => ({ title: 'Footer', subtitle }),
  },
});

export const homePage = defineType({
  name: 'homePage',
  title: 'Homepage (Forsíða)',
  type: 'document',
  fields: [
    defineField({ name: 'hero', title: 'Hero', type: 'hero', validation: (rule) => rule.required() }),
    defineField({
      name: 'sections',
      title: 'Sections (Hlutar)',
      description:
        'The order here is the order on the homepage – drag to reorder. Switch off "Show on homepage" to hide a section.',
      type: 'array',
      of: [defineArrayMember({ type: 'homeSection' })],
    }),
    defineField({ name: 'seo', title: 'SEO', type: 'seo' }),
  ],
  preview: {
    select: { title: 'hero.headline.is', media: 'hero.image' },
    prepare: ({ title, media }: { title?: string; media?: unknown }) => ({
      title: 'Homepage',
      subtitle: title,
      media: media as never,
    }),
  },
});

/**
 * Contact details. NOTHING here is shown on the site until "Verified" is on:
 * the Sanity provider returns `{ verified: false }` only, so unconfirmed
 * addresses, phone numbers or company ids can never leak to visitors.
 */
export const contactInfo = defineType({
  name: 'contactInfo',
  title: 'Contact info (Tengiliðaupplýsingar)',
  type: 'document',
  fields: [
    defineField({
      name: 'verified',
      title: 'Verified by owner (Staðfest)',
      description:
        'Turn on ONLY when every value below has been checked. While off, no contact details are shown on the site.',
      type: 'boolean',
      initialValue: false,
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'companyName', title: 'Company name (Fyrirtæki)', type: 'string' }),
    defineField({
      name: 'registrationId',
      title: 'Company ID (Kennitala)',
      type: 'string',
      validation: (rule) =>
        rule.regex(/^\d{6}-?\d{4}$/, { name: 'kennitala' }).error('Use the format 000000-0000.'),
    }),
    defineField({ name: 'email', title: 'Email (Netfang)', type: 'email' }),
    defineField({
      name: 'phone',
      title: 'Phone (Sími)',
      type: 'string',
      validation: (rule) => rule.regex(/^\+?[0-9 ()-]{7,20}$/, { name: 'phone' }),
    }),
    defineField({
      name: 'addressLines',
      title: 'Address lines (Heimilisfang)',
      type: 'array',
      of: [defineArrayMember({ type: 'string' })],
    }),
    defineField({
      name: 'openingHours',
      title: 'Opening hours (Opnunartími)',
      type: 'array',
      of: [defineArrayMember({ type: 'labelValue' })],
    }),
    defineField({
      name: 'social',
      title: 'Social media',
      type: 'array',
      of: [defineArrayMember({ type: 'socialLink' })],
    }),
  ],
  preview: {
    select: { verified: 'verified', email: 'email' },
    prepare: ({ verified, email }: { verified?: boolean; email?: string }) => ({
      title: 'Contact info',
      subtitle: `${verified ? 'Verified' : 'NOT verified – hidden on site'}${email ? ` · ${email}` : ''}`,
    }),
  },
});

/**
 * Structured delivery information (methods, prices, estimates).
 * Not part of the ContentProvider contract yet; the public delivery page is the
 * `page` document with key "delivery". Kept so the owner has one place to
 * maintain shipping facts.
 */
export const deliveryInfo = defineType({
  name: 'deliveryInfo',
  title: 'Delivery info (Afhending)',
  type: 'document',
  fields: [
    defineField({
      name: 'methods',
      title: 'Delivery methods',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'deliveryMethod',
          title: 'Delivery method',
          fields: [
            defineField({ name: 'name', title: 'Name', type: 'localeString', validation: (rule) => rule.required() }),
            defineField({ name: 'description', title: 'Description', type: 'localeText' }),
            defineField({
              name: 'priceIsk',
              title: 'Price (ISK)',
              type: 'number',
              validation: (rule) => rule.integer().min(0),
            }),
            defineField({ name: 'estimate', title: 'Delivery time', type: 'localeString' }),
          ],
          preview: { select: { title: 'name.is', subtitle: 'estimate.is' } },
        }),
      ],
    }),
    defineField({
      name: 'freeShippingThreshold',
      title: 'Free shipping from (ISK)',
      type: 'number',
      validation: (rule) => rule.integer().min(0),
    }),
    defineField({ name: 'notes', title: 'Notes', type: 'localeText' }),
  ],
  preview: {
    select: { methods: 'methods' },
    prepare: ({ methods }: { methods?: unknown[] }) => ({
      title: 'Delivery info',
      subtitle: `${methods?.length ?? 0} delivery methods`,
    }),
  },
});

export const singletonTypes = [siteSettings, navigation, footer, homePage, contactInfo, deliveryInfo];
