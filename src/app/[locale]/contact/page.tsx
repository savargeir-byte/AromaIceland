import type { ReactNode } from 'react';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { contentPage } from '../_lib/content-page';

/**
 * Contact details are only rendered once the owner has verified them
 * (`contact.verified`). No contact form: no personal data is collected in this phase.
 */
const page = contentPage('contact', '/contact', async ({ locale }) => {
  const t = await getTranslations({ locale, namespace: 'contact' });
  const { contact } = await (await getContent()).getSiteSettings(locale);
  if (!contact.verified) {
    return (
      <div className="card-surface glow-purple p-8" data-testid="contact-unverified">
        <Mail aria-hidden className="size-6 text-accent-soft" strokeWidth={1.4} />
        <p className="mt-4 text-fg-muted">{t('unverified')}</p>
      </div>
    );
  }
  const rows = [
    contact.email && { icon: Mail, label: t('email'), value: <a href={`mailto:${contact.email}`}>{contact.email}</a> },
    contact.phone && { icon: Phone, label: t('phone'), value: <a href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a> },
    contact.addressLines?.length && { icon: MapPin, label: t('address'), value: contact.addressLines.join(', ') },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: ReactNode }[];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {rows.map(({ icon: Icon, label, value }) => (
        <div key={label} className="card-surface p-6">
          <Icon aria-hidden className="size-5 text-accent-soft" strokeWidth={1.4} />
          <h2 className="mt-4 text-sm text-fg-subtle">{label}</h2>
          <p className="mt-1 text-fg">{value}</p>
        </div>
      ))}
      {contact.openingHours?.length ? (
        <div className="card-surface p-6">
          <Clock aria-hidden className="size-5 text-accent-soft" strokeWidth={1.4} />
          <h2 className="mt-4 text-sm text-fg-subtle">{t('hours')}</h2>
          <dl className="mt-1 space-y-1 text-fg">
            {contact.openingHours.map((h) => (
              <div key={h.label} className="flex justify-between gap-4">
                <dt className="text-fg-muted">{h.label}</dt>
                <dd>{h.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  );
});

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
