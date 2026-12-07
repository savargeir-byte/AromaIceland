import { defineField, defineType } from 'sanity';
import { PAGE_KEYS } from '../constants';
import {
  isAdministrator,
  validateLegalApproval,
  validateLegalKey,
  validateUniquePageKey,
  type LegalApprovalFields,
} from '../helpers';

const PAGE_KEY_TITLES: Record<string, string> = Object.fromEntries(PAGE_KEYS.map((k) => [k.value, k.title]));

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
  title: 'Page (Síða)',
  type: 'document',
  groups: [
    { name: 'content', title: 'Content', default: true },
    { name: 'approval', title: 'Approval' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'key',
      title: 'Page (Síða)',
      description: 'Which page on the website this content belongs to. Each page can only be used once.',
      type: 'string',
      group: 'content',
      options: { list: PAGE_KEYS.map((k) => ({ value: k.value, title: k.title })) },
      validation: (rule) => [
        rule.required(),
        rule.custom((value: string | undefined, context) => validateUniquePageKey(value, context)),
        rule
          .custom((value: string | undefined, context) =>
            validateLegalKey(value, (context.document as LegalApprovalFields | undefined)?.isLegal),
          )
          .warning(),
      ],
    }),
    defineField({ name: 'title', title: 'Title', type: 'localeString', group: 'content', validation: (rule) => rule.required() }),
    defineField({ name: 'intro', title: 'Intro', type: 'localeText', group: 'content', validation: (rule) => rule.required() }),
    defineField({ name: 'body', title: 'Body', type: 'localeBlockContent', group: 'content', validation: (rule) => rule.required() }),
    defineField({
      name: 'isLegal',
      title: 'Legal / policy page',
      description: 'Legal pages stay drafts on the site until the owner approves them.',
      type: 'boolean',
      group: 'approval',
      initialValue: false,
    }),
    defineField({
      name: 'status',
      title: 'Approval status (Staða)',
      description: 'Only administrators can approve. Approving requires the name of the approver and the date.',
      type: 'string',
      group: 'approval',
      initialValue: 'draft',
      options: {
        list: [
          { value: 'draft', title: 'Draft – not approved (Drög)' },
          { value: 'approved', title: 'Approved by owner (Samþykkt)' },
        ],
        layout: 'radio',
      },
      hidden: ({ document }) => !(document as LegalApprovalFields | undefined)?.isLegal,
      readOnly: ({ currentUser }) => !isAdministrator(currentUser),
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => {
          const doc = context.document as LegalApprovalFields | undefined;
          if (doc?.isLegal && !value) return 'Choose a status for legal pages.';
          return validateLegalApproval(doc);
        }),
    }),
    defineField({
      name: 'approvedBy',
      title: 'Approved by (Samþykkt af)',
      description: 'Full name of the owner who read and approved this text.',
      type: 'string',
      group: 'approval',
      hidden: ({ document }) => !(document as LegalApprovalFields | undefined)?.isLegal,
      readOnly: ({ currentUser }) => !isAdministrator(currentUser),
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => {
          const doc = context.document as LegalApprovalFields | undefined;
          return doc?.isLegal && doc.status === 'approved' && !value?.trim()
            ? 'Required when the page is approved.'
            : true;
        }),
    }),
    defineField({
      name: 'approvedAt',
      title: 'Approved on (Samþykkt þann)',
      type: 'datetime',
      group: 'approval',
      hidden: ({ document }) => !(document as LegalApprovalFields | undefined)?.isLegal,
      readOnly: ({ currentUser }) => !isAdministrator(currentUser),
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => {
          const doc = context.document as LegalApprovalFields | undefined;
          return doc?.isLegal && doc.status === 'approved' && !value ? 'Required when the page is approved.' : true;
        }),
    }),
    defineField({
      name: 'approval',
      title: 'Server-verified approval (Staðfest samþykki)',
      description:
        'Set by the "Approve (server-verified)" action. Any later change to texts, intro, body or SEO invalidates it automatically.',
      type: 'approvalRecord',
      group: 'approval',
      readOnly: true,
      hidden: ({ document }) => !(document as LegalApprovalFields | undefined)?.isLegal,
    }),
    defineField({ name: 'seo', title: 'SEO', type: 'seo', group: 'seo' }),
  ],
  orderings: [{ title: 'Page', name: 'keyAsc', by: [{ field: 'key', direction: 'asc' }] }],
  preview: {
    select: { title: 'title.is', key: 'key', isLegal: 'isLegal', status: 'status' },
    prepare: ({ title, key, isLegal, status }: { title?: string; key?: string; isLegal?: boolean; status?: string }) => ({
      title: title ?? '(untitled page)',
      subtitle: [key ? PAGE_KEY_TITLES[key] ?? key : 'No page key', isLegal ? (status === 'approved' ? 'Legal · approved' : 'Legal · DRAFT') : null]
        .filter(Boolean)
        .join(' · '),
    }),
  },
});
