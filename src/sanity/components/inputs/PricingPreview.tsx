import { Badge, Box, Card, Flex, Grid, Stack, Text, type BadgeTone } from '@sanity/ui';
import { useFormValue, type FieldProps } from 'sanity';
import { saleView, type SaleFields, type SaleState } from '../../lib/pricing-view';
import { MIDNIGHT_STEEL as C } from '../../theme';

const isk = (n: number | undefined) => (typeof n === 'number' ? `${n.toLocaleString('de-DE')} kr.` : '–');

const TONES: Record<SaleState, BadgeTone> = {
  none: 'default',
  off: 'default',
  scheduled: 'primary',
  ended: 'default',
  active: 'positive',
  invalid: 'critical',
};

/** Read-only summary of price and sale as visitors see it right now. Pure: usable anywhere. */
export function PricingSummary({ value, now = new Date() }: { value: SaleFields; now?: Date }) {
  const view = saleView(value, now);
  const visitorPrice = view.active ? value.salePrice : value.price;
  return (
    <Card padding={3} radius={3} border style={{ background: C.surface }} role="status" aria-label="Verð á vefnum">
      <Stack gap={3}>
        <Flex justify="space-between" align="center" gap={2} wrap="wrap">
          <Text size={1} weight="semibold">
            Svona birtist verðið á vefnum núna
          </Text>
          <Badge tone={TONES[view.state]} padding={2} fontSize={1}>
            {view.label}
          </Badge>
        </Flex>
        <Grid gridTemplateColumns={[2, 4]} gap={3}>
          <Cell label="Venjulegt verð" value={isk(value.price)} strike={view.active} />
          <Cell label="Tilboðsverð" value={isk(value.salePrice)} accent={view.active} />
          <Cell label="Afsláttur" value={view.percent ? `${view.percent}%` : '–'} accent={view.active} />
          <Cell label="Gestir greiða" value={isk(visitorPrice)} strong />
        </Grid>
        <Text size={1} style={{ color: view.state === 'invalid' ? '#FCA5A5' : C.silverStrong, lineHeight: 1.5 }}>
          {view.detail}
        </Text>
      </Stack>
    </Card>
  );
}

function Cell({ label, value, strike, accent, strong }: { label: string; value: string; strike?: boolean; accent?: boolean; strong?: boolean }) {
  return (
    <Box>
      <Text size={0} style={{ color: C.silverStrong }}>
        {label}
      </Text>
      <Box marginTop={2}>
        <Text
          size={2}
          weight={strong || accent ? 'semibold' : 'regular'}
          style={{ color: accent ? '#FCA5A5' : C.text, textDecoration: strike ? 'line-through' : undefined }}
        >
          {value}
        </Text>
      </Box>
    </Box>
  );
}

/**
 * Field component (wire with `components: { field: PricingPreview }` on a
 * pricing field or the sale fieldset's last field): renders the normal field,
 * then the live price summary from the document's price, salePrice, onSale,
 * saleStart and saleEnd.
 */
export function PricingPreview(props: FieldProps) {
  const price = useFormValue(['price']) as number | undefined;
  const salePrice = useFormValue(['salePrice']) as number | undefined;
  const onSale = useFormValue(['onSale']) as boolean | undefined;
  const saleStart = useFormValue(['saleStart']) as string | undefined;
  const saleEnd = useFormValue(['saleEnd']) as string | undefined;
  const value: SaleFields = {
    ...(typeof price === 'number' ? { price } : {}),
    ...(typeof salePrice === 'number' ? { salePrice } : {}),
    ...(typeof onSale === 'boolean' ? { onSale } : {}),
    ...(typeof saleStart === 'string' ? { saleStart } : {}),
    ...(typeof saleEnd === 'string' ? { saleEnd } : {}),
  };
  return (
    <Stack gap={3}>
      {props.renderDefault(props)}
      <PricingSummary value={value} />
    </Stack>
  );
}
