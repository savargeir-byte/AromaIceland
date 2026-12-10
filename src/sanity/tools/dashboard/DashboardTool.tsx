import { AddIcon } from '@sanity/icons/Add';
import { ArrowRightIcon } from '@sanity/icons/ArrowRight';
import { BasketIcon } from '@sanity/icons/Basket';
import { BlockElementIcon } from '@sanity/icons/BlockElement';
import { CheckmarkCircleIcon } from '@sanity/icons/CheckmarkCircle';
import { CogIcon } from '@sanity/icons/Cog';
import { DashboardIcon } from '@sanity/icons/Dashboard';
import { DocumentsIcon } from '@sanity/icons/Documents';
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { HomeIcon } from '@sanity/icons/Home';
import { ImageIcon } from '@sanity/icons/Image';
import { ImagesIcon } from '@sanity/icons/Images';
import { LaunchIcon } from '@sanity/icons/Launch';
import { PackageIcon } from '@sanity/icons/Package';
import { TagIcon } from '@sanity/icons/Tag';
import { TranslateIcon } from '@sanity/icons/Translate';
import { Badge, Box, Button, Card, Flex, Grid, Heading, Stack, Text, type BadgeTone } from '@sanity/ui';
import { useMemo, type ComponentType } from 'react';
import { useCurrentUser } from 'sanity';
import { badgeText, useOpenOrderCount } from '../../admin/order-count';
import { openCmsOrders } from '../../lib/orders';
import { PUBLICATION_LABELS_EN, TYPE_LABELS_EN, useAdminLocale, useT } from '../../admin/i18n';
import { computeDashboard, formatDate, PUBLICATION_LABELS, TYPE_LABELS, type DashboardStats, type PublicationState } from '../../lib/content-health';
import { scenePath } from '../../lib/home-media';
import { STRUCTURE_IDS } from '../../structure';
import { MIDNIGHT_STEEL as C } from '../../theme';
import { EmptyState, ErrorNotice, Loading, Section, StatCard, ToolPage, useContentDocs, useLiveQuery, useStudioNav } from '../shared';

type T = ReturnType<typeof useT>;
type Chip = { text: string; tone?: BadgeTone };
type QuickAction = {
  id: string;
  label: string;
  hint: string;
  icon: ComponentType;
  onClick: () => void;
  featured?: boolean;
  chip?: Chip;
};

const ASSET_COUNT_QUERY = `{
  "total": count(*[_type == "sanity.imageAsset"]),
  "missingAlt": count(*[_type == "sanity.imageAsset" && (!defined(altText) || altText == "")])
}`;

/** Hover / focus styles for the quick-action buttons (Sanity UI has no hover prop for custom surfaces). */
const QUICK_ACTION_CSS = `
.aroma-qa{transition:border-color 120ms ease,transform 120ms ease,background-color 120ms ease}
.aroma-qa:hover{border-color:rgba(155,96,250,0.65)!important;transform:translateY(-1px)}
.aroma-qa:focus-visible{outline:2px solid ${C.accentSteel};outline-offset:2px}
@media (prefers-reduced-motion:reduce){.aroma-qa,.aroma-qa:hover{transition:none;transform:none}}
@media (max-width:599px){.aroma-qa-hint{display:none}}
`;

function useLabels() {
  const { locale } = useAdminLocale();
  return {
    publication: (s: PublicationState) => (locale === 'en' ? PUBLICATION_LABELS_EN[s] : PUBLICATION_LABELS[s]),
    type: (type: string) => (locale === 'en' ? TYPE_LABELS_EN[type] : TYPE_LABELS[type]) ?? type,
  };
}

