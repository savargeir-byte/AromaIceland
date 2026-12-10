import { MessageCircle } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import { getTranslations } from 'next-intl/server';

/**
 * Floating WhatsApp button (M10.7). A plain link to wa.me: no third-party script, widget or
 * tracking. Server-rendered on every public page.
 *  - 44px+ target, safe-area insets respected, hidden in print;
 *  - sits above the consent banner (which publishes its height in --consent-h) and bottom-right,
 *    clear of the header bag button and the page content.
 */
export async function WhatsAppButton({ href, locale }: { href: string | null; locale: Locale }) {
  if (!href) return null;
  const t = await getTranslations({ locale, namespace: 'common' });
  return (
    <aside aria-label={t('whatsappChat')} className="print:hidden">
      <a
        href={href}
        target="_blank"
        rel="noopener"
        aria-label={t('whatsappChat')}
        data-testid="whatsapp-fab"
        className="whatsapp-fab fixed z-30 inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-[#25d366] px-3.5 text-sm font-semibold text-[#04130a] shadow-[0_8px_24px_-8px_rgb(0_0_0/0.7)] transition-transform hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none motion-reduce:hover:scale-100 print:hidden"
      >
        <MessageCircle aria-hidden className="size-6" strokeWidth={1.8} />
        <span className="hidden sm:inline">WhatsApp</span>
      </a>
    </aside>
  );
}
