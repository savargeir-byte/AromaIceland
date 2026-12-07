/**
 * MIGRATED SITE CONTENT – from the owner's public Wix site (aromaiceland.com),
 * collected 2026-12-07 with the owner's authorization. Source: `src` comments
 * and `content-import/inventory/source-register.json`.
 *
 * Rules followed here:
 *  - English text is the ORIGINAL wording, typos included (flagged for the owner,
 *    not corrected).
 *  - The Wix site has NO Icelandic translation (its /is pages show the English
 *    text). Every Icelandic string below that translates source copy is a
 *    DRAFT translation awaiting owner review (translation-map status `draft`).
 *  - Copy that promotes regulated or legally uncertain products (poppers,
 *    prescription medicines) is NOT used on active pages; pages that contain
 *    it stay `draft` (noindex, draft notice) until owner and legal approval.
 *  - Conflicting source facts (phone number, payment methods) are NOT shown;
 *    they are owner review items in BLOCKERS.md.
 */
import type { Cta, HomeSectionType, Localized, PageKey, PortableBlock } from '@/lib/content/types';

type LCta = { label: Localized; href: Cta['href']; variant?: Cta['variant'] };

const SOURCE = 'https://www.aromaiceland.com';
const COLLECTED = '2026-12-07';

export const siteSettings = {
  siteName: 'Aroma Iceland',
  // src: footer "Check Us Out" block, first sentence (the header tagline mentions poppers and is not used).
  tagline: { is: 'Velkomin til Aroma Iceland.', en: 'Welcome to Aroma Iceland.' },
  // src: footer "Check Us Out" block (full text).
  description: {
    is: 'Velkomin til Aroma Iceland. Mikið vöruúrval okkar uppfyllir allar þínar þarfir, hverjar og hvar sem þær eru. Njóttu framúrskarandi verslunarupplifunar og hafðu samband við þjónustuverið okkar með spurningar eða athugasemdir.',
    en: 'Welcome to Aroma Iceland. Our great selection of products will cover all of your needs, whatever and wherever they may be. Enjoy our exceptional shopping experience and contact our customer service with questions or comments.',
  },
  contact: {
    // Published by the owner on the current site (contact page + mailto link); the two agree.
    // Phone is deliberately omitted: the displayed number (+354 777-2010) and the tel: link
    // (+354 624 5752) conflict on every page. Owner must confirm (BLOCKERS C4).
    verified: true as const,
    email: 'iceland.aroma@gmail.com',
    social: [
      { network: 'instagram' as const, url: 'https://www.instagram.com/aroma.iceland/' },
      { network: 'facebook' as const, url: 'https://www.facebook.com/aromaiceland' },
    ],
  },
  source: { url: SOURCE, collected: COLLECTED },
};

