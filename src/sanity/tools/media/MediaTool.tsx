import { CloseIcon } from '@sanity/icons/Close';
import { ImagesIcon } from '@sanity/icons/Images';
import { LaunchIcon } from '@sanity/icons/Launch';
import { SearchIcon } from '@sanity/icons/Search';
import { TrashIcon } from '@sanity/icons/Trash';
import { UploadIcon } from '@sanity/icons/Upload';
import { WarningOutlineIcon } from '@sanity/icons/WarningOutline';
import { Badge, Box, Button, Card, Dialog, Flex, Grid, Label, Select, Spinner, Stack, Text, TextArea, TextInput } from '@sanity/ui';
import { useToast } from '@sanity/ui/toast';
import { useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { useClient } from 'sanity';
import { apiVersion } from '../../env';
import { docTitle, formatBytes, formatDate, TYPE_LABELS, type SanityDoc } from '../../lib/content-health';
import { filterAssets, type AssetFilter, type AssetRow, type AssetSort } from '../../lib/media';
import { EmptyState, ErrorNotice, Loading, Section, ToolPage, useLiveQuery, useStudioNav } from '../shared';

const ASSET_QUERY = `*[_type == "sanity.imageAsset"] | order(_createdAt desc){
  _id, url, originalFilename, title, altText, description, creditLine, size, mimeType, extension, sha1hash, _createdAt,
  "width": metadata.dimensions.width, "height": metadata.dimensions.height,
  "usage": count(*[references(^._id)])
}`;
const USAGE_QUERY = `*[references($id)]{ _id, _type, title, question }`;
const PER_PAGE = 48;

type Upload = { name: string; status: 'uploading' | 'done' | 'duplicate' | 'error'; message?: string };

export function MediaTool() {
  const { state, reload } = useLiveQuery<AssetRow[]>(ASSET_QUERY, {}, `*[_type == "sanity.imageAsset"]`);
  const client = useClient({ apiVersion });
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AssetFilter>('all');
  const [sort, setSort] = useState<AssetSort>('newest');
  const [limit, setLimit] = useState(PER_PAGE);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<AssetRow | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const assets = useMemo(() => (state.status === 'ready' ? state.data : []), [state]);
  const visible = useMemo(() => filterAssets(assets, { search, filter, sort }), [assets, search, filter, sort]);
  const missingAlt = assets.filter((a) => !a.altText?.trim()).length;
  const unused = assets.filter((a) => a.usage === 0).length;

  const uploadFiles = async (files: FileList | File[]) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) {
      toast.push({ status: 'warning', title: 'Aðeins myndir', description: 'Veldu JPG, PNG, WebP, GIF, SVG eða AVIF skrár.' });
      return;
    }
    const known = new Set(assets.map((a) => a._id));
    setUploads(list.map((f) => ({ name: f.name, status: 'uploading' })));
    await Promise.all(
      list.map(async (file, i) => {
        try {
          const doc = await client.assets.upload('image', file, { filename: file.name });
          setUploads((u) => u.map((x, j) => (j === i ? { ...x, status: known.has(doc._id) ? 'duplicate' : 'done' } : x)));
        } catch (err) {
          setUploads((u) => u.map((x, j) => (j === i ? { ...x, status: 'error', message: err instanceof Error ? err.message : String(err) } : x)));
        }
      }),
    );
    void reload();
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) void uploadFiles(e.dataTransfer.files);
  };

  return (
    <ToolPage
      icon={ImagesIcon}
      title="Myndasafn"
      description="Allar myndir vefsins. Hladdu upp, skráðu lýsingu og sjáðu hvar hver mynd er notuð."
      actions={<Button icon={UploadIcon} text="Hlaða upp myndum" tone="primary" onClick={() => fileInput.current?.click()} />}
    >
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.currentTarget.files) void uploadFiles(e.currentTarget.files);
          e.currentTarget.value = '';
        }}
      />

      <Card
        padding={[4, 5]}
        radius={4}
        border
        tone={dragging ? 'primary' : 'transparent'}
        onDragOver={(e: DragEvent) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        style={{ borderStyle: 'dashed', borderWidth: 2, textAlign: 'center', transition: 'background 150ms' }}
      >
        <Stack gap={3}>
          <Text size={4} muted>
            <UploadIcon />
          </Text>
          <Text weight="semibold">Dragðu myndir hingað eða smelltu á „Hlaða upp myndum“</Text>
          <Text size={1} muted>
            Hægt er að velja margar myndir í einu. Sama mynd er aldrei geymd tvisvar – Sanity þekkir afrit sjálfkrafa.
          </Text>
          {uploads.length ? (
            <Stack gap={2} style={{ textAlign: 'left', maxWidth: 520, margin: '0 auto', width: '100%' }}>
              {uploads.map((u) => (
                <Flex key={u.name} gap={2} align="center">
                  {u.status === 'uploading' ? <Spinner muted /> : null}
                  <Box flex={1}>
                    <Text size={1} textOverflow="ellipsis">
                      {u.name}
                    </Text>
                  </Box>
                  <Badge tone={u.status === 'error' ? 'critical' : u.status === 'duplicate' ? 'caution' : u.status === 'done' ? 'positive' : 'default'} fontSize={0}>
                    {u.status === 'uploading' ? 'Hleð upp…' : u.status === 'done' ? 'Komið' : u.status === 'duplicate' ? 'Var þegar til' : 'Mistókst'}
                  </Badge>
                </Flex>
              ))}
              <Flex justify="flex-end">
                <Button icon={CloseIcon} text="Loka" mode="bleed" fontSize={1} padding={2} onClick={() => setUploads([])} />
              </Flex>
            </Stack>
          ) : null}
        </Stack>
      </Card>

      <Card padding={[3, 4]} radius={4} border>
        <Grid gridTemplateColumns={[1, 1, 3]} gap={3}>
          <TextInput icon={SearchIcon} placeholder="Leita að skráarnafni, titli eða lýsingu…" value={search} onChange={(e) => setSearch(e.currentTarget.value)} aria-label="Leita í myndasafni" />
          <Select value={filter} onChange={(e) => setFilter(e.currentTarget.value as AssetFilter)} aria-label="Sía myndir">
            <option value="all">Allar myndir ({assets.length})</option>
            <option value="missingAlt">Vantar lýsingu ({missingAlt})</option>
            <option value="unused">Ónotaðar ({unused})</option>
            <option value="used">Í notkun ({assets.length - unused})</option>
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.currentTarget.value as AssetSort)} aria-label="Raða myndum">
            <option value="newest">Nýjustu fyrst</option>
            <option value="oldest">Elstu fyrst</option>
            <option value="largest">Stærstu skrár fyrst</option>
            <option value="name">Eftir skráarnafni</option>
          </Select>
        </Grid>
      </Card>

      {state.status === 'loading' ? <Loading label="Sæki myndir…" /> : null}
      {state.status === 'error' ? <ErrorNotice message={state.message} onRetry={reload} /> : null}
      {state.status === 'ready' && assets.length === 0 ? (
        <EmptyState icon={ImagesIcon} title="Engar myndir enn" action={<Button icon={UploadIcon} text="Hlaða upp fyrstu myndunum" tone="primary" onClick={() => fileInput.current?.click()} />}>
          Myndir sem þú hleður upp hér er hægt að velja í vörum, flokkum og á forsíðunni.
        </EmptyState>
      ) : null}

      {visible.length > 0 ? (
        <Grid gridTemplateColumns={[2, 3, 4, 6]} gap={3}>
          {visible.slice(0, limit).map((a) => (
            <Card key={a._id} as="button" onClick={() => setSelected(a)} radius={3} border overflow="hidden" style={{ cursor: 'pointer', textAlign: 'left', padding: 0 }}>
              <Box style={{ aspectRatio: '1 / 1', background: '#05080c' }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- Studio UI, Sanity CDN thumbnail */}
                <img src={`${a.url}?w=300&h=300&fit=crop&auto=format`} alt={a.altText || a.originalFilename || 'Mynd'} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </Box>
              <Stack gap={2} padding={2}>
                <Text size={0} textOverflow="ellipsis">
                  {a.title || a.originalFilename || a._id}
                </Text>
                <Flex gap={1} wrap="wrap">
                  {!a.altText?.trim() ? (
                    <Badge tone="caution" fontSize={0}>
                      Vantar lýsingu
                    </Badge>
                  ) : null}
                  <Badge tone={a.usage ? 'positive' : 'default'} fontSize={0}>
                    {a.usage ? `Notuð ${a.usage}×` : 'Ónotuð'}
                  </Badge>
                </Flex>
              </Stack>
            </Card>
          ))}
        </Grid>
      ) : null}
      {visible.length > limit ? (
        <Flex justify="center">
          <Button text={`Sýna fleiri (${visible.length - limit} eftir)`} mode="ghost" onClick={() => setLimit((l) => l + PER_PAGE)} />
        </Flex>
      ) : null}
      {state.status === 'ready' && assets.length > 0 && visible.length === 0 ? (
        <EmptyState icon={SearchIcon} title="Engin mynd passar við leitina" />
      ) : null}

      <Section title="Um myndir" description="Svona virka myndir í Sanity.">
        <Stack gap={3}>
          <Text size={1} muted>
            • <strong>Brennipunktur og skurður</strong> eru stilltir þar sem myndin er notuð: opnaðu vöruna eða forsíðuna,
            smelltu á myndina og veldu „Crop“. Sama mynd getur haft ólíkan skurð á ólíkum stöðum.
          </Text>
          <Text size={1} muted>
            • <strong>Röð mynda</strong> á vöru er breytt með því að draga myndirnar til í reitnum „Myndir“. Fyrsta myndin
            er aðalmyndin.
          </Text>
          <Text size={1} muted>
            • <strong>Skipta um mynd:</strong> opnaðu skjalið, smelltu á myndina og veldu „Replace“ – nýja myndin fer í
            safnið og sú gamla helst þar til henni er eytt.
          </Text>
          <Text size={1} muted>
            • <strong>Lýsing</strong> hér er skráð á myndina sjálfa. Vefurinn notar lýsinguna sem er skráð á hverjum
            notkunarstað, svo fylltu líka út „Lýsing myndar“ þar.
          </Text>
          <Text size={1} muted>
            • Aðeins er hægt að eyða myndum sem eru <strong>hvergi í notkun</strong>.
          </Text>
        </Stack>
      </Section>

      {selected ? <AssetDialog asset={selected} onClose={() => setSelected(null)} onChanged={() => void reload()} /> : null}
    </ToolPage>
  );
}

