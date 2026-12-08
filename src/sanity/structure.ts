import { BellIcon } from '@sanity/icons/Bell';
import { BlockElementIcon } from '@sanity/icons/BlockElement';
import { CogIcon } from '@sanity/icons/Cog';
import { DocumentsIcon } from '@sanity/icons/Documents';
import { EnvelopeIcon } from '@sanity/icons/Envelope';
import { HelpCircleIcon } from '@sanity/icons/HelpCircle';
import { HomeIcon } from '@sanity/icons/Home';
import { ImagesIcon } from '@sanity/icons/Images';
import { LockIcon } from '@sanity/icons/Lock';
import { MenuIcon } from '@sanity/icons/Menu';
import { PackageIcon } from '@sanity/icons/Package';
import { SplitHorizontalIcon } from '@sanity/icons/SplitHorizontal';
import { TagIcon } from '@sanity/icons/Tag';
import { TrolleyIcon } from '@sanity/icons/Trolley';
import { WrenchIcon } from '@sanity/icons/Wrench';
import type { ComponentType } from 'react';
import type { DocumentActionComponent, Template, TemplateItem } from 'sanity';
import type { StructureBuilder, StructureResolver } from 'sanity/structure';
import { ApproveAction, RevokeApprovalAction } from './actions/approval-actions';
import { SafeDuplicateAction } from './actions/safe-duplicate-action';
import { SINGLETONS, SINGLETON_TYPES, type SingletonType } from './schemaTypes/constants';
import { HomeImagesPane } from './tools/home/HomeImagesPane';

/**
 * "Efni" (content) structure – the owner's everyday editing list, in Icelandic:
 *   Forsíða, Forsíðuflísar og myndir, Síður, Flokkar, Valmynd, Síðufótur, Tilkynningar, Algengar
 *   spurningar, Tengiliðaupplýsingar, Afhending, Stillingar
 *   Ítarlegt: lagalegar síður (drög), vörulistar eftir stöðu, myndgögn.
 * Products are managed in the "Vörur" tool; editing still opens here.
 */

const singletonTitle = (type: SingletonType) => SINGLETONS.find((s) => s.type === type)?.title ?? type;

function singletonItem(S: StructureBuilder, type: SingletonType, icon: ComponentType) {
  return S.listItem()
    .id(type)
    .title(singletonTitle(type))
    .icon(icon)
    .schemaType(type)
    .child(S.document().schemaType(type).documentId(type).title(singletonTitle(type)));
}

export const PAGE_TEMPLATE_GENERAL = 'page-general';
export const PAGE_TEMPLATE_LEGAL = 'page-legal';

/** Structure item ids – also used by the dashboard's quick actions (`/studio/efni/<id>`). */
export const STRUCTURE_IDS = {
  homeImages: 'forsiduflisar',
  pages: 'sidur',
  categories: 'flokkar',
  announcements: 'tilkynningar',
  faq: 'spurningar',
  advanced: 'itarlegt',
} as const;

