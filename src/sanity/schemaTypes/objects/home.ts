import { defineField, defineType } from 'sanity';
import { HOME_SECTION_TYPES } from '../constants';

export const hero = defineType({
  name: 'hero',
  title: 'Hero (Aðalmynd)',
  type: 'object',
  fields: [
    defineField({ name: 'eyebrow', title: 'Small heading above headline', type: 'localeString' }),
    defineField({ name: 'headline', title: 'Headline', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({ name: 'description', title: 'Description', type: 'localeText', validation: (rule) => rule.required() }),
    defineField({ name: 'primaryCta', title: 'Primary button', type: 'cta' }),
    defineField({ name: 'secondaryCta', title: 'Secondary button', type: 'cta' }),
    defineField({
      name: 'image',
      title: 'Image (desktop)',
      description: 'Landscape image. Set the hotspot to the most important area so mobile crops keep it visible.',
      type: 'accessibleImage',
    }),
    defineField({
      name: 'mobileImage',
      title: 'Image (mobile, optional)',
      description: 'Portrait image for phones. If empty the desktop image is cropped around its hotspot.',
      type: 'accessibleImage',
    }),
  ],
  preview: { select: { title: 'headline.is', subtitle: 'eyebrow.is', media: 'image' } },
});

const SECTION_TITLES: Record<string, string> = Object.fromEntries(
  HOME_SECTION_TYPES.map((t) => [t.value, t.title]),
);

/**
 * One homepage section. The ORDER of the `sections` array is the order on the
 * homepage; `visible: false` hides a section without deleting it.
 */
export const homeSection = defineType({
  name: 'homeSection',
  title: 'Homepage section',
  type: 'object',
  fields: [
    defineField({
      name: 'type',
      title: 'Section type',
      type: 'string',
      options: { list: HOME_SECTION_TYPES.map((t) => ({ value: t.value, title: t.title })) },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'visible',
      title: 'Show on homepage (Sýnilegt)',
      type: 'boolean',
      initialValue: true,
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'eyebrow', title: 'Small heading', type: 'localeString' }),
    defineField({ name: 'title', title: 'Title', type: 'localeString', validation: (rule) => rule.required() }),
    defineField({ name: 'intro', title: 'Intro', type: 'localeText' }),
    defineField({
      name: 'body',
      title: 'Body text',
      description: 'Used by About, Delivery and Customer service sections. Separate paragraphs with an empty line.',
      type: 'localeText',
    }),
    defineField({ name: 'cta', title: 'Button', type: 'cta' }),
    defineField({
      name: 'limit',
      title: 'Max items',
      description: 'For product, category and FAQ lists.',
      type: 'number',
      validation: (rule) => rule.integer().min(1).max(24),
    }),
  ],
  preview: {
    select: { title: 'title.is', type: 'type', visible: 'visible' },
    prepare: ({ title, type, visible }: { title?: string; type?: string; visible?: boolean }) => ({
      title: title ?? '(untitled section)',
      subtitle: `${type ? SECTION_TITLES[type] ?? type : 'No type'}${visible === false ? ' · HIDDEN (falið)' : ''}`,
    }),
  },
});

export const homeTypes = [hero, homeSection];
