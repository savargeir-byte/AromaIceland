import { handleCmsRevalidate } from '@/lib/cms-revalidate-handler';

/** CMS → website revalidation (contract and effects: src/lib/cms-revalidate-handler.ts). */
export const POST = handleCmsRevalidate;
