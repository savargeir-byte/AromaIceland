import { ArrowDownIcon } from '@sanity/icons/ArrowDown';
import { ArrowUpIcon } from '@sanity/icons/ArrowUp';
import { BlockElementIcon } from '@sanity/icons/BlockElement';
import { DragHandleIcon } from '@sanity/icons/DragHandle';
import { EditIcon } from '@sanity/icons/Edit';
import { EyeClosedIcon } from '@sanity/icons/EyeClosed';
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { HomeIcon } from '@sanity/icons/Home';
import { ImageIcon } from '@sanity/icons/Image';
import { UploadIcon } from '@sanity/icons/Upload';
import { Badge, Box, Button, Card, Container, Flex, Grid, Heading, Stack, Text, type BadgeTone } from '@sanity/ui';
import { useMemo, type ReactNode } from 'react';
import { useDataset, useDocumentOperation, useEditState, useProjectId } from 'sanity';
import { BENTO_TILE_SIZES } from '../../schemaTypes/constants';
import { MIDNIGHT_STEEL } from '../../theme';
import { PUBLICATION_LABELS, type SanityDoc } from '../../lib/content-health';
import {
  moveByKey,
  scenePath,
  summarizeHomeMedia,
  thumbnailUrl,
  tilePath,
  type SceneSummary,
  type TileSectionSummary,
  type TileSummary,
} from '../../lib/home-media';
import { EmptyState, Loading, useStudioNav } from '../shared';

const HOME = 'homePage';
const sizeTitle = (size: string) => BENTO_TILE_SIZES.find((s) => s.value === size)?.title ?? size;

/**
 * "Forsíðuflísar" – a visual overview of every homepage image: the hero images
 * and the upper tiles, as cards with their current thumbnails.
 *
 *  - "Skipta um mynd" opens the tile/scene directly on Sanity's NATIVE image
 *    input (upload, drag-and-drop, choose from the media library, crop and
 *    focal point). Nothing about uploading is reinvented here.
 *  - Hide/show and move up/down are saved as a DRAFT of the homepage; the
 *    owner publishes as usual. Drag-and-drop ordering lives in the editor.
 */
