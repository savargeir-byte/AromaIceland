import { ArchiveIcon } from '@sanity/icons/Archive';
import { CheckmarkCircleIcon } from '@sanity/icons/CheckmarkCircle';
import { CloseCircleIcon } from '@sanity/icons/CloseCircle';
import { EyeClosedIcon } from '@sanity/icons/EyeClosed';
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { PublishIcon } from '@sanity/icons/Publish';
import { RemoveCircleIcon } from '@sanity/icons/RemoveCircle';
import { ResetIcon } from '@sanity/icons/Reset';
import { TagIcon } from '@sanity/icons/Tag';
import { UnpublishIcon } from '@sanity/icons/Unpublish';
import { WarningOutlineIcon } from '@sanity/icons/WarningOutline';
import { Badge, Box, Button, Card, Dialog, Flex, Radio, Select, Stack, Text } from '@sanity/ui';
import { Tooltip } from '@sanity/ui/tooltip';
import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { useClient } from 'sanity';
import { apiVersion } from '../../env';
import {
  BULK_ACTIONS,
  planBulk,
  planSummary,
  runBulk,
  type BulkActionId,
  type BulkClient,
  type BulkContext,
  type BulkItemResult,
  type BulkRunSummary,
} from '../../lib/bulk-ops';
import type { CategoryInfo } from '../../lib/category-admin';
import { buildCategoryTree } from '../../lib/category-admin';
import type { CatalogItem } from '../../lib/content-health';
import { LEGAL_EXCLUSION_REASON } from '../../lib/legal-exclusions';
import { useAdminLocale, useT } from '../../admin/i18n';
import { MIDNIGHT_STEEL as C } from '../../theme';

/** Approvals are signed by the deployment that serves this Studio (its APPROVAL_SIGNING_SECRET). */
const IS_PRODUCTION_SITE = process.env.NEXT_PUBLIC_SITE_ENV === 'production';

/** What the toolbar can open: a bulk action, or the category dialog (add / remove). */
export type ToolbarAction = Exclude<BulkActionId, 'addCategory' | 'removeCategory'> | 'category';

const ICONS: Record<ToolbarAction, ComponentType> = {
  publish: PublishIcon,
  approve: CheckmarkCircleIcon,
  unpublish: UnpublishIcon,
  archive: ArchiveIcon,
  restore: ResetIcon,
  category: TagIcon,
  markSoldOut: RemoveCircleIcon,
  markInStock: CheckmarkCircleIcon,
  hide: EyeClosedIcon,
  show: EyeOpenIcon,
};

const GROUPS: { title: string; actions: ToolbarAction[] }[] = [
  { title: 'Birting', actions: ['publish', 'approve', 'unpublish'] },
  { title: 'Á vefnum', actions: ['hide', 'show', 'archive', 'restore'] },
  {
    title: 'Framboð og flokkar',
    actions: ['markSoldOut', 'markInStock', 'category'],
  },
];

/* -------------------------------------------------------------------------- */
/* Toolbar                                                                     */
/* -------------------------------------------------------------------------- */

const GROUP_TITLES_EN: Record<string, string> = {
  Birting: 'Publishing',
  'Á vefnum': 'On the site',
  'Framboð og flokkar': 'Stock and categories',
};
const ACTION_LABELS_EN: Partial<Record<BulkActionId, string>> = {
  publish: 'Publish selected',
  approve: 'Approve selected',
  unpublish: 'Unpublish selected',
  archive: 'Archive selected',
  restore: 'Restore selected',
  markSoldOut: 'Mark sold out',
  markInStock: 'Mark in stock',
  hide: 'Hide selected',
  show: 'Show selected',
};

/**
 * The action buttons, grouped. `stacked` (phones): full-width buttons with the
 * plan summary written under each one, since a tooltip cannot be hovered on touch.
 */
