import { CheckmarkCircleIcon } from '@sanity/icons/CheckmarkCircle';
import { CloseCircleIcon } from '@sanity/icons/CloseCircle';
import { Box, Button, Card, Dialog, Flex, Stack, Text } from '@sanity/ui';
import { useState } from 'react';
import { useClient } from 'sanity';
import { apiVersion } from '../../env';
import { runBulkApproval, type BulkResult } from '../../lib/bulk-approval';
import type { CatalogItem } from '../../lib/content-health';

/** Approvals are signed by the deployment that serves this Studio (its APPROVAL_SIGNING_SECRET). */
const IS_PRODUCTION_SITE = process.env.NEXT_PUBLIC_SITE_ENV === 'production';

/**
 * Administrators only (the parent renders this only for administrators; the
 * server re-verifies the role on every request regardless).
 */
export function BulkApproveBar({
  selected,
  onClear,
  onSelectPage,
  onDone,
}: {
  selected: CatalogItem[];
  onClear: () => void;
  onSelectPage: () => void;
  onDone: () => void;
}) {
  const client = useClient({ apiVersion });
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<BulkResult[]>([]);
  const titleOf = new Map(selected.map((i) => [i.id, i.title]));
  const finished = !running && results.length > 0;

  const start = async () => {
    const token = client.config().token;
    if (!token) {
      setResults([{ id: '', ok: false, message: 'Innskráningin hefur ekki aðgangslykil. Skráðu þig út og inn aftur.' }]);
      return;
    }
    setRunning(true);
    setResults([]);
    await runBulkApproval(
      selected.map((i) => i.id),
      token,
      (_done, result) => setResults((r) => [...r, result]),
    );
    setRunning(false);
  };

  const close = () => {
    if (running) return;
    const didRun = results.length > 0;
    setOpen(false);
    setResults([]);
    if (didRun) onDone();
  };

  const okCount = results.filter((r) => r.ok).length;

  return (
    <>
      <Card padding={3} radius={3} tone="primary" border>
        <Flex gap={3} align="center" wrap="wrap" justify="space-between">
          <Text size={1}>
            <strong>Stjórnandi:</strong> {selected.length ? `${selected.length} valdar` : 'Hakaðu við birtar vörur til að samþykkja margar í einu.'}
          </Text>
          <Flex gap={2} wrap="wrap">
            <Button text="Velja allar gjaldgengar á síðunni" mode="ghost" fontSize={1} padding={2} onClick={onSelectPage} />
            {selected.length ? <Button text="Hreinsa val" mode="bleed" fontSize={1} padding={2} onClick={onClear} /> : null}
            <Button
              icon={CheckmarkCircleIcon}
              text={`Samþykkja valdar (${selected.length})`}
              tone="positive"
              fontSize={1}
              padding={2}
              disabled={selected.length === 0}
              onClick={() => setOpen(true)}
            />
          </Flex>
        </Flex>
      </Card>

      {open ? (
        <Dialog
          id="bulk-approve-dialog"
          header="Samþykkja valdar vörur"
          onClose={close}
          width={1}
          footer={
            <Flex gap={2} justify="flex-end" padding={3}>
              {finished ? (
                <Button text="Loka" tone="primary" onClick={close} />
              ) : (
                <>
                  <Button text="Hætta við" mode="ghost" disabled={running} onClick={close} />
                  <Button icon={CheckmarkCircleIcon} text={running ? 'Samþykki…' : `Samþykkja ${selected.length}`} tone="positive" disabled={running} onClick={() => void start()} />
                </>
              )}
            </Flex>
          }
        >
          <Box padding={4}>
            <Stack gap={4}>
              {!running && !finished ? (
                <Text size={1}>
                  Birta útgáfan af hverri vöru verður samþykkt og birtist á vefnum. Vefþjónninn staðfestir að þú sért stjórnandi
                  fyrir hverja vöru og undirritar samþykkið.
                </Text>
              ) : null}
              {!running && !finished && !IS_PRODUCTION_SITE ? (
                <Card padding={3} radius={2} tone="caution">
                  <Text size={1}>
                    Þú ert ekki á aðalvefnum. Samþykki sem gefið er hér er undirritað af þessari útgáfu og gildir ekki á aðalvefnum.
                    Samþykktu vörur í Studio aðalvefsins (sjá docs/SANITY_GUIDE.md §7b).
                  </Text>
                </Card>
              ) : null}
              {running || finished ? (
                <Text size={1} weight="semibold">
                  {running ? `Samþykki ${results.length} af ${selected.length}…` : `Lokið: ${okCount} samþykktar, ${results.length - okCount} mistókust.`}
                </Text>
              ) : null}
              {results.length ? (
                <Stack gap={2} style={{ maxHeight: 320, overflowY: 'auto' }}>
                  {results.map((r, i) => (
                    <Flex key={`${r.id}-${i}`} gap={2} align="center">
                      <Text size={1} style={{ color: r.ok ? '#4ADE80' : '#F87171' }}>
                        {r.ok ? <CheckmarkCircleIcon /> : <CloseCircleIcon />}
                      </Text>
                      <Box flex={1}>
                        <Text size={1} textOverflow="ellipsis">
                          {titleOf.get(r.id) ?? r.id}
                        </Text>
                      </Box>
                      <Text size={0} muted>
                        {r.message}
                      </Text>
                    </Flex>
                  ))}
                </Stack>
              ) : null}
            </Stack>
          </Box>
        </Dialog>
      ) : null}
    </>
  );
}
