import { Badge, Box, Card, Flex, Stack, Tab, TabList, Text } from '@sanity/ui';
import { useState } from 'react';
import { useFormValue, type ObjectInputProps } from 'sanity';
import { SEO_DESCRIPTION_MAX, SEO_TITLE_MAX } from '../../lib/content-health';

type L = { is?: string; en?: string } | undefined;
const pick = (v: unknown, lang: 'is' | 'en'): string => {
  const o = v as L;
  return (typeof o?.[lang] === 'string' && o[lang]!.trim()) || (typeof o?.is === 'string' && o.is.trim()) || '';
};

/** Search result preview (Google-style) with character counters, above the normal SEO fields. */
export function SeoInput(props: ObjectInputProps) {
  const [lang, setLang] = useState<'is' | 'en'>('is');
  const docTitle = useFormValue(['title']);
  const docShort = useFormValue(['shortDescription']);
  const docIntro = useFormValue(['intro']);
  const slug = useFormValue(['slug', 'current']) as string | undefined;
  const value = (props.value ?? {}) as { title?: L; description?: L; noIndex?: boolean };

  const ownTitle = pick(value.title, lang);
  const ownDescription = pick(value.description, lang);
  const title = ownTitle || pick(docTitle, lang) || 'Aroma Iceland';
  const description = ownDescription || pick(docShort, lang) || pick(docIntro, lang);

  return (
    <Stack gap={4}>
      <Card padding={4} radius={3} border tone="transparent">
        <Stack gap={3}>
          <Flex align="center" justify="space-between" gap={3} wrap="wrap">
            <Text size={1} weight="semibold">
              Svona gæti síðan birst í leitarvél
            </Text>
            <TabList gap={1}>
              <Tab id="seo-is" aria-controls="seo-preview" label="Íslenska" selected={lang === 'is'} onClick={() => setLang('is')} />
              <Tab id="seo-en" aria-controls="seo-preview" label="English" selected={lang === 'en'} onClick={() => setLang('en')} />
            </TabList>
          </Flex>
          <Card id="seo-preview" padding={3} radius={2} style={{ background: '#fff' }}>
            <Stack gap={2}>
              <Text size={1} style={{ color: '#4d5156' }}>
                aromaiceland.com › {lang}
                {slug ? ` › ${slug}` : ''}
              </Text>
              <Text size={3} style={{ color: '#1a0dab' }} textOverflow="ellipsis">
                {title.length > SEO_TITLE_MAX ? `${title.slice(0, SEO_TITLE_MAX)}…` : title}
              </Text>
              <Text size={1} style={{ color: '#4d5156', lineHeight: 1.5 }}>
                {description
                  ? description.length > SEO_DESCRIPTION_MAX
                    ? `${description.slice(0, SEO_DESCRIPTION_MAX)}…`
                    : description
                  : 'Engin lýsing – leitarvélin velur sjálf texta af síðunni.'}
              </Text>
            </Stack>
          </Card>
          <Flex gap={2} wrap="wrap">
            <Counter label="Titill" length={ownTitle.length} max={SEO_TITLE_MAX} fallback={!ownTitle} />
            <Counter label="Lýsing" length={ownDescription.length} max={SEO_DESCRIPTION_MAX} fallback={!ownDescription} />
            {value.noIndex ? (
              <Badge tone="caution" padding={2}>
                Falið leitarvélum
              </Badge>
            ) : null}
          </Flex>
        </Stack>
      </Card>
      <Box>{props.renderDefault(props)}</Box>
    </Stack>
  );
}

function Counter({ label, length, max, fallback }: { label: string; length: number; max: number; fallback: boolean }) {
  if (fallback) {
    return (
      <Badge tone="default" padding={2}>
        {label}: sjálfgefið af síðunni
      </Badge>
    );
  }
  return (
    <Badge tone={length > max ? 'caution' : 'positive'} padding={2}>
      {label}: {length}/{max} stafir
    </Badge>
  );
}