export const siteNavigation = {
  // src: Wix header menu (Home, Shop, All Poppers, Sextoys, Lubes, Sex Boosters, Offers, About Us, Contact Us).
  // Poppers, Sex Boosters and Offers (a poppers pack) are regulated/uncertain and are not linked.
  // The Categories submenu is built from the active catalog by the provider.
  main: [
    { label: { is: 'Vörur', en: 'Shop' }, href: { pathname: '/products' } },
    { label: { is: 'Flokkar', en: 'Categories' }, href: { pathname: '/products' } },
    { label: { is: 'Um okkur', en: 'About us' }, href: { pathname: '/about' } },
    { label: { is: 'Afhending', en: 'Delivery' }, href: { pathname: '/delivery' } },
    { label: { is: 'Hafa samband', en: 'Contact us' }, href: { pathname: '/contact' } },
  ],
  footer: [
    {
      title: { is: 'Verslun', en: 'Shop' },
      links: [
        { label: { is: 'Allar vörur', en: 'All products' }, href: { pathname: '/products' } },
        { label: { is: 'Leit', en: 'Search' }, href: { pathname: '/search' } },
        { label: { is: 'Innkaupapoki', en: 'Shopping bag' }, href: { pathname: '/bag' } },
      ],
    },
    {
      // src: footer "General Information" column (About Us, Delivery and Payment, Contact Us).
      title: { is: 'Almennar upplýsingar', en: 'General Information' },
      links: [
        { label: { is: 'Um okkur', en: 'About Us' }, href: { pathname: '/about' } },
        { label: { is: 'Afhending', en: 'Delivery' }, href: { pathname: '/delivery' } },
        { label: { is: 'Greiðslur', en: 'Payment' }, href: { pathname: '/payment' } },
        { label: { is: 'Hafa samband', en: 'Contact Us' }, href: { pathname: '/contact' } },
      ],
    },
    {
      title: { is: 'Upplýsingar', en: 'Information' },
      links: [
        { label: { is: 'Algengar spurningar', en: 'FAQ' }, href: { pathname: '/faq' } },
        { label: { is: 'Skilmálar', en: 'Terms' }, href: { pathname: '/terms' } },
        { label: { is: 'Persónuvernd', en: 'Privacy' }, href: { pathname: '/privacy' } },
        { label: { is: 'Vafrakökur', en: 'Cookies' }, href: { pathname: '/cookies' } },
      ],
    },
  ],
  footerNote: {
    is: 'Vefsíða í þróun. Engar pantanir eru mótteknar og engum greiðslum er safnað.',
    en: 'Website in development. No orders are accepted and no payments are collected.',
  },
} satisfies {
  main: { label: Localized; href: Cta['href'] }[];
  footer: { title: Localized; links: { label: Localized; href: Cta['href'] }[] }[];
  footerNote: Localized;
};

export const siteHero: {
  eyebrow: Localized;
  headline: Localized;
  description: Localized;
  primaryCta: LCta;
  secondaryCta: LCta;
} = {
  eyebrow: { is: 'Aroma Iceland', en: 'Aroma Iceland' },
  // src: footer "Check Us Out" block.
  headline: { is: 'Velkomin til Aroma Iceland', en: 'Welcome to Aroma Iceland' },
  description: {
    is: 'Mikið vöruúrval okkar uppfyllir allar þínar þarfir, hverjar og hvar sem þær eru.',
    en: 'Our great selection of products will cover all of your needs, whatever and wherever they may be.',
  },
  primaryCta: { label: { is: 'Skoða vörur', en: 'Shop' }, href: { pathname: '/products' }, variant: 'primary' },
  secondaryCta: { label: { is: 'Afhending', en: 'Delivery Information' }, href: { pathname: '/delivery' }, variant: 'secondary' },
};

