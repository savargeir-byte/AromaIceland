import { AddIcon } from '@sanity/icons/Add';
import { DashboardIcon } from '@sanity/icons/Dashboard';
import { EditIcon } from '@sanity/icons/Edit';
import { EnvelopeIcon } from '@sanity/icons/Envelope';
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { HomeIcon } from '@sanity/icons/Home';
import { MenuIcon } from '@sanity/icons/Menu';
import { TagIcon } from '@sanity/icons/Tag';
import { TranslateIcon } from '@sanity/icons/Translate';
import { UploadIcon } from '@sanity/icons/Upload';
import { Badge, Box, Button, Card, Flex, Grid, Stack, Text } from '@sanity/ui';
import { useMemo, type ComponentType } from 'react';
import { useCurrentUser } from 'sanity';
import { computeDashboard, formatDate, PUBLICATION_LABELS, TYPE_LABELS } from '../../lib/content-health';
import { STRUCTURE_IDS } from '../../structure';
import { EmptyState, ErrorNotice, Loading, Section, StatCard, ToolPage, useContentDocs, useStudioNav } from '../shared';

type QuickAction = { label: string; hint: string; icon: ComponentType; onClick: () => void; primary?: boolean };

export function DashboardTool() {
  const { state, reload } = useContentDocs();
  const nav = useStudioNav();
  const user = useCurrentUser();
  const stats = useMemo(() => (state.status === 'ready' ? computeDashboard(state.data) : null), [state]);
  const firstName = user?.name?.split(' ')[0];

  const actions: QuickAction[] = [
    { label: 'Ný vara', hint: 'Búa til nýja vöru', icon: AddIcon, onClick: () => nav.create('product'), primary: true },
    { label: 'Breyta efni', hint: 'Síður, flokkar, tilkynningar', icon: EditIcon, onClick: () => nav.go('/efni') },
    { label: 'Hlaða upp myndum', hint: 'Myndasafnið', icon: UploadIcon, onClick: () => nav.go('/myndasafn') },
    { label: 'Breyta forsíðu', hint: 'Aðalmynd og hlutar', icon: HomeIcon, onClick: () => nav.go('/efni/homePage') },
    { label: 'Flokkar', hint: 'Bæta við eða breyta flokkum', icon: TagIcon, onClick: () => nav.go(`/efni/${STRUCTURE_IDS.categories}`) },
    { label: 'Valmynd', hint: 'Tenglar efst á vefnum', icon: MenuIcon, onClick: () => nav.go('/efni/navigation') },
    { label: 'Forskoða vefinn', hint: 'Sjá drög áður en þau birtast', icon: EyeOpenIcon, onClick: () => nav.go('/forskodun') },
    { label: 'Þýðingar', hint: 'Finna texta sem vantar á ensku', icon: TranslateIcon, onClick: () => nav.go('/thydingar') },
    { label: 'Tengiliðaupplýsingar', hint: 'Netfang, sími, samfélagsmiðlar', icon: EnvelopeIcon, onClick: () => nav.go('/efni/contactInfo') },
  ];

  return (
    <ToolPage
      icon={DashboardIcon}
      title={firstName ? `Góðan dag, ${firstName}` : 'Yfirlit'}
      description="Staðan á vefnum í hnotskurn og flýtileiðir í algengustu verkin."
      actions={<Button icon={EyeOpenIcon} text="Opna vefinn" mode="ghost" as="a" href="/is" target="_blank" rel="noopener" />}
    >
      <Section title="Flýtileiðir" description="Hver hnappur opnar verkið beint.">
        <Grid gridTemplateColumns={[1, 2, 3]} gap={3}>
          {actions.map((a) => (
            <Card
              key={a.label}
              as="button"
              onClick={a.onClick}
              padding={4}
              radius={3}
              border
              tone={a.primary ? 'primary' : 'default'}
              style={{ cursor: 'pointer', textAlign: 'left', ...(a.primary ? { background: 'linear-gradient(135deg,#581C87,#7E22CE)' } : {}) }}
            >
              <Flex gap={3} align="center">
                <Text size={3} style={a.primary ? { color: '#F5F3FF' } : { color: '#C084FC' }}>
                  <a.icon />
                </Text>
                <Stack gap={2}>
                  <Text weight="semibold" style={a.primary ? { color: '#F5F3FF' } : undefined}>
                    {a.label}
                  </Text>
                  <Text size={1} muted={!a.primary} style={a.primary ? { color: '#E9D5FF' } : undefined}>
                    {a.hint}
                  </Text>
                </Stack>
              </Flex>
            </Card>
          ))}
        </Grid>
      </Section>

      {state.status === 'loading' ? <Loading /> : null}
      {state.status === 'error' ? <ErrorNotice message={state.message} onRetry={reload} /> : null}

      {stats ? (
        <>
          <Grid gridTemplateColumns={[2, 2, 4]} gap={3}>
            <StatCard
              label="Vörur á vefnum"
              value={stats.productsLive}
              hint={`af ${stats.productsTotal} vörum alls`}
              tone="positive"
              onClick={() => nav.go('/vorur?status=live')}
            />
            <StatCard label="Bíða yfirferðar" value={stats.needsReview} hint="Áætlun – vefþjónninn staðfestir" tone="primary" onClick={() => nav.go('/vorur?status=review')} />
            <StatCard label="Birt skjöl" value={stats.publishedDocs} hint="Allt birt efni" />
            <StatCard label="Drög" value={stats.draftDocs} hint="Óbirtar breytingar" tone={stats.draftDocs ? 'caution' : 'default'} />
            <StatCard label="Í geymslu" value={stats.archived} hint="Faldar vörur" onClick={() => nav.go('/vorur?status=archived')} />
            <StatCard
              label="Vantar myndir"
              value={stats.missingImages}
              hint="Vörur og flokkar"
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
            <StatCard label="Vörur alls" value={stats.productsTotal} hint="Allar vörur í Sanity" onClick={() => nav.go('/vorur')} />
          </Grid>

          {stats.productsTotal === 0 && stats.publishedDocs === 0 && stats.draftDocs === 0 ? (
            <EmptyState
              icon={DashboardIcon}
              title="Ekkert efni í Sanity enn"
              action={<Button icon={AddIcon} text="Búa til fyrstu vöruna" tone="primary" onClick={() => nav.create('product')} />}
            >
              Vefurinn sýnir enn staðbundið efni. Byrjaðu á forsíðunni og stillingunum, bættu við flokkum og vörum – eða
              láttu forritara flytja núverandi efni inn í einu lagi (sjá „Hjálp“).
            </EmptyState>
          ) : null}

          <Grid gridTemplateColumns={[1, 1, 2]} gap={4}>
            <Section title="Þarfnast athygli" description="Atriði sem gott er að laga. Smelltu til að opna.">
              {stats.attention.length === 0 ? (
                <Text size={1} muted>
                  Ekkert sem þarf að laga.
                </Text>
              ) : (
                <Stack gap={2}>
                  {stats.attention.slice(0, 10).map((a) => (
                    <Card
                      key={`${a.id}-${a.reason}`}
                      as="button"
                      onClick={() => nav.edit(a.id, a.type)}
                      padding={3}
                      radius={2}
                      tone="transparent"
                      border
                      style={{ cursor: 'pointer', textAlign: 'left' }}
                    >
                      <Flex gap={3} align="center" justify="space-between">
                        <Box flex={1} style={{ minWidth: 0 }}>
                          <Text size={1} weight="semibold" textOverflow="ellipsis">
                            {a.title}
                          </Text>
                          <Box marginTop={2}>
                            <Text size={0} muted>
                              {TYPE_LABELS[a.type] ?? a.type}
                            </Text>
                          </Box>
                        </Box>
                        <Badge tone={a.tone} padding={2} fontSize={0}>
                          {a.reason}
                        </Badge>
                      </Flex>
                    </Card>
                  ))}
                  {stats.attention.length > 10 ? (
                    <Text size={1} muted>
                      og {stats.attention.length - 10} atriði til viðbótar.
                    </Text>
                  ) : null}
                </Stack>
              )}
            </Section>

            <Section title="Nýlega breytt" description="Síðustu breytingar á efni.">
              {stats.recentlyEdited.length === 0 ? (
                <Text size={1} muted>
                  Engar breytingar enn.
                </Text>
              ) : (
                <Stack gap={2}>
                  {stats.recentlyEdited.map((r) => (
                    <Card
                      key={r.id}
                      as="button"
                      onClick={() => nav.edit(r.id, r.type)}
                      padding={3}
                      radius={2}
                      tone="transparent"
                      border
                      style={{ cursor: 'pointer', textAlign: 'left' }}
                    >
                      <Flex gap={3} align="center" justify="space-between">
                        <Box flex={1} style={{ minWidth: 0 }}>
                          <Text size={1} weight="semibold" textOverflow="ellipsis">
                            {r.title}
                          </Text>
                          <Box marginTop={2}>
                            <Text size={0} muted>
                              {TYPE_LABELS[r.type] ?? r.type} · {formatDate(r.updatedAt)}
                            </Text>
                          </Box>
                        </Box>
                        <Badge tone={r.state === 'published' ? 'positive' : 'caution'} padding={2} fontSize={0}>
                          {PUBLICATION_LABELS[r.state]}
                        </Badge>
                      </Flex>
                    </Card>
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
                  <Card key={r.id} as="button" onClick={() => nav.edit(r.id, r.type)} padding={3} radius={2} border style={{ cursor: 'pointer', textAlign: 'left' }}>
                    <Stack gap={2}>
                      <Text size={1} weight="semibold" textOverflow="ellipsis">
                        {r.title}
                      </Text>
                      <Text size={0} muted>
                        {TYPE_LABELS[r.type] ?? r.type} · {formatDate(r.updatedAt)}
                      </Text>
                    </Stack>
                  </Card>
                ))}
              </Grid>
            )}
          </Section>

          <Card padding={3} radius={3} tone="transparent" border>
            <Text size={0} muted>
              Tölurnar eru sóttar beint úr Sanity og uppfærast sjálfkrafa. „Bíða yfirferðar“ er áætlun: aðeins vefþjónninn
              getur staðfest undirskrift samþykkis, svo vara sem hefur verið breytt eftir samþykki hverfur af vefnum þar
              til hún er samþykkt aftur. Engin aðsóknartölfræði er sýnd hér.
            </Text>
          </Card>
        </>
      ) : null}
    </ToolPage>
  );
}
