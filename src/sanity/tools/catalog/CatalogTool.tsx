import { AddIcon } from '@sanity/icons/Add';
import { ArchiveIcon } from '@sanity/icons/Archive';
import { EditIcon } from '@sanity/icons/Edit';
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { PackageIcon } from '@sanity/icons/Package';
import { ResetIcon } from '@sanity/icons/Reset';
import { SearchIcon } from '@sanity/icons/Search';
import { ThLargeIcon } from '@sanity/icons/ThLarge';
import { ThListIcon } from '@sanity/icons/ThList';
import { Box, Button, Card, Checkbox, Dialog, Flex, Grid, Inline, Select, Stack, Text, TextInput } from '@sanity/ui';
import { useToast } from '@sanity/ui/toast';
import { useMemo, useState } from 'react';
import { useClient, useCurrentUser } from 'sanity';
import { apiVersion, dataset, projectId } from '../../env';
import {
  assetRefToUrl,
  buildCatalogItems,
  docTitle,
  filterCatalog,
  formatDate,
  formatIsk,
  groupDocuments,
  latest,
  paginate,
  type CatalogFilters,
  type CatalogItem,
  type CatalogStatusFilter,
} from '../../lib/content-health';
import { bulkApprovalEligibility } from '../../lib/bulk-approval';
import { isAdministrator } from '../../schemaTypes/helpers';
import { BulkApproveBar } from './BulkApprove';
import { ApprovalBadge, EmptyState, ErrorNotice, Loading, PublicationBadge, ToolPage, Thumb, useContentDocs, useStudioNav } from '../shared';

const PER_PAGE = 24;

const STATUS_OPTIONS: { value: CatalogStatusFilter; title: string }[] = [
  { value: 'all', title: 'Allar vörur' },
  { value: 'live', title: 'Á vefnum (samþykktar)' },
  { value: 'review', title: 'Bíða yfirferðar' },
  { value: 'draft', title: 'Með óbirtum breytingum' },
  { value: 'rejected', title: 'Hafnað' },
  { value: 'archived', title: 'Í geymslu' },
];

function initialFilters(): CatalogFilters {
  if (typeof window === 'undefined') return { status: 'all' };
  const q = new URLSearchParams(window.location.search);
  const status = q.get('status') as CatalogStatusFilter | null;
  return {
    status: status && STATUS_OPTIONS.some((s) => s.value === status) ? status : 'all',
    missingImage: q.get('missingImage') === '1',
    missingTranslation: q.get('missingTranslation') === '1',
  };
}

