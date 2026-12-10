import { PageBody } from '@/components/content/page-body';
import { ConsentSettingsButton } from '@/components/layout/consent-manager';
import { cookiesDraft } from '@/data/legal/drafts';
import { contentPage } from '../_lib/content-page';

// The draft policy text (IS/EN) replaces the short CMS body; the "change my choice" button only
// is always shown (M10.4).
const page = contentPage(
  'cookies',
  '/cookies',
  ({ locale }) => (
    <>
      <PageBody blocks={cookiesDraft(locale, { analytics: true })} />
      <div className="mt-6">
        <ConsentSettingsButton variant="button" />
      </div>
    </>
  ),
  { replaceBody: true },
);

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
