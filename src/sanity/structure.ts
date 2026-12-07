import type { DocumentActionComponent, Template, TemplateItem } from 'sanity';
import type { StructureBuilder, StructureResolver } from 'sanity/structure';
import { ApproveAction, RevokeApprovalAction } from './actions/approval-actions';
import { SINGLETONS, SINGLETON_TYPES, type SingletonType } from './schemaTypes/constants';

/**
 * Studio desk structure:
 *   Site settings / Navigation / Homepage / Footer (singletons)
 *   Pages, Legal drafts, Products, Categories, FAQ, Announcements
 *   Delivery info, Contact info (singletons), Media
 */

const singletonTitle = (type: SingletonType) => SINGLETONS.find((s) => s.type === type)?.title ?? type;

function singletonItem(S: StructureBuilder, type: SingletonType) {
  return S.listItem()
    .id(type)
    .title(singletonTitle(type))
    .schemaType(type)
    .child(S.document().schemaType(type).documentId(type).title(singletonTitle(type)));
}

export const PAGE_TEMPLATE_GENERAL = 'page-general';
export const PAGE_TEMPLATE_LEGAL = 'page-legal';

export const structure: StructureResolver = (S) =>
  S.list()
    .title('Content (Efni)')
    .items([
      singletonItem(S, 'siteSettings'),
      singletonItem(S, 'navigation'),
      singletonItem(S, 'homePage'),
      singletonItem(S, 'footer'),
      S.divider(),
      S.listItem()
        .id('pages')
        .title('Pages (Síður)')
        .schemaType('page')
        .child(
          S.documentList()
            .id('pages')
            .title('Pages')
            .schemaType('page')
            .filter('_type == "page" && isLegal != true')
            .initialValueTemplates([S.initialValueTemplateItem(PAGE_TEMPLATE_GENERAL)]),
        ),
      S.listItem()
        .id('legal')
        .title('Legal drafts (Skilmálar – drög)')
        .schemaType('page')
        .child(
          S.documentList()
            .id('legal')
            .title('Legal pages')
            .schemaType('page')
            .filter('_type == "page" && isLegal == true')
            .initialValueTemplates([S.initialValueTemplateItem(PAGE_TEMPLATE_LEGAL)]),
        ),
      S.listItem()
        .id('products')
        .title('Products (Vörur)')
        .schemaType('product')
        .child(
          S.list()
            .id('productLists')
            .title('Products')
            .items([
              S.listItem()
                .id('products-pending')
                .title('Awaiting approval (Bíða samþykkis)')
                .child(
                  S.documentList()
                    .id('products-pending')
                    .title('Awaiting approval')
                    .schemaType('product')
                    .filter('_type == "product" && (!defined(approvalStatus) || approvalStatus == "pending")'),
                ),
              S.listItem()
                .id('products-approved')
                .title('Approved – on the website (Samþykktar)')
                .child(
                  S.documentList()
                    .id('products-approved')
                    .title('Approved')
                    .schemaType('product')
                    .filter('_type == "product" && approvalStatus == "approved"'),
                ),
              S.listItem()
                .id('products-rejected')
                .title('Rejected (Hafnað)')
                .child(
                  S.documentList()
                    .id('products-rejected')
                    .title('Rejected')
                    .schemaType('product')
                    .filter('_type == "product" && approvalStatus == "rejected"'),
                ),
              S.divider(),
              S.documentTypeListItem('product').title('All products (Allar vörur)'),
            ]),
        ),
      S.documentTypeListItem('category').title('Categories (Flokkar)'),
      S.documentTypeListItem('faqItem').title('FAQ (Algengar spurningar)'),
      S.documentTypeListItem('announcement').title('Announcements (Tilkynningar)'),
      S.divider(),
      singletonItem(S, 'deliveryInfo'),
      singletonItem(S, 'contactInfo'),
      S.divider(),
      S.listItem()
        .id('media')
        .title('Media (Myndir)')
        .child(S.documentTypeList('sanity.imageAsset').title('Uploaded images')),
    ]);

/** Initial value templates: remove singletons, split pages into general/legal. */
export function resolveTemplates(prev: Template[]): Template[] {
  const kept = prev.filter((t) => !SINGLETON_TYPES.has(t.schemaType) && t.id !== 'page');
  return [
    ...kept,
    {
      id: PAGE_TEMPLATE_GENERAL,
      title: 'Page (Síða)',
      schemaType: 'page',
      value: { isLegal: false },
    },
    {
      id: PAGE_TEMPLATE_LEGAL,
      title: 'Legal page – draft (Skilmálar)',
      schemaType: 'page',
      value: { isLegal: true, status: 'draft' },
    },
  ];
}

/** Hide singletons from every "Create new document" menu. */
export function resolveNewDocumentOptions(prev: TemplateItem[]): TemplateItem[] {
  return prev.filter((item) => !SINGLETON_TYPES.has(item.templateId));
}

/** Actions allowed on singleton documents (no duplicate / delete / unpublish). */
export const SINGLETON_ACTIONS: ReadonlySet<string> = new Set(['publish', 'discardChanges', 'restore']);

export function resolveDocumentActions(
  prev: DocumentActionComponent[],
  context: { schemaType: string },
): DocumentActionComponent[] {
  if (context.schemaType === 'product' || context.schemaType === 'page') {
    return [...prev, ApproveAction, RevokeApprovalAction];
  }
  if (!SINGLETON_TYPES.has(context.schemaType)) return prev;
  return prev.filter(({ action }) => Boolean(action && SINGLETON_ACTIONS.has(action)));
}
