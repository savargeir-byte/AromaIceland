import { BlockElementIcon } from '@sanity/icons/BlockElement';
import { ImageIcon } from '@sanity/icons/Image';
import { ImagesIcon } from '@sanity/icons/Images';
import { PlayIcon } from '@sanity/icons/Play';
import { SplitHorizontalIcon } from '@sanity/icons/SplitHorizontal';
import { defineArrayMember, defineField, defineType } from 'sanity';
import { INFO_CARD_ICONS, PAGE_SECTION_TYPES } from '../constants';

/**
 * Image hero and visual sections for content pages (about, contact, faq,
 * delivery, payment). They live in the page document's "Myndir og hlutar" tab
 * and are NOT part of the legal approval hash, so changing an image never
 * invalidates an approved legal text.
 *
 * Every section has `visible`; the order of the `sections` array is the order
 * on the page (drag ⋮⋮ to reorder).
 */

const visible = defineField({
  name: 'visible',
  title: 'Sýnilegt á síðunni',
  description: 'Slökktu á til að fela án þess að eyða.',
  type: 'boolean',
  initialValue: true,
  validation: (rule) => rule.required(),
});

const mobileImage = defineField({
  name: 'mobileImage',
  title: 'Mynd fyrir síma (valfrjálst)',
  description: 'Portrett-útgáfa fyrir síma. Ef engin er valin er aðalmyndin skorin eftir áherslupunkti hennar (smelltu á myndina → „Edit hotspot“).',
  type: 'accessibleImage',
});

const titleOf = (type: string) => PAGE_SECTION_TYPES.find((t) => t.schemaType === type)?.title ?? type;

const sectionPreview = (type: string, media?: string) => ({
  select: { title: 'title.is', visible: 'visible', ...(media ? { media } : {}) },
  prepare: ({ title, visible: shown, media: m }: Record<string, unknown>) => ({
    title: `${shown === false ? 'FALIÐ · ' : ''}${(title as string) ?? '(án fyrirsagnar)'}`,
    subtitle: titleOf(type),
    media: (m as never) ?? BlockElementIcon,
  }),
});

export const pageHero = defineType({
  name: 'pageHero',
  title: 'Forsíðumynd síðunnar',
  type: 'object',
  options: { collapsible: true, collapsed: false },
  fields: [
    defineField({ ...visible, title: 'Sýna mynd efst á síðunni' }),
    defineField({
      name: 'image',
      title: 'Mynd',
      description: 'Birtist hægra megin við fyrirsögnina á tölvu og fyrir ofan hana í síma. Veldu áherslupunkt svo andlit haldist inni á öllum skjástærðum.',
      type: 'accessibleImage',
    }),
    mobileImage,
  ],
});

export const pageImageFeature = defineType({
  name: 'pageImageFeature',
  title: titleOf('pageImageFeature'),
  type: 'object',
  icon: SplitHorizontalIcon,
  fields: [
    visible,
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({ name: 'title', title: 'Fyrirsögn', type: 'localeString', validation: (rule) => rule.required().error('Fyrirsögn vantar.') }),
    defineField({ name: 'body', title: 'Texti', description: 'Aðskildu efnisgreinar með auðri línu.', type: 'localeText' }),
    defineField({ name: 'image', title: 'Mynd', type: 'accessibleImage', validation: (rule) => rule.required().error('Veldu mynd.') }),
    mobileImage,
    defineField({
      name: 'mediaSide',
      title: 'Mynd vinstra eða hægra megin',
      type: 'string',
      initialValue: 'right',
      options: { list: [{ value: 'left', title: 'Vinstra megin' }, { value: 'right', title: 'Hægra megin' }], layout: 'radio', direction: 'horizontal' },
    }),
    defineField({ name: 'cta', title: 'Hnappur (valfrjálst)', type: 'cta' }),
  ],
  preview: sectionPreview('pageImageFeature', 'image'),
});

export const pageInfoCard = defineType({
  name: 'pageInfoCard',
  title: 'Spjald',
  type: 'object',
  fields: [
    defineField({ name: 'icon', title: 'Tákn', type: 'string', initialValue: 'package', options: { list: INFO_CARD_ICONS.map((i) => ({ ...i })) } }),
    defineField({ name: 'title', title: 'Fyrirsögn', type: 'localeString', validation: (rule) => rule.required().error('Fyrirsögn vantar.') }),
    defineField({ name: 'text', title: 'Texti', type: 'localeText', validation: (rule) => rule.required().error('Texta vantar.') }),
    defineField({
      name: 'highlight',
      title: 'Áhersla (valfrjálst)',
      description: 'T.d. verð. Skrifaðu aðeins staðfestar upplýsingar.',
      type: 'localeString',
    }),
    defineField({ name: 'image', title: 'Mynd (valfrjálst)', type: 'accessibleImage' }),
  ],
  preview: { select: { title: 'title.is', subtitle: 'highlight.is', media: 'image' } },
});

