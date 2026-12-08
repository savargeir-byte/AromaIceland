import { defineArrayMember, defineField, defineType } from 'sanity';
import { LocaleSideBySideInput, LocaleStackedInput } from '../../components/inputs/LocaleInput';

/**
 * Localized field types. Every user-facing string in the CMS uses one of these.
 * Icelandic (`is`) is the default locale and is required; English (`en`) is
 * optional and falls back to Icelandic on the site (GROQ: coalesce(field[$locale], field.is)).
 */

const missingEnglish = (value: unknown) =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0)
    ? 'Ensku vantar – íslenski textinn birtist á enska vefnum.'
    : true;

export const localeString = defineType({
  name: 'localeString',
  title: 'Texti á tveimur tungumálum (stuttur)',
  type: 'object',
  options: { collapsible: false },
  components: { input: LocaleSideBySideInput },
  fields: [
    defineField({
      name: 'is',
      title: 'Íslenska',
      type: 'string',
      validation: (rule) => rule.required().error('Íslenskur texti er nauðsynlegur.'),
    }),
    defineField({
      name: 'en',
      title: 'English',
      type: 'string',
      validation: (rule) => rule.custom(missingEnglish).warning(),
    }),
  ],
});

export const localeText = defineType({
  name: 'localeText',
  title: 'Texti á tveimur tungumálum (langur)',
  type: 'object',
  options: { collapsible: false },
  components: { input: LocaleSideBySideInput },
  fields: [
    defineField({
      name: 'is',
      title: 'Íslenska',
      type: 'text',
      rows: 4,
      validation: (rule) => rule.required().error('Íslenskur texti er nauðsynlegur.'),
    }),
    defineField({
      name: 'en',
      title: 'English',
      type: 'text',
      rows: 4,
      validation: (rule) => rule.custom(missingEnglish).warning(),
    }),
  ],
});

/** Callout box inside rich text. Rendered as `{ type: 'notice', tone, text }`. */
export const notice = defineType({
  name: 'notice',
  title: 'Athugasemdarkassi',
  type: 'object',
  fields: [
    defineField({
      name: 'tone',
      title: 'Tegund',
      type: 'string',
      initialValue: 'info',
      options: {
        list: [
          { value: 'info', title: 'Upplýsingar' },
          { value: 'warning', title: 'Viðvörun' },
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'text',
      title: 'Texti',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: 'text', tone: 'tone' },
    prepare: ({ title, tone }: { title?: string; tone?: string }) => ({
      title: title ?? 'Athugasemd',
      subtitle: tone === 'warning' ? 'Viðvörun' : 'Upplýsingar',
    }),
  },
});

/**
 * Rich text for ONE language: headings (H2/H3), paragraphs, bullet lists and
 * notices. Inline formatting is intentionally disabled because the site
 * renders plain-text blocks (see `PortableBlock` in types.ts).
 */
export const blockContent = defineType({
  name: 'blockContent',
  title: 'Ríkur texti',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: [
        { title: 'Málsgrein', value: 'normal' },
        { title: 'Millifyrirsögn', value: 'h2' },
        { title: 'Undirfyrirsögn', value: 'h3' },
      ],
      lists: [{ title: 'Punktalisti', value: 'bullet' }],
      marks: { decorators: [], annotations: [] },
    }),
    defineArrayMember({ type: 'notice' }),
  ],
});

export const localeBlockContent = defineType({
  name: 'localeBlockContent',
  title: 'Ríkur texti á tveimur tungumálum',
  type: 'object',
  components: { input: LocaleStackedInput },
  fields: [
    defineField({
      name: 'is',
      title: 'Íslenska',
      type: 'blockContent',
      validation: (rule) => rule.required().error('Íslenskur texti er nauðsynlegur.'),
    }),
    defineField({
      name: 'en',
      title: 'English',
      type: 'blockContent',
      validation: (rule) => rule.custom(missingEnglish).warning(),
    }),
  ],
});

export const localeTypes = [localeString, localeText, notice, blockContent, localeBlockContent];