function buildActions(
  stats: DashboardStats | null,
  assets: { total: number; missingAlt: number } | null,
  nav: ReturnType<typeof useStudioNav>,
  t: T,
  labels: ReturnType<typeof useLabels>,
): QuickAction[] {
  const s = stats;
  const sceneKey = s?.home.firstSceneKey;
  const stateChip = (state: PublicationState | null): Chip =>
    state === null
      ? { text: t('Ekki sett upp', 'Not set up'), tone: 'caution' }
      : {
          text: labels.publication(state),
          tone: state === 'published' ? 'positive' : 'caution',
        };
  return [
    {
      id: 'home',
      label: t('Breyta forsíðu', 'Edit homepage'),
      hint: t('Texti, hlutar og röð á forsíðunni', 'Text, sections and order on the homepage'),
      icon: HomeIcon,
      featured: true,
      onClick: () => nav.go('/efni/homePage'),
      chip: s ? stateChip(s.homePage) : undefined,
    },
    {
      id: 'hero',
      label: t('Skipta um forsíðumynd', 'Change hero image'),
      hint: t('Stóra myndin efst á forsíðunni', 'The large image at the top of the homepage'),
      icon: ImageIcon,
      featured: true,
      onClick: () => (sceneKey ? nav.edit('homePage', 'homePage', scenePath(sceneKey, 'image')) : nav.go('/efni/homePage')),
      chip: s
        ? s.home.scenes === 0
          ? { text: t('Engin sena', 'No scene'), tone: 'caution' }
          : s.home.scenesWithoutImage
            ? { text: t('Vantar mynd', 'Image missing'), tone: 'caution' }
            : {
                text: s.home.scenes === 1 ? t('1 sena', '1 scene') : t(`${s.home.scenes} senur`, `${s.home.scenes} scenes`),
                tone: 'positive',
              }
        : undefined,
    },
    {
      id: 'tiles',
      label: t('Breyta forsíðuflísum', 'Edit homepage tiles'),
      hint: t('Myndir, röð og sýnileiki flísa', 'Tile images, order and visibility'),
      icon: BlockElementIcon,
      featured: true,
      onClick: () => nav.go(`/efni/${STRUCTURE_IDS.homeImages}`),
      chip: s
        ? s.home.tiles === 0
          ? { text: t('Engar flísar', 'No tiles'), tone: 'caution' }
          : s.home.tilesWithoutImage
            ? {
                text: t(`${s.home.tilesWithoutImage} án myndar`, `${s.home.tilesWithoutImage} without image`),
                tone: 'caution',
              }
            : {
                text: t(`${s.home.tiles - s.home.hiddenTiles} sýnilegar`, `${s.home.tiles - s.home.hiddenTiles} visible`),
                tone: 'positive',
              }
        : undefined,
    },
    {
      id: 'products',
      label: t('Vörur', 'Products'),
      hint: t('Samþykktar vörur og vörur sem bíða', 'Approved products and products waiting'),
      icon: PackageIcon,
      onClick: () => nav.go('/vorur'),
      chip: s
        ? {
            text: t(`${s.productsLive} á vefnum`, `${s.productsLive} live`),
            tone: s.productsLive ? 'positive' : 'default',
          }
        : undefined,
    },
    {
      id: 'media',
      label: t('Myndasafn', 'Media'),
      hint: t('Hlaða upp myndum og skrá lýsingu', 'Upload images and add descriptions'),
      icon: ImagesIcon,
      onClick: () => nav.go('/myndasafn'),
      chip: assets
        ? assets.missingAlt
          ? {
              text: t(`${assets.missingAlt} án lýsingar`, `${assets.missingAlt} without alt text`),
              tone: 'caution',
            }
          : {
              text: t(`${assets.total} myndir`, `${assets.total} images`),
              tone: 'default',
            }
        : undefined,
    },
    {
      id: 'categories',
      label: t('Flokkar', 'Categories'),
      hint: t('Flokkatré, röð, sýnileiki og fjöldi vara', 'Category tree, order, visibility and product counts'),
      icon: TagIcon,
      onClick: () => nav.go('/flokkar'),
      chip: s ? { text: t(`${s.categories} flokkar`, `${s.categories} categories`) } : undefined,
    },
    {
      id: 'pages',
      label: t('Síður', 'Pages'),
      hint: t('Um okkur, afhending, spurningar …', 'About, delivery, questions …'),
      icon: DocumentsIcon,
      onClick: () => nav.go(`/efni/${STRUCTURE_IDS.pages}`),
      chip: s ? { text: t(`${s.pages} síður`, `${s.pages} pages`) } : undefined,
    },
    {
      id: 'translations',
      label: t('Þýðingar', 'Translations'),
      hint: t('Texti sem vantar á íslensku eða ensku', 'Text missing in Icelandic or English'),
      icon: TranslateIcon,
      onClick: () => nav.go('/thydingar'),
      chip: s
        ? s.missingTranslations
          ? {
              text: t(`${s.missingTranslations} skjöl`, `${s.missingTranslations} documents`),
              tone: 'caution',
            }
          : { text: t('Allt þýtt', 'All translated'), tone: 'positive' }
        : undefined,
    },
    {
      id: 'preview',
      label: t('Forskoða vefinn', 'Preview the site'),
      hint: t('Sjá drög áður en þau birtast', 'See drafts before they go live'),
      icon: EyeOpenIcon,
      onClick: () => nav.go('/forskodun'),
    },
    {
      id: 'settings',
      label: t('Stillingar', 'Settings'),
      hint: t('Heiti vefs, slagorð og lýsing', 'Site name, tagline and description'),
      icon: CogIcon,
      onClick: () => nav.go('/efni/siteSettings'),
      chip: s ? stateChip(s.siteSettings) : undefined,
    },
  ];
}

