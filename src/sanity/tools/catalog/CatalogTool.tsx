import { AddIcon } from '@sanity/icons/Add';
import { EditIcon } from '@sanity/icons/Edit';
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { PackageIcon } from '@sanity/icons/Package';
import { ResetIcon } from '@sanity/icons/Reset';
import { SearchIcon } from '@sanity/icons/Search';
import { ThLargeIcon } from '@sanity/icons/ThLarge';
import { ThListIcon } from '@sanity/icons/ThList';
import { Badge, Box, Button, Card, Checkbox, Flex, Grid, Select, Stack, Text, TextInput } from '@sanity/ui';
import { useToast } from '@sanity/ui/toast';
import { useMemo, useState } from 'react';
import { useCurrentUser } from 'sanity';
import { dataset, projectId } from '../../env';
import {
  clearSelection,
  pageSelectionState,
  pruneSelection,
  publishProblems,
  selectAllMatching,
  selectPage,
  toggleSelection,
  unselectPage,
  type Selection,
} from '../../lib/bulk-ops';
import { buildCategoryInfos, buildCategoryTree, withSubcategories, type CategoryInfo } from '../../lib/category-admin';
import {
  assetRefToUrl,
  AVAILABILITY_LABELS,
  buildCatalogItems,
  filterCatalog,
  formatDate,
  formatIsk,
  groupDocuments,
  paginate,
  type CatalogFilters,
  type CatalogItem,
  type CatalogStatusFilter,
} from '../../lib/content-health';
import { LEGAL_EXCLUSION_REASON } from '../../lib/legal-exclusions';
import { siteVisibility, type SiteVisibility } from '../../lib/site-visibility';
import { isAdministrator } from '../../schemaTypes/helpers';
import { MIDNIGHT_STEEL as C } from '../../theme';
import { ApprovalBadge, EmptyState, ErrorNotice, Loading, PublicationBadge, ToolPage, Thumb, useContentDocs, useStudioNav } from '../shared';
import { BulkDialog, BulkToolbar, type ToolbarAction } from './BulkActions';

const PER_PAGE = 24;

const STATUS_OPTIONS: { value: CatalogStatusFilter; title: string }[] = [
  { value: 'all', title: 'Allar vörur' },
  { value: 'live', title: 'Á vefnum (samþykktar)' },
  { value: 'review', title: 'Bíða yfirferðar' },
  { value: 'draft', title: 'Með óbirtum breytingum' },
  { value: 'rejected', title: 'Hafnað' },
  { value: 'archived', title: 'Í geymslu' },
];

type FlagKey = 'inStock' | 'soldOut' | 'onSale' | 'drafts' | 'published' | 'archived' | 'hidden' | 'missingImage' | 'missingTranslation';
const FLAGS: { key: FlagKey; label: string }[] = [
  { key: 'inStock', label: 'Til á lager' },
  { key: 'soldOut', label: 'Uppseldar' },
  { key: 'onSale', label: 'Á tilboði' },
  { key: 'drafts', label: 'Drög' },
  { key: 'published', label: 'Birtar' },
  { key: 'archived', label: 'Í geymslu' },
  { key: 'hidden', label: 'Faldar' },
  { key: 'missingImage', label: 'Vantar myndir' },
  { key: 'missingTranslation', label: 'Vantar þýðingar' },
];

interface UiFilters extends CatalogFilters {
  /** Top-level category (includes its subcategories). */
  parentCategoryId?: string;
}

function initialFilters(): UiFilters {
  if (typeof window === 'undefined') return { status: 'all' };
  const q = new URLSearchParams(window.location.search);
  const status = q.get('status') as CatalogStatusFilter | null;
  const f: UiFilters = { status: status && STATUS_OPTIONS.some((s) => s.value === status) ? status : 'all' };
  for (const { key } of FLAGS) if (q.get(key) === '1') f[key] = true;
  return f;
}