export const siteHomeSections: {
  key: string;
  type: HomeSectionType;
  visible: boolean;
  eyebrow?: Localized;
  title: Localized;
  intro?: Localized;
  body?: Localized<string[]>;
  cta?: LCta;
  limit?: number;
}[] = [
  {
    key: 'categories',
    type: 'featuredCategories',
    visible: true,
    eyebrow: { is: 'Flokkar', en: 'Categories' },
    // src: homepage heading "Popular Categories".
    title: { is: 'Vinsælir flokkar', en: 'Popular Categories' },
    limit: 4,
  },
  {
    key: 'featured',
    type: 'featuredProducts',
    visible: true,
    eyebrow: { is: 'Úrval', en: 'Selection' },
    title: { is: 'Valdar vörur', en: 'Featured products' },
    cta: { label: { is: 'Allar vörur', en: 'All products' }, href: { pathname: '/products' } },
    limit: 4,
  },
  {
    key: 'announcement',
    type: 'announcements',
    visible: true,
    title: { is: 'Tilkynningar', en: 'Announcements' },
  },
  {
    key: 'new',
    type: 'newArrivals',
    visible: true,
    eyebrow: { is: 'Nýtt', en: 'New' },
    title: { is: 'Nýjar vörur', en: 'New arrivals' },
    limit: 4,
  },
  {
    key: 'about',
    type: 'about',
    visible: true,
    eyebrow: { is: 'Um okkur', en: 'About' },
    title: { is: 'Um Aroma Iceland', en: 'About Aroma Iceland' },
    // src: footer "Check Us Out" block.
    body: {
      is: [
        'Velkomin til Aroma Iceland. Mikið vöruúrval okkar uppfyllir allar þínar þarfir, hverjar og hvar sem þær eru.',
        'Njóttu framúrskarandi verslunarupplifunar og hafðu samband við þjónustuverið okkar með spurningar eða athugasemdir.',
      ],
      en: [
        'Welcome to Aroma Iceland. Our great selection of products will cover all of your needs, whatever and wherever they may be.',
        'Enjoy our exceptional shopping experience and contact our customer service with questions or comments.',
      ],
    },
    cta: { label: { is: 'Lesa meira', en: 'Read more' }, href: { pathname: '/about' } },
  },
  {
    key: 'service',
    type: 'customerService',
    visible: true,
    eyebrow: { is: 'Þjónusta', en: 'Service' },
    title: { is: 'Þjónusta við viðskiptavini', en: 'Customer service' },
    // src: delivery page – "All orders will be delivered discreetly." / "We do not sell to minors!!!"
    intro: {
      is: 'Allar pantanir eru afhentar á látlausan hátt. Við seljum ekki ólögráða einstaklingum.',
      en: 'All orders will be delivered discreetly. We do not sell to minors.',
    },
  },
  {
    key: 'delivery',
    type: 'delivery',
    visible: true,
    eyebrow: { is: 'Afhending', en: 'Delivery' },
    title: { is: 'Afhending', en: 'Delivery Information' },
    // src: delivery page, first bullet.
    intro: {
      is: 'Afhending samdægurs á höfuðborgarsvæðinu (kl. 10:00–21:00). Engin lágmarkspöntun. Fast sendingargjald 2.500 kr. Frítt ef sótt er.',
      en: 'Same day delivery within the Reykjavík capital area (between 10:00 and 21:00). No minimum order. Flat rate delivery charge of 2.500 kr. Free for pick-up.',
    },
    cta: { label: { is: 'Um afhendingu', en: 'About delivery' }, href: { pathname: '/delivery' } },
  },
  {
    key: 'faq',
    type: 'faq',
    visible: true,
    eyebrow: { is: 'Spurt og svarað', en: 'Questions' },
    title: { is: 'Algengar spurningar', en: 'Frequently asked questions' },
    cta: { label: { is: 'Allar spurningar', en: 'All questions' }, href: { pathname: '/faq' } },
    limit: 4,
  },
  {
    key: 'contact',
    type: 'contact',
    visible: true,
    eyebrow: { is: 'Samband', en: 'Contact' },
    // src: contact page heading "Send us a Note" and text.
    title: { is: 'Sendu okkur línu', en: 'Send us a Note' },
    intro: {
      is: 'Takk fyrir áhugann á Aroma Iceland. Hafðu samband til að fá frekari upplýsingar. Við hlökkum til að heyra frá þér.',
      en: 'Thanks for your interest in Aroma Iceland. For more information, get in touch with us. We look forward to hearing from you.',
    },
    cta: { label: { is: 'Hafa samband', en: 'Contact Us' }, href: { pathname: '/contact' } },
  },
];

const p = (is: string, en: string): Localized<PortableBlock> => ({ is: { type: 'paragraph', text: is }, en: { type: 'paragraph', text: en } });
const h = (is: string, en: string): Localized<PortableBlock> => ({
  is: { type: 'heading', level: 2, text: is },
  en: { type: 'heading', level: 2, text: en },
});
const list = (is: string[], en: string[]): Localized<PortableBlock> => ({ is: { type: 'list', items: is }, en: { type: 'list', items: en } });
const notice = (tone: 'info' | 'warning', is: string, en: string): Localized<PortableBlock> => ({
  is: { type: 'notice', tone, text: is },
  en: { type: 'notice', tone, text: en },
});
const OWNER_TEXT = p('[Texti frá eiganda – bíður samþykkis]', '[Owner-supplied text – awaiting approval]');

export const sitePages: Record<
  PageKey,
  { title: Localized; intro: Localized; body: Localized<PortableBlock>[]; status: 'draft' | 'approved'; isLegal: boolean; updatedAt: string; seoTitle?: Localized }
