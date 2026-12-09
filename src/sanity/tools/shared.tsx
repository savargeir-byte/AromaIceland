import { ErrorOutlineIcon } from '@sanity/icons/ErrorOutline';
import { ImageIcon } from '@sanity/icons/Image';
import { Badge, Box, Button, Card, Container, Flex, Heading, Spinner, Stack, Text, type BadgeTone } from '@sanity/ui';
import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { useClient, useWorkspace } from 'sanity';
import { useRouter } from 'sanity/router';
import { apiVersion } from '../env';
import { MIDNIGHT_STEEL as C } from '../theme';
import {
  APPROVAL_LABELS,
  CONTENT_QUERY,
  CONTENT_TYPES,
  PUBLICATION_LABELS,
  type ApprovalState,
  type PublicationState,
  type SanityDoc,
} from '../lib/content-health';

/* -------------------------------------------------------------------------- */
/* Data                                                                        */
/* -------------------------------------------------------------------------- */

type FetchState<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T };

/**
 * Fetch a GROQ query with perspective "raw" (published + drafts) and refetch
 * automatically when matching documents change (Sanity listener).
 */
export function useLiveQuery<T>(query: string, params: Record<string, unknown>, listenFilter?: string) {
  const client = useClient({ apiVersion });
  const [state, setState] = useState<FetchState<T>>({ status: 'loading' });
  const paramsKey = JSON.stringify(params);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // State is only set from promise callbacks (never synchronously in an effect).
  const load = useCallback(
    () =>
      client.fetch<T>(query, JSON.parse(paramsKey), { perspective: 'raw', tag: 'owner-tools' }).then(
        (data) => setState({ status: 'ready', data }),
        (err: unknown) => setState({ status: 'error', message: err instanceof Error ? err.message : String(err) }),
      ),
    [client, query, paramsKey],
  );

  useEffect(() => {
    void load();
    const sub = client
      .listen(listenFilter ?? query, JSON.parse(paramsKey), { includeResult: false, visibility: 'query' })
      .subscribe({
        next: () => {
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => void load(), 800);
        },
        error: () => undefined,
      });
    return () => {
      sub.unsubscribe();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [client, load, listenFilter, query, paramsKey]);

  return { state, reload: load };
}

/** All owner-editable content documents (published + drafts). */
export function useContentDocs() {
  return useLiveQuery<SanityDoc[]>(CONTENT_QUERY, { types: CONTENT_TYPES });
}

/* -------------------------------------------------------------------------- */
/* Navigation                                                                  */
/* -------------------------------------------------------------------------- */

export function useStudioNav() {
  const router = useRouter();
  const { basePath } = useWorkspace();
  const base = basePath === '/' ? '' : basePath;
  return {
    base,
    /**
     * Open a document in the editor. `path` focuses a field and opens the
     * dialogs leading to it, e.g. `hero.scenes[_key=="a"].image`.
     */
    edit: (id: string, type: string, path?: string) => router.navigateIntent('edit', path ? { id, type, path } : { id, type }),
    /** Create a new document of a type. */
    create: (type: string, template?: string) => router.navigateIntent('create', template ? { type, template } : { type }),
    /** Go to a Studio path, e.g. "/efni/homePage" or "/myndasafn". */
    go: (path: string) => router.navigateUrl({ path: `${base}${path}` }),
    /** Open a website path in the Forskoðun (Presentation) tool. */
    preview: (sitePath: string) => router.navigateUrl({ path: `${base}/forskodun?preview=${encodeURIComponent(sitePath)}` }),
  };
}

/* -------------------------------------------------------------------------- */
/* Layout                                                                      */
/* -------------------------------------------------------------------------- */

export function ToolPage({
  icon: Icon,
  title,
  description,
  actions,
  children,
}: {
  icon: ComponentType;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Box
      style={{
        height: '100%',
        overflow: 'auto',
        background: `radial-gradient(110% 55% at 85% -12%, rgba(144,59,246,0.14), transparent 60%), ${C.bg}`,
      }}
    >
      <Container width={5} paddingX={[3, 4, 5]} paddingY={[4, 5, 5]}>
        <Stack gap={[4, 5]}>
          <Flex gap={4} align={['flex-start', 'flex-start', 'center']} justify="space-between" direction={['column', 'column', 'row']}>
            <Flex gap={3} align="center">
              <Card
                radius={3}
                padding={3}
                style={{ background: `linear-gradient(140deg, ${C.midnight}, ${C.steel})`, border: '1px solid rgba(160,196,230,0.35)' }}
              >
                <Text size={3} style={{ color: '#d6e2ee' }}>
                  <Icon />
                </Text>
              </Card>
              <Stack gap={2}>
                <Heading as="h1" size={[2, 3]}>
                  {title}
                </Heading>
                {description ? (
                  <Text size={2} style={{ color: C.silverStrong }}>
                    {description}
                  </Text>
                ) : null}
              </Stack>
            </Flex>
            {actions ? (
              <Flex gap={2} wrap="wrap">
                {actions}
              </Flex>
            ) : null}
          </Flex>
          {children}
        </Stack>
      </Container>
    </Box>
  );
}

export function Section({ title, description, action, children }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <Card radius={4} padding={[3, 4]} shadow={1} style={{ background: C.card, border: `1px solid ${C.borderStrong}` }}>
      <Stack gap={4}>
        <Flex justify="space-between" align="center" gap={3} wrap="wrap">
          <Stack gap={2}>
            <Heading as="h2" size={1}>
              {title}
            </Heading>
            {description ? (
              <Text size={1} muted>
                {description}
              </Text>
            ) : null}
          </Stack>
          {action}
        </Flex>
        {children}
      </Stack>
    </Card>
  );
}

