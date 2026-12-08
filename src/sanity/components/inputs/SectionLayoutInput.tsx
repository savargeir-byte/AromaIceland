import { Card, Text } from '@sanity/ui';
import { useMemo } from 'react';
import { useFormValue, type StringInputProps } from 'sanity';
import type { HomeSectionType } from '../../../lib/content/types';
import { SECTION_LAYOUTS } from '../../schemaTypes/constants';

/**
 * Layout picker that only offers the layouts the section's type supports
 * (SECTION_LAYOUTS). The stored value stays a plain string from the closed list.
 */
export function SectionLayoutInput(props: StringInputProps) {
  const type = useFormValue([...props.path.slice(0, -1), 'type']) as HomeSectionType | undefined;
  const allowed = type ? SECTION_LAYOUTS[type] : undefined;

  const schemaType = useMemo(() => {
    const list = (props.schemaType.options?.list ?? []) as { value: string; title: string }[];
    const filtered = allowed ? list.filter((item) => allowed.includes(item.value as never)) : list;
    return { ...props.schemaType, options: { ...props.schemaType.options, list: filtered } };
  }, [props.schemaType, allowed]);

  if (!type) {
    return (
      <Card padding={3} radius={2} tone="transparent" border>
        <Text size={1} muted>
          Veldu fyrst tegund hluta – þá birtast þær uppsetningar sem henta.
        </Text>
      </Card>
    );
  }
  if (allowed && allowed.length === 1) {
    return (
      <Card padding={3} radius={2} tone="transparent" border>
        <Text size={1} muted>
          Þessi tegund hluta hefur eina fasta uppsetningu.
        </Text>
      </Card>
    );
  }
  return props.renderDefault({ ...props, schemaType: schemaType as StringInputProps['schemaType'] });
}
