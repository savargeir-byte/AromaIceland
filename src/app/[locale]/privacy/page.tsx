import { PageBody } from '@/components/content/page-body';
import { getContent } from '@/lib/content';
import { privacyDraft } from '@/data/legal/drafts';
import { contentPage } from '../_lib/content-page';

const page = contentPage(
  'privacy',
  '/privacy',
  async ({ locale }) => {
    const { contact } = await (await getContent()).getSiteSettings(locale);
    const email = contact.verified ? contact.email : undefined;
    return <PageBody blocks={privacyDraft(locale, { analytics: true, email, phone: contact.phone })} />;
  },
  { replaceBody: true },
);

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