function QuickActionCard({ action }: { action: QuickAction }) {
  const featured = action.featured;
  return (
    <Card
      as="button"
      type="button"
      className="aroma-qa"
      onClick={action.onClick}
      padding={[3, 3, 4]}
      radius={4}
      shadow={featured ? 2 : 1}
      data-qa={action.id}
      style={{
        cursor: 'pointer',
        textAlign: 'left',
        width: '100%',
        height: '100%',
        minWidth: 0,
        border: `1px solid ${featured ? 'rgba(155,96,250,0.45)' : 'rgba(160,140,200,0.24)'}`,
        background: featured ? `linear-gradient(140deg, ${C.midnight} 0%, ${C.steel} 100%)` : C.card,
      }}
    >
      <Stack gap={3}>
        <Flex justify="space-between" align="flex-start" gap={2} wrap="wrap">
          <Flex
            align="center"
            justify="center"
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              flexShrink: 0,
              background: featured ? 'rgba(155,96,250,0.22)' : C.steel,
              border: '1px solid rgba(160,196,230,0.35)',
            }}
          >
            <Text size={3} style={{ color: '#d6e2ee' }}>
              <action.icon />
            </Text>
          </Flex>
          {action.chip ? (
            <Badge tone={action.chip.tone ?? 'default'} padding={2} fontSize={0} style={{ maxWidth: '100%', whiteSpace: 'normal' }}>
              {action.chip.text}
            </Badge>
          ) : null}
        </Flex>
        <Stack gap={2}>
          <Text size={2} weight="semibold" style={{ color: C.text }}>
            {action.label}
          </Text>
          <Box className="aroma-qa-hint">
            <Text size={1} style={{ color: featured ? C.silverStrong : C.silver }}>
              {action.hint}
            </Text>
          </Box>
        </Stack>
      </Stack>
    </Card>
  );
}

function StatusPill({ label, value, tone }: { label: string; value: string; tone: BadgeTone }) {
  return (
    <Flex
      align="center"
      gap={2}
      style={{
        background: C.card,
        border: `1px solid ${C.borderStrong}`,
        borderRadius: 999,
        padding: '6px 6px 6px 14px',
      }}
    >
      <Text size={1} style={{ color: C.silverStrong }}>
        {label}
      </Text>
      <Badge tone={tone} padding={2} fontSize={1} radius={6}>
        {value}
      </Badge>
    </Flex>
  );
}

