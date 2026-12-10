import type { Locale } from '@/i18n/routing';
import type { PortableBlock } from '@/lib/content/types';

/**
 * DRAFT legal text (M10.3), IS and EN. Prepared as a starting point for the owner and a lawyer:
 * it is NOT legal advice and the pages stay marked "draft" until the owner approves them.
 * Square-bracket fields are placeholders for facts only the owner knows; nothing about the
 * company is invented here. Frameworks referenced: GDPR (EU 2016/679), the Icelandic Data
 * Protection Act no. 90/2018 and the Electronic Communications Act no. 70/2022.
 */
const h = (text: string): PortableBlock => ({ type: 'heading', level: 2, text });
const p = (text: string): PortableBlock => ({ type: 'paragraph', text });
const list = (items: string[]): PortableBlock => ({ type: 'list', items });
const warn = (text: string): PortableBlock => ({ type: 'notice', tone: 'warning', text });

/** Fills the contact placeholders the owner has already confirmed (M10.11); the rest stay for the owner. */
export function privacyDraft(locale: Locale, opts: { analytics: boolean; email?: string; phone?: string }): PortableBlock[] {
  const fill = (b: PortableBlock): PortableBlock =>
    b.type === 'paragraph'
      ? {
          ...b,
          text: b.text
            .replace(/\[(netfang|email)\]/g, (m) => opts.email ?? m)
            .replace(/\[(sími|phone)\]/g, (m) => opts.phone ?? m),
        }
      : b;
  return privacyBlocks(locale, opts).map(fill);
}

function privacyBlocks(locale: Locale, opts: { analytics: boolean }): PortableBlock[] {
  if (locale === 'is') {
    return [
      warn('UPPKAST sem eigandi og lögfræðingur eiga eftir að yfirfara. Textinn í hornklofum er eyða sem eigandi þarf að fylla út.'),
      h('Ábyrgðaraðili'),
      p('[Fyrirtækjaheiti], kt. [kennitala], [heimilisfang]. Netfang vegna persónuverndar: [netfang]. Sími: [sími].'),
      h('Hvaða upplýsingum er safnað og hvers vegna'),
      list([
        'Fyrirspurnir og samskipti (nafn, netfang, efni skilaboða): til að svara erindi þínu. Lagagrunnur: lögmætir hagsmunir (f-liður 1. mgr. 6. gr. persónuverndarreglugerðarinnar, GDPR).',
        'Pantanir (nafn, heimilisfang, netfang, sími, innihald pöntunar): til að afgreiða og senda pöntun. Lagagrunnur: framkvæmd samnings og lagaskyldur um bókhald. [Á aðeins við þegar netverslun er opnuð, ekki í gildi í dag.]',
        opts.analytics
          ? 'Nafnlaus notkunartölfræði (Google Analytics 4): aðeins ef þú samþykkir greiningarkökur. Lagagrunnur: samþykki þitt, sem þú getur afturkallað hvenær sem er.'
          : 'Notkunartölfræði: engin greining er virk eins og stendur.',
        'Tæknilegar upplýsingar (IP-tala, vafrategund) í netþjónaskrám hjá hýsingaraðila: til að tryggja öryggi og rekstur vefsins.',
      ]),
      p('Engum viðkvæmum persónuupplýsingum er safnað. Greiðslukortaupplýsingar eru aldrei vistaðar á vefnum.'),
      h('Móttakendur og vinnsluaðilar'),
      p('Gögn eru aðeins afhent vinnsluaðilum sem þörf er á: [hýsing: Cloudflare, Inc.], [greiðslumiðlari: á eftir að velja], [flutningsaðili: á eftir að velja], [Google Ireland Ltd. vegna Google Analytics, ef samþykkt]. Vinnslusamningar eru gerðir við þá sem vinna gögn fyrir okkar hönd.'),
      h('Flutningur út fyrir EES'),
      p('Sumir vinnsluaðilar geta flutt gögn til landa utan Evrópska efnahagssvæðisins. Þá er byggt á stöðluðum samningsskilmálum eða ákvörðun um fullnægjandi vernd: [staðfesta með eiganda og lögfræðingi].'),
      h('Varðveislutími'),
      p('Fyrirspurnir: [t.d. 12 mánuðir]. Pantanir og bókhaldsgögn: eins lengi og lög krefjast [t.d. 7 ár]. Google Analytics: [geymslutími stilltur í Google Analytics, t.d. 2 mánuðir]. Val þitt um vafrakökur er geymt í 12 mánuði.'),
      h('Réttindi þín'),
      p('Þú átt rétt á aðgangi, leiðréttingu, eyðingu, takmörkun á vinnslu, flytjanleika gagna og andmælum, og getur afturkallað samþykki hvenær sem er án þess að það hafi áhrif á fyrri vinnslu. Sendu beiðni á [netfang]. Þú getur einnig kvartað til Persónuverndar (personuvernd.is).'),
      h('Vafrakökur'),
      p('Sjá síðuna um vafrakökur. Þú getur breytt vali þínu hvenær sem er.'),
      h('Breytingar á stefnunni'),
      p('Stefnan er uppfærð þegar vinnsla breytist. Dagsetning síðustu uppfærslu kemur fram neðst á síðunni.'),
    ];
  }
  return [
    warn('DRAFT to be reviewed by the owner and a lawyer. Text in square brackets is a placeholder the owner must fill in.'),
    h('Data controller'),
    p('[Company name], reg. no. [kennitala], [address]. Privacy contact: [email]. Phone: [phone].'),
    h('What data is collected and why'),
    list([
      'Enquiries and messages (name, email, message content): to answer your request. Legal basis: legitimate interests (GDPR Art. 6(1)(f)).',
      'Orders (name, address, email, phone, order contents): to process and deliver an order. Legal basis: performance of a contract and legal bookkeeping obligations. [Applies only once online ordering opens; not in effect today.]',
      opts.analytics
        ? 'Anonymous usage statistics (Google Analytics 4): only if you accept analytics cookies. Legal basis: your consent, which you can withdraw at any time.'
        : 'Usage statistics: no analytics is active at the moment.',
      'Technical data (IP address, browser type) in server logs at the hosting provider: to keep the site secure and running.',
    ]),
    p('No special-category personal data is collected. Payment card details are never stored on this website.'),
    h('Recipients and processors'),
    p('Data is shared only with processors that are needed: [hosting: Cloudflare, Inc.], [payment provider: to be chosen], [carrier: to be chosen], [Google Ireland Ltd. for Google Analytics, if accepted]. Data processing agreements are in place with anyone processing data on our behalf.'),
    h('Transfers outside the EEA'),
    p('Some processors may transfer data to countries outside the European Economic Area. This relies on standard contractual clauses or an adequacy decision: [to be confirmed with the owner and a lawyer].'),
    h('Retention'),
    p('Enquiries: [e.g. 12 months]. Orders and accounting records: as long as the law requires [e.g. 7 years]. Google Analytics: [retention period configured in Google Analytics, e.g. 2 months]. Your cookie choice is stored for 12 months.'),
    h('Your rights'),
    p('You have the right of access, rectification, erasure, restriction, data portability and objection, and you can withdraw consent at any time without affecting earlier processing. Send a request to [email]. You may also complain to the Icelandic Data Protection Authority, Persónuvernd (personuvernd.is).'),
    h('Cookies'),
    p('See the cookies page. You can change your choice at any time.'),
    h('Changes to this policy'),
    p('The policy is updated when processing changes. The date of the last update is shown at the bottom of the page.'),
  ];
}

