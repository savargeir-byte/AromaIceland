import { CheckmarkCircleIcon } from '@sanity/icons/CheckmarkCircle';
import { EditIcon } from '@sanity/icons/Edit';
import { TranslateIcon } from '@sanity/icons/Translate';
import { Badge, Box, Button, Card, Flex, Grid, Select, Stack, Text } from '@sanity/ui';
import { useMemo, useState } from 'react';
import {
  docTitle,
  findTranslationGaps,
  groupDocuments,
  latest,
  TYPE_LABELS,
  type TranslationGap,
} from '../../lib/content-health';
import { EmptyState, ErrorNotice, Loading, StatCard, ToolPage, useContentDocs, useStudioNav } from '../shared';

type Row = { id: string; type: string; title: string; gaps: TranslationGap[] };

export function TranslationsTool() {
  const { state, reload } = useContentDocs();
  const nav = useStudioNav();
  const [lang, setLang] = useState<'all' | 'en' | 'is'>('all');
  const [type, setType] = useState('');

  const rows = useMemo<Row[]>(() => {
    if (state.status !== 'ready') return [];
    return groupDocuments(state.data)
      .map((e) => {
        const doc = latest(e);
        return { id: e.id, type: e.type, title: docTitle(doc), gaps: findTranslationGaps(doc) };
      })
      .filter((r) => r.gaps.length > 0)
      .sort((a, b) => b.gaps.length - a.gaps.length);
  }, [state]);

  const visible = rows
    .map((r) => ({ ...r, gaps: lang === 'all' ? r.gaps : r.gaps.filter((g) => g.missing === lang) }))
    .filter((r) => r.gaps.length > 0 && (!type || r.type === type));
  const missingEn = rows.reduce((n, r) => n + r.gaps.filter((g) => g.missing === 'en').length, 0);
  const missingIs = rows.reduce((n, r) => n + r.gaps.filter((g) => g.missing === 'is').length, 0);
  const types = [...new Set(rows.map((r) => r.type))];

  return (
    <ToolPage
      icon={TranslateIcon}
      title="Þýðingar"
      description="Texti sem er aðeins til á öðru tungumálinu. Á enska vefnum birtist íslenski textinn þar til enska útgáfan er komin."
    >
      {state.status === 'loading' ? <Loading /> : null}
      {state.status === 'error' ? <ErrorNotice message={state.message} onRetry={reload} /> : null}
      {state.status === 'ready' ? (
        <>
          <Grid gridTemplateColumns={[1, 3]} gap={3}>
            <StatCard label="Skjöl sem vantar þýðingu" value={rows.length} tone={rows.length ? 'caution' : 'positive'} />
            <StatCard label="Reitir sem vantar ensku" value={missingEn} tone={missingEn ? 'caution' : 'positive'} />
            <StatCard label="Reitir sem vantar íslensku" value={missingIs} tone={missingIs ? 'critical' : 'positive'} hint="Íslenska er nauðsynleg" />
          </Grid>
          {rows.length > 0 ? (
            <Card padding={[3, 4]} radius={4} border>
              <Grid gridTemplateColumns={[1, 2]} gap={3}>
                <Select value={lang} onChange={(e) => setLang(e.currentTarget.value as 'all' | 'en' | 'is')} aria-label="Sía eftir tungumáli">
                  <option value="all">Öll tungumál</option>
                  <option value="en">Vantar ensku</option>
                  <option value="is">Vantar íslensku</option>
                </Select>
                <Select value={type} onChange={(e) => setType(e.currentTarget.value)} aria-label="Sía eftir tegund">
                  <option value="">Allar tegundir</option>
                  {types.map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABELS[t] ?? t}
                    </option>
                  ))}
                </Select>
              </Grid>
            </Card>
          ) : null}
          {rows.length === 0 ? (
            <EmptyState icon={CheckmarkCircleIcon} title="Allt er þýtt">
              Engir textar vantar á íslensku eða ensku. Nýir textar birtast hér um leið og annað tungumálið vantar.
            </EmptyState>
          ) : (
            <Stack gap={3}>
              {visible.map((r) => (
                <Card key={r.id} padding={[3, 4]} radius={3} border>
                  <Flex gap={3} align={['flex-start', 'center']} justify="space-between" direction={['column', 'row']}>
                    <Box flex={1} style={{ minWidth: 0 }}>
                      <Flex gap={2} align="center" wrap="wrap">
                        <Text weight="semibold">{r.title}</Text>
                        <Badge fontSize={0}>{TYPE_LABELS[r.type] ?? r.type}</Badge>
                      </Flex>
                      <Stack gap={2} marginTop={3}>
                        {r.gaps.slice(0, 6).map((g) => (
                          <Text key={g.path} size={1} muted>
                            <Badge tone={g.missing === 'is' ? 'critical' : 'caution'} fontSize={0} style={{ marginRight: 8 }}>
                              {g.missing === 'is' ? 'IS vantar' : 'EN vantar'}
                            </Badge>
                            {g.label}
                          </Text>
                        ))}
                        {r.gaps.length > 6 ? (
                          <Text size={1} muted>
                            og {r.gaps.length - 6} reitir til viðbótar
                          </Text>
                        ) : null}
                      </Stack>
                    </Box>
                    <Button icon={EditIcon} text="Opna og þýða" mode="ghost" tone="primary" onClick={() => nav.edit(r.id, r.type)} />
                  </Flex>
                </Card>
              ))}
            </Stack>
          )}
          <Card padding={3} radius={3} tone="transparent" border>
            <Text size={1} muted>
              Ráð: í hverri vöru er flipinn „Þýðingar“ sem sýnir alla texta vörunnar á íslensku og ensku hlið við hlið.
            </Text>
          </Card>
        </>
      ) : null}
    </ToolPage>
  );
}
