/**
 * APPROVED REAL CATALOG – owner- and legally-approved records only.
 *
 * Empty on purpose: no product from the old site has been approved yet. Migrated
 * candidates wait in `content-import/inbox/` (git-ignored) with
 * `legalReviewStatus: pending`; regulated or legally uncertain products are kept
 * out of the migration entirely (see `reports/CONTENT_MIGRATION_REPORT.md`).
 *
 * While this list is empty the local provider shows the neutral demonstration
 * catalog, clearly marked as such and never indexable. As soon as one approved
 * product is added here, the demonstration catalog is no longer used.
 *
 * Images are local files under `public/media/catalog/` – nothing is loaded from Wix.
 */
import type { Availability, Localized } from '@/lib/content/types';

export interface ApprovedImage {
  /** Root-relative path under /public, e.g. `/media/catalog/x.webp`. */
  src: string;
  alt: Localized;
  width: number;
  height: number;
}

export interface ApprovedCategory {
  id: string;
  slug: string;
  title: Localized;
  description: Localized;
  image?: ApprovedImage;
  featured: boolean;
  order: number;
}

export interface ApprovedProduct {
  id: string;
  slug: string;
  title: Localized;
  short: Localized;
  description: Localized<string[]>;
  price: number;
  salePrice?: number;
  availability: Availability;
  categories: string[];
  images: ApprovedImage[];
  featured: boolean;
  isNew: boolean;
  publishedAt: string;
  /** Who approved the record and when (owner + legal reviewer). */
  approval: { by: string; date: string };
}

export const approvedCategories: ApprovedCategory[] = [];
export const approvedProducts: ApprovedProduct[] = [];