function ActionGroups({
  selected,
  isAdmin,
  onAction,
  stacked,
}: {
  selected: CatalogItem[];
  isAdmin: boolean;
  onAction: (action: ToolbarAction) => void;
  stacked?: boolean;
}) {
  const t = useT();
  const { locale } = useAdminLocale();
  const ctx: BulkContext = { isAdmin };
  const labelOf = (a: BulkActionId) => (locale === 'en' && ACTION_LABELS_EN[a]) || BULK_ACTIONS[a].label;
  return (
    <Flex gap={4} wrap="wrap" direction={stacked ? 'column' : 'row'}>
      {GROUPS.map((g) => (
        <Stack key={g.title} gap={2} role="group" aria-label={g.title}>
          <Text
            size={0}
            weight="semibold"
            style={{
              color: C.silverStrong,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            {locale === 'en' ? GROUP_TITLES_EN[g.title] : g.title}
          </Text>
          <Flex gap={2} wrap="wrap" direction={stacked ? 'column' : 'row'}>
            {g.actions
              .filter((a) => a !== 'approve' || isAdmin)
              .map((a) => {
                if (a === 'category') {
                  return (
                    <Button
                      key={a}
                      icon={ICONS[a]}
                      text={t('Breyta flokki', 'Change category')}
                      mode="ghost"
                      fontSize={stacked ? 2 : 1}
                      padding={3}
                      justify={stacked ? 'flex-start' : undefined}
                      onClick={() => onAction(a)}
                    />
                  );
                }
                const plan = planBulk(a, selected, ctx);
                const meta = BULK_ACTIONS[a];
                const label = `${labelOf(a)} (${plan.eligible.length})`;
                const button = (
                  <Button
                    icon={ICONS[a]}
                    text={label}
                    tone={plan.eligible.length ? (meta.tone === 'default' ? undefined : meta.tone) : undefined}
                    mode={plan.eligible.length ? 'ghost' : 'bleed'}
                    fontSize={stacked ? 2 : 1}
                    padding={3}
                    justify={stacked ? 'flex-start' : undefined}
                    aria-label={`${labelOf(a)}: ${planSummary(plan)}`}
                    onClick={() => onAction(a)}
                  />
                );
                if (stacked) {
                  return (
                    <Stack key={a} gap={2}>
                      {button}
                      <Box paddingX={2}>
                        <Text size={0} muted>
                          {planSummary(plan)}
                        </Text>
                      </Box>
                    </Stack>
                  );
                }
                return (
                  <Tooltip
                    key={a}
                    portal
                    placement="top"
                    content={
                      <Box padding={2} style={{ maxWidth: 320 }}>
                        <Text size={1}>{planSummary(plan)}</Text>
                      </Box>
                    }
                  >
                    {button}
                  </Tooltip>
                );
              })}
          </Flex>
        </Stack>
      ))}
    </Flex>
  );
}

export function BulkToolbar({
  selected,
  pageCount,
  pageAllSelected,
  matchingCount,
  isAdmin,
  onSelectPage,
  onSelectAllMatching,
  onClear,
  onAction,
  compact,
}: {
  selected: CatalogItem[];
  pageCount: number;
  pageAllSelected: boolean;
  matchingCount: number;
  isAdmin: boolean;
  onSelectPage: () => void;
  onSelectAllMatching: () => void;
  onClear: () => void;
  onAction: (action: ToolbarAction) => void;
  /** Phones: selection shortcuts inline, and a bar pinned to the bottom with one "Aðgerðir" button. */
  compact?: boolean;
}) {
  const t = useT();
  const n = selected.length;
  const [sheet, setSheet] = useState(false);
  const selectedText = n === 1 ? t('1 vara valin', '1 product selected') : t(`${n} vörur valdar`, `${n} products selected`);
  const selectPageText = pageAllSelected ? t('Allar á síðunni valdar', 'All on page selected') : t(`Velja allar (${pageCount})`, `Select all (${pageCount})`);
  const selectMatchingText = compact
    ? t(`Allar sem passa (${matchingCount})`, `All matching (${matchingCount})`)
    : t(`Velja allar sem passa við síur (${matchingCount})`, `Select all matching filters (${matchingCount})`);

  const shortcuts = (
    <Flex gap={2} wrap="wrap">
      <Button text={selectPageText} mode="ghost" fontSize={1} padding={3} disabled={pageCount === 0 || pageAllSelected} onClick={onSelectPage} />
      <Button
        text={selectMatchingText}
        mode="ghost"
        fontSize={1}
        padding={3}
        disabled={matchingCount === 0 || n === matchingCount}
        onClick={onSelectAllMatching}
      />
      {compact ? null : <Button text={t('Hreinsa val', 'Clear selection')} mode="bleed" fontSize={1} padding={3} disabled={n === 0} onClick={onClear} />}
    </Flex>
  );

  if (compact) {
    return (
      <>
        <Card
          padding={3}
          radius={3}
          style={{ background: C.card, border: `1px solid ${C.borderStrong}` }}
          role="region"
          aria-label={t('Fjöldaaðgerðir', 'Bulk actions')}
        >
          <Stack gap={3}>
            <Text size={1} muted>
              {t('Hakaðu við vörur til að breyta mörgum í einu.', 'Tick products to change several at once.')}
            </Text>
            {shortcuts}
          </Stack>
        </Card>
        {n ? (
          // Pinned to the bottom of the scrolling list, above the bottom navigation.
          <Card
            data-testid="mobile-bulkbar"
            padding={2}
            radius={3}
            shadow={3}
            style={{
              position: 'fixed',
              left: 12,
              right: 12,
              bottom: 'calc(72px + env(safe-area-inset-bottom, 0px))',
              zIndex: 150,
              background: C.midnight,
              border: '1px solid rgba(143,184,222,0.55)',
            }}
          >
            <Flex align="center" gap={2}>
              <Button icon={CloseCircleIcon} mode="bleed" padding={3} aria-label={t('Hreinsa val', 'Clear selection')} onClick={onClear} />
              <Box flex={1} style={{ minWidth: 0 }}>
                <Text size={1} weight="semibold" textOverflow="ellipsis" aria-live="polite">
                  {selectedText}
                </Text>
              </Box>
              <Button text={t('Aðgerðir', 'Actions')} tone="primary" padding={3} onClick={() => setSheet(true)} data-testid="mobile-bulk-actions" />
            </Flex>
          </Card>
        ) : null}
        {sheet && n ? (
          <Dialog id="bulk-actions-sheet" header={selectedText} onClose={() => setSheet(false)} onClickOutside={() => setSheet(false)} width={1}>
            <Box padding={4}>
              <ActionGroups
                selected={selected}
                isAdmin={isAdmin}
                stacked
                onAction={(a) => {
                  setSheet(false);
                  onAction(a);
                }}
              />
            </Box>
          </Dialog>
        ) : null}
      </>
    );
  }

  return (
    <>
      {/* Sticky only on wide screens: phones use the compact bar instead. */}
      <style>{'.aroma-bulkbar{position:static}@media (min-width:900px){.aroma-bulkbar{position:sticky!important;top:0}}'}</style>
      <Card
        className="aroma-bulkbar"
        padding={3}
        radius={3}
        shadow={n ? 2 : 0}
        role="region"
        aria-label={t('Fjöldaaðgerðir', 'Bulk actions')}
        style={{
          zIndex: 5,
          background: n ? C.midnight : C.card,
          border: `1px solid ${n ? 'rgba(143,184,222,0.55)' : C.borderStrong}`,
        }}
      >
        <Stack gap={3}>
          <Flex gap={2} align="center" wrap="wrap" justify="space-between">
            <Text size={1} weight="semibold" aria-live="polite">
              {n ? selectedText : t('Hakaðu við vörur til að breyta mörgum í einu', 'Tick products to change several at once')}
            </Text>
            {shortcuts}
          </Flex>
          {n ? <ActionGroups selected={selected} isAdmin={isAdmin} onAction={onAction} /> : null}
        </Stack>
      </Card>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Dialog: confirm → progress → results                                        */
/* -------------------------------------------------------------------------- */

type Phase = 'confirm' | 'running' | 'done';

const STATUS_TONE = {
  succeeded: 'positive',
  skipped: 'default',
  failed: 'critical',
} as const;
const STATUS_LABEL = {
  succeeded: 'Tókst',
  skipped: 'Sleppt',
  failed: 'Mistókst',
} as const;

export function BulkDialog({
  action,
  selected,
  categories,
  isAdmin,
  onClose,
  onFinished,
}: {
  action: ToolbarAction;
  selected: CatalogItem[];
  categories: CategoryInfo[];
  isAdmin: boolean;
  onClose: () => void;
  /** Called once after a run, with the ids that did NOT succeed (they stay selected). */
  onFinished: (summary: BulkRunSummary) => void;
}) {
  const client = useClient({ apiVersion });
  const [phase, setPhase] = useState<Phase>('confirm');
  const [results, setResults] = useState<BulkItemResult[]>([]);
  const [summary, setSummary] = useState<BulkRunSummary | null>(null);
  const [categoryMode, setCategoryMode] = useState<'addCategory' | 'removeCategory'>('addCategory');
  const [categoryId, setCategoryId] = useState('');

  const bulkAction: BulkActionId = action === 'category' ? categoryMode : action;
  const category = categories.find((c) => c.id === categoryId);
  const ctx: BulkContext = useMemo(
    () => ({
      isAdmin,
      ...(category
        ? {
            category: {
              id: category.id,
              title: category.title,
              draftOnly: category.publication === 'draft',
            },
          }
        : {}),
    }),
    [isAdmin, category],
  );
  const plan = useMemo(() => planBulk(bulkAction, selected, ctx), [bulkAction, selected, ctx]);
  const meta = BULK_ACTIONS[bulkAction];
  const needsCategory = action === 'category' && !category;
  const total = selected.length;

  const start = async () => {
    setPhase('running');
    setResults([]);
    const bulkClient: BulkClient = {
      action: (a, o) => client.action(a as never, o as never) as Promise<unknown>,
      mutate: (m, o) => client.mutate(m as never, o as never) as Promise<unknown>,
    };
    const result = await runBulk({
      action: bulkAction,
      items: selected,
      ctx,
      client: bulkClient,
      token: client.config().token,
      onProgress: (r) => setResults((prev) => [...prev, r]),
    });
    setSummary(result);
    setPhase('done');
    onFinished(result);
  };

  const close = () => {
    if (phase === 'running') return;
    onClose();
  };

  const title = action === 'category' ? 'Breyta flokki á völdum vörum' : meta.label;
  const header = phase === 'confirm' ? (action === 'category' ? title : `${title}?`) : phase === 'running' ? `${title} – í vinnslu` : `${title} – niðurstöður`;
  const done = results.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <Dialog
      id="bulk-action-dialog"
      header={header}
      onClose={close}
      onClickOutside={phase === 'running' ? undefined : close}
      width={2}
      footer={
        <Flex gap={2} justify="flex-end" padding={3} wrap="wrap">
          {phase === 'done' ? (
            <Button text="Loka" tone="primary" padding={3} onClick={close} />
          ) : (
            <>
              <Button text="Hætta við" mode="ghost" padding={3} disabled={phase === 'running'} onClick={close} />
              <Button
                icon={action === 'category' ? TagIcon : ICONS[action]}
                text={phase === 'running' ? 'Vinn…' : `${meta.verb} ${plan.eligible.length} ${plan.eligible.length === 1 ? 'vöru' : 'vörur'}`}
                tone={meta.tone === 'default' ? 'primary' : meta.tone}
                padding={3}
                disabled={phase === 'running' || needsCategory || plan.eligible.length === 0}
                onClick={() => void start()}
              />
            </>
          )}
        </Flex>
      }
    >
      <Box padding={4}>
        <Stack gap={4}>
          {phase === 'confirm' ? (
            <>
              {action === 'category' ? (
                <CategoryChooser categories={categories} mode={categoryMode} onMode={setCategoryMode} value={categoryId} onChange={setCategoryId} />
              ) : null}
              <Text size={1} style={{ color: C.silverStrong, lineHeight: 1.6 }}>
                {meta.explain}
              </Text>
              {needsCategory ? null : (
                <>
                  <Flex gap={2} wrap="wrap" role="status">
                    <CountPill label="Breytast" value={plan.eligible.length} tone="positive" />
                    <CountPill label="Sleppt" value={plan.skipped.length} tone={plan.skipped.length ? 'caution' : 'default'} />
                    <CountPill label="Valdar alls" value={total} tone="default" />
                  </Flex>
                  <ApprovalWarning action={bulkAction} plan={plan} />
                  {bulkAction === 'approve' && !IS_PRODUCTION_SITE ? (
                    <Notice tone="caution">
                      Þú ert ekki á aðalvefnum. Samþykki sem gefið er hér er undirritað af þessari útgáfu og gildir ekki á aðalvefnum.
                    </Notice>
                  ) : null}
                  {plan.skipped.length ? <SkippedList plan={plan} /> : null}
                  {plan.eligible.length ? <NameList title="Breytast" names={plan.eligible.map((i) => i.title)} /> : null}
                </>
              )}
            </>
          ) : null}

          {phase !== 'confirm' ? (
            <Stack gap={3}>
              <Text size={1} weight="semibold" role="status" aria-live="polite">
                {phase === 'running'
                  ? `Vinn úr ${done} af ${total}…`
                  : `Lokið: ${summary?.succeeded ?? 0} tókust · ${summary?.skipped ?? 0} sleppt · ${summary?.failed ?? 0} mistókust`}
              </Text>
              <Box
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={done}
                aria-label="Framvinda"
                style={{
                  height: 8,
                  borderRadius: 999,
                  background: C.surface,
                  border: `1px solid ${C.borderStrong}`,
                  overflow: 'hidden',
                }}
              >
                <Box
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: summary?.failed ? '#FBBF24' : C.accentSteel,
                    transition: 'width 200ms ease',
                  }}
                />
              </Box>
              {summary?.revalidation ? <Notice tone={summary.revalidation.ok ? 'positive' : 'caution'}>{summary.revalidation.message}</Notice> : null}
              <ResultList results={results} />
            </Stack>
          ) : null}
        </Stack>
      </Box>
    </Dialog>
  );
}

function CategoryChooser({
  categories,
  mode,
  onMode,
  value,
  onChange,
}: {
  categories: CategoryInfo[];
  mode: 'addCategory' | 'removeCategory';
  onMode: (m: 'addCategory' | 'removeCategory') => void;
  value: string;
  onChange: (id: string) => void;
}) {
  const tree = buildCategoryTree(categories);
  const mark = (c: CategoryInfo) =>
    [c.hidden ? 'falinn' : '', c.archived ? 'í geymslu' : '', c.publication === 'draft' ? 'drög' : ''].filter(Boolean).join(', ');
  const label = (c: CategoryInfo, prefix = '') => `${prefix}${c.title}${mark(c) ? ` (${mark(c)})` : ''}`;
  return (
    <Stack gap={3}>
      <Flex gap={4} wrap="wrap" role="radiogroup" aria-label="Aðgerð">
        <Flex as="label" gap={2} align="center" style={{ cursor: 'pointer', minHeight: 32 }}>
          <Radio name="category-mode" checked={mode === 'addCategory'} onChange={() => onMode('addCategory')} />
          <Text size={1}>Bæta í flokk</Text>
        </Flex>
        <Flex as="label" gap={2} align="center" style={{ cursor: 'pointer', minHeight: 32 }}>
          <Radio name="category-mode" checked={mode === 'removeCategory'} onChange={() => onMode('removeCategory')} />
          <Text size={1}>Fjarlægja úr flokki</Text>
        </Flex>
      </Flex>
      <Stack gap={2}>
        <Text as="label" htmlFor="bulk-category" size={1} weight="semibold">
          Flokkur
        </Text>
        <Select id="bulk-category" value={value} onChange={(e) => onChange(e.currentTarget.value)}>
          <option value="">Veldu flokk…</option>
          {tree.map((node) => (
            <optgroup key={node.category.id} label={label(node.category)}>
              <option value={node.category.id}>{label(node.category)}</option>
              {node.children.map((c) => (
                <option key={c.id} value={c.id}>
                  {label(c, '↳ ')}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </Stack>
    </Stack>
  );
}

function ApprovalWarning({ action, plan }: { action: BulkActionId; plan: ReturnType<typeof planBulk> }) {
  const { now, onPublish } = plan.approvalsInvalidated;
  const meta = BULK_ACTIONS[action];
  if (meta.invalidatesApproval) {
    return (
      <Notice tone="caution" icon>
        <strong>Breyting á flokkum ógildir samþykki.</strong> Flokkar eru hluti af undirrituðu samþykki vöru.
        {now
          ? ` ${now} samþykkt${now === 1 ? ' vara hverfur' : 'ar vörur hverfa'} af vefnum strax og ${now === 1 ? 'birtist' : 'birtast'} aftur þegar stjórnandi samþykkir aftur.`
          : ''}
        {onPublish
          ? ` ${onPublish} ${onPublish === 1 ? 'vara er' : 'vörur eru'} með óbirtar breytingar: breytingin fer í drögin og samþykkið fellur úr gildi þegar þau eru birt.`
          : ''}
        {!now && !onPublish ? ' Engin valinna vara er samþykkt núna, svo ekkert hverfur af vefnum.' : ''}
      </Notice>
    );
  }
  if (action === 'publish' && now) {
    return (
      <Notice tone="caution" icon>
        <strong>
          {now} samþykkt{now === 1 ? ' vara er' : 'ar vörur eru'} með breytt efni.
        </strong>{' '}
        Við birtingu fellur samþykkið úr gildi ef texti, verð, myndir, flokkar eða SEO breyttust – varan hverfur þá af vefnum þar til stjórnandi samþykkir hana
        aftur.
      </Notice>
    );
  }
  return null;
}

function SkippedList({ plan }: { plan: ReturnType<typeof planBulk> }) {
  return (
    <Stack gap={3}>
      <Text size={1} weight="semibold">
        Sleppt og hvers vegna
      </Text>
      {plan.reasons.map((r) => {
        const names = plan.skipped.filter((s) => s.reason === r.reason).map((s) => s.item.title);
        const legal = r.reason === LEGAL_EXCLUSION_REASON;
        return (
          <Card key={r.reason} padding={3} radius={2} tone={legal ? 'caution' : 'transparent'} border>
            <Stack gap={2}>
              <Flex gap={2} align="center" justify="space-between">
                <Text size={1} weight="semibold">
                  {r.reason}
                </Text>
                <Badge tone={legal ? 'caution' : 'default'} padding={2} fontSize={0}>
                  {r.count}
                </Badge>
              </Flex>
              {legal ? (
                <Text size={1} muted>
                  Vörur af gamla vefnum sem lögfræðingur og eigandi þurfa að staðfesta. Þær haldast óbirtar.
                </Text>
              ) : null}
              <Text size={1} muted style={{ lineHeight: 1.5 }}>
                {names.slice(0, 8).join(' · ')}
                {names.length > 8 ? ` og ${names.length - 8} til viðbótar` : ''}
              </Text>
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}

function NameList({ title, names }: { title: string; names: string[] }) {
  return (
    <Stack gap={2}>
      <Text size={1} weight="semibold">
        {title}
      </Text>
      <Text size={1} muted style={{ lineHeight: 1.5 }}>
        {names.slice(0, 12).join(' · ')}
        {names.length > 12 ? ` og ${names.length - 12} til viðbótar` : ''}
      </Text>
    </Stack>
  );
}

function ResultList({ results }: { results: BulkItemResult[] }) {
  const order = { failed: 0, skipped: 1, succeeded: 2 } as const;
  const sorted = [...results].sort((a, b) => order[a.status] - order[b.status]);
  if (!sorted.length) return null;
  return (
    <Box style={{ maxHeight: 340, overflowY: 'auto' }} role="list" aria-label="Niðurstöður">
      <Stack gap={1}>
        {sorted.map((r, i) => (
          <Flex key={`${r.id}-${i}`} role="listitem" gap={3} align="center" padding={2} style={{ borderBottom: `1px solid ${C.border}` }}>
            <Text
              size={1}
              style={{
                color: r.status === 'succeeded' ? '#4ADE80' : r.status === 'failed' ? '#F87171' : C.silver,
              }}
            >
              {r.status === 'succeeded' ? <CheckmarkCircleIcon /> : r.status === 'failed' ? <CloseCircleIcon /> : <WarningOutlineIcon />}
            </Text>
            <Box flex={1} style={{ minWidth: 0 }}>
              <Text size={1} textOverflow="ellipsis">
                {r.title}
              </Text>
              <Box marginTop={2}>
                <Text size={1} muted>
                  {r.message}
                </Text>
              </Box>
            </Box>
            <Badge tone={STATUS_TONE[r.status]} padding={2} fontSize={0}>
              {STATUS_LABEL[r.status]}
            </Badge>
          </Flex>
        ))}
      </Stack>
    </Box>
  );
}

function CountPill({ label, value, tone }: { label: string; value: number; tone: 'positive' | 'caution' | 'default' }) {
  return (
    <Flex
      align="center"
      gap={2}
      style={{
        background: C.surface,
        border: `1px solid ${C.borderStrong}`,
        borderRadius: 999,
        padding: '4px 4px 4px 12px',
      }}
    >
      <Text size={1} style={{ color: C.silverStrong }}>
        {label}
      </Text>
      <Badge tone={tone} padding={2} fontSize={1}>
        {value}
      </Badge>
    </Flex>
  );
}

function Notice({ tone, icon, children }: { tone: 'caution' | 'positive' | 'critical'; icon?: boolean; children: ReactNode }) {
  return (
    <Card padding={3} radius={2} tone={tone} border>
      <Flex gap={3} align="flex-start">
        {icon ? (
          <Text size={2}>
            <WarningOutlineIcon />
          </Text>
        ) : null}
        <Box flex={1}>
          <Text size={1} style={{ lineHeight: 1.6 }}>
            {children}
          </Text>
        </Box>
      </Flex>
    </Card>
  );
}
