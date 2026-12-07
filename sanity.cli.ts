/**
 * Sanity CLI configuration (used by `npx sanity …` commands such as
 * `sanity cors add`, `sanity dataset export` or `sanity typegen`).
 *
 * The CLI runs in Node, so it reads process.env directly. Both the Next.js
 * variable names and the Sanity-native SANITY_STUDIO_* names are accepted.
 */
import { defineCliConfig } from 'sanity/cli';

const projectId =
  process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || process.env.SANITY_STUDIO_PROJECT_ID || 'not-configured';
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || process.env.SANITY_STUDIO_DATASET || 'production';

export default defineCliConfig({
  api: { projectId, dataset },
  // The Studio is embedded in the Next.js app at /studio; it is not deployed
  // separately with `sanity deploy`.
});