export function CatalogTool() {
  const { state, reload } = useContentDocs();
  const nav = useStudioNav();
  const client = useClient({ apiVersion });
  const toast = useToast();
  const [filters, setFilters] = useState<CatalogFilters>(initialFilters);
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(1);
  const [archiveTarget, setArchiveTarget] = useState<CatalogItem | null>(null);
  const [busy, setBusy] = useState(false);
  // Bulk approval: administrators only (the server re-verifies every request).
  const isAdmin = isAdministrator(useCurrentUser());
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());

  const { items, categories } = useMemo(() => {
    if (state.status !== 'ready') return { items: [] as CatalogItem[], categories: [] as { id: string; title: string }[] };
    const entries = groupDocuments(state.data);
    const cats = entries
      .filter((e) => e.type === 'category')
      .map((e) => ({ id: e.id, title: docTitle(latest(e)) }))
      .sort((a, b) => a.title.localeCompare(b.title, 'is'));
    const names = new Map(cats.map((c) => [c.id, c.title]));
    const list = buildCatalogItems(entries, names).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { items: list, categories: cats };
  }, [state]);

  const filtered = useMemo(() => filterCatalog(items, filters), [items, filters]);
  const paged = paginate(filtered, page, PER_PAGE);
  // Any filter change starts again on page 1.
  const set = (patch: Partial<CatalogFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const resetFilters = () => {
    setFilters({ status: 'all' });
    setPage(1);
  };
  const selectedItems = items.filter((i) => selectedIds.has(i.id) && bulkApprovalEligibility(i).ok);
  const toggleSelected = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const selectPage = () => setSelectedIds((prev) => new Set([...prev, ...paged.items.filter((i) => bulkApprovalEligibility(i).ok).map((i) => i.id)]));
  const selectBox = (item: CatalogItem) => {
    const eligibility = bulkApprovalEligibility(item);
    return (
      <Checkbox
        checked={eligibility.ok && selectedIds.has(item.id)}
        disabled={!eligibility.ok}
        title={eligibility.ok ? 'Velja til samþykkis' : eligibility.reason}
        aria-label={eligibility.ok ? `Velja ${item.title} til samþykkis` : `${item.title}: ${eligibility.reason}`}
        onChange={() => toggleSelected(item.id)}
      />
    );
  };
  const anyFilter = Boolean(filters.search || filters.categoryId || (filters.status && filters.status !== 'all') || filters.missingImage || filters.missingTranslation);

  const thumb = (item: CatalogItem) => assetRefToUrl(item.imageRef, projectId, dataset, 400);
  const sitePath = (item: CatalogItem) => (item.slug ? `/is/vorur/${item.slug}` : undefined);

  const openPreview = (item: CatalogItem) => {
    const path = sitePath(item);
    if (!path) {
      toast.push({ status: 'warning', title: 'Vöruna vantar vefslóð', description: 'Opnaðu vöruna og smelltu á „Generate“ við Vefslóð.' });
      return;
    }
    if (item.approval === 'approved' && item.publication !== 'draft') window.open(path, '_blank', 'noopener');
    else nav.preview(path);
  };

  const setArchived = async (item: CatalogItem, archived: boolean) => {
    setBusy(true);
    try {
      const tx = client.transaction();
      if (item.publication !== 'draft') tx.patch(item.id, (p) => p.set({ archived }));
      if (item.draftId) tx.patch(item.draftId, (p) => p.set({ archived }));
      await tx.commit();
      toast.push({
        status: 'success',
        title: archived ? 'Varan er komin í geymslu' : 'Varan er tekin úr geymslu',
        description: archived ? 'Hún er falin á vefnum. Þú getur tekið hana úr geymslu hvenær sem er.' : 'Hún birtist aftur ef samþykki hennar er enn í gildi.',
      });
      void reload();
    } catch (err) {
      toast.push({ status: 'error', title: 'Ekki tókst að breyta vörunni', description: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
      setArchiveTarget(null);
    }
  };

  return (
    <ToolPage
      icon={PackageIcon}
      title="Vörur"
      description={state.status === 'ready' ? `${items.length} vörur · ${filtered.length} birtast með núverandi síu` : 'Allar vörur á einum stað.'}
      actions={
        <>
          <Button icon={AddIcon} text="Ný vara" tone="primary" onClick={() => nav.create('product')} />
          <Button
            icon={view === 'grid' ? ThListIcon : ThLargeIcon}
            text={view === 'grid' ? 'Tafla' : 'Myndir'}
            mode="ghost"
            onClick={() => setView(view === 'grid' ? 'table' : 'grid')}
            aria-label={view === 'grid' ? 'Sýna sem töflu' : 'Sýna sem myndir'}
          />
        </>
      }
    >
      <Card padding={[3, 4]} radius={4} border>
        <Stack gap={3}>
          <Grid gridTemplateColumns={[1, 1, 3]} gap={3}>
            <TextInput
              icon={SearchIcon}
              placeholder="Leita að heiti, vefslóð eða flokki…"
              value={filters.search ?? ''}
              onChange={(e) => set({ search: e.currentTarget.value })}
              clearButton={Boolean(filters.search)}
              onClear={() => set({ search: '' })}
              aria-label="Leita að vöru"
            />
            <Select value={filters.categoryId ?? ''} onChange={(e) => set({ categoryId: e.currentTarget.value || undefined })} aria-label="Sía eftir flokki">
              <option value="">Allir flokkar</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
            <Select value={filters.status ?? 'all'} onChange={(e) => set({ status: e.currentTarget.value as CatalogStatusFilter })} aria-label="Sía eftir stöðu">
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.title}
                </option>
              ))}
            </Select>
          </Grid>
          <Flex gap={4} align="center" wrap="wrap">
            <Flex as="label" gap={2} align="center" style={{ cursor: 'pointer' }}>
              <Checkbox checked={Boolean(filters.missingTranslation)} onChange={(e) => set({ missingTranslation: e.currentTarget.checked })} />
              <Text size={1}>Vantar þýðingu</Text>
            </Flex>
            <Flex as="label" gap={2} align="center" style={{ cursor: 'pointer' }}>
              <Checkbox checked={Boolean(filters.missingImage)} onChange={(e) => set({ missingImage: e.currentTarget.checked })} />
              <Text size={1}>Vantar mynd</Text>
            </Flex>
            {anyFilter ? <Button icon={ResetIcon} text="Hreinsa síur" mode="bleed" fontSize={1} padding={2} onClick={resetFilters} /> : null}
          </Flex>
        </Stack>
      </Card>

      {isAdmin && state.status === 'ready' && items.length > 0 ? (
        <BulkApproveBar
          selected={selectedItems}
          onClear={() => setSelectedIds(new Set())}
          onSelectPage={selectPage}
          onDone={() => {
            setSelectedIds(new Set());
            void reload();
          }}
        />
      ) : null}

      {state.status === 'loading' ? <Loading label="Sæki vörur…" /> : null}
      {state.status === 'error' ? <ErrorNotice message={state.message} onRetry={reload} /> : null}

      {state.status === 'ready' && items.length === 0 ? (
        <EmptyState icon={PackageIcon} title="Engar vörur enn" action={<Button icon={AddIcon} text="Búa til fyrstu vöruna" tone="primary" onClick={() => nav.create('product')} />}>
          Hér birtast allar vörur með mynd, verði og stöðu. Ný vara bíður samþykkis stjórnanda áður en hún birtist á
          vefnum.
        </EmptyState>
      ) : null}

      {state.status === 'ready' && items.length > 0 && filtered.length === 0 ? (
        <EmptyState icon={SearchIcon} title="Engin vara passar við leitina" action={<Button text="Hreinsa síur" mode="ghost" onClick={resetFilters} />}>
          Prófaðu að leita að öðru orði eða hreinsa síurnar.
        </EmptyState>
      ) : null}

      {paged.items.length > 0 && view === 'grid' ? (
        <Grid gridTemplateColumns={[1, 2, 3, 4]} gap={3}>
          {paged.items.map((item) => (
            <Card key={item.id} radius={3} border overflow="hidden" shadow={1}>
              <Box style={{ position: 'relative', aspectRatio: '1 / 1', background: '#07060d' }}>
                <Thumb src={thumb(item)} alt={item.title} size="100%" radius={0} />
                <Box style={{ position: 'absolute', top: 8, left: 8 }}>
                  <Inline gap={1}>
                    <ApprovalBadge state={item.approval} />
                  </Inline>
                </Box>
                {isAdmin ? (
                  <Card padding={2} radius={2} style={{ position: 'absolute', top: 6, right: 6 }}>
                    {selectBox(item)}
                  </Card>
                ) : null}
              </Box>
              <Stack gap={3} padding={3}>
                <Text weight="semibold" size={1} textOverflow="ellipsis">
                  {item.title}
                </Text>
                <Text size={0} muted textOverflow="ellipsis">
                  {item.categoryNames.join(', ') || 'Enginn flokkur'}
                </Text>
                <Flex justify="space-between" align="center" gap={2} wrap="wrap">
                  <Text size={1} weight="semibold">
                    {item.salePrice !== undefined ? `${formatIsk(item.salePrice)} (tilboð)` : formatIsk(item.price)}
                  </Text>
                  <PublicationBadge state={item.publication} />
                </Flex>
                <IssueLine item={item} />
                <Text size={0} muted>
                  Breytt {formatDate(item.updatedAt)}
                </Text>
                <Flex gap={2}>
                  <Button icon={EditIcon} text="Breyta" tone="primary" mode="ghost" fontSize={1} padding={2} style={{ flex: 1 }} onClick={() => nav.edit(item.id, 'product')} />
                  <Button icon={EyeOpenIcon} mode="ghost" fontSize={1} padding={2} title="Forskoða" aria-label={`Forskoða ${item.title}`} onClick={() => openPreview(item)} />
                  <Button
                    icon={item.archived ? ResetIcon : ArchiveIcon}
                    mode="ghost"
                    fontSize={1}
                    padding={2}
                    title={item.archived ? 'Taka úr geymslu' : 'Setja í geymslu'}
                    aria-label={item.archived ? `Taka ${item.title} úr geymslu` : `Setja ${item.title} í geymslu`}
                    disabled={busy}
                    onClick={() => (item.archived ? void setArchived(item, false) : setArchiveTarget(item))}
                  />
                </Flex>
              </Stack>
            </Card>
          ))}
        </Grid>
      ) : null}

      {paged.items.length > 0 && view === 'table' ? (
        <Card radius={3} border style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
            <thead>
              <tr>
                {[...(isAdmin ? ['Velja'] : []), '', 'Heiti', 'Flokkur', 'Verð', 'Birting', 'Samþykki', 'Breytt', ''].map((h, i) => (
                  <th key={i} style={{ textAlign: 'left', padding: '10px 12px', borderBottom: '1px solid var(--card-border-color)' }}>
                    <Text size={1} weight="semibold" muted>
                      {h}
                    </Text>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paged.items.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid var(--card-border-color)' }}>
                  {isAdmin ? <td style={{ padding: '8px 12px', width: 48 }}>{selectBox(item)}</td> : null}
                  <td style={{ padding: '8px 12px', width: 56 }}>
                    <Thumb src={assetRefToUrl(item.imageRef, projectId, dataset, 96)} alt={item.title} size={44} />
                  </td>
                  <td style={{ padding: '8px 12px', maxWidth: 280 }}>
                    <Stack gap={2}>
                      <Text size={1} weight="semibold" textOverflow="ellipsis">
                        {item.title}
                      </Text>
                      <IssueLine item={item} />
                    </Stack>
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <Text size={1} muted>
                      {item.categoryNames.join(', ') || '–'}
                    </Text>
                  </td>
                  <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                    <Text size={1}>{formatIsk(item.salePrice ?? item.price)}</Text>
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <PublicationBadge state={item.publication} />
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <ApprovalBadge state={item.approval} />
                  </td>
                  <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                    <Text size={1} muted>
                      {formatDate(item.updatedAt)}
                    </Text>
                  </td>
                  <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                    <Inline gap={1}>
                      <Button icon={EditIcon} text="Breyta" mode="ghost" fontSize={1} padding={2} onClick={() => nav.edit(item.id, 'product')} />
                      <Button icon={EyeOpenIcon} mode="bleed" fontSize={1} padding={2} aria-label={`Forskoða ${item.title}`} title="Forskoða" onClick={() => openPreview(item)} />
                      <Button
                        icon={item.archived ? ResetIcon : ArchiveIcon}
                        mode="bleed"
                        fontSize={1}
                        padding={2}
                        disabled={busy}
                        title={item.archived ? 'Taka úr geymslu' : 'Setja í geymslu'}
                        aria-label={item.archived ? `Taka ${item.title} úr geymslu` : `Setja ${item.title} í geymslu`}
                        onClick={() => (item.archived ? void setArchived(item, false) : setArchiveTarget(item))}
                      />
                    </Inline>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      {paged.pages > 1 ? (
        <Flex justify="center" align="center" gap={3}>
          <Button text="Fyrri" mode="ghost" disabled={paged.page <= 1} onClick={() => setPage(paged.page - 1)} />
          <Text size={1} muted>
            Síða {paged.page} af {paged.pages}
          </Text>
          <Button text="Næsta" mode="ghost" disabled={paged.page >= paged.pages} onClick={() => setPage(paged.page + 1)} />
        </Flex>
      ) : null}

      {archiveTarget ? (
        <Dialog
          id="archive-dialog"
          header="Setja vöru í geymslu?"
          onClose={() => setArchiveTarget(null)}
          width={1}
          footer={
            <Flex gap={2} justify="flex-end" padding={3}>
              <Button text="Hætta við" mode="ghost" onClick={() => setArchiveTarget(null)} />
              <Button icon={ArchiveIcon} text="Setja í geymslu" tone="critical" disabled={busy} onClick={() => void setArchived(archiveTarget, true)} />
            </Flex>
          }
        >
          <Box padding={4}>
            <Stack gap={3}>
              <Text>
                <strong>{archiveTarget.title}</strong> verður falin á vefnum strax.
              </Text>
              <Text size={1} muted>
                Engu er eytt: myndir, texti og saga vörunnar haldast. Þú getur tekið hana úr geymslu hvenær sem er.
              </Text>
            </Stack>
          </Box>
        </Dialog>
      ) : null}
    </ToolPage>
  );
}

function IssueLine({ item }: { item: CatalogItem }) {
  const issues: string[] = [];
  if (item.imageCount === 0) issues.push('Vantar mynd');
  if (item.translationGaps > 0) issues.push('Vantar þýðingu');
  if (item.needsReview) issues.push('Þarf yfirferð');
  if (!item.slug) issues.push('Vantar vefslóð');
  if (!issues.length) return null;
  return (
    <Text size={0} style={{ color: '#FBBF24' }}>
      {issues.join(' · ')}
    </Text>
  );
}