export function cookiesDraft(locale: Locale, opts: { analytics: boolean }): PortableBlock[] {
  if (locale === 'is') {
    return [
      warn('UPPKAST sem eigandi á eftir að yfirfara.'),
      h('Nauðsynlegt (ekkert samþykki þarf)'),
      list([
        'NEXT_LOCALE: vafrakaka sem man valið tungumál.',
        'aroma-bag: staðbundin geymsla í vafra fyrir innkaupapoka. Gögnin fara aldrei af tækinu.',
        'aroma-consent: staðbundin geymsla sem man val þitt um vafrakökur í 12 mánuði.',
      ]),
      h('Greining (aðeins með samþykki)'),
      opts.analytics
        ? list([
            '_ga og _ga_* (Google Analytics 4, Google Ireland Ltd.): nafnlaus tölfræði um notkun vefsins. Líftími allt að 2 ár. Hlaðið aðeins eftir að þú samþykkir; ekkert er sent til Google áður en þú velur.',
            'Auglýsingakökur og persónusnið eru ekki notuð.',
          ])
        : p('Engar greiningar- eða markaðsvafrakökur eru virkar.'),
      h('Breyta vali'),
      p('Þú getur breytt eða afturkallað val þitt hvenær sem er með hnappinum hér að neðan eða hlekknum um vafrakökustillingar í fæti síðunnar.'),
    ];
  }
  return [
    warn('DRAFT, still to be reviewed by the owner.'),
    h('Necessary (no consent needed)'),
    list([
      'NEXT_LOCALE: a cookie that remembers the selected language.',
      'aroma-bag: browser local storage for the shopping bag. The data never leaves the device.',
      'aroma-consent: local storage that remembers your cookie choice for 12 months.',
    ]),
    h('Analytics (only with consent)'),
    opts.analytics
      ? list([
          '_ga and _ga_* (Google Analytics 4, Google Ireland Ltd.): anonymous statistics about site usage. Lifetime up to 2 years. Loaded only after you accept; nothing is sent to Google before you choose.',
          'Advertising cookies and profiling are not used.',
        ])
      : p('No analytics or marketing cookies are active.'),
    h('Change your choice'),
    p('You can change or withdraw your choice at any time with the button below or the cookie settings link in the footer.'),
  ];
}
