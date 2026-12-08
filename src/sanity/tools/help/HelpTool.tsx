import { HelpCircleIcon } from '@sanity/icons/HelpCircle';
import { Box, Card, Flex, Grid, Heading, Stack, Text } from '@sanity/ui';
import type { ReactNode } from 'react';
import { ToolPage, useStudioNav } from '../shared';

type Topic = { title: string; steps: ReactNode[]; link?: { label: string; path: string } };

const TOPICS: Topic[] = [
  {
    title: 'Innskráning',
    steps: [
      'Opnaðu vefslóð vefsins og bættu /studio aftan við.',
      'Skráðu þig inn með Google-, GitHub- eða netfangsaðganginum sem þér var boðið með.',
      'Þú lendir alltaf á „Yfirliti“. Þar eru flýtileiðir í algengustu verkin.',
    ],
  },
  {
    title: 'Finna og breyta vöru',
    steps: [
      'Smelltu á „Vörur“ efst.',
      'Skrifaðu hluta af heitinu í leitina eða veldu flokk.',
      'Smelltu á „Breyta“. Ritillinn opnast með flipunum Almennt, Myndir, Flokkar, Verð og framboð, Þýðingar, SEO og Yfirferð og birting.',
      'Breytingar vistast sjálfkrafa sem drög. Smelltu á „Publish“ neðst til hægri til að birta þær.',
    ],
    link: { label: 'Opna vörur', path: '/vorur' },
  },
  {
    title: 'Ný vara',
    steps: [
      'Smelltu á „Ný vara“ (á Yfirliti eða í Vörum).',
      'Fylltu út heiti og stuttu lýsingu á íslensku og ensku, smelltu á „Generate“ við Vefslóð (undir Ítarlegt).',
      'Bættu við mynd undir „Myndir“ og veldu flokk undir „Flokkar“. Settu inn verð.',
      'Smelltu á „Publish“. Varan birtist á vefnum þegar stjórnandi hefur samþykkt hana.',
    ],
  },
  {
    title: 'Myndir',
    steps: [
      'Í „Myndasafni“ geturðu dregið margar myndir inn í einu.',
      'Smelltu á mynd til að skrá lýsingu og uppruna og sjá hvar hún er notuð.',
      'Til að skipta um mynd á vöru: opnaðu vöruna, smelltu á myndina og veldu „Replace“.',
      'Brennipunktur og skurður: smelltu á myndina í skjalinu og veldu „Crop“.',
    ],
    link: { label: 'Opna myndasafn', path: '/myndasafn' },
  },
  {
    title: 'Forsíðan',
    steps: [
      'Efni → Forsíða. Flipinn „Aðalmynd“ stýrir senunum efst; „Hlutar forsíðu“ stýrir öllu þar fyrir neðan.',
      'Dragðu hluta upp eða niður til að breyta röð. Slökktu á „Sýnilegt á forsíðu“ til að fela hluta.',
      'Undir „Útlit“ velurðu uppsetningu og lýsingu úr fyrirfram skilgreindum valkostum.',
      'Skoðaðu breytingarnar í „Forskoðun“ áður en þú smellir á „Publish“.',
    ],
    link: { label: 'Opna forsíðu', path: '/efni/homePage' },
  },
  {
    title: 'Flokkar og valmynd',
    steps: [
      'Efni → Flokkar: bættu við eða breyttu flokkum. Lægri „Röð“ birtist fyrst.',
      'Efni → Valmynd: dragðu atriðin til að breyta röðinni efst á vefnum.',
      'Efni → Síðufótur: tenglar og texti neðst á öllum síðum.',
    ],
    link: { label: 'Opna flokka', path: '/efni/flokkar' },
  },
  {
    title: 'Þýðingar',
    steps: [
      'Allir textar eru með íslensku og ensku hlið við hlið.',
      'Gult merki „Vantar enska þýðingu“ sýnir hvar ensku vantar. Íslenski textinn birtist þá á enska vefnum.',
      '„Þýðingar“ efst sýnir lista yfir allt sem vantar.',
    ],
    link: { label: 'Opna þýðingar', path: '/thydingar' },
  },
  {
    title: 'Forskoðun',
    steps: [
      '„Forskoðun“ sýnir vefinn með óbirtum drögum. Gestir sjá aldrei drög.',
      'Skiptu milli tölvu- og símaútlits efst í forskoðuninni.',
      'Smelltu á texta í forskoðuninni til að opna hann í ritlinum.',
    ],
    link: { label: 'Opna forskoðun', path: '/forskodun' },
  },
  {
    title: 'Drög, birting og samþykki',
    steps: [
      'Allar breytingar eru drög þar til smellt er á „Publish“.',
      'Vörur og lagalegar síður birtast aðeins eftir samþykki stjórnanda („Samþykkja (staðfest á vefþjóni)“).',
      'Ef samþykktri vöru er breytt hverfur hún af vefnum þar til hún er samþykkt aftur. Þetta er öryggisatriði.',
      '„Afrita (án samþykkis)“ býr til afrit sem þarf alltaf nýtt samþykki.',
    ],
  },
  {
    title: 'Mistök? Svona lagarðu þau',
    steps: [
      'Óbirtar breytingar: „Discard changes“ í valmynd neðst til hægri.',
      'Eldri útgáfa: smelltu á klukkutáknið (History) efst í skjalinu, veldu útgáfu og „Restore“.',
      'Vara sem á ekki að sjást: settu hana í geymslu í „Vörum“ – engu er eytt.',
    ],
  },
  {
    title: 'Hver á hvað?',
    steps: [
      'Eigandinn á og greiðir fyrir Vercel- (hýsing) og Sanity- (efni) aðgangana beint.',
      'Engin mánaðargjöld fara til forritara.',
      'Breytingar á léni, hýsingu eða greiðsluleiðum eru alltaf ákvörðun eiganda.',
    ],
  },
];

export function HelpTool() {
  const nav = useStudioNav();
  return (
    <ToolPage icon={HelpCircleIcon} title="Hjálp" description="Stuttar leiðbeiningar um algengustu verkin. Ítarlegri leiðbeiningar eru í handbók eiganda.">
      <Grid gridTemplateColumns={[1, 1, 2]} gap={4}>
        {TOPICS.map((t) => (
          <Card key={t.title} padding={[3, 4]} radius={4} border>
            <Stack gap={4}>
              <Heading as="h2" size={1}>
                {t.title}
              </Heading>
              <Box as="ol" style={{ margin: 0, paddingLeft: '1.25rem', listStyle: 'decimal', color: 'var(--card-muted-fg-color)' }}>
                {t.steps.map((s, i) => (
                  <Box as="li" key={i} marginBottom={3}>
                    <Text size={1}>{s}</Text>
                  </Box>
                ))}
              </Box>
              {t.link ? (
                <Flex>
                  <Card
                    as="button"
                    onClick={() => nav.go(t.link!.path)}
                    padding={3}
                    radius={2}
                    tone="primary"
                    style={{ cursor: 'pointer', display: 'inline-block' }}
                  >
                    <Text size={1} weight="semibold">
                      {t.link.label} →
                    </Text>
                  </Card>
                </Flex>
              ) : null}
            </Stack>
          </Card>
        ))}
      </Grid>
    </ToolPage>
  );
}
