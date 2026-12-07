import { defineArrayMember, defineField, defineType } from 'sanity';

/**
 * Localized field types. Every user-facing string in the CMS uses one of these.
 * Icelandic (`is`) is the default locale and is required; English (`en`) is
 * optional and falls back to Icelandic on the site (GROQ: coalesce(field[$locale], field.is)).
 */

const missingEnglish = (value: unknown) =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0)
    ? 'English translation missing – Icelandic will be shown on the English site.'
    : true;

export const localeString = defineType({
  name: 'localeString',
  title: 'Localized text (short)',
  type: 'object',
  options: { collapsible: false },
  fields: [
    defineField({
      name: 'is',
      title: 'Íslenska',
      type: 'string',
      validation: (rule) => rule.required().error('Icelandic text is required (Íslenskur texti er nauðsynlegur).'),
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
  title: 'Localized text (long)',
  type: 'object',
  options: { collapsible: false },
  fields: [
    defineField({
      name: 'is',
      title: 'Íslenska',
      type: 'text',
      rows: 4,
      validation: (rule) => rule.required().error('Icelandic text is required (Íslenskur texti er nauðsynlegur).'),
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
  title: 'Notice (Athugasemd)',
  type: 'object',
  fields: [
    defineField({
      name: 'tone',
      title: 'Tone',
      type: 'string',
      initialValue: 'info',
      options: {
        list: [
          { value: 'info', title: 'Information (Upplýsingar)' },
          { value: 'warning', title: 'Warning (Viðvörun)' },
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'text',
      title: 'Text',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: 'text', tone: 'tone' },
    prepare: ({ title, tone }: { title?: string; tone?: string }) => ({
      title: title ?? 'Notice',
      subtitle: tone === 'warning' ? 'Warning notice' : 'Info notice',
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
  title: 'Rich text',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: [
        { title: 'Paragraph', value: 'normal' },
        { title: 'Heading 2', value: 'h2' },
        { title: 'Heading 3', value: 'h3' },
      ],
      lists: [{ title: 'Bullet list', value: 'bullet' }],
      marks: { decorators: [], annotations: [] },
    }),
    defineArrayMember({ type: 'notice' }),
  ],
});

export const localeBlockContent = defineType({
  name: 'localeBlockContent',
  title: 'Localized rich text',
  type: 'object',
  fields: [
    defineField({
      name: 'is',
      title: 'Íslenska',
      type: 'blockContent',
      validation: (rule) => rule.required().error('Icelandic text is required (Íslenskur texti er nauðsynlegur).'),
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
