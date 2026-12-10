import { BellIcon } from '@sanity/icons/Bell';
import { BlockElementIcon } from '@sanity/icons/BlockElement';
import { EnvelopeIcon } from '@sanity/icons/Envelope';
import { HelpCircleIcon } from '@sanity/icons/HelpCircle';
import { ImageIcon } from '@sanity/icons/Image';
import { ImagesIcon } from '@sanity/icons/Images';
import { InfoOutlineIcon } from '@sanity/icons/InfoOutline';
import { PackageIcon } from '@sanity/icons/Package';
import { SparklesIcon } from '@sanity/icons/Sparkles';
import { StarIcon } from '@sanity/icons/Star';
import { TagIcon } from '@sanity/icons/Tag';
import { TrolleyIcon } from '@sanity/icons/Trolley';
import { UsersIcon } from '@sanity/icons/Users';
import type { ComponentType } from 'react';
import { defineArrayMember, defineField, defineType } from 'sanity';
import {
  ANIMATION_INTENSITIES,
  HERO_BACKGROUNDS,
  HERO_VISUAL_PRESETS,
  PRODUCT_MOBILE_POSITIONS,
  PRODUCT_POSITIONS,
  PRODUCT_SCALES,
  SECTION_BACKGROUNDS,
  SECTION_VISUAL_PRESETS,
  normalizeHeroVisual,
  normalizeLighting,
  normalizeSectionVisual,
} from '../../../lib/content/presets';
import type { HomeSectionType } from '../../../lib/content/types';
import { SectionLayoutInput } from '../../components/inputs/SectionLayoutInput';
import { TileItem } from '../../components/inputs/TileItem';
import { TilesArrayInput } from '../../components/inputs/TilesArrayInput';
import {
  BENTO_TILE_SIZES,
  BODY_SECTION_TYPES,
  HERO_ART_OPTIONS,
  HERO_LAYER_SLOTS,
  HOME_SECTION_TYPES,
  IMAGE_SECTION_TYPES,
  LAYER_DEPTHS,
  LAYER_SIZES,
  LIGHTING_PRESETS,
  LIST_SECTION_TYPES,
  PRODUCT_SECTION_TYPES,
  MOTION_PRESETS,
  MOTION_SPEEDS,
  OVERLAY_OPTIONS,
  SECTION_LAYOUT_OPTIONS,
  SECTION_LAYOUTS,
  TEXT_PLACEMENT_OPTIONS,
  TILE_ASPECT_OPTIONS,
  TILE_MOTIONS,
} from '../constants';

/**
 * Homepage builder (V2). Every visual option is a CLOSED list of presets so
 * the owner can change the look without code – and the CMS can never inject
 * CSS, scripts or class names into the website.
 */

const list = (items: readonly { value: string; title: string }[]) =>
  items.map((i) => ({ value: i.value, title: i.title }));
const titleOf = (items: readonly { value: string; title: string }[], value: unknown) =>
  items.find((i) => i.value === value)?.title;

const parentType = (parent: unknown) => (parent as { type?: HomeSectionType } | undefined)?.type;

/** Image fields show for image-led types, and for any other type once "Mynd hlutans" is the background. */
const showsSectionImage = (parent: unknown) =>
  IMAGE_SECTION_TYPES.includes(parentType(parent) as HomeSectionType) ||
  ((parent as { backgroundTreatment?: string } | undefined)?.backgroundTreatment === 'photo' && parentType(parent) !== 'bento');

/* -------------------------------------------------------------------------- */
/* Hero                                                                        */
/* -------------------------------------------------------------------------- */

