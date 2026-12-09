/**
 * Catalog review register for the old aromaiceland.com store (112 products,
 * collected 2026-12-07 from the public store sitemap and each product page's
 * public JSON-LD).
 *
 * Every old product is in exactly one tier:
 *
 *   R  – prescription / medicinal products (sildenafil, tadalafil …).
 *        Never migrated: only URL, name and status are recorded. No text, no images.
 *   U  – legally uncertain (alkyl-nitrite inhalants "poppers", anaesthetic delay /
 *        numbing sprays, accessories made for inhaling). Not migrated; kept in the
 *        review register until a lawyer and the owner decide.
 *   A  – lawful adult retail products. Migrated into the import inbox with
 *        `legalReviewStatus: "pending"` and NOT shown on the website until the
 *        owner (and legal reviewer) approve them into `src/data/catalog/approved.ts`.
 *
 * Source wording is kept. JSON-LD strips line breaks, so run-on source text is
 * only split back into paragraphs (no words changed). Icelandic text for
 * English-only source copy is a DRAFT translation that needs native review.
 */

export type Tier = 'R' | 'U';

export interface ExcludedProduct {
  slug: string;
  tier: Tier;
  reason: string;
}

const RX = 'Prescription medicine (PDE5 inhibitor) – sale regulated by the Medicinal Products Act; not migrated.';
const NITRITE = 'Alkyl-nitrite inhalant ("poppers") – legal status for retail sale in Iceland unclear; not migrated pending legal review.';
const ACCESSORY = 'Accessory made for inhaling alkyl nitrites – follows the poppers decision; not migrated pending legal review.';
const SPRAY = 'Delay / numbing spray (local anaesthetic type) – may be a medicinal product; not migrated pending legal review.';

const tier = (t: Tier, reason: string, slugs: string[]): ExcludedProduct[] => slugs.map((slug) => ({ slug, tier: t, reason }));

export const excludedProducts: ExcludedProduct[] = [
  ...tier('R', RX, [
    'cenforce-200-pack-of-10',
    'cenforce-200-1-pc-tablet',
    'vidalista-60-pack-of-10',
    'vidalista-60-1pc-tablet',
    'super-kamagra-jelly',
    'kamagra-100mg-pack-of-4',
    'kamagra-jelly-100mg-5mg-sachet',
    'kamagra-jelly-one-week-pack',
    'viagra-200-mg-tablet',
    'lovegra-100-for-woman',
    'cobra-120',
    'cobra-120-pack-of-5',
    'sildalist-120-pack-of-6',
    'sildalist-120-1-pc-tablet',
  ]),
  ...tier('U', NITRITE, [
    'iron-fist-starlight-small',
    'super-rush-blacklabel',
    'fist-2',
    'rush-brut-premium',
    'iron-first',
    'mini-iron-fist',
    'everest-brutal',
    'deja-vu',
    'everest-hard-fist',
    'xtra-hard-no-limit-30ml',
    'gold-rush',
    'amyl-vintage-extra-strong',
    'super-rush-1',
    'hypo-power',
    'banana-amyl',
    'climax-by-evrest',
    'everest-hard-fist-lítil',
    'liquid-amyl',
    'liquid-colors-titanium',
    'amsterdam-new-formula',
    'amyl-poppers-1',
    'no-2-amyl-30ml',
    'iron-fist-starlight',
    'amyl-pocket',
    'amsterdam-xxx',
    'iron-fist-black-label',
    'the-unbreakable-ultra-strong-amyl',
    'amyl-titanium-lítil',
    'daddy',
    'amyl-double-black',
    'super-rush-xl-1',
    'rush-radikal',
    'amsterdam-black-label',
    'fuck-fist-10ml-hetta',
    'no-2-butanol-30ml',
    'super-rush-xl-black-label',
    'super-rush',
    'mini-iron-fist-ultra-strong',
    'iron-fist-ultra-strong',
    'amyl-titanium',
    'rush-zero',
    'everest-ultra-strong-xl',
    'canna-juice-1',
    'iron-fist',
    'juic-d-platinum',
    'rush-imperial-gold',
    'pig-black',
    'amsterdam-ultra-strong',
  ]),
  ...tier('U', SPRAY, ['stay-hard-delay-spray', 'deep-throat-spray-50ml']),
  ...tier('U', ACCESSORY, [
    'no-flip-holder-24ml-square-bottles',
    'no-flip-holder-15ml-round-bottle',
    'poppers-sniffer-cap-small',
    'poppers-sniffer-cap-large',
    'poppers-mask',
    'poppers-mask-inhaler',
    'poppers-power-sniffer',
    'box-for-poppers-bottles-to-travel',
  ]),
];

