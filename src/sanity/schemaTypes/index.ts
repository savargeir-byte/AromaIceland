import type { SchemaTypeDefinition } from 'sanity';
import { catalogTypes } from './documents/catalog';
import { page } from './documents/page';
import { singletonTypes } from './documents/singletons';
import { commonTypes } from './objects/common';
import { homeTypes } from './objects/home';
import { localeTypes } from './objects/locale';
import { pageSectionTypes } from './objects/page-sections';

export const schemaTypes: SchemaTypeDefinition[] = [
  // Reusable objects
  ...localeTypes,
  ...commonTypes,
  ...homeTypes,
  ...pageSectionTypes,
  // Documents
  ...singletonTypes,
  page,
  ...catalogTypes,
];

export * from './constants';
