/**
 * DEMONSTRATION SITE CONTENT – placeholder copy only.
 *
 * Rules followed here:
 *  - No invented business facts (address, phone, company id, opening hours).
 *  - No marketing claims, reviews, ratings or payment-method claims.
 *  - Policy / legal pages are structural DRAFTS with placeholders, never binding text.
 */
import type { Cta, HomeSectionType, Localized, PageKey, PortableBlock } from '@/lib/content/types';

type LCta = { label: Localized; href: Cta['href']; variant?: Cta['variant'] };

export const demoSettings = {
  siteName: 'Aroma Iceland',
  tagline: { is: 'Vefverslun í vinnslu', en: 'Online store in development' },
  description: {
    is: 'Ný vefsíða Aroma Iceland í smíðum. Allt efni á síðunni er sýnishorn þar til samþykkt efni berst frá eiganda.',
    en: 'The new Aroma Iceland website is in development. All content is demonstration content until approved content is supplied by the owner.',
  },
  // Contact details have NOT been supplied/verified by the owner, so nothing is rendered.
  contact: { verified: false as const },
};

export const demoNavigation = {
  main: [
    { label: { is: 'Vörur', en: 'Shop' }, href: { pathname: '/products' } },
    {
      label: { is: 'Flokkar', en: 'Categories' },
      href: { pathname: '/products' },
      children: [
        { label: { is: 'Heimili', en: 'Home' }, href: { pathname: '/categories/[slug]', params: { slug: 'heimili' } } },
        { label: { is: 'Kerti og ljós', en: 'Candles & light' }, href: { pathname: '/categories/[slug]', params: { slug: 'kerti' } } },
        { label: { is: 'Textíll', en: 'Textiles' }, href: { pathname: '/categories/[slug]', params: { slug: 'textill' } } },
        { label: { is: 'Gjafir', en: 'Gifts' }, href: { pathname: '/categories/[slug]', params: { slug: 'gjafir' } } },
      ],
    },
    { label: { is: 'Um okkur', en: 'About' }, href: { pathname: '/about' } },
    { label: { is: 'Spurningar', en: 'FAQ' }, href: { pathname: '/faq' } },
    { label: { is: 'Hafa samband', en: 'Contact' }, href: { pathname: '/contact' } },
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
      title: { is: 'Þjónusta', en: 'Customer service' },
      links: [
        { label: { is: 'Afhending', en: 'Delivery' }, href: { pathname: '/delivery' } },
        { label: { is: 'Greiðslur', en: 'Payment' }, href: { pathname: '/payment' } },
        { label: { is: 'Algengar spurningar', en: 'FAQ' }, href: { pathname: '/faq' } },
        { label: { is: 'Hafa samband', en: 'Contact' }, href: { pathname: '/contact' } },
      ],
    },
    {
      title: { is: 'Upplýsingar', en: 'Information' },
      links: [
        { label: { is: 'Um okkur', en: 'About us' }, href: { pathname: '/about' } },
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
  main: { label: Localized; href: Cta['href']; children?: { label: Localized; href: Cta['href'] }[] }[];
  footer: { title: Localized; links: { label: Localized; href: Cta['href'] }[] }[];
  footerNote: Localized;
};

export const demoHero: {
  eyebrow: Localized;
  headline: Localized;
  description: Localized;
  primaryCta: LCta;
  secondaryCta: LCta;
} = {
  eyebrow: { is: 'Sýnishorn · Ný vefsíða', en: 'Preview · New website' },
  headline: { is: 'Kyrrlát fegurð fyrir heimilið', en: 'Quiet beauty for the home' },
  description: {
    is: 'Þetta er sýnishornsforsíða nýrrar vefsíðu Aroma Iceland. Fyrirsögn, texti, hnappar og myndir eru öll breytanleg í vefumsjónarkerfinu.',
    en: 'This is a demonstration homepage for the new Aroma Iceland website. Headline, text, buttons and imagery are all editable in the CMS.',
  },
  primaryCta: { label: { is: 'Skoða vörur', en: 'Browse products' }, href: { pathname: '/products' }, variant: 'primary' },
  secondaryCta: { label: { is: 'Um verkefnið', en: 'About the project' }, href: { pathname: '/about' }, variant: 'secondary' },
};

export const demoHomeSections: {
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
    title: { is: 'Skoðaðu eftir flokkum', en: 'Shop by category' },
    limit: 4,
  },
  {
    key: 'featured',
    type: 'featuredProducts',
    visible: true,
    eyebrow: { is: 'Úrval', en: 'Selection' },
    title: { is: 'Valdar vörur', en: 'Featured products' },
    intro: { is: 'Sýnishornsvörur sem sýna hvernig vöruframsetning virkar.', en: 'Demonstration products showing how the catalog presentation works.' },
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
    body: {
      is: [
        'Hér kemur kynningartexti frá eiganda. Þessi texti er staðgengill og verður skipt út fyrir samþykktan texta.',
        'Kaflinn styður fyrirsögn, texta og hnapp, og hægt er að fela hann eða færa til í vefumsjónarkerfinu.',
      ],
      en: [
        'An introduction supplied by the owner will appear here. This text is a placeholder and will be replaced by approved copy.',
        'The section supports a heading, text and a button, and can be hidden or reordered in the CMS.',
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
    intro: {
      is: 'Upplýsingar um þjónustu birtast hér þegar eigandi hefur staðfest þær.',
      en: 'Service information will appear here once confirmed by the owner.',
    },
  },
  {
    key: 'delivery',
    type: 'delivery',
    visible: true,
    eyebrow: { is: 'Afhending', en: 'Delivery' },
    title: { is: 'Afhending og sendingar', en: 'Delivery & shipping' },
    intro: {
      is: 'Afhendingarmátar, tímar og verð verða birt eftir staðfestingu eiganda.',
      en: 'Delivery options, times and prices will be published once confirmed by the owner.',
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
    title: { is: 'Hafðu samband', en: 'Get in touch' },
    intro: {
      is: 'Staðfestar samskiptaupplýsingar birtast hér þegar þær berast frá eiganda.',
      en: 'Verified contact details will appear here once supplied by the owner.',
    },
    cta: { label: { is: 'Samskiptasíða', en: 'Contact page' }, href: { pathname: '/contact' } },
  },
];

const placeholder = (is: string, en: string): Localized<PortableBlock> => ({
  is: { type: 'paragraph', text: is },
  en: { type: 'paragraph', text: en },
});
const h = (is: string, en: string): Localized<PortableBlock> => ({
  is: { type: 'heading', level: 2, text: is },
  en: { type: 'heading', level: 2, text: en },
});
const OWNER_TEXT = placeholder('[Texti frá eiganda – bíður samþykkis]', '[Owner-supplied text – awaiting approval]');

export const demoPages: Record<
  PageKey,
  { title: Localized; intro: Localized; body: Localized<PortableBlock>[]; status: 'draft' | 'approved'; isLegal: boolean; updatedAt: string }
> = {
  about: {
    title: { is: 'Um okkur', en: 'About us' },
    intro: {
      is: 'Kynning á Aroma Iceland. Texti þessarar síðu er staðgengill.',
      en: 'An introduction to Aroma Iceland. The text on this page is a placeholder.',
    },
    body: [h('Sagan okkar', 'Our story'), OWNER_TEXT, h('Gildin okkar', 'Our values'), OWNER_TEXT],
    status: 'approved',
    isLegal: false,
    updatedAt: '2026-12-07',
  },
  contact: {
    title: { is: 'Hafa samband', en: 'Contact' },
    intro: {
      is: 'Samskiptaupplýsingar birtast hér þegar eigandi hefur staðfest þær.',
      en: 'Contact details will be shown here once confirmed by the owner.',
    },
    body: [],
    status: 'approved',
    isLegal: false,
    updatedAt: '2026-12-07',
  },
  faq: {
    title: { is: 'Algengar spurningar', en: 'Frequently asked questions' },
    intro: {
      is: 'Svör við algengum spurningum. Spurningarnar hér eru sýnishorn.',
      en: 'Answers to common questions. The questions here are examples.',
    },
    body: [],
    status: 'approved',
    isLegal: false,
    updatedAt: '2026-12-07',
  },
  delivery: {
    title: { is: 'Afhending', en: 'Delivery' },
    intro: { is: 'Upplýsingar um afhendingu og sendingar.', en: 'Information about delivery and shipping.' },
    body: [
      h('Afhendingarmátar', 'Delivery options'),
      OWNER_TEXT,
      h('Afhendingartími', 'Delivery times'),
      OWNER_TEXT,
      h('Sendingarkostnaður', 'Shipping costs'),
      OWNER_TEXT,
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: '2026-12-07',
  },
  payment: {
    title: { is: 'Greiðslur', en: 'Payment' },
    intro: {
      is: 'Engar greiðslur eru teknar á þessari vefsíðu að svo stöddu.',
      en: 'No payments are taken on this website at this time.',
    },
    body: [
      {
        is: { type: 'notice', tone: 'info', text: 'Greiðslugátt hefur ekki verið tengd. Upplýsingar um greiðslumáta verða birtar þegar ákvörðun eiganda liggur fyrir.' },
        en: { type: 'notice', tone: 'info', text: 'No payment gateway is connected. Payment methods will be published once the owner has decided on them.' },
      },
      h('Greiðslumátar', 'Payment methods'),
      OWNER_TEXT,
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: '2026-12-07',
  },
  terms: {
    title: { is: 'Skilmálar', en: 'Terms and conditions' },
    intro: {
      is: 'Almennir viðskiptaskilmálar. Þessi síða er uppkast og er ekki í gildi.',
      en: 'General terms and conditions. This page is a draft and is not in effect.',
    },
    body: [
      h('1. Almennt', '1. General'),
      OWNER_TEXT,
      h('2. Pantanir', '2. Orders'),
      OWNER_TEXT,
      h('3. Verð', '3. Prices'),
      OWNER_TEXT,
      h('4. Afhending', '4. Delivery'),
      OWNER_TEXT,
      h('5. Skilaréttur', '5. Returns'),
      OWNER_TEXT,
      h('6. Lög og varnarþing', '6. Governing law'),
      OWNER_TEXT,
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: '2026-12-07',
  },
  privacy: {
    title: { is: 'Persónuverndarstefna', en: 'Privacy policy' },
    intro: {
      is: 'Hvernig farið er með persónuupplýsingar. Þessi síða er uppkast og er ekki í gildi.',
      en: 'How personal data is handled. This page is a draft and is not in effect.',
    },
    body: [
      h('Ábyrgðaraðili', 'Data controller'),
      OWNER_TEXT,
      h('Hvaða upplýsingum er safnað', 'What data is collected'),
      {
        is: { type: 'paragraph', text: 'Í núverandi þróunarútgáfu er engum persónuupplýsingum safnað og engin eyðublöð senda gögn.' },
        en: { type: 'paragraph', text: 'In the current development version no personal data is collected and no forms submit data.' },
      },
      h('Réttindi þín', 'Your rights'),
      OWNER_TEXT,
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: '2026-12-07',
  },
  cookies: {
    title: { is: 'Vafrakökur', en: 'Cookies' },
    intro: {
      is: 'Upplýsingar um vafrakökur og staðbundna geymslu. Þessi síða er uppkast.',
      en: 'Information about cookies and local storage. This page is a draft.',
    },
    body: [
      h('Það sem vefurinn notar í dag', 'What the website uses today'),
      {
        is: {
          type: 'list',
          items: [
            'NEXT_LOCALE – nauðsynleg vafrakaka sem man valið tungumál.',
            'aroma-bag – staðbundin geymsla í vafra fyrir sýnishorn innkaupapoka. Gögnin fara aldrei af tækinu.',
          ],
        },
        en: {
          type: 'list',
          items: [
            'NEXT_LOCALE – a necessary cookie that remembers the selected language.',
            'aroma-bag – browser local storage for the demonstration shopping bag. The data never leaves the device.',
          ],
        },
      },
      {
        is: { type: 'paragraph', text: 'Engar greiningar- eða markaðsvafrakökur eru virkar.' },
        en: { type: 'paragraph', text: 'No analytics or marketing cookies are active.' },
      },
      h('Breytingar', 'Changes'),
      OWNER_TEXT,
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: '2026-12-07',
  },
};

export const demoFaqs: { id: string; question: Localized; answer: Localized; group: Localized; order: number }[] = [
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
      is: 'Nei. Allar vörur, verð og birgðastaða eru sýnishorn sem notuð eru til að prófa útlit og virkni.',
      en: 'No. All products, prices and stock levels are demonstration data used to test design and functionality.',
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
    answer: {
      is: 'Upplýsingar um afhendingu verða birtar þegar eigandi hefur staðfest þær.',
      en: 'Delivery information will be published once confirmed by the owner.',
    },
    order: 5,
  },
];

export const demoAnnouncements: { id: string; title: Localized; body: Localized; cta?: LCta }[] = [
  {
    id: 'ann-1',
    title: { is: 'Ný vefsíða í smíðum', en: 'New website under construction' },
    body: {
      is: 'Þú ert að skoða þróunarútgáfu. Efni, vörur og verð eru sýnishorn.',
      en: 'You are viewing a development version. Content, products and prices are demonstration data.',
    },
    cta: { label: { is: 'Spurt og svarað', en: 'Read the FAQ' }, href: { pathname: '/faq' } },
  },
];