function AssetDialog({ asset, onClose, onChanged }: { asset: AssetRow; onClose: () => void; onChanged: () => void }) {
  const client = useClient({ apiVersion });
  const toast = useToast();
  const nav = useStudioNav();
  const [title, setTitle] = useState(asset.title ?? '');
  const [altText, setAltText] = useState(asset.altText ?? '');
  const [creditLine, setCreditLine] = useState(asset.creditLine ?? '');
  const [description, setDescription] = useState(asset.description ?? '');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const usage = useLiveQuery<SanityDoc[]>(USAGE_QUERY, { id: asset._id }, `*[references($id)]`);
  const users = usage.state.status === 'ready' ? usage.state.data : [];
  const inUse = (usage.state.status === 'ready' ? users.length : asset.usage) > 0;
  const dirty = title !== (asset.title ?? '') || altText !== (asset.altText ?? '') || creditLine !== (asset.creditLine ?? '') || description !== (asset.description ?? '');

  const save = async () => {
    setSaving(true);
    try {
      await client.patch(asset._id).set({ title, altText, creditLine, description }).commit();
      toast.push({ status: 'success', title: 'Upplýsingar vistaðar' });
      onChanged();
    } catch (err) {
      toast.push({ status: 'error', title: 'Ekki tókst að vista', description: err instanceof Error ? err.message : String(err) });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      const count = await client.fetch<number>('count(*[references($id)])', { id: asset._id }, { perspective: 'raw' });
      if (count > 0) {
        toast.push({ status: 'warning', title: 'Myndin er í notkun', description: 'Fjarlægðu hana fyrst úr þeim skjölum sem nota hana.' });
        return;
      }
      await client.delete(asset._id);
      toast.push({ status: 'success', title: 'Myndinni var eytt' });
      onChanged();
      onClose();
    } catch (err) {
      toast.push({ status: 'error', title: 'Ekki tókst að eyða', description: err instanceof Error ? err.message : String(err) });
    } finally {
      setSaving(false);
      setConfirmDelete(false);
    }
  };

  return (
    <Dialog
      id="asset-dialog"
      header={asset.originalFilename || 'Mynd'}
      onClose={onClose}
      width={3}
      footer={
        <Flex gap={2} justify="space-between" padding={3} wrap="wrap">
          {confirmDelete ? (
            <Flex gap={2} align="center">
              <Text size={1}>Eyða myndinni varanlega?</Text>
              <Button text="Já, eyða" tone="critical" disabled={saving} onClick={() => void remove()} />
              <Button text="Nei" mode="ghost" onClick={() => setConfirmDelete(false)} />
            </Flex>
          ) : (
            <Button
              icon={TrashIcon}
              text={inUse ? 'Í notkun – ekki hægt að eyða' : 'Eyða mynd'}
              tone="critical"
              mode="ghost"
              disabled={inUse || saving}
              onClick={() => setConfirmDelete(true)}
            />
          )}
          <Flex gap={2}>
            <Button text="Loka" mode="ghost" onClick={onClose} />
            <Button text={saving ? 'Vista…' : 'Vista upplýsingar'} tone="primary" disabled={!dirty || saving} onClick={() => void save()} />
          </Flex>
        </Flex>
      }
    >
      <Box padding={4}>
        <Grid gridTemplateColumns={[1, 1, 2]} gap={4}>
          <Stack gap={3}>
            <Card radius={3} overflow="hidden" style={{ background: '#05080c' }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Studio UI, Sanity CDN preview */}
              <img src={`${asset.url}?w=900&auto=format`} alt={asset.altText || 'Forskoðun myndar'} style={{ width: '100%', display: 'block' }} />
            </Card>
            <Grid gridTemplateColumns={2} gap={2}>
              <Meta label="Stærð" value={asset.width && asset.height ? `${asset.width} × ${asset.height} px` : '–'} />
              <Meta label="Skráarstærð" value={formatBytes(asset.size)} />
              <Meta label="Snið" value={(asset.extension ?? asset.mimeType ?? '–').toUpperCase()} />
              <Meta label="Hlaðið upp" value={formatDate(asset._createdAt)} />
            </Grid>
            <Button as="a" href={asset.url} target="_blank" rel="noopener" icon={LaunchIcon} text="Opna í fullri stærð" mode="ghost" />
          </Stack>
          <Stack gap={4}>
            <Field label="Lýsing í myndasafni" hint="Hjálpar þér að finna myndina hér. Textinn sem skjálesarar lesa á vefnum (á íslensku og ensku) er settur þar sem myndin er notuð, t.d. í vörunni.">
              <TextInput value={altText} onChange={(e) => setAltText(e.currentTarget.value)} />
            </Field>
            {!altText.trim() ? (
              <Card padding={3} radius={2} tone="caution">
                <Flex gap={2} align="center">
                  <Text size={1}>
                    <WarningOutlineIcon />
                  </Text>
                  <Text size={1}>Myndina vantar lýsingu í myndasafni (auðveldar leit).</Text>
                </Flex>
              </Card>
            ) : null}
            <Field label="Titill (valfrjálst)">
              <TextInput value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
            </Field>
            <Field label="Höfundur / uppruni og réttindi (valfrjálst)" hint="T.d. „Ljósmynd: Jón Jónsson“ eða „Frá framleiðanda“.">
              <TextInput value={creditLine} onChange={(e) => setCreditLine(e.currentTarget.value)} />
            </Field>
            <Field label="Athugasemd (valfrjálst)">
              <TextArea rows={2} value={description} onChange={(e) => setDescription(e.currentTarget.value)} />
            </Field>
            <Stack gap={2}>
              <Label size={1}>Hvar er myndin notuð?</Label>
              {usage.state.status === 'loading' ? <Spinner muted /> : null}
              {usage.state.status === 'ready' && users.length === 0 ? (
                <Text size={1} muted>
                  Hvergi – það má eyða henni.
                </Text>
              ) : null}
              {users.map((u) => (
                <Card key={u._id} as="button" onClick={() => nav.edit(u._id.replace(/^drafts\./, ''), u._type)} padding={2} radius={2} border style={{ cursor: 'pointer', textAlign: 'left' }}>
                  <Text size={1}>
                    {TYPE_LABELS[u._type] ?? u._type}: {docTitle(u)}
                    {u._id.startsWith('drafts.') ? ' (drög)' : ''}
                  </Text>
                </Card>
              ))}
            </Stack>
          </Stack>
        </Grid>
      </Box>
    </Dialog>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <Card padding={2} radius={2} tone="transparent" border>
      <Stack gap={2}>
        <Text size={0} muted>
          {label}
        </Text>
        <Text size={1}>{value}</Text>
      </Stack>
    </Card>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <Stack gap={2}>
      <Label size={1}>{label}</Label>
      {hint ? (
        <Text size={0} muted>
          {hint}
        </Text>
      ) : null}
      {children}
    </Stack>
  );
}
