import { CheckmarkCircleIcon } from '@sanity/icons/CheckmarkCircle';
import { EditIcon } from '@sanity/icons/Edit';
import { SearchIcon } from '@sanity/icons/Search';
import { Badge, Box, Button, Card, Flex, Grid, Select, Stack, Text } from '@sanity/ui';
import { useMemo, useState } from 'react';
import { groupDocuments, seoReport, TYPE_LABELS, type SeoReport } from '../../lib/content-health';
import { EmptyState, ErrorNotice, Loading, StatCard, ToolPage, useContentDocs, useStudioNav } from '../shared';

export function SeoTool() {
  const { state, reload } = useContentDocs();
  const nav = useStudioNav();
  const [filter, setFilter] = useState<'issues' | 'all'>('issues');

  const reports = useMemo<SeoReport[]>(() => {
    if (state.status !== 'ready') return [];
    return groupDocuments(state.data)
      .map(seoReport)
      .filter((r): r is SeoReport => r !== null)
      .sort((a, b) => b.issues.length - a.issues.length || a.title.localeCompare(b.title, 'is'));
  }, [state]);

  const withIssues = reports.filter((r) => r.issues.length > 0);
  const visible = filter === 'issues' ? withIssues : reports;
  const critical = reports.filter((r) => r.issues.some((i) => i.tone === 'critical')).length;

  return (
    <ToolPage
      icon={SearchIcon}
      title="SEO – leitarvélar"
      description="Svona birtast síður og vörur í Google. Smelltu á „Opna“ og veldu flipann „SEO“ til að breyta."
    >
      {state.status === 'loading' ? <Loading /> : null}
      {state.status === 'error' ? <ErrorNotice message={state.message} onRetry={reload} /> : null}
      {state.status === 'ready' ? (
        <>
          <Grid gridTemplateColumns={[1, 3]} gap={3}>
            <StatCard label="Síður og vörur" value={reports.length} />
            <StatCard label="Með ábendingar" value={withIssues.length} tone={withIssues.length ? 'caution' : 'positive'} />
            <StatCard label="Vantar lýsingu alveg" value={critical} tone={critical ? 'critical' : 'positive'} />
          </Grid>
          {reports.length > 0 ? (
            <Card padding={3} radius={3} border>
              <Select value={filter} onChange={(e) => setFilter(e.currentTarget.value as 'issues' | 'all')} aria-label="Sía">
                <option value="issues">Aðeins með ábendingar ({withIssues.length})</option>
                <option value="all">Allt ({reports.length})</option>
              </Select>
            </Card>
          ) : null}
          {reports.length === 0 ? (
            <EmptyState icon={SearchIcon} title="Ekkert efni enn">
              Þegar forsíða, síður, flokkar og vörur eru komnar í Sanity sést hér hvernig þær birtast í leitarvélum.
            </EmptyState>
          ) : visible.length === 0 ? (
            <EmptyState icon={CheckmarkCircleIcon} title="Engar ábendingar">
              Allar síður og vörur hafa titil og lýsingu af hæfilegri lengd.
            </EmptyState>
          ) : (
            <Grid gridTemplateColumns={[1, 1, 2]} gap={3}>
              {visible.map((r) => (
                <Card key={r.id} padding={[3, 4]} radius={3} border>
                  <Stack gap={3}>
                    <Flex justify="space-between" align="center" gap={2}>
                      <Badge fontSize={0}>{TYPE_LABELS[r.type] ?? r.type}</Badge>
                      <Button icon={EditIcon} text="Opna" mode="ghost" fontSize={1} padding={2} onClick={() => nav.edit(r.id, r.type)} />
                    </Flex>
                    <Card padding={3} radius={2} style={{ background: '#fff' }}>
                      <Stack gap={2}>
                        <Text size={0} style={{ color: '#4d5156' }}>
                          aromaiceland.com
                        </Text>
                        <Text size={2} style={{ color: '#1a0dab' }} textOverflow="ellipsis">
                          {r.seoTitle}
                        </Text>
                        <Text size={1} style={{ color: '#4d5156' }}>
                          {r.seoDescription ? (r.seoDescription.length > 155 ? `${r.seoDescription.slice(0, 155)}…` : r.seoDescription) : '(engin lýsing)'}
                        </Text>
                      </Stack>
                    </Card>
                    {r.issues.length ? (
                      <Stack gap={2}>
                        {r.issues.map((i) => (
                          <Box key={i.message}>
                            <Badge tone={i.tone} fontSize={0}>
                              {i.message}
                            </Badge>
                          </Box>
                        ))}
                      </Stack>
                    ) : (
                      <Text size={1} style={{ color: '#4ADE80' }}>
                        Í lagi
                      </Text>
                    )}
                  </Stack>
                </Card>
              ))}
            </Grid>
          )}
        </>
      ) : null}
    </ToolPage>
  );
}
