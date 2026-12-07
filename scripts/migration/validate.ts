/**
 * Content migration dry run.
 *
 *   npx tsx scripts/migration/validate.ts [--input content-import/inbox] [--dry-run] [--out reports/migration]
 *
 * Validates owner-supplied exports and writes a report. It never contacts the
 * old Wix site or Sanity and never imports or publishes anything.
 * See docs/CONTENT_IMPORT_GUIDE.md.
 */
import { runCli } from './cli';

runCli(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  },
);
