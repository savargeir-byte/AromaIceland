import { AddIcon } from '@sanity/icons/Add';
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
import { computeDashboard, formatDate, PUBLICATION_LABELS, TYPE_LABELS, type DashboardStats, type PublicationState } from '../../lib/content-health';
import { scenePath } from '../../lib/home-media';
import { STRUCTURE_IDS } from '../../structure';
import { MIDNIGHT_STEEL as C } from '../../theme';
import { EmptyState, ErrorNotice, Loading, Section, StatCard, ToolPage, useContentDocs, useLiveQuery, useStudioNav } from '../shared';

type Chip = { text: string; tone?: BadgeTone };
type QuickAction = { id: string; label: string; hint: string; icon: ComponentType; onClick: () => void; featured?: boolean; chip?: Chip };

const ASSET_COUNT_QUERY = `{
  "total": count(*[_type == "sanity.imageAsset"]),
  "missingAlt": count(*[_type == "sanity.imageAsset" && (!defined(altText) || altText == "")])
}`;

const stateChip = (state: PublicationState | null): Chip =>
  state === null ? { text: 'Ekki sett upp', tone: 'caution' } : { text: PUBLICATION_LABELS[state], tone: state === 'published' ? 'positive' : 'caution' };

/** Hover / focus styles for the quick-action buttons (Sanity UI has no hover prop for custom surfaces). */
const QUICK_ACTION_CSS = `
.aroma-qa{transition:border-color 120ms ease,transform 120ms ease,background-color 120ms ease}
.aroma-qa:hover{border-color:rgba(155,96,250,0.65)!important;transform:translateY(-1px)}
.aroma-qa:focus-visible{outline:2px solid ${C.accentSteel};outline-offset:2px}
@media (prefers-reduced-motion:reduce){.aroma-qa,.aroma-qa:hover{transition:none;transform:none}}
`;

