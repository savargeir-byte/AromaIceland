import { describe, expect, it } from 'vitest';
import { parseStudioRevalidateBody } from '@/lib/studio-revalidate';
import { TAGGED_TYPES } from '@/lib/revalidate';

describe('studio revalidate body', () => {
  it('accepts known content types, de-duplicated', () => {
    expect(parseStudioRevalidateBody({ types: ['product', 'category', 'product'] }, TAGGED_TYPES)).toEqual(['product', 'category']);
  });
  it('rejects unknown types, empty or oversized lists and junk', () => {
    expect(parseStudioRevalidateBody({ types: ['product', 'sanity'] }, TAGGED_TYPES)).toBeNull();
    expect(parseStudioRevalidateBody({ types: [] }, TAGGED_TYPES)).toBeNull();
    expect(parseStudioRevalidateBody({ types: Array(11).fill('product') }, TAGGED_TYPES)).toBeNull();
    expect(parseStudioRevalidateBody(null, TAGGED_TYPES)).toBeNull();
    expect(parseStudioRevalidateBody({ types: 'product' }, TAGGED_TYPES)).toBeNull();
  });
});