export function CatalogTool() {
  const { state, reload } = useContentDocs();
  const nav = useStudioNav();
  const toast = useToast();
  const isAdmin = isAdministrator(useCurrentUser());
  const [filters, setFilters] = useState<UiFilters>(initialFilters);
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<Selection>(clearSelection);
  const [dialog, setDialog] = useState<ToolbarAction | null>(null);

  const { items, categories } = useMemo(() => {
    if (state.status !== 'ready') return { items: [] as CatalogItem[], categories: [] as CategoryInfo[] };
    const entries = groupDocuments(state.data);
    const cats = buildCategoryInfos(entries);
    const names = new Map(cats.map((c) => [c.id, c.title]));
    const list = buildCatalogItems(entries, names).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { items: list, categories: cats };
  }, [state]);

  const visibility = useMemo(() => new Map(items.map((i) => [i.id, siteVisibility(i, categories)])), [items, categories]);
  const tree = useMemo(() => buildCategoryTree(categories), [categories]);
  const subcategories = useMemo(
    () => (filters.parentCategoryId ? categories.filter((c) => c.parentId === filters.parentCategoryId) : []),
    [categories, filters.parentCategoryId],
  );

  const effective: CatalogFilters = useMemo(() => {
    const { parentCategoryId, ...rest } = filters;
    return { ...rest, ...(parentCategoryId && !rest.categoryId ? { categoryScope: withSubcategories(categories, parentCategoryId) } : {}) };
  }, [filters, categories]);
  const filtered = useMemo(() => filterCatalog(items, effective), [items, effective]);
  const paged = paginate(filtered, page, PER_PAGE);
  // Only products that still exist count (one deleted elsewhere simply drops out).
  const selectedItems = useMemo(() => items.filter((i) => selection.has(i.id)), [items, selection]);
  const pageState = pageSelectionState(selection, paged.items);

  const set = (patch: Partial<UiFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const resetFilters = () => {
    setFilters({ status: 'all' });
    setPage(1);
  };
  const anyFilter = Boolean(
    filters.search || filters.parentCategoryId || filters.categoryId || (filters.status && filters.status !== 'all') || FLAGS.some((f) => filters[f.key]),
  );

  const sitePath = (item: CatalogItem) => (item.slug ? `/is/vorur/${item.slug}` : undefined);
  const openPreview = (item: CatalogItem) => {
    const path = sitePath(item);
    if (!path) {
      toast.push({ status: 'warning', title: 'Vöruna vantar vefslóð', description: 'Opnaðu vöruna og smelltu á „Generate“ við Vefslóð.' });
      return;
    }
    if (item.approval === 'approved' && item.publication !== 'draft' && !item.hidden && !item.archived) window.open(path, '_blank', 'noopener');
    else nav.preview(path);
  };

  const toggle = (id: string) => setSelection((s) => toggleSelection(s, id));
  const togglePage = () => setSelection((s) => (pageState === 'all' ? unselectPage(s, paged.items) : selectPage(s, paged.items)));

  const selectBox = (item: CatalogItem) => (
    <Checkbox
      checked={selection.has(item.id)}
      onChange={() => toggle(item.id)}
      aria-label={`Velja ${item.title}`}
      style={{ width: 20, height: 20 }}
    />
  );

  return (
    <ToolPage
      icon={PackageIcon}
      title="Vörur"
      description={state.status === 'ready' ? `${items.length} vörur · ${filtered.length} passa við síur` : 'Allar vörur á einum stað.'}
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
          <Grid gridTemplateColumns={[1, 1, 2, 4]} gap={3}>
            <TextInput
              icon={SearchIcon}
              placeholder="Leita að heiti, vefslóð eða flokki…"
              value={filters.search ?? ''}
              onChange={(e) => set({ search: e.currentTarget.value })}
              clearButton={Boolean(filters.search)}
              onClear={() => set({ search: '' })}
              aria-label="Leita að vöru"
            />
            <Select
              value={filters.parentCategoryId ?? ''}
              onChange={(e) => set({ parentCategoryId: e.currentTarget.value || undefined, categoryId: undefined })}
              aria-label="Sía eftir flokki"
            >
              <option value="">Allir flokkar</option>
              {tree.map((n) => (
                <option key={n.category.id} value={n.category.id}>
                  {n.category.title}
                  {n.category.hidden ? ' (falinn)' : ''}
                  {n.children.length ? ` (+${n.children.length} undirfl.)` : ''}
                </option>
              ))}
            </Select>
            <Select
              value={filters.categoryId ?? ''}
              onChange={(e) => set({ categoryId: e.currentTarget.value || undefined })}
              aria-label="Sía eftir undirflokki"
              disabled={subcategories.length === 0}
            >
              <option value="">{subcategories.length ? 'Allir undirflokkar' : 'Engir undirflokkar'}</option>
              {subcategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                  {c.hidden ? ' (falinn)' : ''}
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
          <Flex gap={2} align="center" wrap="wrap" role="group" aria-label="Fleiri síur">
            {FLAGS.map((f) => {
              const on = Boolean(filters[f.key]);
              return (
                <Flex
                  key={f.key}
                  as="label"
                  gap={2}
                  align="center"
                  style={{
                    cursor: 'pointer',
                    minHeight: 36,
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: `1px solid ${on ? C.accentSteel : C.borderStrong}`,
                    background: on ? 'rgba(143,184,222,0.16)' : 'transparent',
                  }}
                >
                  <Checkbox checked={on} onChange={(e) => set({ [f.key]: e.currentTarget.checked || undefined })} />
                  <Text size={1}>{f.label}</Text>
                </Flex>
              );
            })}
            {anyFilter ? <Button icon={ResetIcon} text="Hreinsa síur" mode="bleed" fontSize={1} padding={3} onClick={resetFilters} /> : null}
          </Flex>
        </Stack>
      </Card>

      {state.status === 'ready' && items.length > 0 ? (
        <BulkToolbar
          selected={selectedItems}
          pageCount={paged.items.length}
          pageAllSelected={pageState === 'all'}
          matchingCount={filtered.length}
          isAdmin={isAdmin}
          onSelectPage={() => setSelection((s) => selectPage(s, paged.items))}
          onSelectAllMatching={() => setSelection(selectAllMatching(filtered))}
          onClear={() => setSelection(clearSelection())}
          onAction={setDialog}
        />
      ) : null}

      {state.status === 'loading' ? <Loading label="Sæki vörur…" /> : null}
      {state.status === 'error' ? <ErrorNotice message={state.message} onRetry={reload} /> : null}

      {state.status === 'ready' && items.length === 0 ? (
        <EmptyState icon={PackageIcon} title="Engar vörur enn" action={<Button icon={AddIcon} text="Búa til fyrstu vöruna" tone="primary" onClick={() => nav.create('product')} />}>
          Hér birtast allar vörur með mynd, verði og stöðu. Ný vara bíður samþykkis stjórnanda áður en hún birtist á vefnum.
        </EmptyState>
      ) : null}

      {state.status === 'ready' && items.length > 0 && filtered.length === 0 ? (
        <EmptyState icon={SearchIcon} title="Engin vara passar við leitina" action={<Button text="Hreinsa síur" mode="ghost" onClick={resetFilters} />}>
          Prófaðu að leita að öðru orði eða hreinsa síurnar.
        </EmptyState>
      ) : null}

      {paged.items.length > 0 && view === 'grid' ? (
        <Grid gridTemplateColumns={[1, 1, 2, 3, 4]} gap={3}>
          {paged.items.map((item) => {
            const selected = selection.has(item.id);
            return (
              <Card
                key={item.id}
                radius={3}
                overflow="hidden"
                shadow={1}
                style={{ border: selected ? `2px solid ${C.accentSteel}` : `1px solid ${C.borderStrong}`, background: C.card }}
              >
                <Box style={{ position: 'relative', aspectRatio: '1 / 1', background: C.bgDeep }}>
                  <Thumb src={assetRefToUrl(item.imageRef, projectId, dataset, 400)} alt={item.title} size="100%" radius={0} />
                  <Flex
                    as="label"
                    align="center"
                    justify="center"
                    style={{
                      position: 'absolute',
                      top: 6,
                      left: 6,
                      width: 40,
                      height: 40,
                      borderRadius: 8,
                      cursor: 'pointer',
                      background: 'rgba(8,13,20,0.82)',
                      border: `1px solid ${C.borderStrong}`,
                    }}
                  >
                    {selectBox(item)}
                  </Flex>
                  <Flex gap={1} wrap="wrap" justify="flex-end" style={{ position: 'absolute', top: 8, right: 8, left: 54 }}>
                    {item.sale.active ? (
                      <Badge tone="critical" padding={2} fontSize={0}>
                        Tilboð{item.sale.percent ? ` −${item.sale.percent}%` : ''}
                      </Badge>
                    ) : null}
                    {item.availability === 'out_of_stock' ? (
                      <Badge tone="caution" padding={2} fontSize={0}>
                        Uppseld
                      </Badge>
                    ) : null}
                  </Flex>
                </Box>
                <Stack gap={3} padding={3}>
                  <Text weight="semibold" size={1} textOverflow="ellipsis" title={item.title}>
                    {item.title}
                  </Text>
                  <CategoryLine item={item} />
                  <PriceLine item={item} />
                  <Flex gap={1} wrap="wrap">
                    <PublicationBadge state={item.publication} />
                    <ApprovalBadge state={item.approval} />
                    <FlagBadges item={item} />
                  </Flex>
                  <IssueLine item={item} visibility={visibility.get(item.id)} />
                  <Text size={0} muted>
                    {AVAILABILITY_LABELS[item.availability ?? ''] ?? 'Framboð óskráð'} · Breytt {formatDate(item.updatedAt)}
                  </Text>
                  <Flex gap={2}>
                    <Button icon={EditIcon} text="Breyta" tone="primary" mode="ghost" fontSize={1} padding={3} style={{ flex: 1 }} onClick={() => nav.edit(item.id, 'product')} />
                    <Button icon={EyeOpenIcon} mode="ghost" fontSize={1} padding={3} title="Forskoða" aria-label={`Forskoða ${item.title}`} onClick={() => openPreview(item)} />
                  </Flex>
                </Stack>
              </Card>
            );
          })}
        </Grid>
      ) : null}

      {paged.items.length > 0 && view === 'table' ? (
        <Card radius={3} border style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 1180 }}>
            <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Vörulisti</caption>
            <thead>
              <tr>
                <th scope="col" style={TH}>
                  <Checkbox
                    checked={pageState === 'all'}
                    indeterminate={pageState === 'some'}
                    onChange={togglePage}
                    aria-label={pageState === 'all' ? 'Afvelja allar á síðunni' : 'Velja allar á síðunni'}
                  />
                </th>
                {['Mynd', 'Heiti', 'Flokkar', 'Verð', 'Framboð', 'Tilboð', 'Birting', 'Samþykki', 'Breytt', 'Aðgerðir'].map((h) => (
                  <th key={h} scope="col" style={TH}>
                    <Text size={1} weight="semibold" muted>
                      {h}
                    </Text>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paged.items.map((item) => (
                <tr key={item.id} style={{ borderBottom: `1px solid ${C.border}`, background: selection.has(item.id) ? 'rgba(143,184,222,0.08)' : undefined }}>
                  <td style={{ ...TD, width: 44 }}>{selectBox(item)}</td>
                  <td style={{ ...TD, width: 56 }}>
                    <Thumb src={assetRefToUrl(item.imageRef, projectId, dataset, 96)} alt={item.title} size={44} />
                  </td>
                  <td style={{ ...TD, maxWidth: 260 }}>
                    <Stack gap={2}>
                      <Text size={1} weight="semibold" textOverflow="ellipsis" title={item.title}>
                        {item.title}
                      </Text>
                      <Flex gap={1} wrap="wrap">
                        <FlagBadges item={item} />
                      </Flex>
                      <IssueLine item={item} visibility={visibility.get(item.id)} />
                    </Stack>
                  </td>
                  <td style={{ ...TD, maxWidth: 200 }}>
                    <CategoryLine item={item} />
                  </td>
                  <td style={{ ...TD, whiteSpace: 'nowrap' }}>
                    <PriceLine item={item} compact />
                  </td>
                  <td style={{ ...TD, whiteSpace: 'nowrap' }}>
                    <Badge tone={item.availability === 'out_of_stock' ? 'caution' : item.availability === 'in_stock' ? 'positive' : 'default'} padding={2} fontSize={0}>
                      {AVAILABILITY_LABELS[item.availability ?? ''] ?? 'Óskráð'}
                    </Badge>
                  </td>
                  <td style={{ ...TD, maxWidth: 170 }}>
                    <Text size={1} style={{ color: item.sale.active ? '#FCA5A5' : C.silver }}>
                      {item.sale.label}
                    </Text>
                  </td>
                  <td style={{ ...TD, whiteSpace: 'nowrap' }}>
                    <PublicationBadge state={item.publication} />
                  </td>
                  <td style={{ ...TD, whiteSpace: 'nowrap' }}>
                    <ApprovalBadge state={item.approval} />
                  </td>
                  <td style={{ ...TD, whiteSpace: 'nowrap' }}>
                    <Text size={1} muted>
                      {formatDate(item.updatedAt)}
                    </Text>
                  </td>
                  <td style={{ ...TD, whiteSpace: 'nowrap' }}>
                    <Flex gap={1}>
                      <Button icon={EditIcon} text="Breyta" mode="ghost" fontSize={1} padding={2} onClick={() => nav.edit(item.id, 'product')} />
                      <Button icon={EyeOpenIcon} mode="bleed" fontSize={1} padding={2} aria-label={`Forskoða ${item.title}`} title="Forskoða" onClick={() => openPreview(item)} />
                    </Flex>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      {paged.pages > 1 ? (
        <Flex justify="center" align="center" gap={3}>
          <Button text="Fyrri" mode="ghost" padding={3} disabled={paged.page <= 1} onClick={() => setPage(paged.page - 1)} />
          <Text size={1} muted>
            Síða {paged.page} af {paged.pages}
          </Text>
          <Button text="Næsta" mode="ghost" padding={3} disabled={paged.page >= paged.pages} onClick={() => setPage(paged.page + 1)} />
        </Flex>
      ) : null}

      {dialog ? (
        <BulkDialog
          action={dialog}
          selected={selectedItems}
          categories={categories}
          isAdmin={isAdmin}
          onClose={() => setDialog(null)}
          onFinished={(summary) => {
            // Keep only what did not succeed selected, so it can be fixed and retried.
            const ok = new Set(summary.results.filter((r) => r.status === 'succeeded').map((r) => r.id));
            setSelection((s) => pruneSelection(new Set([...s].filter((id) => !ok.has(id))), items));
            void reload();
          }}
        />
      ) : null}
    </ToolPage>
  );
}

const TH = { textAlign: 'left', padding: '10px 12px', borderBottom: `1px solid ${C.borderStrong}`, whiteSpace: 'nowrap' } as const;
const TD = { padding: '8px 12px', verticalAlign: 'middle' } as const;

function CategoryLine({ item }: { item: CatalogItem }) {
  if (!item.categoryNames.length) {
    return (
      <Text size={1} style={{ color: '#FBBF24' }}>
        Enginn flokkur
      </Text>
    );
  }
  const primaryIndex = item.primaryCategoryId ? item.categoryIds.indexOf(item.primaryCategoryId) : -1;
  return (
    <Text size={1} muted textOverflow="ellipsis" title={item.categoryNames.join(', ')}>
      {item.categoryNames.map((name, i) => (
        <span key={`${name}-${i}`}>
          {i ? ', ' : ''}
          {i === primaryIndex ? <strong style={{ color: C.text }}>{name}</strong> : name}
        </span>
      ))}
    </Text>
  );
}

function PriceLine({ item, compact }: { item: CatalogItem; compact?: boolean }) {
  if (item.sale.active && item.salePrice !== undefined) {
    return (
      <Flex gap={2} align="baseline" wrap="wrap">
        <Text size={1} weight="semibold" style={{ color: '#FCA5A5' }}>
          {formatIsk(item.salePrice)}
        </Text>
        <Text size={compact ? 0 : 1} muted style={{ textDecoration: 'line-through' }}>
          {formatIsk(item.price)}
        </Text>
        {item.sale.percent ? (
          <Text size={0} style={{ color: '#FCA5A5' }}>
            −{item.sale.percent}%
          </Text>
        ) : null}
      </Flex>
    );
  }
  return (
    <Text size={1} weight="semibold" style={{ color: item.price === undefined ? '#FBBF24' : undefined }}>
      {item.price === undefined ? 'Verð vantar' : formatIsk(item.price)}
    </Text>
  );
}

function FlagBadges({ item }: { item: CatalogItem }) {
  return (
    <>
      {item.legalExcluded ? (
        <Badge tone="caution" padding={2} fontSize={0} title="Vara af gamla vefnum sem lögfræðingur og eigandi þurfa að staðfesta. Hún er aldrei birt eða samþykkt í fjöldaaðgerðum.">
          {LEGAL_EXCLUSION_REASON}
        </Badge>
      ) : null}
      {item.hidden ? (
        <Badge tone="default" padding={2} fontSize={0}>
          Falin á vefnum
        </Badge>
      ) : null}
      {item.archived ? (
        <Badge tone="default" padding={2} fontSize={0}>
          Í geymslu
        </Badge>
      ) : null}
      {item.isNew ? (
        <Badge tone="primary" padding={2} fontSize={0}>
          Ný vara
        </Badge>
      ) : null}
      {item.featured ? (
        <Badge tone="primary" padding={2} fontSize={0}>
          Valin á forsíðu
        </Badge>
      ) : null}
    </>
  );
}

const VISIBILITY_COLOR: Partial<Record<SiteVisibility['kind'], string>> = { restriction: '#FBBF24', draft: '#94A3B8', unapproved: '#94A3B8', unsigned: '#FBBF24' };

/** "Hvers vegna ekki á vefnum": a documented restriction, an editorial state, or a technical fault (red). */
function VisibilityLine({ visibility }: { visibility: SiteVisibility }) {
  return (
    <>
      {visibility.kind === 'shown' ? null : (
        <Text size={0} style={{ color: VISIBILITY_COLOR[visibility.kind] ?? '#CBD5E1', lineHeight: 1.5 }}>
          {visibility.shown ? '' : 'Ekki á vefnum: '}
          {visibility.reason}
        </Text>
      )}
      {visibility.categoryNotes.map((note) => (
        <Text key={note} size={0} style={{ color: note.startsWith('Tæknileg') ? '#F87171' : '#CBD5E1', lineHeight: 1.5 }}>
          {note}
        </Text>
      ))}
    </>
  );
}

function IssueLine({ item, visibility }: { item: CatalogItem; visibility?: SiteVisibility }) {
  const issues: string[] = [];
  if (item.imageCount === 0) issues.push('Vantar mynd');
  else if (item.imagesWithAlt === 0) issues.push('Vantar lýsingu á mynd');
  if (item.translationGaps > 0) issues.push('Vantar þýðingu');
  if (item.needsReview && !item.legalExcluded) issues.push('Þarf yfirferð');
  if (item.publication !== 'published' && !item.legalExcluded) {
    const missing = publishProblems(item).filter((m) => m !== 'mynd' && m !== 'lýsingu á mynd');
    if (missing.length) issues.push(`Ekki hægt að birta: vantar ${missing.join(', ')}`);
  }
  return (
    <>
      {visibility ? <VisibilityLine visibility={visibility} /> : null}
      {issues.length ? (
        <Text size={0} style={{ color: '#FBBF24', lineHeight: 1.5 }}>
          {issues.join(' · ')}
        </Text>
      ) : null}
    </>
  );
}
