import { BellIcon } from '@sanity/icons/Bell';
import { BlockElementIcon } from '@sanity/icons/BlockElement';
import { EnvelopeIcon } from '@sanity/icons/Envelope';
import { HelpCircleIcon } from '@sanity/icons/HelpCircle';
import { ImageIcon } from '@sanity/icons/Image';
import { ImagesIcon } from '@sanity/icons/Images';
import { InfoOutlineIcon } from '@sanity/icons/InfoOutline';
import { PackageIcon } from '@sanity/icons/Package';
import { SparklesIcon } from '@sanity/icons/Sparkles';
import { StarIcon } from '@sanity/icons/Star';
import { TagIcon } from '@sanity/icons/Tag';
import { TrolleyIcon } from '@sanity/icons/Trolley';
import { UsersIcon } from '@sanity/icons/Users';
import type { ComponentType } from 'react';
import { defineArrayMember, defineField, defineType } from 'sanity';
import type { HomeSectionType } from '../../../lib/content/types';
import { SectionLayoutInput } from '../../components/inputs/SectionLayoutInput';
import {
  BENTO_TILE_SIZES,
  BODY_SECTION_TYPES,
  HERO_ART_OPTIONS,
  HERO_LAYER_SLOTS,
  HOME_SECTION_TYPES,
  IMAGE_SECTION_TYPES,
  LAYER_DEPTHS,
  LAYER_SIZES,
  LIGHTING_PRESETS,
  LIST_SECTION_TYPES,
  MOTION_PRESETS,
  MOTION_SPEEDS,
  SECTION_LAYOUT_OPTIONS,
  SECTION_LAYOUTS,
  TILE_MOTIONS,
} from '../constants';

/**
 * Homepage builder (V2). Every visual option is a CLOSED list of presets so
 * the owner can change the look without code – and the CMS can never inject
 * CSS, scripts or class names into the website.
 */

const list = <T extends readonly { value: string; title: string }[]>(items: T) =>
  items.map((i) => ({ value: i.value, title: i.title }));
const titleOf = (items: readonly { value: string; title: string }[], value: unknown) =>
  items.find((i) => i.value === value)?.title;

const parentType = (parent: unknown) => (parent as { type?: HomeSectionType } | undefined)?.type;

/* -------------------------------------------------------------------------- */
/* Hero                                                                        */
/* -------------------------------------------------------------------------- */