/** Source inconsistencies to report, not to fix. */
export const sourceInconsistencies: { slug: string; note: string }[] = [
  {
    slug: 'cenforce-200-1-pc-tablet',
    note: 'Slug says "Cenforce 200" but the title is "Viagra 100/ 1 pc tablet".',
  },
  {
    slug: 'viagra-200-mg-tablet',
    note: 'Slug says "Viagra 200" but the title is "Cenforce 200 mg / tablet".',
  },
  {
    slug: 'rush-brut-premium',
    note: 'Title "RUSH TURBO PENTYL" but the description says "Rush Brut Premium 10ml".',
  },
  {
    slug: 'rush-imperial-gold',
    note: 'Title "RUSH TURBO AMYL" but the description says "Rush Imperial Gold".',
  },
  {
    slug: 'black-thrusting-dildo',
    note: 'Title says 28cm, description says "Rechargeable 22cm Dildo".',
  },
  {
    slug: 'drywell-thin-lubricated-condom',
    note: 'Listed under both "Sextoys" and "Lubes" on the old site.',
  },
  {
    slug: 'swiss-navy-waterbased-lubricant-1',
    note: 'Listed under both "Sextoys" and "Lubes" on the old site.',
  },
];

// ---------------------------------------------------------------------------
// Tier A – lawful, migrated as pending
// ---------------------------------------------------------------------------

export interface CandidateCategory {
  slug: string;
  oldPath: string;
  sourceTitle: string;
  title: { is: string; en: string };
  description: { is: string; en: string };
  order: number;
}

/** The lawful categories that exist on the old site ("For Her" was a Wix store collection without a menu page). */
export const candidateCategories: CandidateCategory[] = [
  {
    slug: 'kynlifstaeki',
    oldPath: '/services-8-1',
    sourceTitle: 'Sextoys',
    title: { is: 'Kynlífstæki', en: 'Sex Toys' },
    // The old category pages have no description text; these are neutral DRAFT descriptions for owner review.
    description: {
      is: 'Kynlífstæki fyrir fullorðna.',
      en: 'Sex toys for adults.',
    },
    order: 1,
  },
  {
    slug: 'sleipiefni',
    oldPath: '/services-8-3',
    sourceTitle: 'Lubes',
    title: { is: 'Sleipiefni', en: 'Lubes' },
    description: {
      is: 'Sleipiefni fyrir fullorðna.',
      en: 'Lubricants for adults.',
    },
    order: 2,
  },
  {
    slug: 'fyrir-hana',
    oldPath: '/shop',
    sourceTitle: 'For Her',
    title: { is: 'Fyrir hana', en: 'For Her' },
    description: {
      is: 'Vörur fyrir hana.',
      en: 'Products for her.',
    },
    order: 4,
  },
];

export interface CandidateProduct {
  /** Slug on the old site (may contain non-ASCII letters). */
  oldSlug: string;
  /** New ASCII slug. Kept identical to the old slug whenever it is already valid. */
  slug: string;
  /** Categories; `categorySource` says whether the old site listed it there or it was inferred from the product type. */
  categories: string[];
  categorySource: 'old-site' | 'inferred' | 'none';
  title: { is: string; en: string };
  short: { is: string; en: string };
  description: { is: string[]; en: string[] };
  /** Which side is the original wording; the other side is a draft translation. */
  sourceLanguage: 'en' | 'is';
}

const TOYS = 'kynlifstaeki';
const LUBES = 'sleipiefni';

