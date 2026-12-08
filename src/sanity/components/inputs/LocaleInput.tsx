import { Badge, Box, Flex, Grid, Stack } from '@sanity/ui';
import { ObjectInputMember, type ObjectInputProps } from 'sanity';
import { translationGap } from '../../lib/content-health';

/**
 * Icelandic and English side by side (stacked on narrow screens) with a clear
 * badge when one language is missing. Used by localeString and localeText.
 */
export function LocaleSideBySideInput(props: ObjectInputProps) {
  const gap = translationGap(props.value);
  return (
    <Stack gap={3}>
      <LocaleGapBadge gap={gap} />
      <Grid gridTemplateColumns={[1, 1, 2]} gap={4}>
        {props.members.map((member) =>
          member.kind === 'field' ? (
            <Box key={member.key}>
              <ObjectInputMember
                member={member}
                renderAnnotation={props.renderAnnotation}
                renderBlock={props.renderBlock}
                renderInlineBlock={props.renderInlineBlock}
                renderField={props.renderField}
                renderInput={props.renderInput}
                renderItem={props.renderItem}
                renderPreview={props.renderPreview}
              />
            </Box>
          ) : null,
        )}
      </Grid>
    </Stack>
  );
}

/** Rich text: languages stay stacked (too wide side by side) but get the same badge. */
export function LocaleStackedInput(props: ObjectInputProps) {
  const gap = translationGap(props.value);
  return (
    <Stack gap={3}>
      <LocaleGapBadge gap={gap} />
      {props.renderDefault(props)}
    </Stack>
  );
}

function LocaleGapBadge({ gap }: { gap: ReturnType<typeof translationGap> }) {
  if (!gap) return null;
  return (
    <Flex>
      <Badge tone={gap === 'is' ? 'critical' : 'caution'} padding={2} fontSize={1}>
        {gap === 'is' ? 'Vantar íslensku' : 'Vantar enska þýðingu – íslenskan birtist á enska vefnum'}
      </Badge>
    </Flex>
  );
}
