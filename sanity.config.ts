'use client';

/**
 * Sanity Studio configuration, mounted at /studio by
 * src/app/studio/[[...tool]]/page.tsx (embedded in the Next.js app).
 *
 * Relative imports only: the Sanity CLI does not resolve the `@/` alias.
 */
import { visionTool } from '@sanity/vision';
import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { presentationTool } from 'sanity/presentation';
import {
  apiVersion,
  dataset,
  isSanityProjectConfigured,
  PLACEHOLDER_PROJECT_ID,
  projectId,
  studioBasePath,
} from './src/sanity/env';
import { schemaTypes } from './src/sanity/schemaTypes';
import {
  resolveDocumentActions,
  resolveNewDocumentOptions,
  resolveTemplates,
  structure,
} from './src/sanity/structure';

export default defineConfig({
  name: 'aroma-iceland',
  title: 'Aroma Iceland',
  basePath: studioBasePath,
  // Placeholder keeps imports from crashing before the owner creates a project;
  // the /studio route shows a setup notice instead of the Studio in that case.
  projectId: isSanityProjectConfigured ? projectId : PLACEHOLDER_PROJECT_ID,
  dataset,
  schema: {
    types: schemaTypes,
    templates: resolveTemplates,
  },
  document: {
    newDocumentOptions: resolveNewDocumentOptions,
    actions: resolveDocumentActions,
  },
  plugins: [
    structureTool({ structure }),
    // Draft preview: the website is loaded in an iframe with Next.js draft mode
    // enabled via /api/draft-mode/enable (secret validated by next-sanity).
    presentationTool({
      previewUrl: { initial: '/is', previewMode: { enable: '/api/draft-mode/enable', disable: '/api/draft-mode/disable' } },
    }),
    visionTool({ defaultApiVersion: apiVersion }),
  ],
});