function buildActions(stats: DashboardStats | null, assets: { total: number; missingAlt: number } | null, nav: ReturnType<typeof useStudioNav>): QuickAction[] {
  const s = stats;
  const sceneKey = s?.home.firstSceneKey;
  return [
    {
      id: 'home',
      label: 'Breyta forsíðu',
      hint: 'Texti, hlutar og röð á forsíðunni',
      icon: HomeIcon,
      featured: true,
      onClick: () => nav.go('/efni/homePage'),
      chip: s ? stateChip(s.homePage) : undefined,
    },
    {
      id: 'hero',
      label: 'Skipta um forsíðumynd',
      hint: 'Stóra myndin efst á forsíðunni',
      icon: ImageIcon,
      featured: true,
      onClick: () => (sceneKey ? nav.edit('homePage', 'homePage', scenePath(sceneKey, 'image')) : nav.go('/efni/homePage')),
      chip: s
        ? s.home.scenes === 0
          ? { text: 'Engin sena', tone: 'caution' }
          : s.home.scenesWithoutImage
            ? { text: 'Vantar mynd', tone: 'caution' }
            : { text: `${s.home.scenes} ${s.home.scenes === 1 ? 'sena' : 'senur'}`, tone: 'positive' }
        : undefined,
    },
    {
      id: 'tiles',
      label: 'Breyta forsíðuflísum',
      hint: 'Myndir, röð og sýnileiki flísa',
      icon: BlockElementIcon,
      featured: true,
      onClick: () => nav.go(`/efni/${STRUCTURE_IDS.homeImages}`),
      chip: s
        ? s.home.tiles === 0
          ? { text: 'Engar flísar', tone: 'caution' }
          : s.home.tilesWithoutImage
            ? { text: `${s.home.tilesWithoutImage} án myndar`, tone: 'caution' }
            : { text: `${s.home.tiles - s.home.hiddenTiles} sýnilegar`, tone: 'positive' }
        : undefined,
    },
    {
      id: 'products',
      label: 'Vörur',
      hint: 'Samþykktar vörur og vörur sem bíða',
      icon: PackageIcon,
      onClick: () => nav.go('/vorur'),
      chip: s ? { text: `${s.productsLive} á vefnum`, tone: s.productsLive ? 'positive' : 'default' } : undefined,
    },
    {
      id: 'media',
      label: 'Myndasafn',
      hint: 'Hlaða upp myndum og skrá lýsingu',
      icon: ImagesIcon,
      onClick: () => nav.go('/myndasafn'),
      chip: assets
        ? assets.missingAlt
          ? { text: `${assets.missingAlt} án lýsingar`, tone: 'caution' }
          : { text: `${assets.total} myndir`, tone: 'default' }
        : undefined,
    },
    {
      id: 'categories',
      label: 'Flokkar',
      hint: 'Vöruflokkar og myndir þeirra',
      icon: TagIcon,
      onClick: () => nav.go(`/efni/${STRUCTURE_IDS.categories}`),
      chip: s ? { text: `${s.categories} flokkar` } : undefined,
    },
    {
      id: 'pages',
      label: 'Síður',
      hint: 'Um okkur, afhending, spurningar …',
      icon: DocumentsIcon,
      onClick: () => nav.go(`/efni/${STRUCTURE_IDS.pages}`),
      chip: s ? { text: `${s.pages} síður` } : undefined,
    },
    {
      id: 'translations',
      label: 'Þýðingar',
      hint: 'Texti sem vantar á íslensku eða ensku',
      icon: TranslateIcon,
      onClick: () => nav.go('/thydingar'),
      chip: s ? (s.missingTranslations ? { text: `${s.missingTranslations} skjöl`, tone: 'caution' } : { text: 'Allt þýtt', tone: 'positive' }) : undefined,
    },
    {
      id: 'preview',
      label: 'Forskoða vefinn',
      hint: 'Sjá drög áður en þau birtast',
      icon: EyeOpenIcon,
      onClick: () => nav.go('/forskodun'),
    },
    {
      id: 'settings',
      label: 'Stillingar',
      hint: 'Heiti vefs, slagorð og lýsing',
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
        border: `1px solid ${featured ? 'rgba(155,96,250,0.45)' : 'rgba(160,140,200,0.24)'}`,
        background: featured ? `linear-gradient(140deg, ${C.midnight} 0%, ${C.steel} 100%)` : C.card,
      }}
    >
      <Stack gap={3}>
        <Flex justify="space-between" align="flex-start" gap={2}>
          <Flex
            align="center"
            justify="center"
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              flexShrink: 0,
              background: featured ? 'rgba(155,96,250,0.22)' : C.steel,
              border: '1px solid rgba(185,147,253,0.35)',
            }}
          >
            <Text size={3} style={{ color: '#ddd6fe' }}>
              <action.icon />
            </Text>
          </Flex>
          {action.chip ? (
            <Badge tone={action.chip.tone ?? 'default'} padding={2} fontSize={0} style={{ whiteSpace: 'nowrap' }}>
              {action.chip.text}
            </Badge>
          ) : null}
        </Flex>
        <Stack gap={2}>
          <Text size={2} weight="semibold" style={{ color: C.text }}>
            {action.label}
          </Text>
          <Text size={1} style={{ color: featured ? C.silverStrong : C.silver }}>
            {action.hint}
          </Text>
        </Stack>
      </Stack>
    </Card>
  );
}

function StatusPill({ label, value, tone }: { label: string; value: string; tone: BadgeTone }) {
  return (
    <Flex align="center" gap={2} style={{ background: C.card, border: `1px solid ${C.borderStrong}`, borderRadius: 999, padding: '6px 6px 6px 14px' }}>
      <Text size={1} style={{ color: C.silverStrong }}>
        {label}
      </Text>
      <Badge tone={tone} padding={2} fontSize={1} radius={6}>
        {value}
      </Badge>
    </Flex>
  );
}