export function HomeImagesPane() {
  const nav = useStudioNav();
  const projectId = useProjectId();
  const dataset = useDataset();
  const editState = useEditState(HOME, HOME);
  const ops = useDocumentOperation(HOME, HOME);
  const doc = (editState.draft ?? editState.published) as SanityDoc | null;
  const summary = useMemo(() => summarizeHomeMedia(doc), [doc]);
  const state = editState.draft && editState.published ? 'changed' : editState.published ? 'published' : editState.draft ? 'draft' : null;
  const canPatch = !ops.patch.disabled;

  const thumb = (ref: string | undefined, width: number, height: number, hotspot?: { x: number; y: number }) =>
    thumbnailUrl(ref, { projectId, dataset, width, height, hotspot });

  const rawTiles = (sectionKey: string) => {
    const sections = (doc?.sections ?? []) as { _key?: string; tiles?: { _key?: string }[] }[];
    return sections.find((s) => s._key === sectionKey)?.tiles ?? [];
  };
  const toggle = (sectionKey: string, tile: TileSummary) =>
    ops.patch.execute([{ set: { [`${tilePath(sectionKey, tile.key)}.visible`]: !tile.visible } }]);
  const move = (sectionKey: string, tileKey: string, direction: -1 | 1) =>
    ops.patch.execute([{ set: { [tilePath(sectionKey)]: moveByKey(rawTiles(sectionKey), tileKey, direction) } }]);

  if (!editState.ready) return <Loading label="Sæki forsíðuna…" />;

  return (
    <Box style={{ height: '100%', overflow: 'auto' }}>
      <Container width={4} paddingX={[3, 4]} paddingY={[4, 5]}>
        <Stack gap={5}>
          <Card padding={[3, 4]} radius={4} border shadow={1} style={{ background: MIDNIGHT_STEEL.card }}>
            <Flex gap={4} direction={['column', 'column', 'row']} align={['flex-start', 'flex-start', 'center']} justify="space-between">
              <Stack gap={3}>
                <Flex gap={2} align="center" wrap="wrap">
                  <Heading as="h1" size={2}>
                    Myndir á forsíðu
                  </Heading>
                  {state ? <StateBadge state={state} /> : null}
                </Flex>
                <Text size={1} muted>
                  Smelltu á „Skipta um mynd“ til að hlaða upp nýrri mynd, draga mynd inn eða velja úr myndasafninu. Breytingar
                  vistast sem drög – smelltu á „Publish“ í ritlinum til að birta þær á vefnum.
                </Text>
              </Stack>
              <Flex gap={2} wrap="wrap">
                <Button icon={HomeIcon} text="Opna forsíðuna í ritli" mode="ghost" onClick={() => nav.edit(HOME, HOME)} />
                <Button icon={EyeOpenIcon} text="Forskoðun" tone="primary" onClick={() => nav.preview('/is')} />
              </Flex>
            </Flex>
          </Card>

          {!doc ? (
            <EmptyState
              icon={HomeIcon}
              title="Forsíðan hefur ekki verið sett upp í Sanity"
              action={<Button icon={EditIcon} text="Opna forsíðuna" tone="primary" onClick={() => nav.edit(HOME, HOME)} />}
            >
              Vefurinn sýnir enn staðbundna forsíðu. Þegar forsíðan hefur verið flutt inn eða búin til hér birtast forsíðumyndin og
              flísarnar á þessari síðu.
            </EmptyState>
          ) : (
            <>
              <PaneSection
                title="Forsíðumynd"
                description="Stóra myndin efst á forsíðunni. Hver sena getur haft eigin mynd fyrir tölvu og síma."
              >
                {summary.scenes.length === 0 ? (
                  <EmptyState icon={ImageIcon} title="Engin sena enn">
                    Opnaðu forsíðuna í ritlinum og bættu við senu undir „Aðalmynd“.
                  </EmptyState>
                ) : (
                  <Grid gridTemplateColumns={[1, 1, 2]} gap={3}>
                    {summary.scenes.map((scene, i) => (
                      <SceneCard
                        key={scene.key || i}
                        scene={scene}
                        index={i}
                        src={thumb(scene.imageRef, 640, 360, scene.hotspot)}
                        mobileSrc={thumb(scene.mobileImageRef, 180, 320)}
                        onReplace={() => nav.edit(HOME, HOME, scenePath(scene.key, 'image'))}
                        onReplaceMobile={() => nav.edit(HOME, HOME, scenePath(scene.key, 'mobileImage'))}
                      />
                    ))}
                  </Grid>
                )}
              </PaneSection>

              {summary.sections.length === 0 ? (
                <EmptyState
                  icon={BlockElementIcon}
                  title="Forsíðan hefur engar flísar"
                  action={<Button icon={EditIcon} text="Opna hluta forsíðu" mode="ghost" onClick={() => nav.edit(HOME, HOME, 'sections')} />}
                >
                  Bættu við hluta af tegundinni „Myndreitir (Bento)“ undir „Hlutar forsíðu“ til að fá flísar á forsíðuna.
                </EmptyState>
              ) : (
                summary.sections.map((section) => (
                  <TileSection
                    key={section.key}
                    section={section}
                    canPatch={canPatch}
                    thumb={thumb}
                    onOpenList={() => nav.edit(HOME, HOME, tilePath(section.key))}
                    onEdit={(tile) => nav.edit(HOME, HOME, tilePath(section.key, tile.key))}
                    onReplace={(tile) => nav.edit(HOME, HOME, tilePath(section.key, tile.key, 'image'))}
                    onToggle={(tile) => toggle(section.key, tile)}
                    onMove={(tile, dir) => move(section.key, tile.key, dir)}
                  />
                ))
              )}
            </>
          )}
        </Stack>
      </Container>
    </Box>
  );
}

