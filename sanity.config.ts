'use client';

/**
 * Sanity Studio configuration, mounted at /studio by
 * src/app/studio/[[...tool]]/page.tsx (embedded in the Next.js app).
 *
 * Customer-facing navigation (Icelandic): Yfirlit · Pantanir · Vörur · Flokkar · Efni · Myndasafn ·
 * Þýðingar · SEO · Forskoðun · Hjálp. Developer tools (GROQ/Vision, Releases)
 * are shown to administrators only. Native Sanity login and roles are kept.
 *
 * Relative imports only: the Sanity CLI does not resolve the `@/` alias.
 */
import { EyeOpenIcon } from '@sanity/icons/EyeOpen';
import { EditIcon } from '@sanity/icons/Edit';
import { visionTool } from '@sanity/vision';
import { defineConfig } from 'sanity';
import { presentationTool } from 'sanity/presentation';
import { structureTool } from 'sanity/structure';
import { AdminLayout, AdminNavbar } from './src/sanity/admin/AdminLayout';
import { StudioIcon } from './src/sanity/components/StudioIcon';
import {
  apiVersion,
  dataset,
  isSanityProjectConfigured,
  PLACEHOLDER_PROJECT_ID,
  projectId,
  studioBasePath,
} from './src/sanity/env';
import { presentationResolve } from './src/sanity/presentation';
import { schemaTypes } from './src/sanity/schemaTypes';
import {
  resolveDocumentActions,
  resolveNewDocumentOptions,
  resolveTemplates,
  structure,
} from './src/sanity/structure';
import { studioTheme } from './src/sanity/theme';
import { composeTools } from './src/sanity/tools';

export default defineConfig({
  name: 'aroma-iceland',
  title: 'Aroma Iceland',
  subtitle: 'Vefstjórn',
  icon: StudioIcon,
  theme: studioTheme,
  basePath: studioBasePath,
  // Placeholder keeps imports from crashing before the owner creates a project;
  // the /studio route shows a setup notice instead of the Studio in that case.
  projectId: isSanityProjectConfigured ? projectId : PLACEHOLDER_PROJECT_ID,
  dataset,
  // Keep the login token in localStorage so client.config().token is always set:
  // the server-verified Approve action sends it to /api/approval, which checks
  // the user's administrator role with Sanity. (Verified: LegacyAuthConfig.loginMethod.)
  auth: { loginMethod: 'token' },
  schema: {
    types: schemaTypes,
    templates: resolveTemplates,
  },
  document: {
    newDocumentOptions: resolveNewDocumentOptions,
    actions: resolveDocumentActions,
  },
  tools: (prev, { currentUser }) => composeTools(prev, currentUser),
  // M10.9: phone shell (compact header, user menu, bottom navigation) and the
  // Orders button with the open-order badge on every screen size.
  studio: { components: { layout: AdminLayout, navbar: AdminNavbar } },
  plugins: [
    structureTool({ name: 'efni', title: 'Efni', icon: EditIcon, structure }),
    // Draft preview: the website is loaded in an iframe with Next.js draft mode
    // enabled via /api/draft-mode/enable (secret validated by next-sanity).
    presentationTool({
      name: 'forskodun',
      title: 'Forskoðun',
      icon: EyeOpenIcon,
      resolve: presentationResolve,
      previewUrl: { initial: '/is', previewMode: { enable: '/api/draft-mode/enable', disable: '/api/draft-mode/disable' } },
    }),
    visionTool({ defaultApiVersion: apiVersion, title: 'GROQ (forritarar)' }),
  ],
});