export const pageInfoCards = defineType({
  name: 'pageInfoCards',
  title: titleOf('pageInfoCards'),
  type: 'object',
  icon: BlockElementIcon,
  fields: [
    visible,
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({ name: 'title', title: 'Fyrirsögn', type: 'localeString', validation: (rule) => rule.required().error('Fyrirsögn vantar.') }),
    defineField({ name: 'body', title: 'Inngangur (valfrjálst)', type: 'localeText' }),
    defineField({
      name: 'cards',
      title: 'Spjöld',
      description: 'Dragðu spjald (⋮⋮) til að breyta röð.',
      type: 'array',
      of: [defineArrayMember({ type: 'pageInfoCard' })],
      validation: (rule) => rule.min(1).max(12),
    }),
    defineField({ name: 'note', title: 'Neðanmálsgrein (valfrjálst)', type: 'localeText' }),
    defineField({
      name: 'decoration',
      title: 'Skreyting',
      type: 'string',
      initialValue: 'none',
      options: { list: [{ value: 'none', title: 'Engin' }, { value: 'route', title: 'Hreyfð leið (sendingarlína)' }], layout: 'radio', direction: 'horizontal' },
    }),
  ],
  preview: sectionPreview('pageInfoCards'),
});

export const pageImageBand = defineType({
  name: 'pageImageBand',
  title: titleOf('pageImageBand'),
  type: 'object',
  icon: ImageIcon,
  fields: [
    visible,
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({ name: 'title', title: 'Fyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({ name: 'body', title: 'Texti (valfrjálst)', type: 'localeText' }),
    defineField({ name: 'image', title: 'Mynd', description: 'Breið mynd yfir allan skjáinn.', type: 'accessibleImage', validation: (rule) => rule.required().error('Veldu mynd.') }),
    mobileImage,
    defineField({ name: 'cta', title: 'Hnappur (valfrjálst)', type: 'cta' }),
  ],
  preview: sectionPreview('pageImageBand', 'image'),
});

export const pageAnimatedMedia = defineType({
  name: 'pageAnimatedMedia',
  title: titleOf('pageAnimatedMedia'),
  type: 'object',
  icon: PlayIcon,
  fields: [
    visible,
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({ name: 'title', title: 'Fyrirsögn', type: 'localeString', validation: (rule) => rule.required().error('Fyrirsögn vantar.') }),
    defineField({ name: 'body', title: 'Texti', type: 'localeText' }),
    defineField({
      name: 'video',
      title: 'Hreyfimynd (MP4)',
      description: 'Stutt, hljóðlaust myndband sem spilast í lykkju. Gestir sem biðja um minni hreyfingu sjá aðeins kyrrmyndina.',
      type: 'file',
      options: { accept: 'video/mp4,video/webm' },
    }),
    defineField({
      name: 'poster',
      title: 'Kyrrmynd',
      description: 'Sést meðan hreyfimyndin hleðst og í stað hennar.',
      type: 'accessibleImage',
      validation: (rule) => rule.required().error('Veldu kyrrmynd.'),
    }),
    defineField({
      name: 'mediaSide',
      title: 'Hreyfimynd vinstra eða hægra megin',
      type: 'string',
      initialValue: 'right',
      options: { list: [{ value: 'left', title: 'Vinstra megin' }, { value: 'right', title: 'Hægra megin' }], layout: 'radio', direction: 'horizontal' },
    }),
  ],
  preview: sectionPreview('pageAnimatedMedia', 'poster'),
});

export const pageGallery = defineType({
  name: 'pageGallery',
  title: titleOf('pageGallery'),
  type: 'object',
  icon: ImagesIcon,
  fields: [
    visible,
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({ name: 'title', title: 'Fyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({
      name: 'images',
      title: 'Myndir',
      description: 'Tvær til sex myndir. Dragðu (⋮⋮) til að breyta röð; fyrsta myndin er stærst.',
      type: 'array',
      of: [defineArrayMember({ type: 'accessibleImage' })],
      options: { layout: 'grid' },
      validation: (rule) => rule.min(2).max(6),
    }),
  ],
  preview: sectionPreview('pageGallery', 'images.0'),
});

export const pageSectionTypes = [pageHero, pageImageFeature, pageInfoCard, pageInfoCards, pageImageBand, pageAnimatedMedia, pageGallery];