function StateBadge({ state }: { state: 'published' | 'changed' | 'draft' }) {
  const tone: BadgeTone = state === 'published' ? 'positive' : 'caution';
  return (
    <Badge tone={tone} padding={2} fontSize={1}>
      {PUBLICATION_LABELS[state]}
    </Badge>
  );
}

function PaneSection({ title, description, action, children }: { title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Stack gap={3}>
      <Flex gap={3} align="flex-end" justify="space-between" wrap="wrap">
        <Stack gap={2}>
          <Heading as="h2" size={1}>
            {title}
          </Heading>
          <Text size={1} muted>
            {description}
          </Text>
        </Stack>
        {action}
      </Flex>
      {children}
    </Stack>
  );
}

function Picture({ src, ratio, label, compact }: { src?: string; ratio: string; label: string; compact?: boolean }) {
  return (
    <Box style={{ position: 'relative', aspectRatio: ratio, background: MIDNIGHT_STEEL.bgDeep, borderRadius: 8, overflow: 'hidden' }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- Studio UI, Sanity CDN thumbnail
        <img src={src} alt={label} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      ) : (
        <Flex align="center" justify="center" direction="column" gap={2} style={{ height: '100%' }}>
          <Text size={compact ? 2 : 3} muted>
            <ImageIcon />
          </Text>
          {compact ? null : (
            <Text size={1} muted>
              Engin mynd
            </Text>
          )}
        </Flex>
      )}
    </Box>
  );
}

function SceneCard(props: {
  scene: SceneSummary;
  index: number;
  src?: string;
  mobileSrc?: string;
  onReplace: () => void;
  onReplaceMobile: () => void;
}) {
  const { scene, index } = props;
  return (
    <Card padding={3} radius={4} border shadow={1} style={{ background: MIDNIGHT_STEEL.card }}>
      <Stack gap={3}>
        <Flex gap={3}>
          <Box flex={1}>
            <Picture src={props.src} ratio="16 / 9" label={`Forsíðumynd: ${scene.headline}`} />
          </Box>
          <Box style={{ width: 64 }}>
            <Picture src={props.mobileSrc} ratio="9 / 16" label={`Símamynd: ${scene.headline}`} compact />
          </Box>
        </Flex>
        <Stack gap={2}>
          <Text size={0} muted weight="semibold" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Sena {index + 1}
          </Text>
          <Text weight="semibold" textOverflow="ellipsis">
            {scene.headline}
          </Text>
        </Stack>
        <Flex gap={2} wrap="wrap">
          {!scene.imageRef ? <Badge tone="caution" padding={2} fontSize={1}>Vantar mynd</Badge> : null}
          {!scene.mobileImageRef ? <Badge padding={2} fontSize={1}>Engin símamynd</Badge> : null}
          {scene.missingAlt ? <Badge tone="critical" padding={2} fontSize={1}>Vantar lýsingu myndar</Badge> : null}
        </Flex>
        <Flex gap={2} wrap="wrap">
          <Button icon={UploadIcon} text={scene.imageRef ? 'Skipta um mynd' : 'Velja mynd'} tone="primary" onClick={props.onReplace} />
          <Button icon={ImageIcon} text="Símamynd" mode="ghost" onClick={props.onReplaceMobile} />
        </Flex>
      </Stack>
    </Card>
  );
}

