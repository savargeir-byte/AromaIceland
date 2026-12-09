/**
 * Validates the body of POST /api/studio-revalidate: `{ types: string[] }`
 * with 1–10 known content types. Returns the de-duplicated list, or null.
 */
export function parseStudioRevalidateBody(body: unknown, known: ReadonlySet<string>): string[] | null {
  if (!body || typeof body !== 'object') return null;
  const types = (body as { types?: unknown }).types;
  if (!Array.isArray(types) || types.length === 0 || types.length > 10) return null;
  if (!types.every((t): t is string => typeof t === 'string' && known.has(t))) return null;
  return [...new Set(types)];
}
