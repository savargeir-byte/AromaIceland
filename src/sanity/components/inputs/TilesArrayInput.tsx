import { BlockElementIcon } from '@sanity/icons/BlockElement';
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { Badge, Button, Card, Flex, Stack, Text } from '@sanity/ui';
import type { ArrayOfObjectsInputProps } from 'sanity';
import { useStudioNav } from '../../tools/shared';
import { summarizeTile } from '../../lib/home-media';

/**
 * The homepage tile list ("Forsíðuflísar") in the homepage editor: a short
 * guide, live counts and links above Sanity's native array input, which keeps
 * drag-and-drop ordering, adding, duplicating and removing tiles.
 */
export function TilesArrayInput(props: ArrayOfObjectsInputProps) {
  const nav = useStudioNav();
  const tiles = ((props.value ?? []) as Parameters<typeof summarizeTile>[0][]).map(summarizeTile);
  const hidden = tiles.filter((t) => !t.visible).length;
  const withoutImage = tiles.filter((t) => t.visible && !t.imageRef).length;
  return (
    <Stack gap={3}>
      <Card padding={3} radius={3} border tone="primary">
        <Stack gap={3}>
          <Text size={1}>
            <strong>Dragðu ⋮⋮</strong> til að breyta röð · <strong>smelltu á flís</strong> til að skipta um mynd eða texta ·{' '}
            <strong>augað</strong> felur eða sýnir flísina. Breytingar birtast á vefnum þegar þú smellir á „Publish“.
          </Text>
          <Flex gap={2} wrap="wrap" align="center">
            <Badge tone="positive" padding={2} fontSize={1}>
              {tiles.length - hidden} sýnilegar
            </Badge>
            {hidden ? (
              <Badge tone="caution" padding={2} fontSize={1}>
                {hidden} faldar
              </Badge>
            ) : null}
            {withoutImage ? (
              <Badge tone="caution" padding={2} fontSize={1}>
                {withoutImage} án myndar
              </Badge>
            ) : null}
            <Flex gap={2} wrap="wrap" style={{ marginLeft: 'auto' }}>
              <Button
                mode="ghost"
                icon={BlockElementIcon}
                text="Myndayfirlit"
                fontSize={1}
                padding={2}
                onClick={() => nav.go('/efni/forsiduflisar')}
              />
              <Button mode="ghost" icon={EyeOpenIcon} text="Forskoðun" fontSize={1} padding={2} onClick={() => nav.preview('/is')} />
            </Flex>
          </Flex>
        </Stack>
      </Card>
      {props.renderDefault(props)}
    </Stack>
  );
}
