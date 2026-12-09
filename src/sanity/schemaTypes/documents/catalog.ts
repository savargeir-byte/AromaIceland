import { BellIcon } from '@sanity/icons/Bell';
import { HelpCircleIcon } from '@sanity/icons/HelpCircle';
import { PackageIcon } from '@sanity/icons/Package';
import { TagIcon } from '@sanity/icons/Tag';
import { defineArrayMember, defineField, defineType } from 'sanity';
import { APPROVAL_STATUSES, AVAILABILITY_OPTIONS } from '../constants';
import { discountPercent, isSaleActive } from '../../../lib/content/pricing';
import { AvailabilityInput } from '../../components/inputs/AvailabilityInput';
import { CategoryPickerInput } from '../../components/inputs/CategoryPickerInput';
import { PricingPreview } from '../../components/inputs/PricingPreview';
import {
  isAdministrator,
  isUniqueAcrossType,
  saleSwitchWarning,
  slugifyIs,
  validateCategoryParent,
  validateDateRange,
  validatePrimaryCategory,
  validateSalePrice,
} from '../helpers';

const slugOptions = {
  source: 'title.is',
  maxLength: 96,
  slugify: (input: string) => slugifyIs(input),
  isUnique: isUniqueAcrossType,
};

const APPROVAL_LABEL: Record<string, string> = Object.fromEntries(APPROVAL_STATUSES.map((s) => [s.value, s.title]));

/** Category references editors can pick: switched on and not archived. */
const PICKABLE_CATEGORY_FILTER = 'visible != false && archived != true';

type SaleParent = { price?: number; salePrice?: number; onSale?: boolean; saleStart?: string; saleEnd?: string } | undefined;

/**
 * Product record. Only products with `approvalStatus == "approved"`, a valid
 * server-signed approval, `archived != true` and `hidden != true` are ever shown
 * by the website; anything else stays invisible to visitors even when published.
 *
 * Substantive fields (text, slug, images, categories incl. primaryCategory, price
 * and the whole sale: salePrice, onSale, saleStart, saleEnd, SEO) are covered by
 * the approval signature; operational flags (availability, isNew, featured,
 * hidden, archived) are not – see SUBSTANTIVE_FIELDS in src/lib/approval/approval.ts.
 */
