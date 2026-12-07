import { serializeJsonLd } from '@/lib/json-ld';

/** Renders JSON-LD safely: content can never close the script tag (see serializeJsonLd). */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
