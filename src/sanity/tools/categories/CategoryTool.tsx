import { AddIcon } from '@sanity/icons/Add';
import { ArrowDownIcon } from '@sanity/icons/ArrowDown';
import { ArrowUpIcon } from '@sanity/icons/ArrowUp';
import { EditIcon } from '@sanity/icons/Edit';
import { EyeClosedIcon } from '@sanity/icons/EyeClosed';
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { SearchIcon } from '@sanity/icons/Search';
import { TagIcon } from '@sanity/icons/Tag';
import { WarningOutlineIcon } from '@sanity/icons/WarningOutline';
import { Badge, Box, Button, Card, Dialog, Flex, Grid, Select, Stack, Text, TextInput, type BadgeTone } from '@sanity/ui';
import { useToast } from '@sanity/ui/toast';
import { useMemo, useState } from 'react';
import { useClient } from 'sanity';
import { apiVersion, dataset, projectId } from '../../env';
import { errorMessage, requestRevalidation, type FetchLike } from '../../lib/bulk-ops';
import {
  buildCategoryInfos,
  buildCategoryTree,
  byOrderThenTitle,
  categoryStatusLabels,
  newCategoryDraft,
  nextOrder,
  productCounts,
  reorderSiblings,
  visibilityPatch,
  type CategoryInfo,
} from '../../lib/category-admin';
import { assetRefToUrl, buildCatalogItems, fold, groupDocuments } from '../../lib/content-health';
import { MIDNIGHT_STEEL as C } from '../../theme';
import { EmptyState, ErrorNotice, Loading, ToolPage, Thumb, useContentDocs, useStudioNav } from '../shared';

type StatusFilter = 'all' | 'published' | 'drafts' | 'hidden' | 'archived';
const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Allir' },
  { value: 'published', label: 'Birtir' },
  { value: 'drafts', label: 'Drög' },
  { value: 'hidden', label: 'Faldir' },
  { value: 'archived', label: 'Í geymslu' },
];

const matchesStatus = (c: CategoryInfo, f: StatusFilter) =>
  f === 'all' ||
  (f === 'published' && c.publication !== 'draft') ||
  (f === 'drafts' && c.publication !== 'published') ||
  (f === 'hidden' && c.hidden) ||
  (f === 'archived' && c.archived);

