import { EyeClosedIcon } from '@sanity/icons/EyeClosed';
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { Badge, Box, Button, Flex, Text } from '@sanity/ui';
import { Tooltip } from '@sanity/ui/tooltip';
import { set, type ObjectItemProps } from 'sanity';

/**
 * One tile in the homepage editor's tile list. Keeps Sanity's native row
 * (drag handle ⋮⋮, thumbnail, title, menu – clicking opens the tile with the
 * native image input: upload, drag-and-drop, choose from the media library,
 * crop/hotspot) and adds a "Falin" badge and a one-click hide/show toggle.
 */
export function TileItem(props: ObjectItemProps) {
  const value = props.value as { visible?: boolean } | undefined;
  const hidden = value?.visible === false;
  const label = hidden ? 'Sýna flísina á forsíðunni' : 'Fela flísina (henni er ekki eytt)';
  return (
    <Flex align="center" gap={1}>
      <Box flex={1} style={{ minWidth: 0, opacity: hidden ? 0.62 : 1 }}>
        {props.renderDefault(props)}
      </Box>
      {hidden ? (
        <Badge tone="caution" padding={2} fontSize={1} aria-label="Falin – sést ekki á vefnum">
          Falin
        </Badge>
      ) : null}
      <Tooltip content={<Text size={1}>{label}</Text>} padding={2} placement="top" portal>
        <Button
          mode="bleed"
          tone={hidden ? 'caution' : 'default'}
          icon={hidden ? EyeClosedIcon : EyeOpenIcon}
          aria-label={label}
          aria-pressed={!hidden}
          disabled={props.readOnly}
          onClick={() => props.inputProps.onChange(set(hidden, ['visible']))}
          padding={3}
        />
      </Tooltip>
    </Flex>
  );
}
