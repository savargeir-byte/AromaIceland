import { BellIcon } from '@sanity/icons/Bell';
import { HelpCircleIcon } from '@sanity/icons/HelpCircle';
import { PackageIcon } from '@sanity/icons/Package';
import { TagIcon } from '@sanity/icons/Tag';
import { defineArrayMember, defineField, defineType } from 'sanity';
import { APPROVAL_STATUSES, AVAILABILITY_OPTIONS } from '../constants';
import { isAdministrator, isUniqueAcrossType, slugifyIs, validateDateRange, validateSalePrice } from '../helpers';

const slugOptions = {
  source: 'title.is',
  maxLength: 96,
  slugify: (input: string) => slugifyIs(input),
  isUnique: isUniqueAcrossType,
};

const APPROVAL_LABEL: Record<string, string> = Object.fromEntries(APPROVAL_STATUSES.map((s) => [s.value, s.title]));

/**
 * Product record. Only products with `approvalStatus == "approved"`, a valid
 * server-signed approval and `archived != true` are ever shown by the website;
 * anything else stays invisible to visitors even when published in the Studio.
 */
export const product = defineType({
  name: 'product',
  title: 'Vara',
  type: 'document',
  icon: PackageIcon,
  groups: [
    { name: 'general', title: 'Almennt', default: true },
    { name: 'media', title: 'Myndir' },
    { name: 'categories', title: 'Flokkar' },
    { name: 'pricing', title: 'Verð og framboð' },
    { name: 'translations', title: 'Þýðingar' },
    { name: 'seo', title: 'SEO' },
    { name: 'review', title: 'Yfirferð og birting' },
  ],
  fieldsets: [{ name: 'advanced', title: 'Ítarlegt', options: { collapsible: true, collapsed: true } }],
  fields: [
    defineField({
      name: 'title',
      title: 'Heiti vöru',
      description: 'Nafnið sem birtist á vefnum. Íslenska er nauðsynleg, enska æskileg.',
      type: 'localeString',
      group: ['general', 'translations'],
      validation: (rule) => rule.required().error('Heiti vantar.'),
    }),
    defineField({
      name: 'shortDescription',
      title: 'Stutt lýsing',
      description: 'Ein til tvær setningar sem birtast á vörukortum.',
      type: 'localeText',
      group: ['general', 'translations'],
      validation: (rule) => rule.required().error('Stutta lýsingu vantar.'),
    }),
    defineField({
      name: 'description',
      title: 'Ítarleg lýsing (valfrjálst)',
      description: 'Aðskildu efnisgreinar með auðri línu.',
      type: 'localeText',
      group: ['general', 'translations'],
    }),
    defineField({
      name: 'details',
      title: 'Nánari upplýsingar (valfrjálst)',
      description: 'T.d. Stærð → 200 ml, Efni → Sílikon.',
      type: 'array',
      group: ['general', 'translations'],
      of: [defineArrayMember({ type: 'labelValue' })],
    }),
    defineField({
      name: 'images',
      title: 'Myndir',
      description:
        'Fyrsta myndin er aðalmyndin – dragðu til að breyta röð. Smelltu á mynd til að stilla brennipunkt og skurð. Hver mynd þarf lýsingu fyrir skjálesara.',
      type: 'array',
      group: 'media',
      of: [defineArrayMember({ type: 'accessibleImage' })],
      options: { layout: 'grid' },
      validation: (rule) => rule.required().min(1).error('Bættu við að minnsta kosti einni mynd.'),
    }),
    defineField({
      name: 'categories',
      title: 'Flokkar',
      description: 'Veldu einn eða fleiri flokka sem varan á heima í.',
      type: 'array',
      group: 'categories',
      of: [defineArrayMember({ type: 'reference', to: [{ type: 'category' }] })],
      validation: (rule) => rule.required().min(1).unique().error('Veldu að minnsta kosti einn flokk (hvern bara einu sinni).'),
    }),
    defineField({
      name: 'price',
      title: 'Verð (kr.)',
      description: 'Heilar krónur með virðisaukaskatti, t.d. 4990.',
      type: 'number',
      group: 'pricing',
      validation: (rule) => rule.required().integer().min(0).error('Sláðu inn verð í heilum krónum.'),
    }),
    defineField({
      name: 'salePrice',
      title: 'Tilboðsverð (kr., valfrjálst)',
      description: 'Verður að vera lægra en verðið. Skildu eftir tómt þegar varan er ekki á tilboði.',
      type: 'number',
      group: 'pricing',
      validation: (rule) =>
        rule.custom((value: number | undefined, context) =>
          validateSalePrice(value, (context.parent as { price?: number } | undefined)?.price),
        ),
    }),
    defineField({
      name: 'availability',
      title: 'Framboð',
      description: 'Upplýsingar fyrir gesti. Vefurinn tekur ekki við pöntunum.',
      type: 'string',
      group: 'pricing',
      initialValue: 'in_stock',
      options: { list: AVAILABILITY_OPTIONS.map((a) => ({ value: a.value, title: a.title })), layout: 'radio' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'featured',
      title: 'Valin vara',
      description: 'Birtist í „Valdar vörur“ á forsíðunni.',
      type: 'boolean',
      group: 'general',
      initialValue: false,
    }),
    defineField({
      name: 'isNew',
      title: 'Ný vara',
      description: 'Sýnir merkið „Nýtt“ og birtist í „Nýjar vörur“.',
      type: 'boolean',
      group: 'general',
      initialValue: true,
    }),
    defineField({ name: 'seo', title: 'Leitarvélar (SEO)', type: 'seo', group: ['seo', 'translations'] }),
    defineField({
      name: 'approvalStatus',
      title: 'Staða samþykkis',
      description:
        'Nýjar vörur „Bíða samþykkis“. Aðeins samþykktar vörur birtast á vefnum og aðeins stjórnendur geta breytt þessu. Samþykki er staðfest á vefþjóninum.',
      type: 'string',
      group: 'review',
      initialValue: 'pending',
      options: {
        list: APPROVAL_STATUSES.map((s) => ({ value: s.value, title: s.title })),
        layout: 'radio',
      },
      readOnly: ({ currentUser }) => !isAdministrator(currentUser),
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'archived',
      title: 'Í geymslu (falin á vefnum)',
      description: 'Felur vöruna af vefnum án þess að eyða henni. Hægt að taka úr geymslu hvenær sem er.',
      type: 'boolean',
      group: 'review',
      initialValue: false,
    }),
    defineField({
      name: 'reviewNote',
      title: 'Athugasemd við yfirferð (valfrjálst)',
      description: 'Innri athugasemd, t.d. hvers vegna vöru var hafnað. Birtist aldrei á vefnum.',
      type: 'text',
      rows: 2,
      group: 'review',
    }),
    defineField({
      name: 'approval',
      title: 'Staðfest samþykki (tæknilegt)',
      description:
        'Skráð af hnappnum „Samþykkja“. Allar efnislegar breytingar á texta, verði, myndum, flokkum eða SEO ógilda samþykkið sjálfkrafa.',
      type: 'approvalRecord',
      group: 'review',
      readOnly: true,
      hidden: ({ currentUser }) => !isAdministrator(currentUser),
    }),
    defineField({
      name: 'slug',
      title: 'Vefslóð',
      description: 'Búin til úr íslenska heitinu (smelltu á „Generate“). Forðastu að breyta henni eftir opnun vefsins.',
      type: 'slug',
      group: 'general',
      fieldset: 'advanced',
      options: slugOptions,
      validation: (rule) => rule.required().error('Vefslóð vantar – smelltu á „Generate“.'),
    }),
    defineField({
      name: 'publishedAt',
      title: 'Útgáfudagur',
      description: 'Notað til að raða „Nýjum vörum“.',
      type: 'datetime',
      group: 'general',
      fieldset: 'advanced',
      initialValue: () => new Date().toISOString(),
      validation: (rule) => rule.required(),
    }),
  ],
  orderings: [
    { title: 'Nýjast fyrst', name: 'publishedAtDesc', by: [{ field: 'publishedAt', direction: 'desc' }] },
    { title: 'Heiti', name: 'titleAsc', by: [{ field: 'title.is', direction: 'asc' }] },
  ],
  preview: {
    select: {
      title: 'title.is',
      price: 'price',
      salePrice: 'salePrice',
      status: 'approvalStatus',
      archived: 'archived',
      media: 'images.0',
    },
    prepare: ({
      title,
      price,
      salePrice,
      status,
      archived,
      media,
    }: {
      title?: string;
      price?: number;
      salePrice?: number;
      status?: string;
      archived?: boolean;
      media?: unknown;
    }) => ({
      title: title ?? '(vara án heitis)',
      subtitle: [
        archived ? 'Í geymslu' : (APPROVAL_LABEL[status ?? 'pending'] ?? status),
        typeof price === 'number' ? `${(salePrice ?? price).toLocaleString('de-DE')} kr.` : 'Verð vantar',
      ].join(' · '),
      media: (media as never) ?? PackageIcon,
    }),
  },
});

export const category = defineType({
  name: 'category',
  title: 'Flokkur',
  type: 'document',
  icon: TagIcon,
  groups: [
    { name: 'general', title: 'Almennt', default: true },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({ name: 'title', title: 'Heiti flokks', type: 'localeString', group: 'general', validation: (rule) => rule.required().error('Heiti vantar.') }),
    defineField({
      name: 'slug',
      title: 'Vefslóð',
      description: 'Búin til úr íslenska heitinu (smelltu á „Generate“).',
      type: 'slug',
      group: 'general',
      options: slugOptions,
      validation: (rule) => rule.required().error('Vefslóð vantar.'),
    }),
    defineField({
      name: 'parent',
      title: 'Yfirflokkur (valfrjálst)',
      description: 'Veldu yfirflokk til að gera þennan að undirflokki. Undirflokkar birtast undir yfirflokknum í valmynd og síum.',
      type: 'reference',
      to: [{ type: 'category' }],
      group: 'general',
      options: { disableNew: true, filter: ({ document }) => ({ filter: '_id != $self && !defined(parent)', params: { self: String(document._id).replace(/^drafts\./, '') } }) },
    }),
    defineField({ name: 'description', title: 'Lýsing', type: 'localeText', group: 'general', validation: (rule) => rule.required().error('Lýsingu vantar.') }),
    defineField({ name: 'image', title: 'Mynd', type: 'accessibleImage', group: 'general', validation: (rule) => rule.required().error('Mynd vantar.') }),
    defineField({
      name: 'showInMenu',
      title: 'Sýna í valmynd og síum',
      description: 'Slökktu á til að fela flokkinn í valmynd og síum. Flokkasíðan er áfram aðgengileg.',
      type: 'boolean',
      group: 'general',
      initialValue: true,
    }),
    defineField({
      name: 'archived',
      title: 'Í geymslu',
      description: 'Flokkur í geymslu birtist hvergi á vefnum, en ekkert er eytt.',
      type: 'boolean',
      group: 'general',
      initialValue: false,
    }),
    defineField({
      name: 'heroImage',
      title: 'Stór mynd efst á flokkasíðu (valfrjálst)',
      description: 'Breið lífsstílsmynd fyrir ofan vörurnar. Ef engin er valin birtist aðeins fyrirsögnin.',
      type: 'accessibleImage',
      group: 'general',
    }),
    defineField({
      name: 'heroMobileImage',
      title: 'Stór mynd fyrir síma (valfrjálst)',
      type: 'accessibleImage',
      group: 'general',
    }),
    defineField({
      name: 'featured',
      title: 'Valinn flokkur',
      description: 'Birtist sem reitur á forsíðunni (og í „Valdir flokkar“). Ef enginn reitur er til fyrir flokkinn býr vefurinn hann til úr heiti, lýsingu og mynd flokksins.',
      type: 'boolean',
      group: 'general',
      initialValue: false,
    }),
    defineField({
      name: 'order',
      title: 'Röð',
      description: 'Lægri tala birtist fyrst.',
      type: 'number',
      group: 'general',
      initialValue: 10,
      validation: (rule) => rule.integer(),
    }),
    defineField({ name: 'seo', title: 'Leitarvélar (SEO)', type: 'seo', group: 'seo' }),
    defineField({
      name: 'source',
      title: 'Uppruni (gamli vefurinn)',
      description: 'Upplýsingar um flokkinn á gamla Wix-vefnum. Aðeins til upplýsinga.',
      type: 'object',
      group: 'general',
      readOnly: true,
      options: { collapsible: true, collapsed: true },
      fields: [
        defineField({ name: 'name', title: 'Heiti á gamla vefnum', type: 'string' }),
        defineField({ name: 'path', title: 'Slóð á gamla vefnum', type: 'string' }),
        defineField({ name: 'note', title: 'Athugasemd', type: 'text', rows: 3 }),
      ],
    }),
  ],
  orderings: [{ title: 'Röð', name: 'orderAsc', by: [{ field: 'order', direction: 'asc' }] }],
  preview: {
    select: { title: 'title.is', subtitle: 'slug.current', media: 'image', featured: 'featured', parent: 'parent.title.is', archived: 'archived', showInMenu: 'showInMenu' },
    prepare: ({ title, subtitle, media, featured, parent, archived, showInMenu }: { title?: string; subtitle?: string; media?: unknown; featured?: boolean; parent?: string; archived?: boolean; showInMenu?: boolean }) => ({
      title: `${parent ? `${parent} › ` : ''}${title ?? '(flokkur án heitis)'}`,
      subtitle: [subtitle ? `/${subtitle}` : 'Vefslóð vantar', featured && 'Valinn', showInMenu === false && 'Falinn', archived && 'Í geymslu'].filter(Boolean).join(' · '),
      media: (media as never) ?? TagIcon,
    }),
  },
});

export const faqItem = defineType({
  name: 'faqItem',
  title: 'Spurning',
  type: 'document',
  icon: HelpCircleIcon,
  fields: [
    defineField({ name: 'question', title: 'Spurning', type: 'localeString', validation: (rule) => rule.required().error('Spurningu vantar.') }),
    defineField({ name: 'answer', title: 'Svar', type: 'localeText', validation: (rule) => rule.required().error('Svar vantar.') }),
    defineField({
      name: 'group',
      title: 'Efnisflokkur',
      description: 'T.d. „Afhending“, „Greiðslur“, „Vörur“.',
      type: 'localeString',
      validation: (rule) => rule.required().error('Efnisflokk vantar.'),
    }),
    defineField({
      name: 'order',
      title: 'Röð',
      description: 'Lægri tala birtist fyrst.',
      type: 'number',
      initialValue: 10,
      validation: (rule) => rule.integer(),
    }),
  ],
  orderings: [{ title: 'Röð', name: 'orderAsc', by: [{ field: 'order', direction: 'asc' }] }],
  preview: { select: { title: 'question.is', subtitle: 'group.is' } },
});

export const announcement = defineType({
  name: 'announcement',
  title: 'Tilkynning',
  type: 'document',
  icon: BellIcon,
  fields: [
    defineField({ name: 'title', title: 'Fyrirsögn', type: 'localeString', validation: (rule) => rule.required().error('Fyrirsögn vantar.') }),
    defineField({ name: 'body', title: 'Texti', type: 'localeText', validation: (rule) => rule.required().error('Texta vantar.') }),
    defineField({ name: 'cta', title: 'Hnappur (valfrjálst)', type: 'cta' }),
    defineField({
      name: 'startsAt',
      title: 'Sýna frá (valfrjálst)',
      description: 'Skildu eftir tómt til að sýna strax.',
      type: 'datetime',
    }),
    defineField({
      name: 'endsAt',
      title: 'Sýna til (valfrjálst)',
      description: 'Skildu eftir tómt til að sýna þar til tilkynningin er fjarlægð.',
      type: 'datetime',
      validation: (rule) =>
        rule.custom((value: string | undefined, context) =>
          validateDateRange((context.document as { startsAt?: string } | undefined)?.startsAt, value),
        ),
    }),
  ],
  orderings: [{ title: 'Upphafsdagur', name: 'startsAtDesc', by: [{ field: 'startsAt', direction: 'desc' }] }],
  preview: {
    select: { title: 'title.is', startsAt: 'startsAt', endsAt: 'endsAt' },
    prepare: ({ title, startsAt, endsAt }: { title?: string; startsAt?: string; endsAt?: string }) => ({
      title: title ?? '(tilkynning án fyrirsagnar)',
      subtitle: [startsAt ? `frá ${startsAt.slice(0, 10)}` : 'frá núna', endsAt ? `til ${endsAt.slice(0, 10)}` : 'engin lokadagsetning'].join(' '),
    }),
  },
});

export const catalogTypes = [product, category, faqItem, announcement];