export function DashboardTool() {
  const { state, reload } = useContentDocs();
  const assetState = useLiveQuery<{ total: number; missingAlt: number }>(ASSET_COUNT_QUERY, {}, `*[_type == "sanity.imageAsset"]`).state;
  const nav = useStudioNav();
  const user = useCurrentUser();
  const stats = useMemo(() => (state.status === 'ready' ? computeDashboard(state.data) : null), [state]);
  const assets = assetState.status === 'ready' ? assetState.data : null;
  const firstName = user?.name?.split(' ')[0];
  const actions = buildActions(stats, assets, nav);
  const isEmpty = stats ? stats.productsTotal === 0 && stats.publishedDocs === 0 && stats.draftDocs === 0 : false;

  return (
    <ToolPage
      icon={DashboardIcon}
      title={firstName ? `Góðan dag, ${firstName}` : 'Yfirlit'}
      description="Staðan á vefnum í hnotskurn og flýtileiðir í algengustu verkin."
      actions={
        <>
          <Button icon={AddIcon} text="Ný vara" mode="ghost" onClick={() => nav.create('product')} />
          <Button icon={LaunchIcon} text="Opna vefinn" tone="primary" as="a" href="/is" target="_blank" rel="noopener" />
        </>
      }
    >
      <style>{QUICK_ACTION_CSS}</style>

      {stats ? (
        <Flex gap={2} wrap="wrap" role="status" aria-label="Staða vefsins">
          <StatusPill label="Forsíða" value={stats.homePage ? PUBLICATION_LABELS[stats.homePage] : 'Ekki sett upp'} tone={stats.homePage === 'published' ? 'positive' : 'caution'} />
          <StatusPill
            label="Óbirtar breytingar"
            value={stats.draftDocs ? `${stats.draftDocs} skjöl` : 'Engar'}
            tone={stats.draftDocs ? 'caution' : 'positive'}
          />
          <StatusPill label="Vörur á vefnum" value={`${stats.productsLive} af ${stats.productsTotal}`} tone={stats.productsLive ? 'positive' : 'default'} />
        </Flex>
      ) : null}

      <Stack gap={3}>
        <Flex align="baseline" justify="space-between" wrap="wrap" gap={2}>
          <Heading as="h2" size={1}>
            Flýtileiðir
          </Heading>
          <Text size={1} muted>
            Hver hnappur opnar verkið beint.
          </Text>
        </Flex>
        <Grid gridTemplateColumns={[1, 2, 2, 3, 5]} gap={3}>
          {actions.map((a) => (
            <QuickActionCard key={a.id} action={a} />
          ))}
        </Grid>
      </Stack>

      {state.status === 'loading' ? <Loading /> : null}
      {state.status === 'error' ? <ErrorNotice message={state.message} onRetry={reload} /> : null}

      {stats ? (
        <>
          {isEmpty ? (
            <EmptyState
              icon={DashboardIcon}
              title="Ekkert efni í Sanity enn"
              action={
                <Flex gap={2} wrap="wrap" justify="center">
                  <Button icon={HomeIcon} text="Setja upp forsíðuna" tone="primary" onClick={() => nav.go('/efni/homePage')} />
                  <Button icon={AddIcon} text="Búa til fyrstu vöruna" mode="ghost" onClick={() => nav.create('product')} />
                </Flex>
              }
            >
              Vefurinn sýnir enn staðbundið efni, svo allar tölur hér eru 0. Byrjaðu á forsíðunni og stillingunum, bættu við flokkum
              og vörum – eða láttu forritara flytja núverandi efni inn í einu lagi (sjá „Hjálp“).
            </EmptyState>
          ) : null}

          <Stack gap={3}>
            <Heading as="h2" size={1}>
              Tölur úr Sanity
            </Heading>
            <Grid gridTemplateColumns={[1, 2, 2, 4]} gap={3}>
              <StatCard
                label="Vörur á vefnum"
                value={stats.productsLive}
                hint={`af ${stats.productsTotal} vörum alls`}
                tone="positive"
                onClick={() => nav.go('/vorur?status=live')}
              />
              <StatCard
                label="Bíða yfirferðar"
                value={stats.needsReview}
                hint="Áætlun – vefþjónninn staðfestir"
                tone={stats.needsReview ? 'primary' : 'default'}
                onClick={() => nav.go('/vorur?status=review')}
              />
              <StatCard
                label="Vantar myndir"
                value={stats.missingImages}
                hint="Vörur og flokkar án myndar"
                tone={stats.missingImages ? 'critical' : 'positive'}
                onClick={() => nav.go('/vorur?missingImage=1')}
              />
              <StatCard
                label="Vantar þýðingar"
                value={stats.missingTranslations}
                hint="Skjöl með texta á einu máli"
                tone={stats.missingTranslations ? 'caution' : 'positive'}
                onClick={() => nav.go('/thydingar')}
              />
              <StatCard label="Birt skjöl" value={stats.publishedDocs} hint="Allt efni sem er á vefnum" />
              <StatCard label="Óbirtar breytingar" value={stats.draftDocs} hint="Drög sem bíða „Publish“" tone={stats.draftDocs ? 'caution' : 'default'} />
              <StatCard
                label="Forsíðuflísar"
                value={stats.home.tiles}
                hint={stats.home.tiles ? `${stats.home.hiddenTiles} faldar · ${stats.home.tilesWithoutImage} án myndar` : 'Engar flísar í Sanity'}
                tone={stats.home.tilesWithoutImage ? 'caution' : 'default'}
                onClick={() => nav.go(`/efni/${STRUCTURE_IDS.homeImages}`)}
              />
              <StatCard label="Í geymslu" value={stats.archived} hint="Faldar vörur" onClick={() => nav.go('/vorur?status=archived')} />
            </Grid>
          </Stack>

          <Grid gridTemplateColumns={[1, 1, 1, 2]} gap={4}>
            <Section title="Þarfnast athygli" description="Atriði sem gott er að laga. Smelltu til að opna.">
              {stats.attention.length === 0 ? (
                <Flex gap={3} align="center" padding={3}>
                  <Text size={2} style={{ color: '#4ADE80' }}>
                    <CheckmarkCircleIcon />
                  </Text>
                  <Text size={1}>{isEmpty ? 'Ekkert að laga – það er ekkert efni í Sanity enn.' : 'Ekkert sem þarf að laga.'}</Text>
                </Flex>
              ) : (
                <Stack gap={2}>
                  {stats.attention.slice(0, 10).map((a) => (
                    <ListRow
                      key={`${a.id}-${a.reason}`}
                      title={a.title}
                      meta={TYPE_LABELS[a.type] ?? a.type}
                      badge={{ text: a.reason, tone: a.tone }}
                      onClick={() => (a.type === 'homePage' ? nav.go(`/efni/${STRUCTURE_IDS.homeImages}`) : nav.edit(a.id, a.type))}
                    />
                  ))}
                  {stats.attention.length > 10 ? (
                    <Text size={1} muted>
                      og {stats.attention.length - 10} atriði til viðbótar.
                    </Text>
                  ) : null}
                </Stack>
              )}
            </Section>

            <Section title="Nýlega breytt" description="Síðustu breytingar á efni og hvort þær eru birtar.">
              {stats.recentlyEdited.length === 0 ? (
                <Text size={1} muted>
                  Engar breytingar enn.
                </Text>
              ) : (
                <Stack gap={2}>
                  {stats.recentlyEdited.map((r) => (
                    <ListRow
                      key={r.id}
                      title={r.title}
                      meta={`${TYPE_LABELS[r.type] ?? r.type} · ${formatDate(r.updatedAt)}`}
                      badge={{ text: PUBLICATION_LABELS[r.state], tone: r.state === 'published' ? 'positive' : 'caution' }}
                      onClick={() => nav.edit(r.id, r.type)}
                    />
                  ))}
                </Stack>
              )}
            </Section>
          </Grid>

          <Section title="Nýlega birt" description="Það sem síðast fór í loftið.">
            {stats.recentlyPublished.length === 0 ? (
              <Text size={1} muted>
                Ekkert hefur verið birt enn. Smelltu á „Publish“ neðst í ritlinum til að birta.
              </Text>
            ) : (
              <Grid gridTemplateColumns={[1, 2, 3]} gap={2}>
                {stats.recentlyPublished.map((r) => (
                  <ListRow key={r.id} title={r.title} meta={`${TYPE_LABELS[r.type] ?? r.type} · ${formatDate(r.updatedAt)}`} onClick={() => nav.edit(r.id, r.type)} />
                ))}
              </Grid>
            )}
          </Section>

          <Card padding={3} radius={3} border style={{ background: C.card }}>
            <Text size={1} muted>
              Tölurnar eru sóttar beint úr Sanity og uppfærast sjálfkrafa. „Bíða yfirferðar“ er áætlun: aðeins vefþjónninn getur
              staðfest undirskrift samþykkis, svo vara sem hefur verið breytt eftir samþykki hverfur af vefnum þar til hún er samþykkt
              aftur. Engin aðsóknartölfræði er sýnd hér.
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
      style={{ cursor: 'pointer', textAlign: 'left', width: '100%', background: C.surface, border: `1px solid ${C.borderStrong}` }}
    >
      <Flex gap={3} align="center" justify="space-between">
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
          <Badge tone={badge.tone} padding={2} fontSize={0}>
            {badge.text}
          </Badge>
        ) : null}
      </Flex>
    </Card>
  );
}