export const candidateProducts: CandidateProduct[] = [
  {
    oldSlug: 'swiss-navy-chocolate-bliss-lube',
    slug: 'swiss-navy-chocolate-bliss-lube',
    categories: [LUBES],
    categorySource: 'old-site',
    title: {
      en: 'Swiss Navy Chocolate Bliss Lube',
      is: 'Swiss Navy Chocolate Bliss sleipiefni',
    },
    short: {
      en: 'Water based Lubricant 30ml',
      is: 'Vatnsleysanlegt sleipiefni, 30 ml',
    },
    description: {
      en: ['Swiss Navy Chocolate Bliss', 'Water based Lubricant 30ml'],
      is: ['Swiss Navy Chocolate Bliss', 'Vatnsleysanlegt sleipiefni, 30 ml'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'drywell-flexible-bending-vibrator',
    slug: 'drywell-flexible-bending-vibrator',
    categories: [TOYS],
    categorySource: 'old-site',
    title: {
      en: 'Drywell Flexible Bending Vibrator',
      is: 'Drywell sveigjanlegur titrari',
    },
    short: {
      en: 'Bending Vibrator by Drywell',
      is: 'Sveigjanlegur titrari frá Drywell',
    },
    description: {
      en: ['Bending Vibrator by Drywell', 'A vibrator, anal plug and And G-spot/P-spot into one vibrator.'],
      is: ['Sveigjanlegur titrari frá Drywell', 'Titrari, endaþarmstappi og G-/P-blettsörvari í einu tæki.'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'top-socks',
    slug: 'top-socks',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'TOP Socks', is: 'TOP sokkar' },
    short: {
      en: 'Recommended Size: 39-46 shoe size',
      is: 'Ráðlögð stærð: skóstærð 39–46',
    },
    description: {
      en: ['TOP Socks', 'Recommended Size: 39-46 shoe size', 'Very comfortable, breathable and high quality socks'],
      is: ['TOP sokkar', 'Ráðlögð stærð: skóstærð 39–46', 'Mjög þægilegir, andandi og vandaðir sokkar'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'fist-lube-powder-100g-10l-af-lube',
    slug: 'fist-lube-powder-100g-10l-af-lube',
    categories: [LUBES],
    categorySource: 'old-site',
    title: {
      en: 'FIST LUBE powder 100g = 10l af lube',
      is: 'FIST LUBE duft 100 g = 10 l af sleipiefni',
    },
    short: {
      en: 'FIST LUBE powder 100g = 10l af lube',
      is: 'FIST LUBE duft 100 g = 10 l af sleipiefni',
    },
    // No description on the old site – title only (OWNER_REVIEW: missing description).
    description: {
      en: ['FIST LUBE powder 100g = 10l af lube'],
      is: ['FIST LUBE duft 100 g = 10 l af sleipiefni'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'pjur-analyse-me',
    slug: 'pjur-analyse-me',
    categories: [LUBES],
    categorySource: 'old-site',
    title: { en: 'Pjur ANALyse me!', is: 'Pjur ANALyse me!' },
    short: {
      en: 'Silicone base Anal Glide 30ml',
      is: 'Sílikonsleipiefni fyrir endaþarm, 30 ml',
    },
    description: {
      en: ['Pjur ANALyse me!', 'Silicone base Anal Glide', '30ml'],
      is: ['Pjur ANALyse me!', 'Sílikonsleipiefni fyrir endaþarm', '30 ml'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'double-sided-dildo',
    slug: 'double-sided-dildo',
    categories: [TOYS],
    categorySource: 'inferred',
    title: { en: 'Double Sided Dildo', is: 'Tvíhliða dildó' },
    short: { en: 'Double Sided Dildo', is: 'Tvíhliða dildó' },
    description: { en: ['Double Sided Dildo'], is: ['Tvíhliða dildó'] },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'cockring-vibrator',
    slug: 'cockring-vibrator',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Cockring Vibrator', is: 'Titrandi typpahringur' },
    short: {
      en: 'It has an incredible 10 vibration modes.',
      is: 'Tíu titringsstillingar.',
    },
    description: {
      en: [
        'Cockring Vibrator',
        'It has an incredible 10 vibration modes, the cock ring delivers luxuriously pleasurable motions to you and your partner. Its smooth silicone ring enhances your erection, as the expertly-crafted clitoral stimulator works her external sweet spots. It is one of the most innovative toy designs for shared pleasure.',
        'With a perfect circular and super-stretchy silicone form, the ring slips easily down to the base of your erect shaft, whilst the clitoral stimulator is larger than most stimulators found on couples toys to provide precise, intense sensations.',
        "This sensual silicone cock ring is completely waterproof, and can be taken into the bath or shower for plenty of aquatic play. It's also body-safe, using medical grade silicone to ensure soft and smooth sensations. We recommend using this toy with good-quality water-based lube for maximum pleasure.",
      ],
      is: [
        'Titrandi typpahringur',
        'Hringurinn hefur tíu titringsstillingar og veitir þér og maka þínum ánægjulegar hreyfingar. Mjúkur sílikonhringurinn styður við stinningu og vandaður snípörvari örvar ytri næmissvæði. Ein frumlegasta hönnunin fyrir sameiginlega nautn.',
        'Hringurinn er fullkomlega hringlaga og mjög teygjanlegur, rennur auðveldlega niður að rót typpisins, og snípörvarinn er stærri en á flestum paratækjum til að veita nákvæma og sterka örvun.',
        'Sílikonhringurinn er alveg vatnsheldur og má nota í baði eða sturtu. Hann er öruggur fyrir líkamann, úr sílikoni í læknisfræðilegum gæðum fyrir mjúka og slétta tilfinningu. Við mælum með að nota hann með góðu vatnsleysanlegu sleipiefni.',
      ],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'private-sex-machine-with-dildo',
    slug: 'private-sex-machine-with-dildo',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Private Sex Machine with Dildo', is: 'Kynlífsvél með dildó' },
    short: {
      en: 'This sex machine can be used on all genders.',
      is: 'Kynlífsvél sem hentar öllum kynjum.',
    },
    description: {
      en: [
        'Private Sex Machine with Dildo',
        'This sex machine can be used on all genders. It can be a female masturbator or a male vibrator', // source sentence, kept as is
        'This private machine. It has thrusting up and down movement.',
        'Package Include: 1 x Sex Machine, 1 x Power Supply, 1 x Plug Adapter, 1 x Standard Dildo (Length 20cm, Diameter 4cm)',
      ],
      is: [
        'Kynlífsvél með dildó',
        'Kynlífsvélin hentar öllum kynjum. Hún getur verið sjálfsfróunartæki fyrir konur eða titrari fyrir karla.',
        'Vélin hreyfist upp og niður.',
        'Í pakkanum: 1 x kynlífsvél, 1 x straumbreytir, 1 x millistykki, 1 x hefðbundinn dildó (lengd 20 cm, þvermál 4 cm)',
      ],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'anal-metallic-beads',
    slug: 'anal-metallic-beads',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Anal Metallic Beads', is: 'Endaþarmskúlur úr málmi' },
    short: {
      en: '3 sets of Metallic Anal beads',
      is: '3 sett af endaþarmskúlum úr málmi',
    },
    description: {
      en: ['Anal Beads', '3 sets of Metallic Anal beads (3 pearls, 4 pearls and 5 pearls)'],
      is: ['Endaþarmskúlur', '3 sett af endaþarmskúlum úr málmi (3, 4 og 5 kúlur)'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'spit-water-based-lube',
    slug: 'spit-water-based-lube',
    categories: [LUBES],
    categorySource: 'old-site',
    title: {
      en: 'SPIT WATER BASED LUBE',
      is: 'SPIT vatnsleysanlegt sleipiefni',
    },
    short: {
      en: '100ml pocket size lube',
      is: '100 ml sleipiefni í vasastærð',
    },
    description: {
      en: ['Spit Water Based Lube', '100ml pocket size lube'],
      is: ['Spit vatnsleysanlegt sleipiefni', '100 ml sleipiefni í vasastærð'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'swiss-navy-4-in-1-playful-flavors-passion-fruit',
    slug: 'swiss-navy-4-in-1-playful-flavors-passion-fruit',
    categories: [LUBES],
    categorySource: 'inferred',
    title: {
      en: 'Swiss Navy 4 in 1 Playful Flavors Passion Fruit',
      is: 'Swiss Navy 4 in 1 Playful Flavors – ástaraldin',
    },
    short: {
      en: 'Water based Lube. Warming, kissable, lubricant and massage. 30ml',
      is: 'Vatnsleysanlegt sleipiefni. Hitar, má kyssa, sleipiefni og nuddolía. 30 ml',
    },
    description: {
      en: ['Swiss Navy 4 in 1 Playful Flavors Passion Fruit', 'Water based Lube', 'Warming, kissable, lubricant and massage', '30ml'],
      is: ['Swiss Navy 4 in 1 Playful Flavors – ástaraldin', 'Vatnsleysanlegt sleipiefni', 'Hitar, má kyssa, sleipiefni og nuddolía', '30 ml'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'cock-ring-vibrator-1',
    slug: 'cock-ring-vibrator-1',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Cock Ring Vibrator', is: 'Titrandi typpahringur' },
    short: { en: 'Cock Ring Vibrator', is: 'Titrandi typpahringur' },
    description: { en: ['Cock Ring Vibrator'], is: ['Titrandi typpahringur'] },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'strap-on-dildo-með-titring-og-strap-on',
    slug: 'strap-on-dildo-med-titring-og-strap-on',
    categories: [TOYS],
    categorySource: 'inferred',
    title: {
      is: 'strap on Dildo með titring og strap on og sogskál 23cm',
      en: 'Strap-on dildo with vibration, strap-on and suction cup 23cm',
    },
    short: {
      is: 'strap on Dildo með titring og strap on og sogskál 23cm',
      en: 'Strap-on dildo with vibration, strap-on and suction cup 23cm',
    },
    description: {
      is: ['strap on Dildo með titring og strap on og sogskál 23cm'],
      en: ['Strap-on dildo with vibration, strap-on and suction cup 23cm'],
    },
    sourceLanguage: 'is',
  },
  {
    oldSlug: 'bttm-socks',
    slug: 'bttm-socks',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'BTTM Socks', is: 'BTTM sokkar' },
    short: {
      en: 'Recommended size: 39 - 46 shoe size',
      is: 'Ráðlögð stærð: skóstærð 39–46',
    },
    description: {
      en: ['BTTM Socks', 'Recommended size: 39 - 46 shoe size', 'High Quality, comfortable and breatheable socks'],
      is: ['BTTM sokkar', 'Ráðlögð stærð: skóstærð 39–46', 'Vandaðir, þægilegir og andandi sokkar'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'svartur-og-stór-með-titra-29cm',
    slug: 'svartur-og-stor-med-titra-29cm',
    categories: [TOYS],
    categorySource: 'inferred',
    title: {
      is: 'Svartur og stór með titra 29cm og með sogskál',
      en: 'Black and large, with vibration, 29cm, with suction cup',
    },
    short: {
      is: 'Svartur og stór með titra 29cm og með sogskál',
      en: 'Black and large, with vibration, 29cm, with suction cup',
    },
    description: {
      is: ['Svartur og stór með titra 29cm og með sogskál'],
      en: ['Black and large, with vibration, 29cm, with suction cup'],
    },
    sourceLanguage: 'is',
  },
  {
    oldSlug: 'black-thrusting-dildo',
    slug: 'black-thrusting-dildo',
    categories: [TOYS],
    categorySource: 'old-site',
    title: {
      en: 'Black Thrusting Dildo with remote 28cm',
      is: 'Svartur dildó með stunguhreyfingu og fjarstýringu, 28 cm',
    },
    short: {
      en: 'Rechargeable 22cm Dildo with thrusting modes',
      is: 'Endurhlaðanlegur 22 cm dildó með stunguhreyfingum',
    },
    description: {
      en: ['Black Thrusting Dildo', 'Rechargeable 22cm Dildo with thrusting modes'],
      is: ['Svartur dildó með stunguhreyfingu', 'Endurhlaðanlegur 22 cm dildó með stunguhreyfingum'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'mr-rabbit',
    slug: 'mr-rabbit',
    categories: [TOYS, 'fyrir-hana'],
    categorySource: 'inferred',
    title: { en: 'Mr Rabbit', is: 'Mr Rabbit' },
    short: { en: 'Satisfyer Mr Rabbit', is: 'Satisfyer Mr Rabbit' },
    description: { en: ['Satisfyer Mr Rabbit'], is: ['Satisfyer Mr Rabbit'] },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'butt-plug',
    slug: 'butt-plug',
    categories: [TOYS],
    categorySource: 'inferred',
    title: { en: 'Butt Plug', is: 'Endaþarmstappi' },
    short: { en: 'Butt Plug 3 pcs', is: 'Endaþarmstappar, 3 stk.' },
    description: { en: ['Butt Plug 3 pcs'], is: ['Endaþarmstappar, 3 stk.'] },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'cock-ring-2-pcs',
    slug: 'cock-ring-2-pcs',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Cock ring', is: 'Typpahringur' },
    short: { en: 'Cock Ring (2 pcs)', is: 'Typpahringur (2 stk.)' },
    description: {
      en: ['Cock Ring (2 pcs)', '2 sizes per set (Large and Small)', 'Material: Liquid Silicone', 'Packaging: Sealed Plastic'],
      is: ['Typpahringur (2 stk.)', '2 stærðir í setti (stór og lítill)', 'Efni: fljótandi sílikon', 'Umbúðir: lokað plast'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'vers-socks',
    slug: 'vers-socks',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'VERS Socks', is: 'VERS sokkar' },
    short: {
      en: 'Recommended Size: 39-46 shoe size',
      is: 'Ráðlögð stærð: skóstærð 39–46',
    },
    description: {
      en: ['VERS Socks', 'Recommended Size: 39-46 shoe size', 'High quality, comfortable and breathable socks'],
      is: ['VERS sokkar', 'Ráðlögð stærð: skóstærð 39–46', 'Vandaðir, þægilegir og andandi sokkar'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'pjur-analyse-me-comfort-glide',
    slug: 'pjur-analyse-me-comfort-glide',
    categories: [LUBES],
    categorySource: 'old-site',
    title: {
      en: 'Pjur Analyse Me - Comfort Glide',
      is: 'Pjur Analyse Me – Comfort Glide',
    },
    short: {
      en: 'Moisturizing Comfort anal Glide water based lube 30ml',
      is: 'Rakagefandi vatnsleysanlegt sleipiefni fyrir endaþarm, 30 ml',
    },
    description: {
      en: ['Pjur Analyse Me', 'Moisturizing Comfort anal Glide water based lube', '30ml'],
      is: ['Pjur Analyse Me', 'Rakagefandi vatnsleysanlegt sleipiefni fyrir endaþarm', '30 ml'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'swiss-navy-waterbased-lubricant-1',
    slug: 'swiss-navy-waterbased-lubricant-1',
    categories: [LUBES, TOYS],
    categorySource: 'old-site',
    title: { en: 'Swiss Navy All Natural', is: 'Swiss Navy All Natural' },
    short: {
      en: 'Waterbased Lubricant 10ml',
      is: 'Vatnsleysanlegt sleipiefni, 10 ml',
    },
    description: {
      en: ['Swiss Navy All Natural', 'Waterbased Lubricant', '10ml'],
      is: ['Swiss Navy All Natural', 'Vatnsleysanlegt sleipiefni', '10 ml'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'satisfyer-prêt-à-porter',
    slug: 'satisfyer-pret-a-porter',
    categories: [TOYS, 'fyrir-hana'],
    categorySource: 'old-site',
    title: { en: 'Satisfyer Prêt-à-porter', is: 'Satisfyer Prêt-à-porter' },
    short: {
      en: 'Satisfyer Luxury Prêt-À-Porter Air-Pulse Clitoral Vibrator',
      is: 'Satisfyer Luxury Prêt-À-Porter snípörvari með loftbylgjum',
    },
    description: {
      en: [
        'Prêt-à-porter',
        'Satisfyer Luxury Prêt-À-Porter Air-Pulse Clitoral Vibrator - Non-Contact Clitoral Sucking Pressure-Wave Technology Plus Vibration, Waterproof, Rechargeable',
      ],
      is: [
        'Prêt-à-porter',
        'Satisfyer Luxury Prêt-À-Porter snípörvari með loftbylgjum – snertilaus sogörvun með þrýstibylgjutækni og titringi, vatnsheldur, endurhlaðanlegur',
      ],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'strawberry-lubricant-100ml',
    slug: 'strawberry-lubricant-100ml',
    categories: [LUBES],
    categorySource: 'old-site',
    title: {
      en: 'Strawberry Lubricant 100ml',
      is: 'Sleipiefni með jarðarberjabragði, 100 ml',
    },
    short: {
      en: 'Strawberry Lubricant 100ml',
      is: 'Sleipiefni með jarðarberjabragði, 100 ml',
    },
    description: {
      en: ['Strawberry Lubricant 100ml'],
      is: ['Sleipiefni með jarðarberjabragði, 100 ml'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'swiss-navy-4-in-1-playful-flavors-chocolate-sensation',
    slug: 'swiss-navy-4-in-1-playful-flavors-chocolate-sensation',
    categories: [LUBES],
    categorySource: 'old-site',
    title: {
      en: 'Swiss Navy 4 in 1 Playful Flavors Chocolate Sensation',
      is: 'Swiss Navy 4 in 1 Playful Flavors – Chocolate Sensation',
    },
    short: {
      en: 'Water Based Lube. Warming, kissable, lubricant and massage. 30ml',
      is: 'Vatnsleysanlegt sleipiefni. Hitar, má kyssa, sleipiefni og nuddolía. 30 ml',
    },
    description: {
      en: ['Swiss Navy 4 in 1 Playful Flavors', 'Chocolate Sensation', 'Water Based Lube', 'Warming, kissable, lubricant and massage', '30ml'],
      is: ['Swiss Navy 4 in 1 Playful Flavors', 'Chocolate Sensation', 'Vatnsleysanlegt sleipiefni', 'Hitar, má kyssa, sleipiefni og nuddolía', '30 ml'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'cock-ring-vibrator',
    slug: 'cock-ring-vibrator',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Cock Ring Vibrator', is: 'Titrandi typpahringur' },
    short: { en: 'Cock Ring Vibrator', is: 'Titrandi typpahringur' },
    description: { en: ['Cock Ring Vibrator'], is: ['Titrandi typpahringur'] },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'rotating-anal-vibrator',
    slug: 'rotating-anal-vibrator',
    categories: [TOYS],
    categorySource: 'inferred',
    title: { en: 'Anal Massager', is: 'Endaþarmsnuddtæki' },
    short: { en: 'Anal Massager', is: 'Endaþarmsnuddtæki' },
    description: { en: ['Anal Massager'], is: ['Endaþarmsnuddtæki'] },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'vibrating-cockring',
    slug: 'vibrating-cockring',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Vibrating Cockring', is: 'Titrandi typpahringur' },
    short: { en: 'Vibrating Cockring', is: 'Titrandi typpahringur' },
    description: { en: ['Vibrating Cockring'], is: ['Titrandi typpahringur'] },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'drywell-thin-lubricated-condom',
    slug: 'drywell-thin-lubricated-condom',
    categories: [TOYS, LUBES],
    categorySource: 'old-site',
    title: {
      en: 'Drywell Thin Lubricated Condom',
      is: 'Drywell þunnur smokkur með sleipiefni',
    },
    short: {
      en: 'Super ultra thin with 800 mg lube condom',
      is: 'Örþunnur smokkur með 800 mg af sleipiefni',
    },
    description: {
      en: ['Drywell Thin Lubricated Condom', 'Super ultra thin with 800 mg lube condom'],
      is: ['Drywell þunnur smokkur með sleipiefni', 'Örþunnur smokkur með 800 mg af sleipiefni'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: '4-in-1-vibrator',
    slug: '4-in-1-vibrator',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: '4 in 1 Vibrator', is: '4 í 1 titrari' },
    short: { en: '4 in 1 Vibrator', is: '4 í 1 titrari' },
    description: { en: ['4 in 1 Vibrator'], is: ['4 í 1 titrari'] },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'thrusting-dildo',
    slug: 'thrusting-dildo',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Thrusting Dildo', is: 'Dildó með stunguhreyfingu' },
    short: {
      en: 'Realistic Dildo with thrusting, vibration and heating',
      is: 'Raunsæ dildó með stunguhreyfingu, titringi og hita',
    },
    description: {
      en: ['Thrusting Dildo', 'Realistic Dildo with thrusting, vibration and heating'],
      is: ['Dildó með stunguhreyfingu', 'Raunsæ dildó með stunguhreyfingu, titringi og hita'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'pjur-backdoor-1',
    slug: 'pjur-backdoor-1',
    categories: [LUBES],
    categorySource: 'inferred',
    title: { en: 'Pjur Backdoor', is: 'Pjur Backdoor' },
    short: {
      en: 'Anal Lube, Water based 30ml',
      is: 'Sleipiefni fyrir endaþarm, vatnsleysanlegt, 30 ml',
    },
    description: {
      en: ['Pjur Backdoor', 'Anal Lube', 'Water based 30ml'],
      is: ['Pjur Backdoor', 'Sleipiefni fyrir endaþarm', 'Vatnsleysanlegt, 30 ml'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'exs-clear-lube-x-10-sachets',
    slug: 'exs-clear-lube-x-10-sachets',
    categories: [LUBES],
    categorySource: 'old-site',
    title: {
      en: 'EXS Clear Lube x 10 sachets',
      is: 'EXS Clear sleipiefni, 10 bréf',
    },
    short: {
      en: 'Water-based 10ml sachet. Includes 10x pcs',
      is: 'Vatnsleysanlegt, 10 ml bréf. 10 stk. í pakka',
    },
    description: {
      en: ['EXS Clear Lube', 'Water- based 10ml sachet', 'Includes 10x pcs'],
      is: ['EXS Clear sleipiefni', 'Vatnsleysanlegt, 10 ml bréf', '10 stk. í pakka'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'anal-plug',
    slug: 'anal-plug',
    categories: [TOYS],
    categorySource: 'inferred',
    title: { en: 'Anal Plug', is: 'Endaþarmstappi' },
    short: { en: 'Set of 3', is: '3 stk. í setti' },
    description: {
      en: ['Anal Plug', 'Set of 3'],
      is: ['Endaþarmstappi', '3 stk. í setti'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'metal-butt-plug',
    slug: 'metal-butt-plug',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Metal Butt Plug', is: 'Endaþarmstappi úr málmi' },
    short: { en: 'Metallic Anal Plug', is: 'Endaþarmstappi úr málmi' },
    description: {
      en: ['Metal Butt Plug', 'Metallic Anal Plug'],
      is: ['Endaþarmstappi úr málmi'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'double-dildo',
    slug: 'double-dildo',
    categories: [TOYS],
    categorySource: 'old-site',
    title: { en: 'Double Dildo', is: 'Tvöfaldur dildó' },
    short: { en: 'Double Dildo', is: 'Tvöfaldur dildó' },
    // No description on the old site – title only (OWNER_REVIEW: missing description).
    description: { en: ['Double Dildo'], is: ['Tvöfaldur dildó'] },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'exs-clear-lube',
    slug: 'exs-clear-lube',
    categories: [LUBES],
    categorySource: 'old-site',
    title: { en: 'EXS Clear Lube', is: 'EXS Clear sleipiefni' },
    short: {
      en: 'Sachets 10ml Water-based lube',
      is: 'Bréf, 10 ml vatnsleysanlegt sleipiefni',
    },
    description: {
      en: ['EXS Clear Lube', 'Sachets', '10ml Water- based lube'],
      is: ['EXS Clear sleipiefni', 'Bréf', '10 ml vatnsleysanlegt sleipiefni'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'fuck-fist-powder-lubricant-285gr-23l-af-lube',
    slug: 'fuck-fist-powder-lubricant-285gr-23l-af-lube',
    categories: [LUBES],
    categorySource: 'old-site',
    title: {
      en: 'FUCK & FIST powder lubricant 285gr = 23l af lube',
      is: 'FUCK & FIST sleipiefnisduft 285 g = 23 l af sleipiefni',
    },
    short: {
      en: 'FUCK & FIST powder lubricant 285gr = 23l af lube',
      is: 'FUCK & FIST sleipiefnisduft 285 g = 23 l af sleipiefni',
    },
    description: {
      en: ['FUCK & FIST powder lubricant 285gr = 23l af lube'],
      is: ['FUCK & FIST sleipiefnisduft 285 g = 23 l af sleipiefni'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'dildo',
    slug: 'dildo',
    categories: [TOYS],
    categorySource: 'inferred',
    title: { en: 'Dildo with Remote', is: 'Dildó með fjarstýringu' },
    short: {
      en: 'Realistic Dildo with Remote',
      is: 'Raunsæ dildó með fjarstýringu',
    },
    description: {
      en: ['Realistic Dildo with Remote', 'Reusable, realistic penis that elevates your pleasure and performance.'],
      is: ['Raunsæ dildó með fjarstýringu', 'Endurnýtanleg, raunsæ eftirlíking sem eykur nautn og frammistöðu.'],
    },
    sourceLanguage: 'en',
  },
  {
    oldSlug: 'prostate-stimulator',
    slug: 'prostate-stimulator',
    categories: [TOYS],
    categorySource: 'inferred',
    title: { en: 'Prostate Stimulator', is: 'Blöðruhálskirtilsörvari' },
    short: {
      en: 'Anal / Prostate Stimulator',
      is: 'Endaþarms- og blöðruhálskirtilsörvari',
    },
    description: {
      en: ['Anal / Prostate Stimulator'],
      is: ['Endaþarms- og blöðruhálskirtilsörvari'],
    },
    sourceLanguage: 'en',
  },
];