export const heroLayer = defineType({
  name: 'heroLayer',
  title: 'Fljótandi myndlag',
  type: 'object',
  icon: ImagesIcon,
  fields: [
    defineField({
      name: 'image',
      title: 'Mynd (valfrjálst)',
      description:
        'Samþykkt mynd sem svífur yfir bakgrunninum. Notaðu mynd með gegnsæjum bakgrunni (PNG/WebP) fyrir besta útkomu. Skildu eftir tómt til að nota teiknað myndefni hér að neðan.',
      type: 'accessibleImage',
    }),
    defineField({
      name: 'art',
      title: 'Teiknað myndefni',
      description: 'Notað þegar engin mynd er valin. Hlutlaust, teiknað myndefni í stálbláum tónum.',
      type: 'string',
      initialValue: 'orb',
      options: { list: list(HERO_ART_OPTIONS) },
      validation: (rule) =>
        rule.custom((value, context) =>
          !value && !(context.parent as { image?: unknown } | undefined)?.image
            ? 'Veldu mynd eða teiknað myndefni.'
            : true,
        ),
    }),
    defineField({
      name: 'slot',
      title: 'Staðsetning',
      description: 'Fyrirfram skilgreindar staðsetningar tryggja að lögin skyggi aldrei á fyrirsögnina.',
      type: 'string',
      initialValue: 'center-right',
      options: { list: list(HERO_LAYER_SLOTS) },
      validation: (rule) => rule.required().error('Veldu staðsetningu.'),
    }),
    defineField({
      name: 'depth',
      title: 'Dýpt',
      type: 'string',
      initialValue: 'mid',
      options: { list: list(LAYER_DEPTHS), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'size',
      title: 'Stærð',
      type: 'string',
      initialValue: 'md',
      options: { list: list(LAYER_SIZES), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'hideOnMobile',
      title: 'Fela í síma',
      description: 'Símar sýna að hámarki tvö lög svo forsíðan haldist hröð og skýr.',
      type: 'boolean',
      initialValue: false,
    }),
  ],
  preview: {
    select: { art: 'art', slot: 'slot', depth: 'depth', size: 'size', media: 'image', hideOnMobile: 'hideOnMobile' },
    prepare: ({ art, slot, depth, size, media, hideOnMobile }: Record<string, unknown>) => ({
      title: media ? 'Mynd' : (titleOf(HERO_ART_OPTIONS, art) ?? 'Myndlag'),
      subtitle: [titleOf(HERO_LAYER_SLOTS, slot), titleOf(LAYER_DEPTHS, depth), titleOf(LAYER_SIZES, size), hideOnMobile ? 'falið í síma' : null]
        .filter(Boolean)
        .join(' · '),
      media: (media as never) ?? SparklesIcon,
    }),
  },
});

export const heroScene = defineType({
  name: 'heroScene',
  title: 'Sena',
  type: 'object',
  icon: ImageIcon,
  fieldsets: [
    { name: 'images', title: 'Bakgrunnsmyndir', description: 'Myndin fyllir allan efsta hluta forsíðunnar. Textinn er alltaf settur yfir myndina – aldrei inn í hana.', options: { collapsible: true, collapsed: false } },
    { name: 'buttons', title: 'Hnappar', options: { collapsible: true, collapsed: false } },
    { name: 'look', title: 'Útlit', options: { collapsible: true, collapsed: false } },
  ],
  fields: [
    defineField({
      name: 'image',
      title: 'Forsíðumynd (tölva)',
      description:
        'Breið mynd, helst 2400 × 1350 px eða stærri. Dragðu mynd hingað, smelltu á „Upload“ eða veldu úr myndasafninu („Select“). Notaðu „Edit/Crop“ til að velja mikilvægasta svæðið (brennipunkt) og skera til. Án myndar er notaður dökkur stálblár ljósabakgrunnur.',
      type: 'accessibleImage',
      options: { hotspot: true },
      fieldset: 'images',
    }),
    defineField({
      name: 'mobileImage',
      title: 'Forsíðumynd fyrir síma (valfrjálst)',
      description: 'Há mynd (standandi), helst 1080 × 1920 px. Ef tómt er tölvumyndin skorin til um brennipunktinn.',
      type: 'accessibleImage',
      options: { hotspot: true },
      fieldset: 'images',
    }),
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', description: 'Stutt orð fyrir ofan fyrirsögnina, t.d. „Aroma Iceland“.', type: 'localeString' }),
    defineField({
      name: 'headline',
      title: 'Fyrirsögn',
      description: 'Aðalfyrirsögn senunnar. Hafðu hana stutta (3–8 orð).',
      type: 'localeString',
      validation: (rule) => rule.required().error('Fyrirsögn vantar.'),
    }),
    defineField({
      name: 'description',
      title: 'Lýsing',
      description: 'Ein til tvær setningar undir fyrirsögninni.',
      type: 'localeText',
      validation: (rule) => rule.required().error('Lýsingu vantar.'),
    }),
    defineField({ name: 'primaryCta', title: 'Aðalhnappur (valfrjálst)', type: 'cta', fieldset: 'buttons' }),
    defineField({ name: 'secondaryCta', title: 'Aukahnappur (valfrjálst)', type: 'cta', fieldset: 'buttons' }),
    defineField({
      name: 'layers',
      title: 'Fljótandi myndlög',
      description: 'Allt að 5 lög sem svífa í mismunandi dýpt. Dragðu til að breyta röð.',
      type: 'array',
      of: [defineArrayMember({ type: 'heroLayer' })],
      validation: (rule) => rule.max(5).error('Að hámarki 5 lög – fleiri hægja á síðunni.'),
    }),
    defineField({
      name: 'lighting',
      title: 'Lýsing',
      description: 'Ljósastemning senunnar: Stál, Miðnætti, Grafít eða Kóbalt.',
      type: 'string',
      fieldset: 'look',
      initialValue: 'steel',
      options: { list: list(LIGHTING_PRESETS), layout: 'radio' },
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: 'headline.is', subtitle: 'eyebrow.is', media: 'image', lighting: 'lighting', layers: 'layers' },
    prepare: ({ title, subtitle, media, lighting, layers }: Record<string, unknown>) => ({
      title: (title as string) ?? '(fyrirsögn vantar)',
      subtitle: [subtitle, titleOf(LIGHTING_PRESETS, normalizeLighting(lighting)), `${(layers as unknown[] | undefined)?.length ?? 0} lög`]
        .filter(Boolean)
        .join(' · '),
      media: (media as never) ?? ImageIcon,
    }),
  },
});

export const heroMotion = defineType({
  name: 'heroMotion',
  title: 'Hreyfing',
  type: 'object',
  fields: [
    defineField({
      name: 'enabled',
      title: 'Hreyfing virk',
      description:
        'Slökktu á til að sýna fyrstu senuna kyrra. Gestir sem hafa beðið um minni hreyfingu í tækinu sínu fá alltaf kyrra útgáfu.',
      type: 'boolean',
      initialValue: true,
    }),
    defineField({
      name: 'preset',
      title: 'Hreyfistíll',
      type: 'string',
      initialValue: 'float',
      options: { list: list(MOTION_PRESETS), layout: 'radio' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'speed',
      title: 'Hraði',
      type: 'string',
      initialValue: 'normal',
      options: { list: list(MOTION_SPEEDS), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'sceneDuration',
      title: 'Sekúndur á hverri senu',
      description: 'Á aðeins við þegar senur eru tvær eða fleiri (5–20 sekúndur).',
      type: 'number',
      initialValue: 9,
      validation: (rule) => rule.required().integer().min(5).max(20).error('Veldu heila tölu á bilinu 5–20.'),
    }),
    defineField({
      name: 'autoRotate',
      title: 'Skipta sjálfkrafa um senu',
      description: 'Slökktu á til að senur skiptist aðeins þegar gestur velur þær. Hæg hreyfing myndanna heldur áfram.',
      type: 'boolean',
      initialValue: true,
    }),
    defineField({
      name: 'transitionSeconds',
      title: 'Lengd skiptingar (sekúndur)',
      description: 'Hversu lengi ein sena dofnar yfir í þá næstu (0,6–4 sekúndur).',
      type: 'number',
      initialValue: 2.2,
      validation: (rule) => rule.min(0.6).max(4).error('Veldu tölu á bilinu 0,6–4.'),
    }),
  ],
});

export const heroVideo = defineType({
  name: 'heroVideo',
  title: 'Bakgrunnsmyndband',
  type: 'object',
  options: { collapsible: true, collapsed: true },
  fields: [
    defineField({
      name: 'file',
      title: 'Myndbandsskrá (MP4 eða WebM)',
      description:
        'Stutt, hljóðlaust myndband (helst undir 8 MB). Spilast aldrei hjá gestum sem hafa beðið um minni hreyfingu – þá sést forsíðumyndin.',
      type: 'file',
      options: { accept: 'video/mp4,video/webm' },
    }),
    defineField({
      name: 'poster',
      title: 'Forsíðumynd myndbands',
      description: 'Sést á meðan myndbandið hleðst og þegar það spilast ekki.',
      type: 'accessibleImage',
      validation: (rule) =>
        rule.custom((value, context) =>
          (context.parent as { file?: unknown } | undefined)?.file && !value ? 'Veldu forsíðumynd fyrir myndbandið.' : true,
        ),
    }),
  ],
});

/**
 * Look of the hero or a home section: composition preset, how much ambient
 * motion runs and what light sits behind it. Closed lists shared with the
 * website (src/lib/content/presets.ts); `initialValue` is the look the page had
 * before these fields existed, and missing values on stored documents fall
 * back to the same defaults, so nothing changes until the owner picks.
 */
const lookFields = (kind: 'hero' | 'section', fieldset: string) => [
  defineField({
    name: 'visualPreset',
    title: 'Útlitssnið',
    description:
      kind === 'hero'
        ? 'Hvernig forsíðumyndin er sett upp. „Myndastokkur“ sýnir myndina í fljótandi ramma á tölvum; „Umlykjandi“ lætur hana fylla skjáinn.'
        : 'Uppsetning hlutans. „Einkenni“ er sjálfgefið útlit hverrar tegundar; hin sniðin breyta lýsingu, stærð fyrirsagnar og loftinu í kring.',
    type: 'string',
    fieldset,
    initialValue: kind === 'hero' ? 'deck' : 'signature',
    options: { list: list(kind === 'hero' ? HERO_VISUAL_PRESETS : SECTION_VISUAL_PRESETS), layout: 'radio' },
  }),
  defineField({
    name: 'animationIntensity',
    title: 'Hreyfing',
    description:
      'Hversu mikil hæg hreyfing (ljós, parallax, innkoma) er í gangi. Gestir sem hafa beðið um minni hreyfingu í tækinu sínu fá alltaf kyrra útgáfu.',
    type: 'string',
    fieldset,
    initialValue: 'standard',
    options: { list: list(ANIMATION_INTENSITIES), layout: 'radio', direction: 'horizontal' },
  }),
  defineField({
    name: 'backgroundTreatment',
    title: 'Bakgrunnur',
    description:
      kind === 'hero'
        ? 'Ljósið sem lagt er yfir myndina. Textinn er alltaf læsilegur, hvað sem valið er.'
        : '„Mynd hlutans“ notar myndina hér að neðan, dempaða á bak við textann (ef engin mynd er valin er sjálfvirki bakgrunnurinn notaður).',
    type: 'string',
    fieldset,
    initialValue: 'auto',
    options: { list: list(kind === 'hero' ? HERO_BACKGROUNDS : SECTION_BACKGROUNDS), layout: 'radio' },
  }),
];

/** "Snið · hreyfing · bakgrunnur" for Studio list previews (only what differs from the default). */
function lookSummary(kind: 'hero' | 'section', raw: Record<string, unknown>): string | null {
  const v = kind === 'hero' ? normalizeHeroVisual(raw) : normalizeSectionVisual(raw);
  const parts = [
    v.preset !== (kind === 'hero' ? 'deck' : 'signature')
      ? titleOf(kind === 'hero' ? HERO_VISUAL_PRESETS : SECTION_VISUAL_PRESETS, v.preset)?.split(' – ')[0]
      : null,
    v.intensity !== 'standard' ? `Hreyfing: ${titleOf(ANIMATION_INTENSITIES, v.intensity)?.toLowerCase()}` : null,
    v.background !== 'auto' ? titleOf(kind === 'hero' ? HERO_BACKGROUNDS : SECTION_BACKGROUNDS, v.background)?.split(' – ')[0] : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

export const hero = defineType({
  name: 'hero',
  title: 'Aðalmynd (Hero)',
  type: 'object',
  fieldsets: [
    {
      name: 'look',
      title: 'Útlit og hreyfing',
      description: 'Forskoðaðu breytingar í „Presentation“: þar er hægt að skipta á milli tölvu- og símasýnar.',
      options: { collapsible: true, collapsed: false },
    },
  ],
  fields: [
    defineField({
      name: 'scenes',
      title: 'Senur',
      description:
        'Ein til fjórar senur sem skiptast mjúklega. Fyrsta senan er sýnd fyrst og er kyrra útgáfan. Dragðu til að breyta röð.',
      type: 'array',
      of: [defineArrayMember({ type: 'heroScene' })],
      validation: (rule) => rule.required().min(1).max(4).error('Ein til fjórar senur.'),
    }),
    defineField({ name: 'motion', title: 'Hreyfing', type: 'heroMotion' }),
    defineField({ name: 'video', title: 'Bakgrunnsmyndband (valfrjálst)', type: 'heroVideo' }),
    ...lookFields('hero', 'look'),
  ],
  preview: {
    select: {
      title: 'scenes.0.headline.is',
      media: 'scenes.0.image',
      mobile: 'scenes.0.mobileImage.asset',
      visualPreset: 'visualPreset',
      animationIntensity: 'animationIntensity',
      backgroundTreatment: 'backgroundTreatment',
    },
    prepare: ({ title, media, mobile, ...look }: Record<string, unknown>) => ({
      title: (title as string) ?? 'Aðalmynd',
      subtitle: [media ? (mobile ? 'Tölvu- og símamynd' : 'Tölvumynd (sími skorinn til)') : 'Engin mynd', lookSummary('hero', look)]
        .filter(Boolean)
        .join(' · '),
      media: (media as never) ?? ImageIcon,
    }),
  },
});

/* -------------------------------------------------------------------------- */
/* Bento tiles                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * One homepage tile ("forsíðuflís"). Text is always real text on the website,
 * placed OVER the image – never baked into it. `visible: false` hides the tile
 * without deleting it (the website filters hidden tiles out).
 */
export const bentoTile = defineType({
  name: 'bentoTile',
  title: 'Forsíðuflís',
  type: 'object',
  icon: BlockElementIcon,
  components: { item: TileItem },
  fieldsets: [
    {
      name: 'images',
      title: 'Myndir',
      description:
        'Dragðu mynd inn á reitinn, smelltu á „Upload“ eða veldu mynd sem er þegar í myndasafninu („Select“). Með „Edit/Crop“ velurðu brennipunkt og skerð til.',
      options: { collapsible: true, collapsed: false },
    },
    {
      name: 'product',
      title: 'Vara á flísinni (valfrjálst)',
      description: 'Raunveruleg vörumynd úr vörulistanum sem sérstakt lag ofan á bakgrunninum, á dökkum steinstalli með speglun.',
      options: { collapsible: true, collapsed: true },
    },
    { name: 'look', title: 'Útlit', options: { collapsible: true, collapsed: false } },
  ],
  fields: [
    defineField({
      name: 'visible',
      title: 'Sýnileg á forsíðu',
      description: 'Slökktu á til að fela flísina án þess að eyða henni.',
      type: 'boolean',
      initialValue: true,
    }),
    defineField({
      name: 'image',
      title: 'Mynd',
      description: 'Myndin sem fyllir flísina. Án myndar er notað teiknað myndefni.',
      type: 'accessibleImage',
      options: { hotspot: true },
      fieldset: 'images',
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as { visible?: boolean } | undefined;
          return !value && parent?.visible !== false ? 'Flísin hefur enga mynd – teiknað myndefni er notað í staðinn.' : true;
        }).warning(),
    }),
    defineField({
      name: 'mobileImage',
      title: 'Mynd fyrir síma (valfrjálst)',
      description: 'Standandi útgáfa fyrir síma. Ef tómt er aðalmyndin skorin til um brennipunktinn.',
      type: 'accessibleImage',
      options: { hotspot: true },
      fieldset: 'images',
    }),
    defineField({
      name: 'foreground',
      title: 'Forgrunnsmynd (valfrjálst)',
      description: 'Hlutur sem svífur yfir myndinni, t.d. flaska. Notaðu PNG eða WebP með gegnsæjum bakgrunni.',
      type: 'accessibleImage',
      fieldset: 'images',
    }),
    defineField({
      name: 'productShot',
      title: 'Vara',
      type: 'object',
      fieldset: 'product',
      fields: [
        defineField({
          name: 'product',
          title: 'Vara',
          description: 'Fyrsta vörumyndin er notuð. Varan birtist aðeins meðan hún er samþykkt og hvorki falin né í geymslu.',
          type: 'reference',
          to: [{ type: 'product' }],
          options: { disableNew: true },
        }),
        defineField({
          name: 'cutout',
          title: 'Útklippt mynd af sömu vöru (valfrjálst)',
          description: 'PNG eða WebP með gegnsæjum bakgrunni. Ef tómt er vörumyndin sýnd sem upplýst mynd á stalli.',
          type: 'accessibleImage',
        }),
        defineField({
          name: 'position',
          title: 'Staðsetning',
          type: 'string',
          initialValue: 'right',
          options: { list: list(PRODUCT_POSITIONS), layout: 'radio', direction: 'horizontal' },
        }),
        defineField({
          name: 'mobilePosition',
          title: 'Staðsetning í síma',
          type: 'string',
          initialValue: 'right',
          options: { list: list(PRODUCT_MOBILE_POSITIONS), layout: 'radio', direction: 'horizontal' },
        }),
        defineField({
          name: 'scale',
          title: 'Stærð',
          type: 'string',
          initialValue: 'md',
          options: { list: list(PRODUCT_SCALES), layout: 'radio', direction: 'horizontal' },
        }),
      ],
    }),
    defineField({
      name: 'art',
      title: 'Teiknað myndefni (ef engin mynd)',
      type: 'string',
      initialValue: 'orb',
      fieldset: 'images',
      options: { list: list(HERO_ART_OPTIONS) },
    }),
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', description: 'Stutt orð fyrir ofan titilinn, t.d. „Flokkur“.', type: 'localeString' }),
    defineField({
      name: 'title',
      title: 'Titill',
      description: 'Stutt og skýrt, 1–4 orð.',
      type: 'localeString',
      validation: (rule) => rule.required().error('Titil vantar.'),
    }),
    defineField({ name: 'description', title: 'Texti (valfrjálst)', description: 'Ein stutt setning.', type: 'localeText' }),
    defineField({ name: 'link', title: 'Tengill (valfrjálst)', description: 'Síða, vara eða flokkur sem flísin opnar.', type: 'link' }),
    defineField({
      name: 'size',
      title: 'Stærð flísar',
      type: 'string',
      initialValue: 'square',
      fieldset: 'look',
      options: { list: list(BENTO_TILE_SIZES), layout: 'radio' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'aspect',
      title: 'Lögun',
      description: 'Venjulega „Sjálfvirkt“. Veldu aðra lögun aðeins ef myndin nýtur sín betur þannig.',
      type: 'string',
      initialValue: 'auto',
      fieldset: 'look',
      options: { list: list(TILE_ASPECT_OPTIONS), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'textPlacement',
      title: 'Staðsetning texta',
      description: 'Settu textann þar sem myndin er róleg.',
      type: 'string',
      initialValue: 'bottom-left',
      fieldset: 'look',
      options: { list: list(TEXT_PLACEMENT_OPTIONS), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'overlay',
      title: 'Skygging yfir mynd',
      description: 'Dekkir myndina svo textinn sé alltaf læsilegur. Veldu „Sterk“ fyrir ljósar eða mjög litríkar myndir.',
      type: 'string',
      initialValue: 'medium',
      fieldset: 'look',
      options: { list: list(OVERLAY_OPTIONS), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'lighting',
      title: 'Lýsing',
      type: 'string',
      initialValue: 'steel',
      fieldset: 'look',
      options: { list: list(LIGHTING_PRESETS), layout: 'radio' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'motion',
      title: 'Hreyfing',
      type: 'string',
      initialValue: 'zoom',
      fieldset: 'look',
      options: { list: list(TILE_MOTIONS), layout: 'radio', direction: 'horizontal' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'animationIntensity',
      title: 'Styrkur hreyfingar',
      description: 'Hve mikið myndin og varan hreyfast. Gestir sem hafa slökkt á hreyfingu sjá alltaf kyrra mynd.',
      type: 'string',
      initialValue: 'standard',
      fieldset: 'look',
      options: { list: list(ANIMATION_INTENSITIES), layout: 'radio', direction: 'horizontal' },
    }),
  ],
  preview: {
    select: { title: 'title.is', eyebrow: 'eyebrow.is', size: 'size', media: 'image', art: 'art', visible: 'visible', mobile: 'mobileImage.asset' },
    prepare: ({ title, eyebrow, size, media, art, visible, mobile }: Record<string, unknown>) => ({
      title: (title as string) ?? '(titil vantar)',
      subtitle: [
        visible === false ? 'Falin' : null,
        titleOf(BENTO_TILE_SIZES, size),
        media ? (mobile ? 'Mynd + símamynd' : 'Mynd') : `Engin mynd (${titleOf(HERO_ART_OPTIONS, art) ?? 'teikning'})`,
        eyebrow as string | undefined,
      ]
        .filter(Boolean)
        .join(' · '),
      media: (media as never) ?? BlockElementIcon,
    }),
  },
});

/* -------------------------------------------------------------------------- */
/* Homepage sections                                                           */
/* -------------------------------------------------------------------------- */

const SECTION_ICONS: Record<HomeSectionType, ComponentType> = {
  bento: BlockElementIcon,
  featuredCategories: TagIcon,
  featuredProducts: StarIcon,
  newArrivals: PackageIcon,
  offers: TagIcon,
  announcements: BellIcon,
  customerService: UsersIcon,
  delivery: TrolleyIcon,
  about: InfoOutlineIcon,
  faq: HelpCircleIcon,
  contact: EnvelopeIcon,
  imageBand: ImageIcon,
};

/**
 * One homepage section. The ORDER of the `sections` array is the order on the
 * homepage; `visible: false` hides a section without deleting it.
 */
export const homeSection = defineType({
  name: 'homeSection',
  title: 'Hluti á forsíðu',
  type: 'object',
  fieldsets: [{ name: 'look', title: 'Útlit', options: { collapsible: true, collapsed: false } }],
  fields: [
    defineField({
      name: 'type',
      title: 'Tegund hluta',
      type: 'string',
      options: { list: list(HOME_SECTION_TYPES) },
      validation: (rule) => rule.required().error('Veldu tegund hluta.'),
    }),
    defineField({
      name: 'visible',
      title: 'Sýnilegt á forsíðu',
      description: 'Slökktu á til að fela hlutann án þess að eyða honum.',
      type: 'boolean',
      initialValue: true,
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'eyebrow', title: 'Smáfyrirsögn (valfrjálst)', type: 'localeString' }),
    defineField({ name: 'title', title: 'Fyrirsögn', type: 'localeString', validation: (rule) => rule.required().error('Fyrirsögn vantar.') }),
    defineField({ name: 'intro', title: 'Inngangur (valfrjálst)', type: 'localeText' }),
    defineField({
      name: 'body',
      title: 'Meginmál (valfrjálst)',
      description: 'Aðskildu efnisgreinar með auðri línu.',
      type: 'localeText',
      hidden: ({ parent }) => !BODY_SECTION_TYPES.includes(parentType(parent) as HomeSectionType),
    }),
    defineField({ name: 'cta', title: 'Hnappur (valfrjálst)', type: 'cta' }),
    defineField({
      name: 'limit',
      title: 'Hámarksfjöldi atriða',
      description: 'Hve margar vörur, flokkar eða spurningar birtast (1–24).',
      type: 'number',
      hidden: ({ parent }) => !LIST_SECTION_TYPES.includes(parentType(parent) as HomeSectionType),
      validation: (rule) => rule.integer().min(1).max(24).error('Veldu heila tölu á bilinu 1–24.'),
    }),
    defineField({
      name: 'products',
      title: 'Valdar vörur (valfrjálst)',
      description:
        'Veldu vörurnar sem birtast og dragðu til að breyta röð. Aðeins vörur sem eru birtar á vefnum (samþykktar, hvorki faldar né í geymslu) sjást; í „Tilboð“ aðeins vörur á virku tilboði. Ef tómt er valið sjálfvirkt: vinsælar, nýjar eða á tilboði.',
      type: 'array',
      of: [defineArrayMember({ type: 'reference', to: [{ type: 'product' }], options: { disableNew: true, filter: 'archived != true && hidden != true' } })],
      hidden: ({ parent }) => !PRODUCT_SECTION_TYPES.includes(parentType(parent) as HomeSectionType),
      validation: (rule) => rule.unique().max(24).error('Hver vara einu sinni, mest 24.'),
    }),
    defineField({
      name: 'tiles',
      title: 'Forsíðuflísar',
      description:
        'Tvær til átta flísar. Dragðu flís (⋮⋮) til að breyta röð, smelltu á hana til að skipta um mynd eða texta og notaðu augað til að fela eða sýna hana.',
      type: 'array',
      of: [defineArrayMember({ type: 'bentoTile' })],
      components: { input: TilesArrayInput },
      hidden: ({ parent }) => parentType(parent) !== 'bento',
      validation: (rule) => [
        rule.custom((value: unknown[] | undefined, context) => {
          if (parentType(context.parent) !== 'bento') return true;
          const n = value?.length ?? 0;
          return n >= 2 && n <= 8 ? true : 'Forsíðuflísar þurfa að vera tvær til átta.';
        }),
        rule
          .custom((value: { visible?: boolean }[] | undefined, context) => {
            if (parentType(context.parent) !== 'bento' || !value?.length) return true;
            const shown = value.filter((t) => t?.visible !== false).length;
            return shown >= 2 ? true : 'Færri en tvær flísar eru sýnilegar – hlutinn lítur best út með tveimur eða fleiri.';
          })
          .warning(),
      ],
    }),
    defineField({
      name: 'layout',
      title: 'Uppsetning',
      description: 'Aðeins uppsetningar sem henta þessari tegund hluta eru í boði.',
      type: 'string',
      fieldset: 'look',
      options: { list: list(SECTION_LAYOUT_OPTIONS), layout: 'radio' },
      components: { input: SectionLayoutInput },
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => {
          const type = parentType(context.parent);
          if (!value || !type) return true;
          return SECTION_LAYOUTS[type]?.includes(value as never) ? true : 'Þessi uppsetning hentar ekki þessari tegund hluta.';
        }),
    }),
    defineField({
      name: 'lighting',
      title: 'Lýsing',
      type: 'string',
      fieldset: 'look',
      options: { list: list(LIGHTING_PRESETS) },
    }),
    ...lookFields('section', 'look'),
    defineField({
      name: 'image',
      title: 'Mynd hlutans (valfrjálst)',
      description: 'Breið mynd, helst 2400 px á breidd. Notaðu „Edit/Crop“ til að velja brennipunkt.',
      type: 'accessibleImage',
      options: { hotspot: true },
      fieldset: 'look',
      hidden: ({ parent }) => !showsSectionImage(parent),
    }),
    defineField({
      name: 'mobileImage',
      title: 'Mynd fyrir síma (valfrjálst)',
      description: 'Skammsniðin (portrett) útgáfa fyrir síma. Ef engin er valin er aðalmyndin skorin eftir áherslupunkti hennar.',
      type: 'accessibleImage',
      options: { hotspot: true },
      fieldset: 'look',
      hidden: ({ parent }) => !showsSectionImage(parent),
    }),
    defineField({
      name: 'art',
      title: 'Teiknað myndefni',
      description: 'Notað þegar engin mynd er valin.',
      type: 'string',
      fieldset: 'look',
      options: { list: list(HERO_ART_OPTIONS) },
      hidden: ({ parent }) => !IMAGE_SECTION_TYPES.includes(parentType(parent) as HomeSectionType),
    }),
  ],
  preview: {
    select: {
      title: 'title.is',
      type: 'type',
      visible: 'visible',
      layout: 'layout',
      media: 'image',
      visualPreset: 'visualPreset',
      animationIntensity: 'animationIntensity',
      backgroundTreatment: 'backgroundTreatment',
    },
    prepare: ({ title, type, visible, layout, media, ...look }: Record<string, unknown>) => {
      const t = type as HomeSectionType | undefined;
      return {
        title: `${visible === false ? 'FALIÐ · ' : ''}${(title as string) ?? '(fyrirsögn vantar)'}`,
        subtitle: [
          t ? (titleOf(HOME_SECTION_TYPES, t) ?? t) : 'Tegund vantar',
          layout ? titleOf(SECTION_LAYOUT_OPTIONS, layout) : null,
          lookSummary('section', look),
        ]
          .filter(Boolean)
          .join(' · '),
        media: (media as never) ?? (t ? SECTION_ICONS[t] : BlockElementIcon),
      };
    },
  },
});

export const homeTypes = [heroLayer, heroScene, heroMotion, heroVideo, hero, bentoTile, homeSection];
