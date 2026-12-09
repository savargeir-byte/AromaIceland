import { Box, Card, Checkbox, Flex, Stack, Text } from '@sanity/ui';
import { useId } from 'react';
import { set, type StringInputProps } from 'sanity';
import { AVAILABILITY_LABELS } from '../../lib/content-health';
import { MIDNIGHT_STEEL as C } from '../../theme';

/**
 * `availability` input: one click marks the product sold out ("Uppseld") or
 * back in stock ("Til á lager"). The full option list (fá eintök, forpöntun)
 * stays below. Availability is not part of the approval, so the product stays
 * approved.
 */
export function AvailabilityInput(props: StringInputProps) {
  const id = useId();
  const soldOut = props.value === 'out_of_stock';
  const toggle = () => props.onChange(set(soldOut ? 'in_stock' : 'out_of_stock'));
  const current = AVAILABILITY_LABELS[props.value ?? ''] ?? 'Ekki skráð';
  return (
    <Stack gap={3}>
      <Card
        padding={3}
        radius={3}
        tone={soldOut ? 'caution' : 'positive'}
        border
        style={{ cursor: props.readOnly ? 'default' : 'pointer' }}
      >
        <Flex as="label" gap={3} align="center" style={{ cursor: props.readOnly ? 'default' : 'pointer', minHeight: 32 }}>
          <Checkbox id={id} checked={soldOut} readOnly={props.readOnly} disabled={props.readOnly} onChange={toggle} style={{ width: 20, height: 20 }} />
          <Box flex={1}>
            <Text size={2} weight="semibold">
              Uppseld
            </Text>
            <Box marginTop={2}>
              <Text size={1} style={{ color: C.silverStrong }}>
                {soldOut
                  ? 'Varan er merkt „Uppseld“ á vefnum. Taktu hakið af til að merkja hana „Til á lager“.'
                  : `Staða núna: ${current}. Hakaðu við til að merkja vöruna uppselda.`}
              </Text>
            </Box>
          </Box>
        </Flex>
      </Card>
      <Text size={1} style={{ color: C.silverStrong }}>
        Aðrir valkostir
      </Text>
      {props.renderDefault(props)}
    </Stack>
  );
}