export const structure: StructureResolver = (S) =>
  S.list()
    .title('Efni')
    .items([
      singletonItem(S, 'homePage', HomeIcon),
      S.listItem()
        .id(STRUCTURE_IDS.homeImages)
        .title('Forsíðuflísar og myndir')
        .icon(BlockElementIcon)
        .child(S.component(HomeImagesPane).id(STRUCTURE_IDS.homeImages).title('Forsíðuflísar og myndir')),
      S.listItem()
        .id(STRUCTURE_IDS.pages)
        .title('Síður')
        .icon(DocumentsIcon)
        .schemaType('page')
        .child(
          S.documentList()
            .id(STRUCTURE_IDS.pages)
            .title('Síður')
            .schemaType('page')
            .filter('_type == "page" && isLegal != true')
            .initialValueTemplates([S.initialValueTemplateItem(PAGE_TEMPLATE_GENERAL)]),
        ),
      S.listItem()
        .id(STRUCTURE_IDS.categories)
        .title('Flokkar')
        .icon(TagIcon)
        .schemaType('category')
        .child(S.documentTypeList('category').id(STRUCTURE_IDS.categories).title('Flokkar').defaultOrdering([{ field: 'order', direction: 'asc' }])),
      singletonItem(S, 'navigation', MenuIcon),
      singletonItem(S, 'footer', SplitHorizontalIcon),
      S.listItem()
        .id(STRUCTURE_IDS.announcements)
        .title('Tilkynningar')
        .icon(BellIcon)
        .schemaType('announcement')
        .child(S.documentTypeList('announcement').id(STRUCTURE_IDS.announcements).title('Tilkynningar')),
      S.listItem()
        .id(STRUCTURE_IDS.faq)
        .title('Algengar spurningar')
        .icon(HelpCircleIcon)
        .schemaType('faqItem')
        .child(S.documentTypeList('faqItem').id(STRUCTURE_IDS.faq).title('Algengar spurningar').defaultOrdering([{ field: 'order', direction: 'asc' }])),
      singletonItem(S, 'contactInfo', EnvelopeIcon),
      singletonItem(S, 'deliveryInfo', TrolleyIcon),
      singletonItem(S, 'siteSettings', CogIcon),
      S.divider(),
      S.listItem()
        .id(STRUCTURE_IDS.advanced)
        .title('Ítarlegt')
        .icon(WrenchIcon)
        .child(
          S.list()
            .id(STRUCTURE_IDS.advanced)
            .title('Ítarlegt')
            .items([
              S.listItem()
                .id('legal')
                .title('Lagalegar síður (drög)')
                .icon(LockIcon)
                .schemaType('page')
                .child(
                  S.documentList()
                    .id('legal')
                    .title('Lagalegar síður')
                    .schemaType('page')
                    .filter('_type == "page" && isLegal == true')
                    .initialValueTemplates([S.initialValueTemplateItem(PAGE_TEMPLATE_LEGAL)]),
                ),
              S.listItem()
                .id('products')
                .title('Vörur eftir stöðu')
                .icon(PackageIcon)
                .schemaType('product')
                .child(
                  S.list()
                    .id('productLists')
                    .title('Vörur eftir stöðu')
                    .items([
                      S.listItem()
                        .id('products-pending')
                        .title('Bíða samþykkis')
                        .child(
                          S.documentList()
                            .id('products-pending')
                            .title('Bíða samþykkis')
                            .schemaType('product')
                            .filter('_type == "product" && (!defined(approvalStatus) || approvalStatus == "pending") && archived != true'),
                        ),
                      S.listItem()
                        .id('products-approved')
                        .title('Samþykktar')
                        .child(
                          S.documentList()
                            .id('products-approved')
                            .title('Samþykktar')
                            .schemaType('product')
                            .filter('_type == "product" && approvalStatus == "approved" && archived != true'),
                        ),
                      S.listItem()
                        .id('products-rejected')
                        .title('Hafnað')
                        .child(
                          S.documentList()
                            .id('products-rejected')
                            .title('Hafnað')
                            .schemaType('product')
                            .filter('_type == "product" && approvalStatus == "rejected"'),
                        ),
                      S.listItem()
                        .id('products-archived')
                        .title('Í geymslu')
                        .child(
                          S.documentList()
                            .id('products-archived')
                            .title('Í geymslu')
                            .schemaType('product')
                            .filter('_type == "product" && archived == true'),
                        ),
                      S.divider(),
                      S.documentTypeListItem('product').title('Allar vörur'),
                    ]),
                ),
              S.listItem()
                .id('media')
                .title('Öll myndgögn (hrá)')
                .icon(ImagesIcon)
                .child(S.documentTypeList('sanity.imageAsset').title('Myndgögn')),
            ]),
        ),
    ]);

/** Initial value templates: remove singletons, split pages into general/legal. */
export function resolveTemplates(prev: Template[]): Template[] {
  const kept = prev.filter((t) => !SINGLETON_TYPES.has(t.schemaType) && t.id !== 'page');
  return [
    ...kept,
    {
      id: PAGE_TEMPLATE_GENERAL,
      title: 'Síða',
      schemaType: 'page',
      value: { isLegal: false },
    },
    {
      id: PAGE_TEMPLATE_LEGAL,
      title: 'Lagaleg síða – drög',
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
    // A duplicate must never carry an approval: swap in the safe duplicate.
    const actions = prev.map((a) => (a.action === 'duplicate' ? SafeDuplicateAction : a));
    return [...actions, ApproveAction, RevokeApprovalAction];
  }
  if (!SINGLETON_TYPES.has(context.schemaType)) return prev;
  return prev.filter(({ action }) => Boolean(action && SINGLETON_ACTIONS.has(action)));
}