/** M10.9: the first thing on the dashboard. Red badge = orders that still need fulfilment. */
function OrdersBanner() {
  const { count, state } = useOpenOrderCount();
  const t = useT();
  const n = count ?? 0;
  const urgent = n > 0;
  const summary =
    count === null
      ? state === 'loading'
        ? t('Sæki fjölda…', 'Loading…')
        : t('Opna pantanir í vefumsjón', 'Open orders in the CMS')
      : n === 0
        ? t('Engar óafgreiddar pantanir', 'No unfulfilled orders')
        : n === 1
          ? t('1 pöntun bíður afgreiðslu', '1 order needs fulfilment')
          : t(`${n} pantanir bíða afgreiðslu`, `${n} orders need fulfilment`);
  return (
    <Card
      as="button"
      type="button"
      className="aroma-qa"
      data-testid="dashboard-orders-button"
      onClick={openCmsOrders}
      padding={[3, 4]}
      radius={4}
      shadow={2}
      aria-label={`${t('Pantanir', 'Orders')}: ${summary}`}
      style={{
        cursor: 'pointer',
        textAlign: 'left',
        width: '100%',
        background: urgent ? 'linear-gradient(135deg, rgba(127,29,29,0.55), rgba(18,25,32,1) 70%)' : C.card,
        border: `1px solid ${urgent ? 'rgba(248,113,113,0.6)' : C.borderStrong}`,
      }}
    >
      <Flex align="center" gap={3}>
        <Box style={{ position: 'relative', flexShrink: 0 }}>
          <Flex
            align="center"
            justify="center"
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: urgent ? 'rgba(220,38,38,0.22)' : C.steel,
              border: '1px solid rgba(160,196,230,0.35)',
            }}
          >
            <Text size={4} style={{ color: '#fff' }}>
              <BasketIcon />
            </Text>
          </Flex>
          {urgent ? (
            <span
              data-testid="open-order-badge"
              style={{
                position: 'absolute',
                top: -8,
                right: -8,
                minWidth: 24,
                height: 24,
                padding: '0 7px',
                borderRadius: 999,
                background: '#DC2626',
                color: '#fff',
                fontSize: 13,
                fontWeight: 800,
                lineHeight: '24px',
                textAlign: 'center',
                boxShadow: `0 0 0 2px ${C.bg}`,
                boxSizing: 'border-box',
              }}
            >
              {badgeText(n)}
            </span>
          ) : null}
        </Box>
        <Stack gap={2} flex={1} style={{ minWidth: 0 }}>
          <Text size={3} weight="bold" style={{ color: C.text }}>
            {t('Pantanir', 'Orders')}
          </Text>
          <Text size={1} style={{ color: urgent ? '#FECACA' : C.silverStrong }}>
            {summary}
          </Text>
        </Stack>
        <Text size={3} style={{ color: C.silverStrong }}>
          <ArrowRightIcon />
        </Text>
      </Flex>
    </Card>
  );
}

