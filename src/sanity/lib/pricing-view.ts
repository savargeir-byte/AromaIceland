/**
 * Studio wording for a product's price and sale (Vörur, PricingPreview).
 * The rules themselves (is a sale active? what is the discount?) come from the
 * website's own helpers in src/lib/content/pricing.ts so the Studio and the
 * public site can never disagree.
 */
import { discountPercent, isSaleActive, saleState } from '../../lib/content/pricing';

export interface SaleFields {
  price?: number;
  salePrice?: number;
  onSale?: boolean;
  saleStart?: string;
  saleEnd?: string;
}

export type SaleState = 'none' | 'off' | 'scheduled' | 'ended' | 'active' | 'invalid';

export interface SaleView {
  state: SaleState;
  active: boolean;
  /** Whole-number discount in % when a valid sale price is set, else null. */
  percent: number | null;
  /** Short Icelandic status, e.g. "Á tilboði núna (−20%)". */
  label: string;
  /** Longer Icelandic explanation for the editor. */
  detail: string;
}

const dateIs = (iso: string | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} kl. ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const isk = (n: number | undefined) => (typeof n === 'number' ? `${n.toLocaleString('de-DE')} kr.` : '–');

export function saleView(p: SaleFields, now: Date = new Date()): SaleView {
  const state = saleState(p, now);
  const pct = discountPercent(p.price, p.salePrice);
  const percent = pct > 0 ? pct : null;
  const pctText = percent ? ` (−${percent}%)` : '';
  switch (state) {
    case 'active':
      // Same rule the website uses (isSaleActive ⇔ saleState === 'active').
      return {
        state: 'active',
        active: isSaleActive(p, now),
        percent,
        label: `Á tilboði núna${pctText}`,
        detail: p.saleEnd
          ? `Gestir sjá ${isk(p.salePrice)} í stað ${isk(p.price)} til ${dateIs(p.saleEnd)}.`
          : `Gestir sjá ${isk(p.salePrice)} í stað ${isk(p.price)}`,
      };
    case 'off':
      return {
        state: 'off',
        active: false,
        percent,
        label: 'Tilboð slökkt',
        detail:
          typeof p.salePrice === 'number'
            ? `Tilboðsverðið ${isk(p.salePrice)} er skráð en „Á tilboði“ er slökkt. Gestir sjá venjulegt verð.`
            : 'Ekki á tilboði. Kveiktu á „Á tilboði“ og skráðu tilboðsverð til að hefja tilboð.',
      };
    case 'no-sale-price':
      return { state: 'none', active: false, percent: null, label: 'Ekki á tilboði', detail: 'Ekkert tilboðsverð er skráð. Gestir sjá venjulegt verð.' };
    case 'invalid-price':
      return {
        state: 'invalid',
        active: false,
        percent: null,
        label: 'Tilboðsverð ógilt',
        detail:
          typeof p.price !== 'number'
            ? 'Settu fyrst inn venjulegt verð. Gestir sjá ekkert tilboð.'
            : 'Tilboðsverð þarf að vera heil tala, hærri en 0 og lægri en venjulegt verð. Gestir sjá venjulegt verð.',
      };
    case 'invalid-date':
      return { state: 'invalid', active: false, percent, label: 'Dagsetning ógild', detail: 'Upphafs- eða lokadagsetning tilboðs er ógild, svo tilboðið er ekki virkt.' };
    case 'scheduled':
      return {
        state: 'scheduled',
        active: false,
        percent,
        label: `Tilboð hefst ${dateIs(p.saleStart)}`,
        detail: `Venjulegt verð gildir þar til tilboðið hefst ${dateIs(p.saleStart)}${pctText}.`,
      };
    case 'ended':
      return {
        state: 'ended',
        active: false,
        percent,
        label: `Tilboði lauk ${dateIs(p.saleEnd)}`,
        detail: 'Venjulegt verð gildir. Breyttu dagsetningunum til að hefja tilboðið aftur.',
      };
  }
}