export function Loading({ label = 'Sæki gögn…' }: { label?: string }) {
  return (
    <Flex padding={5} align="center" justify="center" gap={3}>
      <Spinner muted />
      <Text muted size={1}>
        {label}
      </Text>
    </Flex>
  );
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card padding={4} radius={3} tone="critical" border>
      <Flex gap={3} align="flex-start">
        <Text size={2}>
          <ErrorOutlineIcon />
        </Text>
        <Stack gap={3} flex={1}>
          <Text weight="semibold">Ekki tókst að sækja gögnin</Text>
          <Text size={1} muted>
            Athugaðu nettenginguna og reyndu aftur. Tæknilegar upplýsingar: {message}
          </Text>
          {onRetry ? (
            <Flex>
              <Button text="Reyna aftur" mode="ghost" onClick={onRetry} />
            </Flex>
          ) : null}
        </Stack>
      </Flex>
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: ComponentType; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Card padding={[4, 5]} radius={4} style={{ background: C.surface, border: '1px dashed rgba(160,140,200,0.40)' }}>
      <Stack gap={4} style={{ textAlign: 'center', justifyItems: 'center' }}>
        <Flex
          align="center"
          justify="center"
          style={{ width: 56, height: 56, borderRadius: 14, background: C.steel, border: '1px solid rgba(160,196,230,0.35)' }}
        >
          <Text size={4} style={{ color: '#d6e2ee' }}>
            <Icon />
          </Text>
        </Flex>
        <Heading as="h3" size={1}>
          {title}
        </Heading>
        {children ? (
          <Box style={{ maxWidth: 560, margin: '0 auto' }}>
            <Text size={1} style={{ color: C.silverStrong, lineHeight: 1.6 }}>
              {children}
            </Text>
          </Box>
        ) : null}
        {action ? <Flex justify="center">{action}</Flex> : null}
      </Stack>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Small pieces                                                                */
/* -------------------------------------------------------------------------- */

export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
  onClick,
}: {
  label: string;
  value: number | string;
  hint?: string;
  tone?: 'default' | 'primary' | 'positive' | 'caution' | 'critical';
  onClick?: () => void;
}) {
  const accent = { default: '#b8cee4', primary: C.accentSteel, positive: '#4ADE80', caution: '#FBBF24', critical: '#F87171' }[tone];
  return (
    <Card
      as={onClick ? 'button' : 'div'}
      onClick={onClick}
      className={onClick ? 'aroma-qa' : undefined}
      padding={4}
      radius={3}
      shadow={1}
      style={{
        textAlign: 'left',
        cursor: onClick ? 'pointer' : 'default',
        width: '100%',
        height: '100%',
        background: C.card,
        border: `1px solid ${C.borderStrong}`,
        borderTop: `3px solid ${accent}`,
      }}
    >
      <Stack gap={3}>
        <Text size={1} weight="medium" style={{ color: C.silverStrong }}>
          {label}
        </Text>
        <Text size={4} weight="bold" style={{ color: accent }}>
          {value}
        </Text>
        {hint ? (
          <Text size={1} style={{ color: C.silver }}>
            {hint}
          </Text>
        ) : null}
      </Stack>
    </Card>
  );
}

const PUBLICATION_TONES: Record<PublicationState, BadgeTone> = { published: 'positive', changed: 'caution', draft: 'default' };
const APPROVAL_TONES: Record<ApprovalState, BadgeTone> = { approved: 'positive', pending: 'caution', rejected: 'critical', archived: 'default' };

export function PublicationBadge({ state }: { state: PublicationState }) {
  return (
    <Badge tone={PUBLICATION_TONES[state]} padding={2} fontSize={0}>
      {PUBLICATION_LABELS[state]}
    </Badge>
  );
}

export function ApprovalBadge({ state }: { state: ApprovalState }) {
  return (
    <Badge tone={APPROVAL_TONES[state]} padding={2} fontSize={0}>
      {APPROVAL_LABELS[state]}
    </Badge>
  );
}

export function Thumb({ src, alt, size = 56, radius = 8 }: { src?: string; alt: string; size?: number | string; radius?: number }) {
  const box = { width: size, height: size, borderRadius: radius, flexShrink: 0 } as const;
  if (!src) {
    return (
      <Card tone="transparent" border style={{ ...box, display: 'grid', placeItems: 'center' }} aria-label={`${alt} – engin mynd`}>
        <Text muted size={2}>
          <ImageIcon />
        </Text>
      </Card>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- Studio UI, Sanity CDN thumbnail
  return <img src={src} alt={alt} loading="lazy" style={{ ...box, objectFit: 'cover', display: 'block', background: C.bgDeep }} />;
}