export const heroLayer = defineType({
  name: 'heroLayer',
  title: 'Fljótandi myndlag',
  type: 'object',
  icon: ImagesIcon,
  fields: [
    defineField({
      name: 'image',
      title: 'Mynd (valfrjálst)',
      description:
        'Samþykkt mynd sem svífur yfir bakgrunninum. Notaðu mynd með gegnsæjum bakgrunni (PNG/WebP) fyrir besta útkomu. Skildu eftir tómt til að nota teiknað myndefni hér að neðan.',
      type: 'accessibleImage',
    }),
    defineField({
      name: 'art',
      title: 'Teiknað myndefni',
      description: 'Notað þegar engin mynd er valin. Hlutlaust, teiknað myndefni í fjólubláum tónum.',
      type: 'string',
      initialValue: 'orb',
      options: { list: list(HERO_ART_OPTIONS) },
      validation: (rule) =>
        rule.custom((value, context) =>
          !value && !(context.parent as { image?: unknown } | undefined)?.image
            ? 'Veldu mynd eða teiknað myndefni.'
            : true,
        ),
    }),
    defineField({
      name: 'slot',
      title: 'Staðsetning',
      description: 'Fyrirfram skilgreindar staðsetningar tryggja að lögin skyggi aldrei á fyrirsögnina.',
      type: 'string',
      initialValue: 'center-right',
      options: { list: list(HERO_LAYER_SLOTS) },
      validation: (rule) => rule.required().error('Veldu staðsetningu.'),
    }),
    defineField({
      name: 'depth',
      title: 'Dýpt',
      type: 'string',
      initialValue: 'mid',
      options: { list: list(LAYER_DEPTHS), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'size',
      title: 'Stærð',
      type: 'string',
      initialValue: 'md',
      options: { list: list(LAYER_SIZES), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'hideOnMobile',
      title: 'Fela í síma',
      description: 'Símar sýna að hámarki tvö lög svo forsíðan haldist hröð og skýr.',
      type: 'boolean',
      initialValue: false,
    }),
  ],
  preview: {
    select: { art: 'art', slot: 'slot', depth: 'depth', size: 'size', media: 'image', hideOnMobile: 'hideOnMobile' },
    prepare: ({ art, slot, depth, size, media, hideOnMobile }: Record<string, unknown>) => ({
      title: media ? 'Mynd' : (titleOf(HERO_ART_OPTIONS, art) ?? 'Myndlag'),
      subtitle: [titleOf(HERO_LAYER_SLOTS, slot), titleOf(LAYER_DEPTHS, depth), titleOf(LAYER_SIZES, size), hideOnMobile ? 'falið í síma' : null]
        .filter(Boolean)
        .join(' · '),
      media: (media as never) ?? SparklesIcon,
    }),
  },
});

export const heroScene = defineType({
  name: 'heroScene',
  title: 'Sena',
  type: 'object',
  icon: ImageIcon,
  fieldsets: [
    { name: 'buttons', title: 'Hnappar', options: { collapsible: true, collapsed: false } },
    { name: 'images', title: 'Bakgrunnsmynd', options: { collapsible: true, collapsed: false } },
    { name: 'look', title: 'Útlit', options: { collapsible: true, collapsed: false } },
  ],
  fields: [
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', description: 'Stutt orð fyrir ofan fyrirsögnina, t.d. „Aroma Iceland“.', type: 'localeString' }),
    defineField({
      name: 'headline',
      title: 'Fyrirsögn',
      description: 'Aðalfyrirsögn senunnar. Hafðu hana stutta (3–8 orð).',
      type: 'localeString',
      validation: (rule) => rule.required().error('Fyrirsögn vantar.'),
    }),
    defineField({
      name: 'description',
      title: 'Lýsing',
      description: 'Ein til tvær setningar undir fyrirsögninni.',
      type: 'localeText',
      validation: (rule) => rule.required().error('Lýsingu vantar.'),
    }),
    defineField({ name: 'primaryCta', title: 'Aðalhnappur (valfrjálst)', type: 'cta', fieldset: 'buttons' }),
    defineField({ name: 'secondaryCta', title: 'Aukahnappur (valfrjálst)', type: 'cta', fieldset: 'buttons' }),
    defineField({
      name: 'image',
      title: 'Bakgrunnsmynd fyrir tölvu (valfrjálst)',
      description:
        'Breið mynd (landslag). Stilltu brennipunktinn (hotspot) á mikilvægasta svæðið. Án myndar er notaður fjólublár ljósabakgrunnur.',
      type: 'accessibleImage',
      fieldset: 'images',
    }),
    defineField({
      name: 'mobileImage',
      title: 'Bakgrunnsmynd fyrir síma (valfrjálst)',
      description: 'Há mynd (portrett). Ef tómt er tölvumyndin skorin til um brennipunktinn.',
      type: 'accessibleImage',
      fieldset: 'images',
    }),
    defineField({
      name: 'layers',
      title: 'Fljótandi myndlög',
      description: 'Allt að 5 lög sem svífa í mismunandi dýpt. Dragðu til að breyta röð.',
      type: 'array',
      of: [defineArrayMember({ type: 'heroLayer' })],
      validation: (rule) => rule.max(5).error('Að hámarki 5 lög – fleiri hægja á síðunni.'),
    }),
    defineField({
      name: 'lighting',
      title: 'Lýsing',
      description: 'Fjólublá ljósastemning senunnar.',
      type: 'string',
      fieldset: 'look',
      initialValue: 'amethyst',
      options: { list: list(LIGHTING_PRESETS), layout: 'radio' },
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: 'headline.is', subtitle: 'eyebrow.is', media: 'image', lighting: 'lighting', layers: 'layers' },
    prepare: ({ title, subtitle, media, lighting, layers }: Record<string, unknown>) => ({
      title: (title as string) ?? '(fyrirsögn vantar)',
      subtitle: [subtitle, titleOf(LIGHTING_PRESETS, lighting), `${(layers as unknown[] | undefined)?.length ?? 0} lög`]
        .filter(Boolean)
        .join(' · '),
      media: (media as never) ?? ImageIcon,
    }),
  },
});

export const heroMotion = defineType({
  name: 'heroMotion',
  title: 'Hreyfing',
  type: 'object',
  fields: [
    defineField({
      name: 'enabled',
      title: 'Hreyfing virk',
      description:
        'Slökktu á til að sýna fyrstu senuna kyrra. Gestir sem hafa beðið um minni hreyfingu í tækinu sínu fá alltaf kyrra útgáfu.',
      type: 'boolean',
      initialValue: true,
    }),
    defineField({
      name: 'preset',
      title: 'Hreyfistíll',
      type: 'string',
      initialValue: 'float',
      options: { list: list(MOTION_PRESETS), layout: 'radio' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'speed',
      title: 'Hraði',
      type: 'string',
      initialValue: 'normal',
      options: { list: list(MOTION_SPEEDS), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'sceneDuration',
      title: 'Sekúndur á hverri senu',
      description: 'Á aðeins við þegar senur eru tvær eða fleiri (5–20 sekúndur).',
      type: 'number',
      initialValue: 9,
      validation: (rule) => rule.required().integer().min(5).max(20).error('Veldu heila tölu á bilinu 5–20.'),
    }),
  ],
});

export const heroVideo = defineType({
  name: 'heroVideo',
  title: 'Bakgrunnsmyndband',
  type: 'object',
  options: { collapsible: true, collapsed: true },
  fields: [
    defineField({
      name: 'file',
      title: 'Myndbandsskrá (MP4 eða WebM)',
      description:
        'Stutt, hljóðlaust myndband (helst undir 8 MB). Spilast aldrei hjá gestum sem hafa beðið um minni hreyfingu – þá sést forsíðumyndin.',
      type: 'file',
      options: { accept: 'video/mp4,video/webm' },
    }),
    defineField({
      name: 'poster',
      title: 'Forsíðumynd myndbands',
      description: 'Sést á meðan myndbandið hleðst og þegar það spilast ekki.',
      type: 'accessibleImage',
      validation: (rule) =>
        rule.custom((value, context) =>
          (context.parent as { file?: unknown } | undefined)?.file && !value ? 'Veldu forsíðumynd fyrir myndbandið.' : true,
        ),
    }),
  ],
});

export const hero = defineType({
  name: 'hero',
  title: 'Aðalmynd (Hero)',
  type: 'object',
  fields: [
    defineField({
      name: 'scenes',
      title: 'Senur',
      description:
        'Ein til fjórar senur sem skiptast mjúklega. Fyrsta senan er sýnd fyrst og er kyrra útgáfan. Dragðu til að breyta röð.',
      type: 'array',
      of: [defineArrayMember({ type: 'heroScene' })],
      validation: (rule) => rule.required().min(1).max(4).error('Ein til fjórar senur.'),
    }),
    defineField({ name: 'motion', title: 'Hreyfing', type: 'heroMotion' }),
    defineField({ name: 'video', title: 'Bakgrunnsmyndband (valfrjálst)', type: 'heroVideo' }),
  ],
  preview: { select: { title: 'scenes.0.headline.is', media: 'scenes.0.image' } },
});

/* -------------------------------------------------------------------------- */
/* Bento tiles                                                                 */
/* -------------------------------------------------------------------------- */

export const bentoTile = defineType({
  name: 'bentoTile',
  title: 'Myndreitur',
  type: 'object',
  icon: BlockElementIcon,
  fields: [
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({ name: 'title', title: 'Titill', type: 'localeString', validation: (rule) => rule.required().error('Titil vantar.') }),
    defineField({ name: 'description', title: 'Texti (valfrjálst)', type: 'localeText' }),
    defineField({
      name: 'image',
      title: 'Mynd (valfrjálst)',
      description: 'Samþykkt mynd sem fyllir reitinn. Án myndar er notað teiknað myndefni.',
      type: 'accessibleImage',
    }),
    defineField({
      name: 'art',
      title: 'Teiknað myndefni',
      type: 'string',
      initialValue: 'orb',
      options: { list: list(HERO_ART_OPTIONS) },
    }),
    defineField({ name: 'link', title: 'Tengill (valfrjálst)', description: 'Síða, vara eða flokkur sem reiturinn opnar.', type: 'link' }),
    defineField({
      name: 'size',
      title: 'Stærð reits',
      type: 'string',
      initialValue: 'square',
      options: { list: list(BENTO_TILE_SIZES), layout: 'radio' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'motion',
      title: 'Hreyfing',
      type: 'string',
      initialValue: 'zoom',
      options: { list: list(TILE_MOTIONS), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'lighting',
      title: 'Lýsing',
      type: 'string',
      initialValue: 'amethyst',
      options: { list: list(LIGHTING_PRESETS) },
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: 'title.is', size: 'size', media: 'image', art: 'art' },
    prepare: ({ title, size, media, art }: Record<string, unknown>) => ({
      title: (title as string) ?? '(titil vantar)',
      subtitle: [titleOf(BENTO_TILE_SIZES, size), media ? 'Mynd' : titleOf(HERO_ART_OPTIONS, art)].filter(Boolean).join(' · '),
      media: (media as never) ?? BlockElementIcon,
    }),
  },
});

/* -------------------------------------------------------------------------- */
/* Homepage sections                                                           */
/* -------------------------------------------------------------------------- */

const SECTION_ICONS: Record<HomeSectionType, ComponentType> = {
  bento: BlockElementIcon,
  featuredCategories: TagIcon,
  featuredProducts: StarIcon,
  newArrivals: PackageIcon,
  announcements: BellIcon,
  customerService: UsersIcon,
  delivery: TrolleyIcon,
  about: InfoOutlineIcon,
  faq: HelpCircleIcon,
  contact: EnvelopeIcon,
};

/**
 * One homepage section. The ORDER of the `sections` array is the order on the
 * homepage; `visible: false` hides a section without deleting it.
 */
export const homeSection = defineType({
  name: 'homeSection',
  title: 'Hluti á forsíðu',
  type: 'object',
  fieldsets: [{ name: 'look', title: 'Útlit', options: { collapsible: true, collapsed: false } }],
  fields: [
    defineField({
      name: 'type',
      title: 'Tegund hluta',
      type: 'string',
      options: { list: list(HOME_SECTION_TYPES) },
      validation: (rule) => rule.required().error('Veldu tegund hluta.'),
    }),
    defineField({
      name: 'visible',
      title: 'Sýnilegt á forsíðu',
      description: 'Slökktu á til að fela hlutann án þess að eyða honum.',
      type: 'boolean',
      initialValue: true,
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({ name: 'title', title: 'Fyrirsögn', type: 'localeString', validation: (rule) => rule.required().error('Fyrirsögn vantar.') }),
    defineField({ name: 'intro', title: 'Inngangur (valfrjálst)', type: 'localeText' }),
    defineField({
      name: 'body',
      title: 'Meginmál (valfrjálst)',
      description: 'Aðskildu efnisgreinar með auðri línu.',
      type: 'localeText',
      hidden: ({ parent }) => !BODY_SECTION_TYPES.includes(parentType(parent) as HomeSectionType),
    }),
    defineField({ name: 'cta', title: 'Hnappur (valfrjálst)', type: 'cta' }),
    defineField({
      name: 'limit',
      title: 'Hámarksfjöldi atriða',
      description: 'Hve margar vörur, flokkar eða spurningar birtast (1–24).',
      type: 'number',
      hidden: ({ parent }) => !LIST_SECTION_TYPES.includes(parentType(parent) as HomeSectionType),
      validation: (rule) => rule.integer().min(1).max(24).error('Veldu heila tölu á bilinu 1–24.'),
    }),
    defineField({
      name: 'tiles',
      title: 'Myndreitir',
      description: 'Tveir til átta reitir. Dragðu til að breyta röð. Blandaðu saman stærðum fyrir lifandi útlit.',
      type: 'array',
      of: [defineArrayMember({ type: 'bentoTile' })],
      hidden: ({ parent }) => parentType(parent) !== 'bento',
      validation: (rule) =>
        rule.custom((value: unknown[] | undefined, context) => {
          if (parentType(context.parent) !== 'bento') return true;
          const n = value?.length ?? 0;
          return n >= 2 && n <= 8 ? true : 'Myndreitahluti þarf tvo til átta reiti.';
        }),
    }),
    defineField({
      name: 'layout',
      title: 'Uppsetning',
      description: 'Aðeins uppsetningar sem henta þessari tegund hluta eru í boði.',
      type: 'string',
      fieldset: 'look',
      options: { list: list(SECTION_LAYOUT_OPTIONS), layout: 'radio' },
      components: { input: SectionLayoutInput },
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => {
          const type = parentType(context.parent);
          if (!value || !type) return true;
          return SECTION_LAYOUTS[type]?.includes(value as never) ? true : 'Þessi uppsetning hentar ekki þessari tegund hluta.';
        }),
    }),
    defineField({
      name: 'lighting',
      title: 'Lýsing',
      type: 'string',
      fieldset: 'look',
      options: { list: list(LIGHTING_PRESETS) },
    }),
    defineField({
      name: 'image',
      title: 'Mynd hlutans (valfrjálst)',
      type: 'accessibleImage',
      fieldset: 'look',
      hidden: ({ parent }) => !IMAGE_SECTION_TYPES.includes(parentType(parent) as HomeSectionType),
    }),
    defineField({
      name: 'art',
      title: 'Teiknað myndefni',
      description: 'Notað þegar engin mynd er valin.',
      type: 'string',
      fieldset: 'look',
      options: { list: list(HERO_ART_OPTIONS) },
      hidden: ({ parent }) => !IMAGE_SECTION_TYPES.includes(parentType(parent) as HomeSectionType),
    }),
  ],
  preview: {
    select: { title: 'title.is', type: 'type', visible: 'visible', layout: 'layout', media: 'image' },
    prepare: ({ title, type, visible, layout, media }: Record<string, unknown>) => {
      const t = type as HomeSectionType | undefined;
      return {
        title: `${visible === false ? 'FALIÐ · ' : ''}${(title as string) ?? '(fyrirsögn vantar)'}`,
        subtitle: [t ? (titleOf(HOME_SECTION_TYPES, t) ?? t) : 'Tegund vantar', layout ? titleOf(SECTION_LAYOUT_OPTIONS, layout) : null]
          .filter(Boolean)
          .join(' · '),
        media: (media as never) ?? (t ? SECTION_ICONS[t] : BlockElementIcon),
      };
    },
  },
});

export const homeTypes = [heroLayer, heroScene, heroMotion, heroVideo, hero, bentoTile, homeSection];
