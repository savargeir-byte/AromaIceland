/**
 * Argument parsing + console output for `validate.ts`. Kept separate from the
 * entrypoint so tests can call `runCli` without spawning a process.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { runValidation } from './core';

export interface CliOptions {
  inputDir: string;
  outDir: string;
  dryRun: boolean;
  normalizedDir: string;
  help: boolean;
}

export const USAGE = `Content migration dry run (validation only – never imports or publishes anything)

Usage:
  npx tsx scripts/migration/validate.ts [--input <dir>] [--out <dir>] [--dry-run | --write]

Options:
  --input <dir>       Folder with owner exports (default: content-import/inbox)
  --out <dir>         Report folder (default: reports/migration)
  --dry-run           Default. Only writes the reports into --out.
  --write             Also write normalised JSON to content-import/normalized/
                      (only when there are no errors). Still NOT a Sanity import.
  --normalized <dir>  Override the normalised output folder.
  -h, --help          Show this help.

Exit code: 1 when errors were found, otherwise 0 (also for an empty inbox).`;

export function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    inputDir: 'content-import/inbox',
    outDir: 'reports/migration',
    dryRun: true,
    normalizedDir: 'content-import/normalized',
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const [flag, inline] = arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, undefined];
    const value = () => {
      const v = inline ?? argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${flag} needs a value`);
      return v;
    };
    switch (flag) {
      case '--input':
        opts.inputDir = value();
        break;
      case '--out':
        opts.outDir = value();
        break;
      case '--normalized':
        opts.normalizedDir = value();
        break;
      case '--dry-run':
        opts.dryRun = true;
        break;
      case '--write':
      case '--no-dry-run':
        opts.dryRun = false;
        break;
      case '-h':
      case '--help':
        opts.help = true;
        break;
      default:
        throw new Error(`Unknown argument "${arg}"`);
    }
  }
  return opts;
}

export async function runCli(argv: string[], log: (line: string) => void = console.log): Promise<number> {
  let opts: CliOptions;
  try {
    opts = parseArgs(argv);
  } catch (error) {
    log(`Error: ${(error as Error).message}\n\n${USAGE}`);
    return 1;
  }
  if (opts.help) {
    log(USAGE);
    return 0;
  }
  const inputDir = path.resolve(opts.inputDir);
  const stat = await fs.stat(inputDir).catch(() => null);
  if (!stat?.isDirectory()) {
    log(`Error: input folder not found: ${inputDir}`);
    return 1;
  }

  const { report, exitCode } = await runValidation({
    inputDir,
    outDir: opts.outDir,
    dryRun: opts.dryRun,
    normalizedDir: opts.normalizedDir,
  });

  log(`Content migration validation (${report.mode})`);
  log(`  input:  ${report.inputDir}`);
  if (report.status === 'empty') {
    log('');
    log(report.message);
    log(`  report: ${path.join(report.outDir, 'validation-report.md')}`);
    return 0;
  }
  const c = report.counts;
  log(`  records: products ${c.products}, categories ${c.categories}, pages ${c.pages}, faq ${c.faq}, image-map ${c['image-map']}, translation-map ${c['translation-map']}, slug-map ${c['slug-map']}, seo-map ${c['seo-map']}, redirects ${c.redirects}`);
  log(`  images: ${c.imagesFound}/${c.imagesReferenced} found · duplicates: ${c.duplicates} · missing translations: ${c.missingTranslations}`);
  log(`  legal review: ${report.legalReview.approved.length} approved, ${report.legalReview.pending.length} pending, ${report.legalReview.rejected.length} rejected`);
  log(`  importable products: ${c.importableProducts}/${c.products} · proposed redirects: ${c.proposedRedirects}`);
  log(`  errors: ${c.errors} · warnings: ${c.warnings}`);
  for (const e of report.errors.slice(0, 20)) {
    log(`    ✗ ${e.file ?? ''}${e.line ? `:${e.line}` : ''} ${e.record ? `[${e.record}] ` : ''}${e.field ? `${e.field}: ` : ''}${e.message}`);
  }
  if (report.errors.length > 20) log(`    … ${report.errors.length - 20} more in the report`);
  log('');
  log(report.message);
  log(`  report: ${path.join(report.outDir, 'validation-report.md')}`);
  if (report.normalizedWritten.length > 0) log(`  normalised JSON written to: ${path.dirname(report.normalizedWritten[0]!)}`);
  else if (report.mode === 'write' && exitCode !== 0) log('  normalised JSON NOT written because of errors.');
  return exitCode;
}
