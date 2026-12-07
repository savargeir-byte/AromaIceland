/**
 * DEMONSTRATION CATALOG – NOT REAL PRODUCTS.
 *
 * Neutral, ordinary homeware used only to build and test the catalog templates.
 * Names, prices and stock levels are invented placeholders and must be replaced
 * by owner-approved records (via Sanity) before any public launch.
 */
import type { ArtMotif, Availability, Localized } from '@/lib/content/types';

export interface DemoCategory {
  id: string;
  slug: string;
  title: Localized;
  description: Localized;
  hue: number;
  motif: ArtMotif;
  featured: boolean;
  order: number;
}

export interface DemoProduct {
  id: string;
  slug: string;
  title: Localized;
  short: Localized;
  description: Localized<string[]>;
  price: number;
  salePrice?: number;
  availability: Availability;
  categories: string[];
  motif: ArtMotif;
  hue: number;
  details: { label: Localized; value: Localized }[];
  featured: boolean;
  isNew: boolean;
  publishedAt: string;
}

export const demoCategories: DemoCategory[] = [
  {
    id: 'cat-heimili',
    slug: 'heimili',
    title: { is: 'Heimili', en: 'Home' },
    description: {
      is: 'Keramík, steinn og smáhlutir fyrir heimilið. Sýnishornsflokkur.',
      en: 'Ceramics, stone and small objects for the home. Demonstration category.',
    },
    hue: 270,
    motif: 'vessel',
    featured: true,
    order: 1,
  },
  {
    id: 'cat-kerti',
    slug: 'kerti',
    title: { is: 'Kerti og ljós', en: 'Candles & light' },
    description: {
      is: 'Kerti, kertastjakar og mjúk birta. Sýnishornsflokkur.',
      en: 'Candles, holders and soft light. Demonstration category.',
    },
    hue: 285,
    motif: 'candle',
    featured: true,
    order: 2,
  },
  {
    id: 'cat-textill',
    slug: 'textill',
    title: { is: 'Textíll', en: 'Textiles' },
    description: {
      is: 'Ull, lín og mjúk efni. Sýnishornsflokkur.',
      en: 'Wool, linen and soft materials. Demonstration category.',
    },
    hue: 255,
    motif: 'textile',
    featured: true,
    order: 3,
  },
  {
    id: 'cat-gjafir',
    slug: 'gjafir',
    title: { is: 'Gjafir', en: 'Gifts' },
    description: {
      is: 'Gjafaöskjur, kort og innpökkun. Sýnishornsflokkur.',
      en: 'Gift boxes, cards and wrapping. Demonstration category.',
    },
    hue: 300,
    motif: 'box',
    featured: true,
    order: 4,
  },
];

const material = (is: string, en: string) => ({
  label: { is: 'Efni', en: 'Material' },
  value: { is, en },
});
const size = (value: string) => ({ label: { is: 'Stærð', en: 'Size' }, value: { is: value, en: value } });
const care = (is: string, en: string) => ({ label: { is: 'Umhirða', en: 'Care' }, value: { is, en } });

