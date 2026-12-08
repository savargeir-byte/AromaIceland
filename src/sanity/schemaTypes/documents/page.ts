import { DocumentTextIcon } from '@sanity/icons/DocumentText';
import { LockIcon } from '@sanity/icons/Lock';
import { defineArrayMember, defineField, defineType } from 'sanity';
import { PAGE_KEYS, PAGE_SECTION_TYPES } from '../constants';
import {
  isAdministrator,
  validateLegalApproval,
  validateLegalKey,
  validateUniquePageKey,
  type LegalApprovalFields,
} from '../helpers';

const PAGE_KEY_TITLES: Record<string, string> = Object.fromEntries(PAGE_KEYS.map((k) => [k.value, k.title]));
const isLegalDoc = (document: unknown) => Boolean((document as LegalApprovalFields | undefined)?.isLegal);

/**
 * General content page (about, contact, faq, delivery, payment) and legal
 * pages (terms, privacy, cookies).
 *
 * Legal pages (`isLegal: true`) start as `status: "draft"` and the site shows
 * them with a "draft – not yet approved" notice. Setting `status: "approved"`
 * requires `approvedBy` + `approvedAt`, and only administrators can change it.
 */
export const page = defineType({
  name: 'page',
  title: 'Síða',
  type: 'document',
  icon: DocumentTextIcon,
  groups: [
    { name: 'content', title: 'Efni', default: true },
    { name: 'media', title: 'Myndir og hlutar' },
    { name: 'approval', title: 'Samþykki' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'key',
      title: 'Hvaða síða?',
      description: 'Síðan á vefnum sem þetta efni tilheyrir. Hver síða má aðeins vera til einu sinni.',
      type: 'string',
      group: 'content',
      options: { list: PAGE_KEYS.map((k) => ({ value: k.value, title: k.title })) },
      validation: (rule) => [
        rule.required().error('Veldu síðu.'),
        rule.custom((value: string | undefined, context) => validateUniquePageKey(value, context)),
        rule
          .custom((value: string | undefined, context) =>
            validateLegalKey(value, (context.document as LegalApprovalFields | undefined)?.isLegal),
          )
          .warning(),
      ],
    }),
    defineField({ name: 'title', title: 'Fyrirsögn', type: 'localeString', group: 'content', validation: (rule) => rule.required().error('Fyrirsögn vantar.') }),
    defineField({ name: 'intro', title: 'Inngangur', type: 'localeText', group: 'content', validation: (rule) => rule.required().error('Inngang vantar.') }),
    defineField({ name: 'body', title: 'Meginmál', type: 'localeBlockContent', group: 'content', validation: (rule) => rule.required().error('Meginmál vantar.') }),
    defineField({
      name: 'hero',
      title: 'Mynd efst á síðunni',
      type: 'pageHero',
      group: 'media',
      hidden: ({ document }) => isLegalDoc(document),
    }),
    defineField({
      name: 'sections',
      title: 'Myndhlutar',
      description:
        'Birtast á eftir inngangi síðunnar, á undan meginmáli. Smelltu á „Add item“ til að bæta við, dragðu (⋮⋮) til að breyta röð og slökktu á „Sýnilegt“ til að fela.',
      type: 'array',
      group: 'media',
      of: PAGE_SECTION_TYPES.map((t) => defineArrayMember({ type: t.schemaType })),
      hidden: ({ document }) => isLegalDoc(document),
    }),
    defineField({
      name: 'isLegal',
      title: 'Lagaleg síða (skilmálar, persónuvernd, vafrakökur)',
      description: 'Lagalegar síður birtast sem drög á vefnum þar til eigandi hefur samþykkt þær.',
      type: 'boolean',
      group: 'approval',
      initialValue: false,
    }),
    defineField({
      name: 'status',
      title: 'Staða',
      description: 'Aðeins stjórnendur geta samþykkt. Samþykki krefst nafns þess sem samþykkir og dagsetningar.',
      type: 'string',
      group: 'approval',
      initialValue: 'draft',
      options: {
        list: [
          { value: 'draft', title: 'Drög – ekki samþykkt' },
          { value: 'approved', title: 'Samþykkt af eiganda' },
        ],
        layout: 'radio',
      },
      hidden: ({ document }) => !isLegalDoc(document),
      readOnly: ({ currentUser }) => !isAdministrator(currentUser),
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => {
          const doc = context.document as LegalApprovalFields | undefined;
          if (doc?.isLegal && !value) return 'Veldu stöðu fyrir lagalegar síður.';
          return validateLegalApproval(doc);
        }),
    }),
    defineField({
      name: 'approvedBy',
      title: 'Samþykkt af',
      description: 'Fullt nafn eigandans sem las og samþykkti textann.',
      type: 'string',
      group: 'approval',
      hidden: ({ document }) => !isLegalDoc(document),
      readOnly: ({ currentUser }) => !isAdministrator(currentUser),
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => {
          const doc = context.document as LegalApprovalFields | undefined;
          return doc?.isLegal && doc.status === 'approved' && !value?.trim() ? 'Nauðsynlegt þegar síðan er samþykkt.' : true;
        }),
    }),
    defineField({
      name: 'approvedAt',
      title: 'Samþykkt þann',
      type: 'datetime',
      group: 'approval',
      hidden: ({ document }) => !isLegalDoc(document),
      readOnly: ({ currentUser }) => !isAdministrator(currentUser),
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => {
          const doc = context.document as LegalApprovalFields | undefined;
          return doc?.isLegal && doc.status === 'approved' && !value ? 'Nauðsynlegt þegar síðan er samþykkt.' : true;
        }),
    }),
    defineField({
      name: 'approval',
      title: 'Staðfest samþykki (tæknilegt)',
      description:
        'Skráð af hnappnum „Samþykkja“. Allar breytingar á texta, inngangi, meginmáli eða SEO ógilda samþykkið sjálfkrafa.',
      type: 'approvalRecord',
      group: 'approval',
      readOnly: true,
      hidden: ({ document, currentUser }) => !isLegalDoc(document) || !isAdministrator(currentUser),
    }),
    defineField({ name: 'seo', title: 'Leitarvélar (SEO)', type: 'seo', group: 'seo' }),
  ],
  orderings: [{ title: 'Síða', name: 'keyAsc', by: [{ field: 'key', direction: 'asc' }] }],
  preview: {
    select: { title: 'title.is', key: 'key', isLegal: 'isLegal', status: 'status' },
    prepare: ({ title, key, isLegal, status }: { title?: string; key?: string; isLegal?: boolean; status?: string }) => ({
      title: title ?? '(síða án fyrirsagnar)',
      subtitle: [key ? (PAGE_KEY_TITLES[key] ?? key) : 'Síðu vantar', isLegal ? (status === 'approved' ? 'Lagaleg · samþykkt' : 'Lagaleg · DRÖG') : null]
        .filter(Boolean)
        .join(' · '),
      media: isLegal ? LockIcon : DocumentTextIcon,
    }),
  },
});