export function DashboardTool() {
  const { state, reload } = useContentDocs();
  const assetState = useLiveQuery<{ total: number; missingAlt: number }>(ASSET_COUNT_QUERY, {}, `*[_type == "sanity.imageAsset"]`).state;
  const nav = useStudioNav();
  const user = useCurrentUser();
  const t = useT();
  const labels = useLabels();
  const stats = useMemo(() => (state.status === 'ready' ? computeDashboard(state.data) : null), [state]);
  const assets = assetState.status === 'ready' ? assetState.data : null;
  const firstName = user?.name?.split(' ')[0];
  const actions = buildActions(stats, assets, nav, t, labels);
  const isEmpty = stats ? stats.productsTotal === 0 && stats.publishedDocs === 0 && stats.draftDocs === 0 : false;

  return (
    <ToolPage
      icon={DashboardIcon}
      title={firstName ? t(`Góðan dag, ${firstName}`, `Good day, ${firstName}`) : t('Yfirlit', 'Dashboard')}
      description={t('Staðan á vefnum í hnotskurn og flýtileiðir í algengustu verkin.', 'The site at a glance and shortcuts to the most common tasks.')}
      actions={
        <>
          <Button icon={AddIcon} text={t('Ný vara', 'New product')} mode="ghost" onClick={() => nav.create('product')} />
          <Button icon={LaunchIcon} text={t('Opna vefinn', 'Open the site')} tone="primary" as="a" href="/is" target="_blank" rel="noopener" />
        </>
      }
    >
      <style>{QUICK_ACTION_CSS}</style>

      <OrdersBanner />

      {stats ? (
        <Flex gap={2} wrap="wrap" role="status" aria-label={t('Staða vefsins', 'Site status')}>
          <StatusPill
            label={t('Forsíða', 'Homepage')}
            value={stats.homePage ? labels.publication(stats.homePage) : t('Ekki sett upp', 'Not set up')}
            tone={stats.homePage === 'published' ? 'positive' : 'caution'}
          />
          <StatusPill
            label={t('Óbirtar breytingar', 'Unpublished changes')}
            value={stats.draftDocs ? t(`${stats.draftDocs} skjöl`, `${stats.draftDocs} documents`) : t('Engar', 'None')}
            tone={stats.draftDocs ? 'caution' : 'positive'}
          />
          <StatusPill
            label={t('Vörur á vefnum', 'Products live')}
            value={t(`${stats.productsLive} af ${stats.productsTotal}`, `${stats.productsLive} of ${stats.productsTotal}`)}
            tone={stats.productsLive ? 'positive' : 'default'}
          />
        </Flex>
      ) : null}

      <Stack gap={3}>
        <Flex align="baseline" justify="space-between" wrap="wrap" gap={2}>
          <Heading as="h2" size={1}>
            {t('Flýtileiðir', 'Shortcuts')}
          </Heading>
          <Text size={1} muted>
            {t('Hver hnappur opnar verkið beint.', 'Each button opens the task directly.')}
          </Text>
        </Flex>
        <Grid gridTemplateColumns={[2, 2, 2, 3, 5]} gap={[2, 3]}>
          {actions.map((a) => (
            <QuickActionCard key={a.id} action={a} />
          ))}
        </Grid>
      </Stack>

      {state.status === 'loading' ? <Loading label={t('Sæki gögn…', 'Loading…')} /> : null}
      {state.status === 'error' ? <ErrorNotice message={state.message} onRetry={reload} /> : null}

      {stats ? (
        <>
          {isEmpty ? (
            <EmptyState
              icon={DashboardIcon}
              title={t('Ekkert efni í Sanity enn', 'No content in Sanity yet')}
              action={
                <Flex gap={2} wrap="wrap" justify="center">
                  <Button icon={HomeIcon} text={t('Setja upp forsíðuna', 'Set up the homepage')} tone="primary" onClick={() => nav.go('/efni/homePage')} />
                  <Button icon={AddIcon} text={t('Búa til fyrstu vöruna', 'Create the first product')} mode="ghost" onClick={() => nav.create('product')} />
                </Flex>
              }
            >
              {t(
                'Vefurinn sýnir enn staðbundið efni, svo allar tölur hér eru 0. Byrjaðu á forsíðunni og stillingunum, bættu við flokkum og vörum – eða láttu forritara flytja núverandi efni inn í einu lagi (sjá „Hjálp“).',
                'The site still shows local content, so every number here is 0. Start with the homepage and settings, add categories and products – or have a developer import the current content in one go (see “Help”).',
              )}
            </EmptyState>
          ) : null}

          <Stack gap={3}>
            <Heading as="h2" size={1}>
              {t('Tölur úr Sanity', 'Numbers from Sanity')}
            </Heading>
            {/* Two columns on phones (M10.9), four on wide screens. */}
            <Grid gridTemplateColumns={[2, 2, 2, 4]} gap={[2, 3]} data-testid="dashboard-stats">
              <StatCard
                label={t('Vörur á vefnum', 'Products live')}
                value={stats.productsLive}
                hint={t(`af ${stats.productsTotal} vörum alls`, `of ${stats.productsTotal} products`)}
                tone="positive"
                onClick={() => nav.go('/vorur?status=live')}
              />
              <StatCard
                label={t('Bíða yfirferðar', 'Awaiting review')}
                value={stats.needsReview}
                hint={t('Áætlun – vefþjónninn staðfestir', 'Estimate – the server confirms')}
                tone={stats.needsReview ? 'primary' : 'default'}
                onClick={() => nav.go('/vorur?status=review')}
              />
              <StatCard
                label={t('Vantar myndir', 'Missing images')}
                value={stats.missingImages}
                hint={t('Vörur og flokkar án myndar', 'Products and categories without an image')}
                tone={stats.missingImages ? 'critical' : 'positive'}
                onClick={() => nav.go('/vorur?missingImage=1')}
              />
              <StatCard
                label={t('Vantar þýðingar', 'Missing translations')}
                value={stats.missingTranslations}
                hint={t('Skjöl með texta á einu máli', 'Documents with text in one language')}
                tone={stats.missingTranslations ? 'caution' : 'positive'}
                onClick={() => nav.go('/thydingar')}
              />
              <StatCard label={t('Birt skjöl', 'Published')} value={stats.publishedDocs} hint={t('Allt efni sem er á vefnum', 'All content on the site')} />
              <StatCard
                label={t('Óbirtar breytingar', 'Unpublished changes')}
                value={stats.draftDocs}
                hint={t('Drög sem bíða „Publish“', 'Drafts waiting for “Publish”')}
                tone={stats.draftDocs ? 'caution' : 'default'}
              />
              <StatCard
                label={t('Forsíðuflísar', 'Homepage tiles')}
                value={stats.home.tiles}
                hint={
                  stats.home.tiles
                    ? t(
                        `${stats.home.hiddenTiles} faldar · ${stats.home.tilesWithoutImage} án myndar`,
                        `${stats.home.hiddenTiles} hidden · ${stats.home.tilesWithoutImage} without image`,
                      )
                    : t('Engar flísar í Sanity', 'No tiles in Sanity')
                }
                tone={stats.home.tilesWithoutImage ? 'caution' : 'default'}
                onClick={() => nav.go(`/efni/${STRUCTURE_IDS.homeImages}`)}
              />
              <StatCard
                label={t('Í geymslu', 'Archived')}
                value={stats.archived}
                hint={t('Faldar vörur', 'Hidden products')}
                onClick={() => nav.go('/vorur?status=archived')}
              />
            </Grid>
          </Stack>

          <Grid gridTemplateColumns={[1, 1, 1, 2]} gap={4}>
            <Section
              title={t('Þarfnast athygli', 'Needs attention')}
              description={t('Atriði sem gott er að laga. Smelltu til að opna.', 'Things worth fixing. Tap to open.')}
            >
              {stats.attention.length === 0 ? (
                <Flex gap={3} align="center" padding={3}>
                  <Text size={2} style={{ color: '#4ADE80' }}>
                    <CheckmarkCircleIcon />
                  </Text>
                  <Text size={1}>
                    {isEmpty
                      ? t('Ekkert að laga – það er ekkert efni í Sanity enn.', 'Nothing to fix – there is no content in Sanity yet.')
                      : t('Ekkert sem þarf að laga.', 'Nothing needs fixing.')}
                  </Text>
                </Flex>
              ) : (
                <Stack gap={2}>
                  {stats.attention.slice(0, 10).map((a) => (
                    <ListRow
                      key={`${a.id}-${a.reason}`}
                      title={a.title}
                      meta={labels.type(a.type)}
                      badge={{ text: a.reason, tone: a.tone }}
                      onClick={() => (a.type === 'homePage' ? nav.go(`/efni/${STRUCTURE_IDS.homeImages}`) : nav.edit(a.id, a.type))}
                    />
                  ))}
                  {stats.attention.length > 10 ? (
                    <Text size={1} muted>
                      {t(`og ${stats.attention.length - 10} atriði til viðbótar.`, `and ${stats.attention.length - 10} more.`)}
                    </Text>
                  ) : null}
                </Stack>
              )}
            </Section>

            <Section
              title={t('Nýlega breytt', 'Recently edited')}
              description={t('Síðustu breytingar á efni og hvort þær eru birtar.', 'Latest content changes and whether they are published.')}
            >
              {stats.recentlyEdited.length === 0 ? (
                <Text size={1} muted>
                  {t('Engar breytingar enn.', 'No changes yet.')}
                </Text>
              ) : (
                <Stack gap={2}>
                  {stats.recentlyEdited.map((r) => (
                    <ListRow
                      key={r.id}
                      title={r.title}
                      meta={`${labels.type(r.type)} · ${formatDate(r.updatedAt)}`}
                      badge={{
                        text: labels.publication(r.state),
                        tone: r.state === 'published' ? 'positive' : 'caution',
                      }}
                      onClick={() => nav.edit(r.id, r.type)}
                    />
                  ))}
                </Stack>
              )}
            </Section>
          </Grid>

          <Section title={t('Nýlega birt', 'Recently published')} description={t('Það sem síðast fór í loftið.', 'What went live most recently.')}>
            {stats.recentlyPublished.length === 0 ? (
              <Text size={1} muted>
                {t(
                  'Ekkert hefur verið birt enn. Smelltu á „Publish“ neðst í ritlinum til að birta.',
                  'Nothing has been published yet. Click “Publish” at the bottom of the editor.',
                )}
              </Text>
            ) : (
              <Grid gridTemplateColumns={[1, 2, 3]} gap={2}>
                {stats.recentlyPublished.map((r) => (
                  <ListRow key={r.id} title={r.title} meta={`${labels.type(r.type)} · ${formatDate(r.updatedAt)}`} onClick={() => nav.edit(r.id, r.type)} />
                ))}
              </Grid>
            )}
          </Section>

          <Card padding={3} radius={3} border style={{ background: C.card }}>
            <Text size={1} muted>
              {t(
                'Tölurnar eru sóttar beint úr Sanity og uppfærast sjálfkrafa. „Bíða yfirferðar“ er áætlun: aðeins vefþjónninn getur staðfest undirskrift samþykkis, svo vara sem hefur verið breytt eftir samþykki hverfur af vefnum þar til hún er samþykkt aftur. Engin aðsóknartölfræði er sýnd hér.',
                'The numbers come straight from Sanity and update automatically. “Awaiting review” is an estimate: only the server can verify an approval signature, so a product edited after approval leaves the site until it is approved again. No visitor statistics are shown here.',
              )}
            </Text>
          </Card>
        </>
      ) : null}
    </ToolPage>
  );
}

function ListRow({ title, meta, badge, onClick }: { title: string; meta: string; badge?: { text: string; tone: BadgeTone }; onClick: () => void }) {
  return (
    <Card
      as="button"
      type="button"
      className="aroma-qa"
      onClick={onClick}
      padding={3}
      radius={3}
      style={{
        cursor: 'pointer',
        textAlign: 'left',
        width: '100%',
        minWidth: 0,
        background: C.surface,
        border: `1px solid ${C.borderStrong}`,
      }}
    >
      <Flex gap={3} align="center" justify="space-between" wrap="wrap">
        <Box flex={1} style={{ minWidth: 0 }}>
          <Text size={1} weight="semibold" textOverflow="ellipsis" style={{ color: C.text }}>
            {title}
          </Text>
          <Box marginTop={2}>
            <Text size={1} style={{ color: C.silver }}>
              {meta}
            </Text>
          </Box>
        </Box>
        {badge ? (
          <Badge tone={badge.tone} padding={2} fontSize={0} style={{ maxWidth: '100%', whiteSpace: 'normal' }}>
            {badge.text}
          </Badge>
        ) : null}
      </Flex>
    </Card>
  );
}