> = {
  about: {
    // src: /about-us. The original paragraph promotes poppers (legally uncertain), so the page
    // stays a DRAFT (noindex) until owner + legal review.
    title: { is: 'Um Aroma Iceland', en: 'About Aroma Iceland' },
    intro: siteSettings.tagline,
    body: [
      p(
        'Aroma Iceland býður viðskiptavinum sínum besta vöruúrvalið á óviðjafnanlegu verði. Við tryggjum stöðugt úrval af frábæru poppers ásamt einstökum formúlum og nýjum vörum sem henta hvaða fjárhag sem er. Kíktu á úrvalið og byrjaðu að versla í dag!',
        'Aroma Iceland is offering our customers the best selection of products at unbeatable prices. We ensure a continuous variety of fantastic poppers along with unique formulas and new arrival items that fit any budget. Check it out and start shopping today!',
      ),
    ],
    status: 'draft',
    isLegal: false,
    updatedAt: COLLECTED,
    seoTitle: { is: 'Um okkur', en: 'About Us' },
  },
  contact: {
    // src: /contact-us ("Send us a Note").
    title: { is: 'Hafa samband', en: 'Contact Us' },
    intro: {
      is: 'Takk fyrir áhugann á Aroma Iceland. Hafðu samband til að fá frekari upplýsingar. Við hlökkum til að heyra frá þér.',
      en: 'Thanks for your interest in Aroma Iceland. For more information, get in touch with us. We look forward to hearing from you.',
    },
    body: [],
    status: 'approved',
    isLegal: false,
    updatedAt: COLLECTED,
  },
  faq: {
    // The old site has no FAQ page. These answers describe the development website only.
    title: { is: 'Algengar spurningar', en: 'Frequently asked questions' },
    intro: {
      is: 'Svör við algengum spurningum um nýju vefsíðuna.',
      en: 'Answers to common questions about the new website.',
    },
    body: [],
    status: 'approved',
    isLegal: false,
    updatedAt: COLLECTED,
  },
  delivery: {
    // src: /delivery "Delivery Information". Source wording kept verbatim, including the
    // typo "withiin" and "thru" (flagged for the owner, not corrected – OWNER_REVIEW).
    // The returns paragraph from the same Wix page is on the Terms draft.
    title: { is: 'Afhending', en: 'Delivery Information' },
    intro: { is: 'Afhending á höfuðborgarsvæðinu og um allt land.', en: 'Delivery within the Reykjavík capital area and across Iceland.' },
    body: [
      h('Afhending á höfuðborgarsvæðinu', 'For deliveries withiin Reykjavík Capital'),
      list(
        [
          'Afhending samdægurs (milli kl. 10:00 og 21:00). Engin lágmarkspöntun. Fast sendingargjald 2.500 kr.',
          'Fyrir ALLAR pantanir eftir kl. 21:00 er fast sendingargjald 4.000 kr. (háð framboði).',
          'FRÍTT ef sótt er.',
          'Fyrir afhendingu í póstbox á höfuðborgarsvæðinu bætist 1.590 kr. umsýslugjald við pöntunina.',
        ],
        [
          'Same day delivery (between 10:00 – 21:00). NO minimum order. Flat rate delivery charge of 2.500 kr.',
          'For ALL orders after 21:00, there is a fixed delivery charge of 4.000 kr (subject to availability).',
          'FREE for pick-up.',
          'For postbox delivery within Reykjavík Capital, an additional 1590 kr. (handling fee) will be charged on top of your order.',
        ],
      ),
      h('Afhending utan höfuðborgarsvæðisins', 'For deliveries outside Reykjavík'),
      p('Við sendum með Póstinum. Sendingar- og umsýslugjald á við.', 'We send thru Pósturinn. Delivery fee and handling fee applies.'),
      h('Við afhendingu', 'On delivery'),
      p(
        'Vinsamlegast skoðaðu vöruna við afhendingu og láttu okkur vita ef eitthvað lekur, er skemmt eða brotið.',
        'Please check the item upon delivery and notify us if there is something leaking, damaged or broken on the item.',
      ),
      notice('info', 'Allar pantanir eru afhentar á látlausan hátt. Við seljum ekki ólögráða einstaklingum.', 'All orders will be delivered discreetly. We do not sell to minors.'),
    ],
    status: 'draft',
    isLegal: false,
    updatedAt: COLLECTED,
    seoTitle: { is: 'Afhending', en: 'Delivery' },
  },
  payment: {
    // src: /delivery "Mode of Payment". CONFLICT: the homepage footer lists "Cash on Delivery, AUR,
    // Bank Transfer, Paypal". Stays DRAFT until the owner confirms (BLOCKERS C5).
    title: { is: 'Greiðslur', en: 'Payment' },
    intro: {
      is: 'Engar greiðslur eru teknar á þessari vefsíðu að svo stöddu.',
      en: 'No payments are taken on this website at this time.',
    },
    body: [
      notice(
        'info',
        'Greiðslugátt hefur ekki verið tengd og engar pantanir eru mótteknar á vefnum.',
        'No payment gateway is connected and no orders are accepted on the website.',
      ),
      h('Greiðslumátar', 'Mode of Payment'),
      p('Við tökum eingöngu við reiðufé, AUR og REVOLUT.', 'We only accept CASH, AUR and REVOLUT.'),
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: COLLECTED,
  },
  terms: {
    // src: /delivery, section headed "Terms and Conditions". Must be reviewed against Icelandic
    // consumer law (distance-selling withdrawal rights) before approval.
    title: { is: 'Skilmálar', en: 'Terms and conditions' },
    intro: {
      is: 'Skilmálar verslunarinnar. Þessi síða er uppkast og er ekki í gildi.',
      en: 'Terms and conditions. This page is a draft and is not in effect.',
    },
    body: [
      notice(
        'warning',
        'Uppkast: texti af núverandi vef sem bíður lögfræðilegrar yfirferðar.',
        'Draft: text from the current website awaiting legal review.',
      ),
      h('Skil og skipti', 'Returns and exchanges'),
      p('ENGIN SKIL, ENGIN SKIPTI.', 'NO RETURN, NO EXCHANGE.'),
      p(
        'Þegar vara hefur verið opnuð eða notuð telst hún seld og fæst hvorki skilað, skipt né endurgreidd. Vinsamlegast skoðaðu vöruna við afhendingu og láttu okkur vita ef eitthvað lekur, er skemmt eða brotið.',
        'Once item is opened or used, it is considered sold and cannot be returned, exchanged or refunded. Please check the item upon delivery and notify me if there is something leaking, damaged or broken on the item.',
      ),
      h('Aldurstakmark', 'Age restriction'),
      p('Við seljum ekki ólögráða einstaklingum.', 'We do not sell to minors!!!'),
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: COLLECTED,
  },
  privacy: {
    // The old site has no privacy policy page (its cookie banner links to a "Privacy Policy" that is
    // not in the sitemap). Structural draft only.
    title: { is: 'Persónuverndarstefna', en: 'Privacy policy' },
    intro: {
      is: 'Hvernig farið er með persónuupplýsingar. Þessi síða er uppkast og er ekki í gildi.',
      en: 'How personal data is handled. This page is a draft and is not in effect.',
    },
    body: [
      h('Ábyrgðaraðili', 'Data controller'),
      OWNER_TEXT,
      h('Hvaða upplýsingum er safnað', 'What data is collected'),
      p(
        'Í núverandi þróunarútgáfu er engum persónuupplýsingum safnað og engin eyðublöð senda gögn.',
        'In the current development version no personal data is collected and no forms submit data.',
      ),
      h('Réttindi þín', 'Your rights'),
      OWNER_TEXT,
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: COLLECTED,
  },
  cookies: {
    title: { is: 'Vafrakökur', en: 'Cookies' },
    intro: {
      is: 'Upplýsingar um vafrakökur og staðbundna geymslu. Þessi síða er uppkast.',
      en: 'Information about cookies and local storage. This page is a draft.',
    },
    body: [
      h('Það sem vefurinn notar í dag', 'What the website uses today'),
      list(
        [
          'NEXT_LOCALE – nauðsynleg vafrakaka sem man valið tungumál.',
          'aroma-bag – staðbundin geymsla í vafra fyrir sýnishorn innkaupapoka. Gögnin fara aldrei af tækinu.',
        ],
        [
          'NEXT_LOCALE – a necessary cookie that remembers the selected language.',
          'aroma-bag – browser local storage for the demonstration shopping bag. The data never leaves the device.',
        ],
      ),
      p('Engar greiningar- eða markaðsvafrakökur eru virkar.', 'No analytics or marketing cookies are active.'),
      h('Breytingar', 'Changes'),
      OWNER_TEXT,
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: COLLECTED,
  },
};

/** The old site has no FAQ. These describe the development website and are true as written. */
export const siteFaqs: { id: string; question: Localized; answer: Localized; group: Localized; order: number }[] = [
  {
    id: 'faq-1',
    group: { is: 'Vefsíðan', en: 'The website' },
    question: { is: 'Er hægt að panta á vefnum?', en: 'Can I place an order on the website?' },
    answer: {
      is: 'Ekki enn. Vefsíðan er í þróun og innkaupapokinn er eingöngu sýnishorn. Engar pantanir eru mótteknar.',
      en: 'Not yet. The website is in development and the shopping bag is a demonstration only. No orders are accepted.',
    },
    order: 1,
  },
  {
    id: 'faq-2',
    group: { is: 'Vefsíðan', en: 'The website' },
    question: { is: 'Eru vörurnar á síðunni raunverulegar?', en: 'Are the products on the site real?' },
    answer: {
      is: 'Ekki enn. Vörur birtast þegar eigandi hefur samþykkt þær. Þangað til eru vörur, verð og birgðastaða sýnishorn.',
      en: 'Not yet. Products appear once the owner has approved them. Until then, products, prices and stock levels are demonstration data.',
    },
    order: 2,
  },
  {
    id: 'faq-3',
    group: { is: 'Vefsíðan', en: 'The website' },
    question: { is: 'Er persónuupplýsingum safnað?', en: 'Is any personal data collected?' },
    answer: {
      is: 'Nei. Innkaupapokinn er geymdur í vafranum þínum og fer aldrei á netþjón.',
      en: 'No. The shopping bag is stored in your browser and is never sent to a server.',
    },
    order: 3,
  },
  {
    id: 'faq-4',
    group: { is: 'Vefsíðan', en: 'The website' },
    question: { is: 'Á hvaða tungumálum er vefurinn?', en: 'Which languages is the website available in?' },
    answer: {
      is: 'Á íslensku og ensku. Hægt er að skipta um tungumál efst á síðunni.',
      en: 'Icelandic and English. You can switch language at the top of the page.',
    },
    order: 4,
  },
  {
    id: 'faq-5',
    group: { is: 'Afhending', en: 'Delivery' },
    question: { is: 'Hvernig fer afhending fram?', en: 'How does delivery work?' },
    // src: delivery page.
    answer: {
      is: 'Afhending samdægurs á höfuðborgarsvæðinu milli kl. 10:00 og 21:00, sending með Póstinum utan þess, og frítt ef sótt er. Nánar á afhendingarsíðunni.',
      en: 'Same day delivery within the Reykjavík capital area between 10:00 and 21:00, shipping with Pósturinn outside it, and free pick-up. See the delivery page for details.',
    },
    order: 5,
  },
];

export const siteAnnouncements: { id: string; title: Localized; body: Localized; cta?: LCta }[] = [
  {
    id: 'ann-1',
    title: { is: 'Ný vefsíða í smíðum', en: 'New website under construction' },
    body: {
      is: 'Þú ert að skoða þróunarútgáfu. Vörur og verð eru sýnishorn þar til eigandi hefur samþykkt þau.',
      en: 'You are viewing a development version. Products and prices are demonstration data until approved by the owner.',
    },
    cta: { label: { is: 'Spurt og svarað', en: 'Read the FAQ' }, href: { pathname: '/faq' } },
  },
];
