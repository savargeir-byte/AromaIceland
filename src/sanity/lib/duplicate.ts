/**
 * Safe duplication of products and pages. A copy is NEVER approved:
 *  - the signed approval record and approval status are removed,
 *  - legal-page approval fields are reset to draft,
 *  - the slug is cleared (it must be unique; the owner generates a new one),
 *  - "archived" is cleared.
 * The server-side signature is bound to the document id as well, so even a
 * copy made through the API with the approval left in place fails verification
 * (see tests/unit/studio-tools.test.ts).
 */
const SYSTEM_FIELDS = ['_id', '_rev', '_createdAt', '_updatedAt', '_system'];

export function sanitizeDuplicate<T extends Record<string, unknown>>(doc: T, newId: string): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...doc };
  for (const f of SYSTEM_FIELDS) delete copy[f];
  delete copy.approval;
  delete copy.slug;
  delete copy.archived;
  copy._id = newId;
  if (doc._type === 'product') {
    copy.approvalStatus = 'pending';
    copy.reviewNote = undefined;
    delete copy.reviewNote;
  }
  if (doc._type === 'page') {
    delete copy.approvedBy;
    delete copy.approvedAt;
    if (doc.isLegal) copy.status = 'draft';
  }
  const title = doc.title as { is?: string; en?: string } | undefined;
  if (title && typeof title === 'object') {
    copy.title = {
      ...title,
      ...(title.is ? { is: `${title.is} (afrit)` } : {}),
      ...(title.en ? { en: `${title.en} (copy)` } : {}),
    };
  }
  return copy;
}
