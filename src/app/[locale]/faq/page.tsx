import { getContent } from '@/lib/content';
import { FaqList } from '@/components/content/faq-list';
import { JsonLd } from '@/components/ui/json-ld';
import { contentPage } from '../_lib/content-page';

const page = contentPage('faq', '/faq', async ({ locale }) => {
  const content = await getContent();
  const [faqs, settings] = await Promise.all([content.getFaqs(locale), content.getSiteSettings(locale)]);
  const groups = [...new Set(faqs.map((f) => f.group))];
  return (
    <div className="space-y-14">
      {groups.map((g) => (
        <section key={g} aria-labelledby={`faq-${g}`}>
          <h2 id={`faq-${g}`} className="eyebrow mb-4">
            {g}
          </h2>
          <FaqList items={faqs.filter((f) => f.group === g)} />
        </section>
      ))}
      {/* FAQPage structured data only for real, owner-approved content. */}
      {!settings.isDemoContent ? (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faqs.map((f) => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          }}
        />
      ) : null}
    </div>
  );
});

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
