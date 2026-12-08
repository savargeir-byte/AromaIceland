import { CogIcon } from '@sanity/icons/Cog';
import { EnvelopeIcon } from '@sanity/icons/Envelope';
import { HomeIcon } from '@sanity/icons/Home';
import { MenuIcon } from '@sanity/icons/Menu';
import { SplitHorizontalIcon } from '@sanity/icons/SplitHorizontal';
import { TrolleyIcon } from '@sanity/icons/Trolley';
import { defineArrayMember, defineField, defineType } from 'sanity';

/**
 * Singleton documents. Each has exactly one document whose `_id` equals the
 * type name (see `SINGLETONS` in constants.ts and the Studio structure).
 * They cannot be created, duplicated or deleted from the Studio menus.
 */

export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Stillingar',
  type: 'document',
  icon: CogIcon,
  fields: [
    defineField({ name: 'siteName', title: 'Heiti vefsins', type: 'localeString', validation: (rule) => rule.required().error('Heiti vantar.') }),
    defineField({ name: 'tagline', title: 'Slagorð', type: 'localeString', validation: (rule) => rule.required().error('Slagorð vantar.') }),
    defineField({
      name: 'description',
      title: 'Sjálfgefin lýsing',
      description: 'Notuð fyrir leitarvélar þegar síða hefur enga eigin lýsingu.',
      type: 'localeText',
      validation: (rule) => rule.required().error('Lýsingu vantar.'),
    }),
    defineField({ name: 'seo', title: 'Sjálfgefið fyrir leitarvélar (SEO)', type: 'seo' }),
  ],
  preview: {
    select: { title: 'siteName.is', subtitle: 'tagline.is' },
  },
});

export const navigation = defineType({
  name: 'navigation',
  title: 'Valmynd',
  type: 'document',
  icon: MenuIcon,
  fields: [
    defineField({
      name: 'main',
      title: 'Aðalvalmynd',
      description: 'Dragðu atriðin til að breyta röðinni efst á vefnum.',
      type: 'array',
      of: [defineArrayMember({ type: 'navItem' })],
      validation: (rule) => rule.required().min(1).error('Valmyndin þarf að minnsta kosti eitt atriði.'),
    }),
  ],
  preview: {
    select: { items: 'main' },
    prepare: ({ items }: { items?: unknown[] }) => ({
      title: 'Valmynd',
      subtitle: `${items?.length ?? 0} atriði`,
    }),
  },
});

export const footer = defineType({
  name: 'footer',
  title: 'Síðufótur',
  type: 'document',
  icon: SplitHorizontalIcon,
  fields: [
    defineField({
      name: 'columns',
      title: 'Tenglar í dálkum',
      description: 'Allt að fjórir dálkar. Dragðu til að breyta röð.',
      type: 'array',
      of: [defineArrayMember({ type: 'footerColumn' })],
      validation: (rule) => rule.max(4).error('Að hámarki fjórir dálkar.'),
    }),
    defineField({
      name: 'note',
      title: 'Texti neðst á síðu (valfrjálst)',
      description: 'Stuttur texti neðst á öllum síðum, t.d. höfundarréttarlína. Má vera tómt.',
      type: 'localeText',
    }),
  ],
  preview: {
    select: { subtitle: 'note.is' },
    prepare: ({ subtitle }: { subtitle?: string }) => ({ title: 'Síðufótur', subtitle }),
  },
});