function TileSection(props: {
  section: TileSectionSummary;
  canPatch: boolean;
  thumb: (ref: string | undefined, w: number, h: number, hotspot?: { x: number; y: number }) => string | undefined;
  onOpenList: () => void;
  onEdit: (tile: TileSummary) => void;
  onReplace: (tile: TileSummary) => void;
  onToggle: (tile: TileSummary) => void;
  onMove: (tile: TileSummary, dir: -1 | 1) => void;
}) {
  const { section, canPatch } = props;
  const shown = section.tiles.filter((t) => t.visible).length;
  return (
    <PaneSection
      title={`Forsíðuflísar – ${section.title}`}
      description={`${shown} af ${section.tiles.length} flísum sýnilegar${section.visible ? '' : ' · allur hlutinn er falinn á forsíðunni'}. Röðin hér er röðin á vefnum.`}
      action={<Button icon={DragHandleIcon} text="Raða með því að draga" mode="ghost" onClick={props.onOpenList} />}
    >
      {section.tiles.length === 0 ? (
        <EmptyState icon={BlockElementIcon} title="Engar flísar í þessum hluta" action={<Button text="Bæta við flísum" icon={EditIcon} mode="ghost" onClick={props.onOpenList} />} />
      ) : (
        <Grid gridTemplateColumns={[1, 1, 2, 3]} gap={3}>
          {section.tiles.map((tile, i) => (
            <Card
              key={tile.key || i}
              padding={3}
              radius={4}
              border
              shadow={1}
              style={{ background: MIDNIGHT_STEEL.card, opacity: tile.visible ? 1 : 0.78 }}
            >
              <Stack gap={3}>
                <Box style={{ position: 'relative' }}>
                  <Picture src={props.thumb(tile.imageRef, 480, 360, tile.hotspot)} ratio="4 / 3" label={`Mynd flísar: ${tile.title}`} />
                  <Box style={{ position: 'absolute', top: 8, left: 8 }}>
                    <Badge padding={2} fontSize={1} style={{ background: 'rgba(6,8,13,0.82)', color: MIDNIGHT_STEEL.text }}>
                      {i + 1}
                    </Badge>
                  </Box>
                  {!tile.visible ? (
                    <Box style={{ position: 'absolute', top: 8, right: 8 }}>
                      <Badge tone="caution" padding={2} fontSize={1}>
                        Falin
                      </Badge>
                    </Box>
                  ) : null}
                </Box>
                <Stack gap={2}>
                  {tile.eyebrow ? (
                    <Text size={0} muted weight="semibold" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      {tile.eyebrow}
                    </Text>
                  ) : null}
                  <Text weight="semibold" textOverflow="ellipsis">
                    {tile.title}
                  </Text>
                  <Text size={1} muted>
                    {sizeTitle(tile.size)}
                  </Text>
                </Stack>
                <Flex gap={2} wrap="wrap">
                  {!tile.imageRef ? <Badge tone="caution" padding={2} fontSize={1}>Án myndar</Badge> : null}
                  {tile.hasMobileImage ? <Badge padding={2} fontSize={1}>Símamynd</Badge> : null}
                  {tile.hasForeground ? <Badge padding={2} fontSize={1}>Forgrunnur</Badge> : null}
                  {tile.missingAlt ? <Badge tone="critical" padding={2} fontSize={1}>Vantar lýsingu myndar</Badge> : null}
                </Flex>
                <Flex gap={2} wrap="wrap">
                  <Button icon={UploadIcon} text={tile.imageRef ? 'Skipta um mynd' : 'Velja mynd'} tone="primary" onClick={() => props.onReplace(tile)} />
                  <Button icon={EditIcon} text="Breyta" mode="ghost" onClick={() => props.onEdit(tile)} />
                </Flex>
                <Flex gap={2} align="center">
                  <Box flex={1}>
                    <Button
                      width="fill"
                      icon={tile.visible ? EyeClosedIcon : EyeOpenIcon}
                      text={tile.visible ? 'Fela' : 'Sýna'}
                      mode="ghost"
                      tone={tile.visible ? 'default' : 'positive'}
                      disabled={!canPatch}
                      onClick={() => props.onToggle(tile)}
                    />
                  </Box>
                  <Button
                    icon={ArrowUpIcon}
                    mode="ghost"
                    aria-label={`Færa „${tile.title}“ framar`}
                    title="Færa framar"
                    disabled={!canPatch || i === 0}
                    onClick={() => props.onMove(tile, -1)}
                  />
                  <Button
                    icon={ArrowDownIcon}
                    mode="ghost"
                    aria-label={`Færa „${tile.title}“ aftar`}
                    title="Færa aftar"
                    disabled={!canPatch || i === section.tiles.length - 1}
                    onClick={() => props.onMove(tile, 1)}
                  />
                </Flex>
              </Stack>
            </Card>
          ))}
        </Grid>
      )}
    </PaneSection>
  );
}
