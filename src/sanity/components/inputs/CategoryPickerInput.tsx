import { AddIcon } from '@sanity/icons/Add';
import { CloseIcon } from '@sanity/icons/Close';
import { SearchIcon } from '@sanity/icons/Search';
import { StarFilledIcon } from '@sanity/icons/StarFilled';
import { StarIcon } from '@sanity/icons/Star';
import { WarningOutlineIcon } from '@sanity/icons/WarningOutline';
import { Badge, Box, Button, Card, Checkbox, Flex, Select, Spinner, Stack, Text, TextInput } from '@sanity/ui';
import { useToast } from '@sanity/ui/toast';
import { useMemo, useState } from 'react';
import { getPublishedId, insert, setIfMissing, unset, useClient, useDocumentOperation, useFormValue, type ArrayOfObjectsInputProps } from 'sanity';
import { apiVersion } from '../../env';
import { errorMessage } from '../../lib/bulk-ops';
import {
  buildCategoryInfos,
  buildCategoryTree,
  byOrderThenTitle,
  categoryMarks,
  categoryReference,
  duplicateRefKeys,
  filterCategoryTree,
  newCategoryDraft,
  nextOrder,
  type CategoryInfo,
} from '../../lib/category-admin';
import { fold, type SanityDoc } from '../../lib/content-health';
import { MIDNIGHT_STEEL as C } from '../../theme';
import { useLiveQuery } from '../../tools/shared';

const CATEGORY_QUERY = `*[_type == "category" && !(_id in path("versions.**"))]{_id, _type, _rev, _updatedAt, title, slug, parent, order, visible, showInMenu, archived, image}`;

type RefItem = { _key: string; _ref?: string; _type?: string };

const randomKey = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/**
 * `categories` input for products: a searchable parent → subcategory tree
 * (hidden, archived and draft categories are marked), tick boxes to add or
 * remove, a star to choose the primary category (writes `primaryCategory`),
 * duplicates can't be added (and old ones can be removed), and "Nýr flokkur"
 * creates a category DRAFT with the user's own client and selects it.
 */