export const homePage = defineType({
  name: 'homePage',
  title: 'Forsíða',
  type: 'document',
  icon: HomeIcon,
  groups: [
    { name: 'hero', title: 'Aðalmynd', default: true },
    { name: 'sections', title: 'Hlutar forsíðu' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({ name: 'hero', title: 'Aðalmynd (efst á forsíðu)', type: 'hero', group: 'hero', validation: (rule) => rule.required() }),
    defineField({
      name: 'sections',
      title: 'Hlutar forsíðu',
      description:
        'Röðin hér er röðin á forsíðunni – dragðu til að breyta. Slökktu á „Sýnilegt á forsíðu“ til að fela hluta. Notaðu „Duplicate“ í valmynd hlutar til að afrita hann.',
      type: 'array',
      group: 'sections',
      of: [defineArrayMember({ type: 'homeSection' })],
    }),
    defineField({ name: 'seo', title: 'Leitarvélar (SEO)', type: 'seo', group: 'seo' }),
  ],
  preview: {
    select: { title: 'hero.scenes.0.headline.is', media: 'hero.scenes.0.image' },
    prepare: ({ title, media }: { title?: string; media?: unknown }) => ({
      title: 'Forsíða',
      subtitle: title,
      media: (media as never) ?? HomeIcon,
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
  title: 'Tengiliðaupplýsingar',
  type: 'document',
  icon: EnvelopeIcon,
  fields: [
    defineField({
      name: 'verified',
      title: 'Staðfest af eiganda',
      description:
        'Kveiktu AÐEINS þegar öll gildi hér að neðan hafa verið yfirfarin. Á meðan slökkt er birtast engar tengiliðaupplýsingar á vefnum.',
      type: 'boolean',
      initialValue: false,
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'companyName', title: 'Fyrirtæki (valfrjálst)', type: 'string' }),
    defineField({
      name: 'registrationId',
      title: 'Kennitala (valfrjálst)',
      type: 'string',
      validation: (rule) =>
        rule.regex(/^\d{6}-?\d{4}$/, { name: 'kennitala' }).error('Notaðu sniðið 000000-0000.'),
    }),
    defineField({ name: 'email', title: 'Netfang (valfrjálst)', type: 'email' }),
    defineField({
      name: 'phone',
      title: 'Sími (valfrjálst)',
      type: 'string',
      validation: (rule) => rule.regex(/^\+?[0-9 ()-]{7,20}$/, { name: 'símanúmer' }).error('Sláðu inn gilt símanúmer, t.d. +354 555 1234.'),
    }),
    defineField({
      name: 'addressLines',
      title: 'Heimilisfang (valfrjálst)',
      description: 'Ein lína í hverjum reit.',
      type: 'array',
      of: [defineArrayMember({ type: 'string' })],
    }),
    defineField({
      name: 'openingHours',
      title: 'Opnunartími (valfrjálst)',
      type: 'array',
      of: [defineArrayMember({ type: 'labelValue' })],
    }),
    defineField({
      name: 'social',
      title: 'Samfélagsmiðlar (valfrjálst)',
      type: 'array',
      of: [defineArrayMember({ type: 'socialLink' })],
    }),
  ],
  preview: {
    select: { verified: 'verified', email: 'email' },
    prepare: ({ verified, email }: { verified?: boolean; email?: string }) => ({
      title: 'Tengiliðaupplýsingar',
      subtitle: `${verified ? 'Staðfest' : 'EKKI staðfest – falið á vefnum'}${email ? ` · ${email}` : ''}`,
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
  title: 'Afhending',
  type: 'document',
  icon: TrolleyIcon,
  fields: [
    defineField({
      name: 'methods',
      title: 'Afhendingarleiðir',
      description: 'Til viðmiðunar. Textinn á afhendingarsíðunni er í „Síður → Afhending“.',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'deliveryMethod',
          title: 'Afhendingarleið',
          fields: [
            defineField({ name: 'name', title: 'Heiti', type: 'localeString', validation: (rule) => rule.required().error('Heiti vantar.') }),
            defineField({ name: 'description', title: 'Lýsing (valfrjálst)', type: 'localeText' }),
            defineField({
              name: 'priceIsk',
              title: 'Verð (kr., valfrjálst)',
              type: 'number',
              validation: (rule) => rule.integer().min(0).error('Heil tala, 0 eða hærri.'),
            }),
            defineField({ name: 'estimate', title: 'Afhendingartími (valfrjálst)', type: 'localeString' }),
          ],
          preview: { select: { title: 'name.is', subtitle: 'estimate.is' } },
        }),
      ],
    }),
    defineField({
      name: 'freeShippingThreshold',
      title: 'Frí sending frá (kr., valfrjálst)',
      type: 'number',
      validation: (rule) => rule.integer().min(0).error('Heil tala, 0 eða hærri.'),
    }),
    defineField({ name: 'notes', title: 'Athugasemdir (valfrjálst)', type: 'localeText' }),
  ],
  preview: {
    select: { methods: 'methods' },
    prepare: ({ methods }: { methods?: unknown[] }) => ({
      title: 'Afhending',
      subtitle: `${methods?.length ?? 0} afhendingarleiðir`,
    }),
  },
});

export const singletonTypes = [siteSettings, navigation, footer, homePage, contactInfo, deliveryInfo];
