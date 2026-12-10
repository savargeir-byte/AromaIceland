import { PageBody } from '@/components/content/page-body';
import { privacyDraft } from '@/data/legal/drafts';
import { parseGa4Id } from '@/lib/consent';
import { publicEnv } from '@/lib/env';
import { contentPage } from '../_lib/content-page';

const page = contentPage(
  'privacy',
  '/privacy',
  ({ locale }) => <PageBody blocks={privacyDraft(locale, { analytics: parseGa4Id(publicEnv.NEXT_PUBLIC_GA4_ID) !== null })} />,
  { replaceBody: true },
);

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