export function CategoryPickerInput(props: ArrayOfObjectsInputProps) {
  const { onChange, readOnly } = props;
  const value = (props.value ?? []) as RefItem[];
  const client = useClient({ apiVersion });
  const toast = useToast();
  const docId = useFormValue(['_id']) as string | undefined;
  const docType = (useFormValue(['_type']) as string | undefined) ?? 'product';
  const primary = (useFormValue(['primaryCategory']) as { _ref?: string } | undefined)?._ref?.replace(/^drafts\./, '');
  const ops = useDocumentOperation(getPublishedId(docId ?? 'unknown'), docType);
  const { state } = useLiveQuery<SanityDoc[]>(CATEGORY_QUERY, {}, `*[_type == "category"]`);
  const [query, setQuery] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newParent, setNewParent] = useState('');
  const [creating, setCreating] = useState(false);
  const [justCreated, setJustCreated] = useState<CategoryInfo[]>([]);

  const categories = useMemo(() => {
    const loaded = state.status === 'ready' ? buildCategoryInfos(state.data) : [];
    const ids = new Set(loaded.map((c) => c.id));
    return [...loaded, ...justCreated.filter((c) => !ids.has(c.id))];
  }, [state, justCreated]);
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const tree = useMemo(() => filterCategoryTree(buildCategoryTree(categories), query, fold), [categories, query]);
  const selectedIds = value.map((v) => v._ref?.replace(/^drafts\./, '')).filter((x): x is string => Boolean(x));
  const duplicates = duplicateRefKeys(value);

  const setPrimary = (id: string | undefined) => {
    if (ops.patch.disabled) {
      toast.push({ status: 'warning', title: 'Ekki hægt að breyta aðalflokki núna', description: 'Skjalið er læst eða ekki tilbúið.' });
      return;
    }
    const cat = id ? byId.get(id) : undefined;
    ops.patch.execute(cat ? [{ set: { primaryCategory: categoryReference(cat) } }] : [{ unset: ['primaryCategory'] }]);
  };

  const add = (cat: CategoryInfo) => {
    if (selectedIds.includes(cat.id)) return; // no duplicates
    onChange([setIfMissing([]), insert([categoryReference(cat, randomKey())], 'after', [-1])]);
    // The first category becomes the primary one.
    if (selectedIds.length === 0 && !primary) setPrimary(cat.id);
  };

  const remove = (id: string) => {
    const keys = value.filter((v) => v._ref?.replace(/^drafts\./, '') === id).map((v) => v._key);
    onChange(keys.map((k) => unset([{ _key: k }])));
    if (primary === id) setPrimary(selectedIds.find((x) => x !== id));
  };

  const toggle = (cat: CategoryInfo) => (selectedIds.includes(cat.id) ? remove(cat.id) : add(cat));

  const createCategory = async () => {
    const title = newTitle.trim();
    if (title.length < 2) return;
    setCreating(true);
    try {
      const parent = newParent ? byId.get(newParent) : undefined;
      const siblings = categories.filter((c) => (parent ? c.parentId === parent.id : !c.parentId));
      const doc = newCategoryDraft({ title, existingIds: categories.map((c) => c.id), ...(parent ? { parent } : {}), order: nextOrder(siblings) });
      await client.create(doc as never, { tag: 'owner-tools.categories' });
      const info: CategoryInfo = {
        id: doc._id.replace(/^drafts\./, ''),
        draftId: doc._id,
        title,
        slug: (doc.slug as { current: string }).current,
        ...(parent ? { parentId: parent.id } : {}),
        order: doc.order as number,
        hidden: false,
        archived: false,
        publication: 'draft',
        updatedAt: new Date().toISOString(),
        notInMenu: false,
      };
      setJustCreated((prev) => [...prev, info]);
      add(info);
      setNewTitle('');
      toast.push({
        status: 'success',
        title: `Flokkurinn „${title}“ var búinn til sem drög og valinn`,
        description: 'Opnaðu hann í „Flokkar“ til að bæta við lýsingu og mynd og birta hann.',
      });
    } catch (err) {
      toast.push({ status: 'error', title: 'Ekki tókst að búa til flokk', description: errorMessage(err) });
    } finally {
      setCreating(false);
    }
  };

  const optionRow = (c: CategoryInfo, child: boolean) => {
    const checked = selectedIds.includes(c.id);
    const marks = categoryMarks(c);
    return (
      <Flex
        key={c.id}
        as="label"
        gap={3}
        align="center"
        paddingY={2}
        paddingX={2}
        style={{
          cursor: readOnly ? 'default' : 'pointer',
          marginLeft: child ? 28 : 0,
          borderRadius: 6,
          minHeight: 36,
          background: checked ? 'rgba(143,184,222,0.12)' : undefined,
        }}
      >
        <Checkbox checked={checked} disabled={readOnly} onChange={() => toggle(c)} aria-label={`${checked ? 'Fjarlægja' : 'Velja'} flokkinn ${c.title}`} />
        <Box flex={1} style={{ minWidth: 0 }}>
          <Text size={1} weight={child ? 'regular' : 'semibold'} textOverflow="ellipsis" style={{ opacity: c.hidden || c.archived ? 0.75 : 1 }}>
            {child ? '↳ ' : ''}
            {c.title}
          </Text>
        </Box>
        {marks ? (
          <Badge tone={c.archived || c.hidden ? 'caution' : 'default'} padding={2} fontSize={0}>
            {marks}
          </Badge>
        ) : null}
      </Flex>
    );
  };

  return (
    <Stack gap={3}>
      {/* Selected categories, in stored order, with the primary star. */}
      <Card padding={3} radius={3} border style={{ background: C.surface }}>
        <Stack gap={3}>
          <Text size={1} weight="semibold">
            Valdir flokkar ({selectedIds.length})
          </Text>
          {selectedIds.length === 0 ? (
            <Text size={1} style={{ color: '#FBBF24' }}>
              Enginn flokkur valinn. Veldu að minnsta kosti einn hér fyrir neðan.
            </Text>
          ) : (
            <Flex gap={2} wrap="wrap" role="list" aria-label="Valdir flokkar">
              {[...new Set(selectedIds)].map((id) => {
                const c = byId.get(id);
                const isPrimary = primary ? primary === id : selectedIds[0] === id;
                const title = c?.title ?? 'Óþekktur flokkur';
                return (
                  <Flex
                    key={id}
                    role="listitem"
                    align="center"
                    gap={1}
                    style={{
                      border: `1px solid ${isPrimary ? C.accentSteel : C.borderStrong}`,
                      borderRadius: 999,
                      padding: '2px 4px 2px 4px',
                      background: isPrimary ? 'rgba(143,184,222,0.16)' : C.card,
                    }}
                  >
                    <Button
                      icon={isPrimary ? StarFilledIcon : StarIcon}
                      mode="bleed"
                      padding={2}
                      disabled={readOnly}
                      title={isPrimary ? 'Aðalflokkur' : 'Gera að aðalflokki'}
                      aria-label={isPrimary ? `${title} er aðalflokkur` : `Gera ${title} að aðalflokki`}
                      aria-pressed={isPrimary}
                      onClick={() => setPrimary(id)}
                    />
                    <Text size={1} weight={isPrimary ? 'semibold' : 'regular'}>
                      {title}
                      {c && categoryMarks(c) ? ` (${categoryMarks(c)})` : ''}
                      {isPrimary ? ' · aðalflokkur' : ''}
                    </Text>
                    <Button icon={CloseIcon} mode="bleed" padding={2} disabled={readOnly} aria-label={`Fjarlægja ${title}`} title="Fjarlægja" onClick={() => remove(id)} />
                  </Flex>
                );
              })}
            </Flex>
          )}
          {duplicates.length ? (
            <Flex gap={2} align="center" wrap="wrap">
              <Text size={1} style={{ color: '#FBBF24' }}>
                <WarningOutlineIcon /> Sami flokkur er skráður oftar en einu sinni.
              </Text>
              <Button text="Fjarlægja tvítekningar" mode="ghost" fontSize={1} padding={2} disabled={readOnly} onClick={() => onChange(duplicates.map((k) => unset([{ _key: k }])))} />
            </Flex>
          ) : null}
          <Text size={1} style={{ color: C.silverStrong }}>
            ★ = aðalflokkur (brauðmolaslóð vörusíðunnar). Breyting á flokkum ógildir samþykki vörunnar.
          </Text>
        </Stack>
      </Card>

      {/* Tree with search. */}
      <Card padding={3} radius={3} border>
        <Stack gap={3}>
          <TextInput
            icon={SearchIcon}
            placeholder="Leita að flokki…"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            clearButton={Boolean(query)}
            onClear={() => setQuery('')}
            aria-label="Leita að flokki"
          />
          {state.status === 'loading' ? (
            <Flex gap={2} align="center" padding={2}>
              <Spinner muted />
              <Text size={1} muted>
                Sæki flokka…
              </Text>
            </Flex>
          ) : null}
          {state.status === 'error' ? (
            <Text size={1} style={{ color: '#FCA5A5' }}>
              Ekki tókst að sækja flokka: {state.message}
            </Text>
          ) : null}
          <Box style={{ maxHeight: 320, overflowY: 'auto' }} role="group" aria-label="Flokkar">
            <Stack gap={1}>
              {tree.map((n) => (
                <Stack key={n.category.id} gap={1}>
                  {optionRow(n.category, false)}
                  {n.children.map((child) => optionRow(child, true))}
                </Stack>
              ))}
              {state.status === 'ready' && tree.length === 0 ? (
                <Text size={1} muted>
                  Enginn flokkur passar við leitina.
                </Text>
              ) : null}
            </Stack>
          </Box>
        </Stack>
      </Card>

      {/* New category draft. */}
      {!readOnly ? (
        <Card padding={3} radius={3} border style={{ background: C.surface }}>
          <Stack gap={3}>
            <Text size={1} weight="semibold">
              Nýr flokkur
            </Text>
            <Flex gap={2} wrap="wrap">
              <Box flex={2} style={{ minWidth: 180 }}>
                <TextInput
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void createCategory();
                    }
                  }}
                  placeholder="Heiti nýs flokks"
                  aria-label="Heiti nýs flokks"
                />
              </Box>
              <Box flex={1} style={{ minWidth: 160 }}>
                <Select value={newParent} onChange={(e) => setNewParent(e.currentTarget.value)} aria-label="Yfirflokkur nýs flokks">
                  <option value="">Aðalflokkur</option>
                  {categories
                    .filter((c) => !c.parentId)
                    .sort(byOrderThenTitle)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        Undir: {c.title}
                      </option>
                    ))}
                </Select>
              </Box>
              <Button
                icon={AddIcon}
                text={creating ? 'Bý til…' : 'Nýr flokkur'}
                mode="ghost"
                tone="primary"
                padding={3}
                disabled={creating || newTitle.trim().length < 2}
                onClick={() => void createCategory()}
              />
            </Flex>
            <Text size={1} style={{ color: C.silverStrong }}>
              Flokkurinn verður til sem óbirt drög og er valinn strax. Birtu hann í „Flokkar“ þegar lýsing og mynd eru komnar.
            </Text>
          </Stack>
        </Card>
      ) : null}
    </Stack>
  );
}