export const demoProducts: DemoProduct[] = [
  {
    id: 'demo-p01',
    slug: 'keramikvasi-hekla',
    title: { is: 'Keramikvasi Hekla', en: 'Hekla ceramic vase' },
    short: { is: 'Handmótaður vasi með mattri, dökkri glerjun.', en: 'Hand-shaped vase with a matte, dark glaze.' },
    description: {
      is: [
        'Hár og grannur vasi með mattri glerjun sem fer vel með þurrkuðum stráum eða einni grein.',
        'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.',
      ],
      en: [
        'A tall, slender vase with a matte glaze that suits dried grasses or a single branch.',
        'This item is a demonstration record used to test the product presentation.',
      ],
    },
    price: 8900,
    availability: 'in_stock',
    categories: ['heimili'],
    motif: 'vessel',
    hue: 268,
    details: [material('Steinleir', 'Stoneware'), size('28 × 11 cm'), care('Þurrkið af með rökum klút', 'Wipe with a damp cloth')],
    featured: true,
    isNew: false,
    publishedAt: '2026-09-12',
  },
  {
    id: 'demo-p02',
    slug: 'keramikskal-katla',
    title: { is: 'Keramikskál Katla', en: 'Katla ceramic bowl' },
    short: { is: 'Grunn skál fyrir smáhluti eða ávexti.', en: 'A shallow bowl for small objects or fruit.' },
    description: {
      is: ['Breið og grunn skál með mjúkri brún.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A wide, shallow bowl with a soft rim.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 6500,
    salePrice: 5200,
    availability: 'in_stock',
    categories: ['heimili'],
    motif: 'vessel',
    hue: 280,
    details: [material('Steinleir', 'Stoneware'), size('Ø 24 cm')],
    featured: false,
    isNew: false,
    publishedAt: '2026-08-30',
  },
  {
    id: 'demo-p03',
    slug: 'steinbakki-basalt',
    title: { is: 'Steinbakki Basalt', en: 'Basalt stone tray' },
    short: { is: 'Slípaður bakki fyrir kerti eða skart.', en: 'A polished tray for candles or jewellery.' },
    description: {
      is: ['Þungur, slípaður steinbakki með mjúkum hornum.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A heavy, polished stone tray with softened corners.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 7400,
    availability: 'in_stock',
    categories: ['heimili'],
    motif: 'stone',
    hue: 250,
    details: [material('Steinn', 'Stone'), size('30 × 15 cm')],
    featured: false,
    isNew: true,
    publishedAt: '2026-11-20',
  },
  {
    id: 'demo-p04',
    slug: 'ilmkerti-mosi',
    title: { is: 'Ilmkerti Mosi', en: 'Moss scented candle' },
    short: { is: 'Kerti í glerkrukku með loki.', en: 'Candle in a glass jar with a lid.' },
    description: {
      is: ['Kerti í þykkri glerkrukku með viðarloki.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A candle in a thick glass jar with a wooden lid.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 4900,
    availability: 'in_stock',
    categories: ['kerti', 'gjafir'],
    motif: 'candle',
    hue: 290,
    details: [material('Gler og viður', 'Glass and wood'), size('200 g'), care('Látið aldrei loga án eftirlits', 'Never leave a burning candle unattended')],
    featured: true,
    isNew: false,
    publishedAt: '2026-09-01',
  },
  {
    id: 'demo-p05',
    slug: 'ilmkerti-fjara',
    title: { is: 'Ilmkerti Fjara', en: 'Shoreline scented candle' },
    short: { is: 'Kerti í mattri keramikkrukku.', en: 'Candle in a matte ceramic jar.' },
    description: {
      is: ['Kerti í mattri keramikkrukku sem nýtist áfram eftir notkun.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A candle in a matte ceramic jar that can be reused afterwards.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 4900,
    availability: 'in_stock',
    categories: ['kerti'],
    motif: 'candle',
    hue: 240,
    details: [material('Keramík', 'Ceramic'), size('180 g'), care('Látið aldrei loga án eftirlits', 'Never leave a burning candle unattended')],
    featured: false,
    isNew: true,
    publishedAt: '2026-11-28',
  },
  {
    id: 'demo-p06',
    slug: 'kertastjaki-skuggi',
    title: { is: 'Kertastjaki Skuggi', en: 'Shadow candle holder' },
    short: { is: 'Lágur stjaki úr burstuðum málmi.', en: 'A low holder in brushed metal.' },
    description: {
      is: ['Lágur kertastjaki fyrir kubbakerti.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A low holder for pillar candles.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 5900,
    availability: 'low_stock',
    categories: ['kerti'],
    motif: 'candle',
    hue: 305,
    details: [material('Burstaður málmur', 'Brushed metal'), size('Ø 9 cm')],
    featured: true,
    isNew: false,
    publishedAt: '2026-07-14',
  },
  {
    id: 'demo-p07',
    slug: 'luktin-ljosbrot',
    title: { is: 'Lukt Ljósbrot', en: 'Ljósbrot lantern' },
    short: { is: 'Glerlukt fyrir sprittkerti.', en: 'Glass lantern for tea lights.' },
    description: {
      is: ['Glerlukt með handfangi, fyrir sprittkerti.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A glass lantern with a handle, for tea lights.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 9800,
    availability: 'out_of_stock',
    categories: ['kerti'],
    motif: 'candle',
    hue: 260,
    details: [material('Gler og málmur', 'Glass and metal'), size('22 × 12 cm')],
    featured: false,
    isNew: false,
    publishedAt: '2026-06-02',
  },
  {
    id: 'demo-p08',
    slug: 'ullarteppi-heidi',
    title: { is: 'Ullarteppi Heiði', en: 'Heiði wool throw' },
    short: { is: 'Þétt ofið teppi í dökkum tónum.', en: 'A densely woven throw in dark tones.' },
    description: {
      is: ['Þétt ofið ullarteppi með kögri.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A densely woven wool throw with fringes.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 24900,
    availability: 'in_stock',
    categories: ['textill'],
    motif: 'textile',
    hue: 275,
    details: [material('Ull', 'Wool'), size('130 × 180 cm'), care('Handþvottur', 'Hand wash')],
    featured: true,
    isNew: false,
    publishedAt: '2026-10-05',
  },
  {
    id: 'demo-p09',
    slug: 'hordukur-lin',
    title: { is: 'Hördúkur Lín', en: 'Lín linen tablecloth' },
    short: { is: 'Þveginn hördúkur með mjúkri áferð.', en: 'Washed linen with a soft texture.' },
    description: {
      is: ['Þveginn hördúkur sem mýkist með hverjum þvotti.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A washed linen cloth that softens with every wash.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 12900,
    salePrice: 10900,
    availability: 'in_stock',
    categories: ['textill'],
    motif: 'textile',
    hue: 245,
    details: [material('Hör', 'Linen'), size('150 × 250 cm'), care('Þvottur við 40°C', 'Wash at 40°C')],
    featured: false,
    isNew: false,
    publishedAt: '2026-05-18',
  },
  {
    id: 'demo-p10',
    slug: 'pudaver-hraun',
    title: { is: 'Púðaver Hraun', en: 'Hraun cushion cover' },
    short: { is: 'Púðaver með upphleyptri áferð.', en: 'Cushion cover with a raised texture.' },
    description: {
      is: ['Púðaver með upphleyptri áferð og falinni rennilás.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A cushion cover with a raised texture and a hidden zip.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 7900,
    availability: 'in_stock',
    categories: ['textill'],
    motif: 'textile',
    hue: 295,
    details: [material('Bómull', 'Cotton'), size('50 × 50 cm')],
    featured: false,
    isNew: true,
    publishedAt: '2026-11-15',
  },
  {
    id: 'demo-p11',
    slug: 'handklaedi-lind',
    title: { is: 'Handklæði Lind', en: 'Lind towel set' },
    short: { is: 'Tvö handklæði úr þykkri bómull.', en: 'Two towels in thick cotton.' },
    description: {
      is: ['Sett með tveimur handklæðum.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A set of two towels.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 8400,
    availability: 'preorder',
    categories: ['textill'],
    motif: 'textile',
    hue: 235,
    details: [material('Bómull', 'Cotton'), size('50 × 100 cm')],
    featured: false,
    isNew: false,
    publishedAt: '2026-04-22',
  },
  {
    id: 'demo-p12',
    slug: 'gjafaaskja-nordurljos',
    title: { is: 'Gjafaaskja Norðurljós', en: 'Northern lights gift box' },
    short: { is: 'Askja með kerti, stjaka og korti.', en: 'A box with a candle, holder and card.' },
    description: {
      is: ['Gjafaaskja með samsettu úrvali úr sýnishornslínunni.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['A gift box with a curated selection from the demonstration range.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 14900,
    availability: 'in_stock',
    categories: ['gjafir', 'kerti'],
    motif: 'box',
    hue: 285,
    details: [material('Ýmis efni', 'Mixed materials')],
    featured: true,
    isNew: true,
    publishedAt: '2026-12-01',
  },
  {
    id: 'demo-p13',
    slug: 'gjafapappir-snaer',
    title: { is: 'Gjafapappír Snær', en: 'Snær wrapping paper' },
    short: { is: 'Þrjár arkir af endurunnum pappír.', en: 'Three sheets of recycled paper.' },
    description: {
      is: ['Þrjár arkir af þykkum gjafapappír.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['Three sheets of heavyweight wrapping paper.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 2900,
    availability: 'in_stock',
    categories: ['gjafir'],
    motif: 'bloom',
    hue: 315,
    details: [material('Pappír', 'Paper'), size('70 × 100 cm')],
    featured: false,
    isNew: false,
    publishedAt: '2026-03-10',
  },
  {
    id: 'demo-p14',
    slug: 'kvedjukort-sett',
    title: { is: 'Kveðjukort, sett', en: 'Greeting card set' },
    short: { is: 'Fimm kort með umslögum.', en: 'Five cards with envelopes.' },
    description: {
      is: ['Fimm auð kveðjukort með umslögum.', 'Þessi vara er sýnishorn sem notað er til að prófa vöruframsetningu vefsins.'],
      en: ['Five blank greeting cards with envelopes.', 'This item is a demonstration record used to test the product presentation.'],
    },
    price: 1900,
    availability: 'in_stock',
    categories: ['gjafir'],
    motif: 'bloom',
    hue: 265,
    details: [material('Pappír', 'Paper'), size('A6')],
    featured: false,
    isNew: true,
    publishedAt: '2026-11-25',
  },
];
