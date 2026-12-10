import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { buttonClasses } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { resolveContactChannels } from '@/lib/contact';
import { contentPage } from '../_lib/content-page';

/**
 * Contact details are only rendered once the owner has verified them
 * (`contact.verified`). No contact form: no personal data is collected in this phase.
 */
const page = contentPage('contact', '/contact', async ({ locale }) => {
  const t = await getTranslations({ locale, namespace: 'contact' });
  const { contact } = await (await getContent()).getSiteSettings(locale);
  const channels = resolveContactChannels(contact);
  if (!contact.verified && !channels.telHref && !channels.whatsappHref) {
    return (
      <div className="card-surface glow-steel p-8" data-testid="contact-unverified">
        <Mail aria-hidden className="size-6 text-accent-soft" strokeWidth={1.4} />
        <p className="mt-4 text-fg-muted">{t('unverified')}</p>
      </div>
    );
  }
  const rows = [
    contact.verified && contact.email && { key: 'email', icon: Mail, label: t('email'), value: contact.email, href: `mailto:${contact.email}` },
    { key: 'phone', icon: Phone, label: t('phone'), value: channels.phoneDisplay, href: channels.telHref ?? undefined },
    channels.whatsappHref && { key: 'whatsapp', icon: MessageCircle, label: t('whatsapp'), value: channels.phoneDisplay, href: channels.whatsappHref },
    contact.verified && contact.addressLines?.length && { key: 'address', icon: MapPin, label: t('address'), value: contact.addressLines.join(', ') },
  ].filter(Boolean) as { key: string; icon: typeof Mail; label: string; value: string; href?: string }[];
  const hours = contact.verified ? contact.openingHours : undefined;
  // M10.11: department addresses (Cloudflare Email Routing aliases), shown once the owner verified the record.
  const departments = contact.verified
    ? ([
        ['sales', contact.salesEmail],
        ['orders', contact.ordersEmail],
        ['support', contact.supportEmail],
      ] as const).filter((d): d is readonly ['sales' | 'orders' | 'support', string] => !!d[1])
    : [];
  const noreply = contact.verified ? contact.noreplyEmail : undefined;
  const single = rows.length + (hours?.length ? 1 : 0) + (departments.length ? 1 : 0) === 1;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {rows.map(({ key, icon: Icon, label, value, href }) => (
        <div
          key={key}
          className={cn(
            'contact-card info-card relative isolate overflow-hidden rounded-[var(--radius-card)] border border-line-strong p-6 md:p-8',
            single && 'sm:col-span-2',
          )}
          data-testid={`contact-${key}`}
        >
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(70%_90%_at_100%_0%,rgb(91_141_184/0.25),transparent_70%),linear-gradient(160deg,var(--color-ink-700),var(--color-ink-900))]"
          />
          <span className="info-card-icon flex size-12 items-center justify-center rounded-2xl border border-line-strong bg-ink-800 text-accent-soft">
            <Icon aria-hidden className="size-5" strokeWidth={1.4} />
          </span>
          <h2 className="eyebrow mt-6">{label}</h2>
          <p className="mt-2 break-words font-display text-2xl font-semibold tracking-[-0.02em] text-fg md:text-3xl">
            {href ? (
              <a
                href={href}
                {...(key === 'whatsapp' ? { target: '_blank', rel: 'noopener' } : {})}
                className="underline decoration-accent-soft/0 underline-offset-[6px] transition-colors hover:decoration-accent-soft"
              >
                {value}
              </a>
            ) : (
              value
            )}
          </p>
          {key === 'email' && href ? (
            <a href={href} className={buttonClasses('primary', 'md', 'mt-7')}>
              <Mail aria-hidden className="size-4" />
              {t('write')}
            </a>
          ) : null}
          {key === 'phone' && href ? (
            <a href={href} className={buttonClasses('primary', 'md', 'mt-7')} data-testid="contact-call">
              <Phone aria-hidden className="size-4" />
              {t('call')}
            </a>
          ) : null}
          {key === 'whatsapp' && href ? (
            <a href={href} target="_blank" rel="noopener" className={buttonClasses('primary', 'md', 'mt-7')} data-testid="contact-chat">
              <MessageCircle aria-hidden className="size-4" />
              {t('chat')}
            </a>
          ) : null}
        </div>
      ))}
      {departments.length ? (
        <div className="card-surface p-6 md:p-8" data-testid="contact-departments">
          <Mail aria-hidden className="size-5 text-accent-soft" strokeWidth={1.4} />
          <h2 className="eyebrow mt-6">{t('departments')}</h2>
          <dl className="mt-3 space-y-3 text-fg">
            {departments.map(([key, address]) => (
              <div key={key}>
                <dt className="text-sm text-fg-muted">{t(`dept.${key}`)}</dt>
                <dd>
                  <a href={`mailto:${address}`} className="inline-flex min-h-11 items-center break-all underline underline-offset-4 hover:text-accent-soft">
                    {address}
                  </a>
                </dd>
              </div>
            ))}
          </dl>
          {noreply ? <p className="mt-4 text-sm text-fg-muted">{t('noreply', { address: noreply })}</p> : null}
        </div>
      ) : null}
      {hours?.length ? (
        <div className="card-surface p-6 md:p-8">
          <Clock aria-hidden className="size-5 text-accent-soft" strokeWidth={1.4} />
          <h2 className="eyebrow mt-6">{t('hours')}</h2>
          <dl className="mt-3 space-y-1 text-fg">
            {hours.map((h) => (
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