export const product = defineType({
  name: 'product',
  title: 'Vara',
  type: 'document',
  icon: PackageIcon,
  groups: [
    { name: 'general', title: 'Almennar upplýsingar', default: true },
    { name: 'categories', title: 'Vöruflokkar' },
    { name: 'pricing', title: 'Verð og lagerstaða' },
    { name: 'media', title: 'Myndir' },
    { name: 'translations', title: 'Íslenska og enska' },
    { name: 'seo', title: 'SEO' },
    { name: 'review', title: 'Birting og yfirferð' },
  ],
  fieldsets: [
    { name: 'advanced', title: 'Ítarlegt', options: { collapsible: true, collapsed: true } },
    {
      name: 'sale',
      title: 'Tilboð',
      description: 'Tilboðið birtist aðeins þegar kveikt er á „Á tilboði“, tilboðsverðið er lægra en verðið og dagsetningarnar (ef einhverjar) leyfa.',
    },
  ],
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
      name: 'categories',
      title: 'Flokkar',
      description:
        'Veldu einn eða fleiri flokka. Vara í undirflokki birtist sjálfkrafa líka í yfirflokknum. Aðeins sýnilegir flokkar sem eru ekki í geymslu eru í boði.',
      type: 'array',
      group: 'categories',
      of: [defineArrayMember({ type: 'reference', to: [{ type: 'category' }], options: { filter: PICKABLE_CATEGORY_FILTER, disableNew: true } })],
      // Searchable parent › subcategory tree with a star for the primary category and "Nýr flokkur".
      components: { input: CategoryPickerInput },
      validation: (rule) => rule.required().min(1).unique().error('Veldu að minnsta kosti einn flokk (hvern bara einu sinni).'),
    }),
    defineField({
      name: 'primaryCategory',
      title: 'Aðalflokkur (valfrjálst)',
      description: 'Flokkurinn sem birtist í brauðmolaslóð vörusíðunnar. Verður að vera einn af flokkunum hér að ofan. Ef enginn er valinn gildir fyrsti flokkurinn.',
      type: 'reference',
      to: [{ type: 'category' }],
      group: 'categories',
      options: {
        disableNew: true,
        filter: ({ document }) => {
          const refs = ((document as { categories?: { _ref?: string }[] }).categories ?? []).flatMap((c) => (c?._ref ? [c._ref] : []));
          return { filter: '_id in $ids', params: { ids: [...refs, ...refs.map((id) => `drafts.${id}`)] } };
        },
      },
      validation: (rule) =>
        rule.custom((value: { _ref?: string } | undefined, context) =>
          validatePrimaryCategory(value, (context.document as { categories?: { _ref?: string }[] } | undefined)?.categories),
        ),
    }),
    defineField({
      name: 'price',
      title: 'Verð (kr.)',
      description: 'Venjulegt verð í heilum krónum með virðisaukaskatti, t.d. 4990.',
      type: 'number',
      group: 'pricing',
      validation: (rule) => rule.required().integer().min(0).error('Sláðu inn verð í heilum krónum (0 eða hærra).'),
    }),
    defineField({
      name: 'onSale',
      title: 'Á tilboði',
      description: 'Kveiktu til að sýna tilboðsverðið. Eldri vörur þar sem reiturinn hefur aldrei verið stilltur teljast á tilboði ef tilboðsverð er skráð.',
      type: 'boolean',
      group: 'pricing',
      fieldset: 'sale',
      initialValue: false,
    }),
    defineField({
      name: 'salePrice',
      title: 'Tilboðsverð (kr.)',
      description: 'Heilar krónur, lægra en verðið. Nauðsynlegt þegar kveikt er á „Á tilboði“. Afsláttur í % reiknast sjálfkrafa.',
      type: 'number',
      group: 'pricing',
      fieldset: 'sale',
      validation: (rule) => [
        rule.custom((value: number | undefined, context) => {
          const parent = context.parent as SaleParent;
          return validateSalePrice(value, parent?.price, parent?.onSale);
        }),
        rule.custom((value: number | undefined, context) => saleSwitchWarning(value, (context.parent as SaleParent)?.onSale)).warning(),
      ],
    }),
    defineField({
      name: 'saleStart',
      title: 'Tilboð hefst (valfrjálst)',
      description: 'Skildu eftir tómt til að tilboðið gildi strax.',
      type: 'datetime',
      group: 'pricing',
      fieldset: 'sale',
    }),
    defineField({
      name: 'saleEnd',
      title: 'Tilboði lýkur (valfrjálst)',
      description: 'Vefurinn sýnir venjulegt verð aftur í síðasta lagi um 10 mínútum eftir þennan tíma. Skildu eftir tómt ef tilboðið hefur engan lokadag.',
      type: 'datetime',
      group: 'pricing',
      fieldset: 'sale',
      // Last field of the sale fieldset: shows the live price summary (price, sale price, %, active now?) below it.
      components: { field: PricingPreview },
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => validateDateRange((context.parent as SaleParent)?.saleStart, value)),
    }),
    defineField({
      name: 'availability',
      title: 'Lagerstaða',
      description: '„Uppseld“ sýnir merkið Uppseld og gerir hnappinn „Setja í poka“ óvirkan. Breyting á lagerstöðu krefst ekki nýs samþykkis.',
      type: 'string',
      group: 'pricing',
      initialValue: 'in_stock',
      options: { list: AVAILABILITY_OPTIONS.map((a) => ({ value: a.value, title: a.title })), layout: 'radio' },
      // One-click "Uppseld" / "Til á lager" toggle above the full option list.
      components: { input: AvailabilityInput },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'images',
      title: 'Myndir',
      description:
        'Dragðu eina eða margar myndir inn í einu (eða veldu margar með „Upload“). Fyrsta myndin er aðalmyndin – dragðu til að breyta röð. Smelltu á mynd til að stilla brennipunkt og skrifa lýsingu fyrir skjálesara.',
      type: 'array',
      group: 'media',
      of: [defineArrayMember({ type: 'accessibleImage' })],
      options: { layout: 'grid' },
      validation: (rule) => rule.required().min(1).error('Bættu við að minnsta kosti einni mynd.'),
    }),
    defineField({ name: 'seo', title: 'Leitarvélar (SEO)', type: 'seo', group: ['seo', 'translations'] }),
    defineField({
      name: 'hidden',
      title: 'Falin á vefnum',
      description: 'Felur vöruna strax af vefnum (t.d. tímabundið) án þess að hafa áhrif á samþykki. Slökktu aftur til að sýna hana.',
      type: 'boolean',
      group: 'review',
      initialValue: false,
    }),
    defineField({
      name: 'isNew',
      title: 'Ný vara',
      description: 'Sýnir merkið „Ný vara“ og birtist í „Nýjar vörur“.',
      type: 'boolean',
      group: 'review',
      initialValue: true,
    }),
    defineField({
      name: 'featured',
      title: 'Valin vara',
      description: 'Birtist í „Valdar vörur“ á forsíðunni.',
      type: 'boolean',
      group: 'review',
      initialValue: false,
    }),
    defineField({
      name: 'publishedAt',
      title: 'Útgáfudagur',
      description: 'Notað til að raða „Nýjum vörum“.',
      type: 'datetime',
      group: 'review',
      initialValue: () => new Date().toISOString(),
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'archived',
      title: 'Í geymslu',
      description: 'Felur vöruna af vefnum og úr listum án þess að eyða henni. Hægt að taka úr geymslu hvenær sem er.',
      type: 'boolean',
      group: 'review',
      initialValue: false,
    }),
    defineField({
      name: 'approvalStatus',
      title: 'Staða samþykkis',
      description:
        'Nýjar vörur „Bíða samþykkis“. Aðeins samþykktar vörur birtast á vefnum og aðeins stjórnendur geta samþykkt (hnappurinn „Samþykkja“). Samþykki er staðfest á vefþjóninum.',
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
      name: 'reviewNote',
      title: 'Athugasemd við yfirferð (valfrjálst)',
      description: 'Innri athugasemd stjórnanda, t.d. hvers vegna vöru var hafnað. Birtist aldrei á vefnum.',
      type: 'text',
      rows: 2,
      group: 'review',
      readOnly: ({ currentUser }) => !isAdministrator(currentUser),
    }),
    defineField({
      name: 'approval',
      title: 'Staðfest samþykki (tæknilegt)',
      description:
        'Skráð af hnappnum „Samþykkja“. Breytingar á texta, vefslóð, myndum, flokkum, verði, tilboði eða SEO ógilda samþykkið sjálfkrafa. Lagerstaða, „Ný vara“, „Valin vara“, „Falin“ og „Í geymslu“ gera það ekki.',
      type: 'approvalRecord',
      group: 'review',
      readOnly: true,
      hidden: ({ currentUser }) => !isAdministrator(currentUser),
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
      onSale: 'onSale',
      saleStart: 'saleStart',
      saleEnd: 'saleEnd',
      availability: 'availability',
      status: 'approvalStatus',
      archived: 'archived',
      hidden: 'hidden',
      media: 'images.0',
    },
    prepare: ({
      title,
      price,
      salePrice,
      onSale,
      saleStart,
      saleEnd,
      availability,
      status,
      archived,
      hidden,
      media,
    }: {
      title?: string;
      price?: number;
      salePrice?: number;
      onSale?: boolean;
      saleStart?: string;
      saleEnd?: string;
      availability?: string;
      status?: string;
      archived?: boolean;
      hidden?: boolean;
      media?: unknown;
    }) => {
      const sale = isSaleActive({ price, salePrice, onSale, saleStart, saleEnd });
      const shown = typeof price === 'number' ? (sale ? salePrice! : price) : undefined;
      return {
        title: title ?? '(vara án heitis)',
        subtitle: [
          archived ? 'Í geymslu' : (APPROVAL_LABEL[status ?? 'pending'] ?? status),
          hidden && 'Falin',
          availability === 'out_of_stock' && 'Uppseld',
          shown === undefined ? 'Verð vantar' : `${shown.toLocaleString('de-DE')} kr.${sale ? ` (−${discountPercent(price, salePrice)}%)` : ''}`,
        ]
          .filter(Boolean)
          .join(' · '),
        media: (media as never) ?? PackageIcon,
      };
    },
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
      name: 'visible',
      title: 'Sýnilegur á vefnum',
      description:
        'Slökktu á til að fela flokkinn alveg: síðan hans, valmynd, síur og forsíðureitir hverfa og undirflokkar hans líka. Vörurnar sjálfar birtast áfram undir öðrum flokkum sínum og í „Allar vörur“.',
      type: 'boolean',
      group: 'general',
      initialValue: true,
    }),
    defineField({
      name: 'parent',
      title: 'Yfirflokkur (valfrjálst)',
      description: 'Veldu yfirflokk til að gera þennan að undirflokki. Aðeins tvö þrep eru leyfð (yfirflokkur › undirflokkur). Undirflokkar birtast undir yfirflokknum í valmynd og síum.',
      type: 'reference',
      to: [{ type: 'category' }],
      group: 'general',
      options: { disableNew: true, filter: ({ document }) => ({ filter: '_id != $self && !defined(parent)', params: { self: String(document._id).replace(/^drafts\./, '') } }) },
      validation: (rule) => rule.custom((value: { _ref?: string } | undefined, context) => validateCategoryParent(value, context)),
    }),
    defineField({ name: 'description', title: 'Lýsing', type: 'localeText', group: 'general', validation: (rule) => rule.required().error('Lýsingu vantar.') }),
    defineField({ name: 'image', title: 'Mynd', type: 'accessibleImage', group: 'general', validation: (rule) => rule.required().error('Mynd vantar.') }),
    defineField({
      name: 'showInMenu',
      title: 'Sýna í valmynd og síum',
      description: 'Slökktu á til að fela flokkinn aðeins í valmynd og síum. Flokkasíðan er áfram aðgengileg með beinum tengli (notaðu „Sýnilegur á vefnum“ til að fela hann alveg).',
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
      description: 'Lægri tala birtist fyrst (í valmynd, síum og flokkalistum).',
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
    select: { title: 'title.is', subtitle: 'slug.current', media: 'image', featured: 'featured', parent: 'parent.title.is', archived: 'archived', showInMenu: 'showInMenu', visible: 'visible' },
    prepare: ({ title, subtitle, media, featured, parent, archived, showInMenu, visible }: { title?: string; subtitle?: string; media?: unknown; featured?: boolean; parent?: string; archived?: boolean; showInMenu?: boolean; visible?: boolean }) => ({
      title: `${parent ? `${parent} › ` : ''}${title ?? '(flokkur án heitis)'}`,
      subtitle: [
        subtitle ? `/${subtitle}` : 'Vefslóð vantar',
        featured && 'Valinn',
        visible === false ? 'Falinn á vefnum' : showInMenu === false && 'Ekki í valmynd',
        archived && 'Í geymslu',
      ]
        .filter(Boolean)
        .join(' · '),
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
