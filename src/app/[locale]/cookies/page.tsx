import { PageBody } from '@/components/content/page-body';
import { ConsentSettingsButton } from '@/components/layout/consent-manager';
import { cookiesDraft } from '@/data/legal/drafts';
import { parseGa4Id } from '@/lib/consent';
import { publicEnv } from '@/lib/env';
import { contentPage } from '../_lib/content-page';

// The draft policy text (IS/EN) replaces the short CMS body; the "change my choice" button only
// exists when analytics is configured.
const page = contentPage(
  'cookies',
  '/cookies',
  ({ locale }) => (
    <>
      <PageBody blocks={cookiesDraft(locale, { analytics: parseGa4Id(publicEnv.NEXT_PUBLIC_GA4_ID) !== null })} />
      <div className="mt-6">
        <ConsentSettingsButton gaId={publicEnv.NEXT_PUBLIC_GA4_ID} variant="button" />
      </div>
    </>
  ),
  { replaceBody: true },
);

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
