/**
 * APPROVED REAL CATALOG – owner- and legally-approved records only.
 *
 * The 40 lawful (tier A) products from the old site, published on the owner's
 * instruction (2026-12-07) and generated into `./migrated.ts` by
 * `scripts/migration/aroma/publish-catalog.ts`. Prescription medicines and
 * nitrite inhalants (tiers R/U) are never published
 * (see `reports/CONTENT_MIGRATION_REPORT.md`).
 *
 * If this list is empty the local provider falls back to the neutral,
 * never-indexable demonstration catalog.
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

export { migratedCategories as approvedCategories, migratedProducts as approvedProducts } from './migrated';