/** "Flokkar": every category (drafts, published, hidden, archived) as a parent → subcategory tree. */
export function CategoryTool() {
  const { state, reload } = useContentDocs();
  const nav = useStudioNav();
  const toast = useToast();
  const client = useClient({ apiVersion });
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [createFor, setCreateFor] = useState<{ parentId?: string } | null>(null);

  const { categories, counts, liveCounts } = useMemo(() => {
    if (state.status !== 'ready') return { categories: [] as CategoryInfo[], counts: new Map(), liveCounts: new Map() };
    const entries = groupDocuments(state.data);
    const cats = buildCategoryInfos(entries);
    const products = buildCatalogItems(entries, new Map(cats.map((c) => [c.id, c.title]))).filter((p) => !p.archived);
    const live = products.filter((p) => p.hasPublished && p.approval === 'approved' && !p.hidden);
    return { categories: cats, counts: productCounts(cats, products), liveCounts: productCounts(cats, live) };
  }, [state]);

  const tree = useMemo(() => buildCategoryTree(categories), [categories]);
  const q = search.trim() ? fold(search.trim()) : '';
  const visibleTree = tree
    .map((node) => {
      const hit = (c: CategoryInfo) => (!q || fold(`${c.title} ${c.slug ?? ''}`).includes(q)) && matchesStatus(c, status);
      const children = node.children.filter(hit);
      return hit(node.category) || children.length ? { ...node, children, dimmed: !hit(node.category) } : null;
    })
    .filter((n): n is NonNullable<typeof n> => n !== null);

  const rootSiblings = tree.map((n) => n.category);
  const childSiblings = (parentId: string) => tree.find((n) => n.category.id === parentId)?.children ?? [];

  /** Patch draft (if any) AND published (if any): order and visibility are not part of any approval. */
  const patchCategory = async (updates: { category: CategoryInfo; set: Record<string, unknown> }[], label: string) => {
    const tx = client.transaction();
    for (const { category, set } of updates) {
      if (category.publication !== 'draft') tx.patch(category.id, (p) => p.set(set));
      if (category.draftId) tx.patch(category.draftId, (p) => p.set(set));
    }
    await tx.commit({ tag: 'owner-tools.categories', visibility: 'async' });
    const touchesWebsite = updates.some((u) => u.category.publication !== 'draft');
    const revalidation = touchesWebsite ? await requestRevalidation(client.config().token, fetch as unknown as FetchLike) : null;
    toast.push({
      status: revalidation && !revalidation.ok ? 'warning' : 'success',
      title: label,
      ...(revalidation ? { description: revalidation.message } : {}),
    });
    void reload();
  };

  const move = async (c: CategoryInfo, siblings: CategoryInfo[], direction: -1 | 1) => {
    const changes = reorderSiblings(siblings, c.id, direction);
    if (!changes.length) return;
    setBusy(c.id);
    try {
      const byId = new Map(categories.map((x) => [x.id, x]));
      await patchCategory(
        changes.map((ch) => ({ category: byId.get(ch.id)!, set: { order: ch.order } })),
        `„${c.title}“ færður ${direction < 0 ? 'upp' : 'niður'}`,
      );
    } catch (err) {
      toast.push({ status: 'error', title: 'Ekki tókst að breyta röð', description: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  };

  const toggleHidden = async (c: CategoryInfo) => {
    setBusy(c.id);
    try {
      await patchCategory([{ category: c, set: visibilityPatch(c.hidden) }], c.hidden ? `„${c.title}“ er sýnilegur` : `„${c.title}“ er falinn`);
    } catch (err) {
      toast.push({ status: 'error', title: 'Ekki tókst að breyta sýnileika', description: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  };

  const row = (c: CategoryInfo, siblings: CategoryInfo[], opts: { child?: boolean; warning?: string; dimmed?: boolean; childCount?: number }) => {
    const sorted = [...siblings].sort(byOrderThenTitle);
    const index = sorted.findIndex((x) => x.id === c.id);
    const count = counts.get(c.id) ?? { direct: 0, total: 0 };
    const live = liveCounts.get(c.id) ?? { direct: 0, total: 0 };
    const labels = categoryStatusLabels(c);
    return (
      <Card
        key={c.id}
        padding={3}
        radius={3}
        style={{
          marginLeft: opts.child ? 'clamp(16px, 4vw, 40px)' : 0,
          background: opts.child ? C.surface : C.card,
          border: `1px solid ${C.borderStrong}`,
          borderLeft: opts.child ? `3px solid ${C.accent}` : `1px solid ${C.borderStrong}`,
          opacity: opts.dimmed ? 0.7 : 1,
        }}
      >
        <Flex gap={3} align={['flex-start', 'center']} direction={['column', 'column', 'row']}>
          <Flex gap={3} align="center" flex={1} style={{ minWidth: 0, width: '100%' }}>
            <Thumb src={assetRefToUrl(c.imageRef, projectId, dataset, 96)} alt={c.title} size={48} />
            <Stack gap={2} flex={1} style={{ minWidth: 0 }}>
              <Flex gap={2} align="center" wrap="wrap">
                <Text size={2} weight="semibold" textOverflow="ellipsis">
                  {c.title}
                </Text>
                {labels.map((l) => (
                  <Badge key={l} tone={labelTone(l)} padding={2} fontSize={0}>
                    {l}
                  </Badge>
                ))}
              </Flex>
              <Text size={1} style={{ color: C.silverStrong }}>
                {c.slug ? `/${c.slug}` : 'Vefslóð vantar'} · {count.direct} {count.direct === 1 ? 'vara' : 'vörur'}
                {opts.childCount ? ` (${count.total} með undirflokkum)` : ''} · {live.total} á vefnum · Röð {c.order}
              </Text>
              {opts.warning ? (
                <Flex gap={2} align="center">
                  <Text size={1} style={{ color: '#FBBF24' }}>
                    <WarningOutlineIcon />
                  </Text>
                  <Text size={1} style={{ color: '#FBBF24' }}>
                    {opts.warning}
                  </Text>
                </Flex>
              ) : null}
            </Stack>
          </Flex>
          <Flex gap={2} wrap="wrap" justify={['flex-start', 'flex-start', 'flex-end']}>
            <Button
              icon={ArrowUpIcon}
              mode="ghost"
              padding={3}
              aria-label={`Færa ${c.title} upp`}
              title="Færa upp"
              disabled={busy !== null || index <= 0}
              onClick={() => void move(c, siblings, -1)}
            />
            <Button
              icon={ArrowDownIcon}
              mode="ghost"
              padding={3}
              aria-label={`Færa ${c.title} niður`}
              title="Færa niður"
              disabled={busy !== null || index < 0 || index >= sorted.length - 1}
              onClick={() => void move(c, siblings, 1)}
            />
            <Button
              icon={c.hidden ? EyeOpenIcon : EyeClosedIcon}
              text={c.hidden ? 'Sýna' : 'Fela'}
              mode="ghost"
              padding={3}
              fontSize={1}
              aria-label={c.hidden ? `Sýna ${c.title} á vefnum` : `Fela ${c.title} á vefnum`}
              disabled={busy !== null}
              onClick={() => void toggleHidden(c)}
            />
            {!opts.child ? (
              <Button icon={AddIcon} text="Undirflokkur" mode="ghost" padding={3} fontSize={1} aria-label={`Nýr undirflokkur í ${c.title}`} onClick={() => setCreateFor({ parentId: c.id })} />
            ) : null}
            <Button icon={EditIcon} text="Breyta" tone="primary" mode="ghost" padding={3} fontSize={1} aria-label={`Breyta ${c.title}`} onClick={() => nav.edit(c.id, 'category')} />
          </Flex>
        </Flex>
      </Card>
    );
  };

  const stats = {
    total: categories.length,
    drafts: categories.filter((c) => c.publication === 'draft').length,
    hidden: categories.filter((c) => c.hidden).length,
    archived: categories.filter((c) => c.archived).length,
  };

  return (
    <ToolPage
      icon={TagIcon}
      title="Flokkar"
      description={
        state.status === 'ready'
          ? `${stats.total} flokkar · ${stats.drafts} drög · ${stats.hidden} faldir · ${stats.archived} í geymslu`
          : 'Vöruflokkar, undirflokkar, röð og sýnileiki.'
      }
      actions={<Button icon={AddIcon} text="Nýr flokkur" tone="primary" onClick={() => setCreateFor({})} />}
    >
      <Card padding={[3, 4]} radius={4} border>
        <Grid gridTemplateColumns={[1, 1, 2]} gap={3}>
          <TextInput
            icon={SearchIcon}
            placeholder="Leita að flokki…"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            clearButton={Boolean(search)}
            onClear={() => setSearch('')}
            aria-label="Leita að flokki"
          />
          <Flex gap={2} wrap="wrap" role="group" aria-label="Sía eftir stöðu">
            {STATUS_FILTERS.map((f) => (
              <Button
                key={f.value}
                text={f.label}
                mode={status === f.value ? 'default' : 'ghost'}
                tone={status === f.value ? 'primary' : undefined}
                fontSize={1}
                padding={3}
                aria-pressed={status === f.value}
                onClick={() => setStatus(f.value)}
              />
            ))}
          </Flex>
        </Grid>
      </Card>

      <Card padding={3} radius={3} style={{ background: C.card, border: `1px solid ${C.border}` }}>
        <Text size={1} style={{ color: C.silverStrong, lineHeight: 1.6 }}>
          Röðin hér er röðin í valmynd og síum vefsins. Notaðu örvarnar til að færa flokk upp eða niður innan síns stigs. „Fela“
          felur flokkinn alveg á vefnum strax (síðu hans, valmynd, síur og undirflokka); vörurnar sjálfar haldast í öðrum
          flokkum sínum. Nýr flokkur verður til sem drög – opnaðu hann, bættu við
          lýsingu og mynd og smelltu á „Publish“.
        </Text>
      </Card>

      {state.status === 'loading' ? <Loading label="Sæki flokka…" /> : null}
      {state.status === 'error' ? <ErrorNotice message={state.message} onRetry={reload} /> : null}

      {state.status === 'ready' && categories.length === 0 ? (
        <EmptyState icon={TagIcon} title="Engir flokkar enn" action={<Button icon={AddIcon} text="Búa til fyrsta flokkinn" tone="primary" onClick={() => setCreateFor({})} />}>
          Flokkar raða vörunum á vefnum. Byrjaðu á aðalflokkum og bættu svo við undirflokkum.
        </EmptyState>
      ) : null}

      {state.status === 'ready' && categories.length > 0 && visibleTree.length === 0 ? (
        <EmptyState icon={SearchIcon} title="Enginn flokkur passar" action={<Button text="Hreinsa síur" mode="ghost" onClick={() => (setSearch(''), setStatus('all'))} />} />
      ) : null}

      {visibleTree.length ? (
        <Stack gap={3} role="tree" aria-label="Flokkatré">
          {visibleTree.map((node) => (
            <Stack key={node.category.id} gap={2} role="treeitem" aria-expanded={node.children.length ? true : undefined} aria-selected={false}>
              {row(node.category, rootSiblings, { ...(node.warning ? { warning: node.warning } : {}), dimmed: node.dimmed, childCount: childSiblings(node.category.id).length })}
              {node.children.length ? (
                <Stack gap={2} role="group">
                  {node.children.map((child) => row(child, childSiblings(node.category.id), { child: true }))}
                </Stack>
              ) : null}
            </Stack>
          ))}
        </Stack>
      ) : null}

      {createFor ? (
        <CreateCategoryDialog
          categories={categories}
          initialParentId={createFor.parentId}
          onClose={() => setCreateFor(null)}
          onCreated={(id) => {
            setCreateFor(null);
            void reload();
            nav.edit(id, 'category');
          }}
        />
      ) : null}
    </ToolPage>
  );
}

function labelTone(label: string): BadgeTone {
  if (label === 'Birt') return 'positive';
  if (label === 'Drög' || label === 'Birt með óbirtum breytingum') return 'caution';
  return 'default';
}

function CreateCategoryDialog({
  categories,
  initialParentId,
  onClose,
  onCreated,
}: {
  categories: CategoryInfo[];
  initialParentId?: string;
  onClose: () => void;
  onCreated: (publishedId: string) => void;
}) {
  const client = useClient({ apiVersion });
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [parentId, setParentId] = useState(initialParentId ?? '');
  const [saving, setSaving] = useState(false);
  const roots = categories.filter((c) => !c.parentId).sort(byOrderThenTitle);
  const parent = categories.find((c) => c.id === parentId);
  const siblings = categories.filter((c) => (parentId ? c.parentId === parentId : !c.parentId));
  const valid = title.trim().length >= 2;

  const create = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      const doc = newCategoryDraft({ title, existingIds: categories.flatMap((c) => [c.id]), ...(parent ? { parent } : {}), order: nextOrder(siblings) });
      await client.create(doc as never, { tag: 'owner-tools.categories' });
      toast.push({ status: 'success', title: `Drög að „${title.trim()}“ búin til`, description: 'Bættu við lýsingu og mynd og smelltu svo á „Publish“.' });
      onCreated(doc._id.replace(/^drafts\./, ''));
    } catch (err) {
      toast.push({ status: 'error', title: 'Ekki tókst að búa til flokk', description: errorMessage(err) });
      setSaving(false);
    }
  };

  return (
    <Dialog
      id="create-category-dialog"
      header={parent ? `Nýr undirflokkur í „${parent.title}“` : 'Nýr flokkur'}
      onClose={saving ? undefined : onClose}
      width={1}
      footer={
        <Flex gap={2} justify="flex-end" padding={3}>
          <Button text="Hætta við" mode="ghost" padding={3} disabled={saving} onClick={onClose} />
          <Button icon={AddIcon} text={saving ? 'Bý til…' : 'Búa til drög'} tone="primary" padding={3} disabled={!valid || saving} onClick={() => void create()} />
        </Flex>
      }
    >
      <Box padding={4} as="form" onSubmit={(e) => (e.preventDefault(), void create())}>
        <Stack gap={4}>
          <Stack gap={2}>
            <Text as="label" htmlFor="new-category-title" size={1} weight="semibold">
              Heiti flokks (íslenska)
            </Text>
            <TextInput id="new-category-title" value={title} onChange={(e) => setTitle(e.currentTarget.value)} placeholder="T.d. Ilmkerti" autoFocus />
          </Stack>
          <Stack gap={2}>
            <Text as="label" htmlFor="new-category-parent" size={1} weight="semibold">
              Yfirflokkur
            </Text>
            <Select id="new-category-parent" value={parentId} onChange={(e) => setParentId(e.currentTarget.value)}>
              <option value="">Enginn – þetta er aðalflokkur</option>
              {roots.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                  {c.hidden ? ' (falinn)' : ''}
                  {c.publication === 'draft' ? ' (drög)' : ''}
                </option>
              ))}
            </Select>
            <Text size={1} muted>
              Aðeins tvö stig: undirflokkur getur ekki haft eigin undirflokka.
            </Text>
          </Stack>
          <Text size={1} style={{ color: C.silverStrong, lineHeight: 1.6 }}>
            Flokkurinn verður til sem óbirt drög og opnast svo í ritlinum. Hann birtist ekki á vefnum fyrr en þú smellir á „Publish“.
          </Text>
        </Stack>
      </Box>
    </Dialog>
  );
}
