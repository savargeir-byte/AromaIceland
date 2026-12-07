/**
 * Pure-Node I/O helpers for the content-migration dry run: text decoding (BOM,
 * line endings, mojibake), CSV/JSON parsing and image sniffing. No network
 * access, no native dependencies.
 */
import { createHash } from 'node:crypto';
import { parse as parseCsvSync } from 'csv-parse/sync';
import type { Issue } from './schemas';

// ---------------------------------------------------------------------------
// Text decoding
// ---------------------------------------------------------------------------

const UTF8_BOM = '﻿';

export function stripBom(text: string): string {
  return text.startsWith(UTF8_BOM) ? text.slice(1) : text;
}

export function normaliseLineEndings(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

/**
 * Characters that follow `Ã` / `Â` when UTF-8 bytes were decoded as
 * Windows-1252 / Latin-1 (e.g. "ð" → "Ã°", "þ" → "Ã¾", "Þ" → "Ãž", "Ö" → "Ã–").
 */
const CP1252_CONTINUATION =
  '\\u0080-\\u00BF\\u0152\\u0153\\u0160\\u0161\\u0178\\u017D\\u017E\\u0192\\u02C6\\u02DC\\u2013\\u2014\\u2018-\\u201E\\u2020-\\u2022\\u2026\\u2030\\u2039\\u203A\\u20AC\\u2122';
const MOJIBAKE_REGEX = new RegExp(`[\\u00C3\\u00C2][${CP1252_CONTINUATION}]|\\u00E2\\u20AC[${CP1252_CONTINUATION}]?|\\uFFFD`, 'g');

/**
 * Returns the suspicious sequences found in `text` (empty array when clean).
 * Correct Icelandic text never contains "Ã" / "Â" followed by these characters.
 */
export function detectMojibake(text: string): string[] {
  return text.match(MOJIBAKE_REGEX) ?? [];
}

export interface DecodedText {
  text: string;
  hadBom: boolean;
  issues: Issue[];
}

/**
 * Decodes a file buffer as strict UTF-8, strips the BOM, normalises line
 * endings and reports encoding problems (UTF-16, invalid UTF-8, mojibake) as
 * errors with line numbers.
 */
export function decodeText(buffer: Uint8Array, file?: string): DecodedText {
  const issues: Issue[] = [];
  if ((buffer[0] === 0xff && buffer[1] === 0xfe) || (buffer[0] === 0xfe && buffer[1] === 0xff)) {
    issues.push({
      severity: 'error',
      code: 'encoding',
      file,
      message: 'File is UTF-16 (Excel "Unicode Text"). Save it as "CSV UTF-8 (comma delimited)" or plain UTF-8 JSON.',
    });
    return { text: '', hadBom: false, issues };
  }
  let raw: string;
  try {
    raw = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buffer);
  } catch {
    issues.push({
      severity: 'error',
      code: 'encoding',
      file,
      message:
        'File is not valid UTF-8 (probably saved as Windows-1252/Latin-1, which corrupts á, ð, þ, æ, ö). Re-save it as UTF-8 ("CSV UTF-8" in Excel).',
    });
    raw = new TextDecoder('utf-8', { ignoreBOM: true }).decode(buffer);
  }
  const hadBom = raw.startsWith(UTF8_BOM);
  const text = normaliseLineEndings(stripBom(raw));
  issues.push(...findMojibakeIssues(text, file));
  return { text, hadBom, issues };
}

export function findMojibakeIssues(text: string, file?: string): Issue[] {
  const issues: Issue[] = [];
  text.split('\n').forEach((lineText, index) => {
    const hits = detectMojibake(lineText);
    if (hits.length > 0) {
      issues.push({
        severity: 'error',
        code: 'mojibake',
        file,
        line: index + 1,
        message: `Garbled characters ${[...new Set(hits)].map((h) => JSON.stringify(h)).join(', ')} – the text was decoded with the wrong encoding somewhere (e.g. "Ã°" should be "ð"). Re-export as UTF-8 from the original source.`,
      });
    }
  });
  return issues;
}

// ---------------------------------------------------------------------------
// CSV / JSON
// ---------------------------------------------------------------------------

export interface CsvRow {
  /** 1-based line number where the record starts. */
  line: number;
  values: Record<string, string>;
}

export interface CsvParseResult {
  headers: string[];
  rows: CsvRow[];
  issues: Issue[];
}

/**
 * Parses UTF-8 CSV text (comma separated, `"` quoted, header row). Header names
 * are trimmed and lower-cased; values are trimmed. Empty lines are skipped.
 */
export function parseCsv(text: string, file?: string): CsvParseResult {
  const clean = normaliseLineEndings(stripBom(text));
  let table: { record: string[]; line: number }[];
  try {
    table = parseCsvSync(clean, {
      bom: true,
      delimiter: ',',
      quote: '"',
      skip_empty_lines: true,
      relax_column_count: false,
      raw: true,
      // `lines` is where the record ENDS; subtract the newlines inside it to get the start line.
      // (csv-parse's typings do not model `raw: true` + `on_record`, hence the cast.)
      on_record: ((value: { record: string[]; raw: string }, context: { lines: number }) => ({
        record: value.record,
        line: context.lines - (value.raw.trim().match(/\n/g)?.length ?? 0),
      })) as never,
    }) as unknown as { record: string[]; line: number }[];
  } catch (error) {
    const err = error as { message?: string; lines?: number };
    return {
      headers: [],
      rows: [],
      issues: [{ severity: 'error', code: 'csv-parse', file, line: err.lines, message: `CSV could not be parsed: ${err.message ?? String(error)}` }],
    };
  }
  const [header, ...body] = table;
  if (!header) return { headers: [], rows: [], issues: [] };
  const headers = header.record.map((h) => h.trim().toLowerCase());
  const issues: Issue[] = [];
  const seen = new Set<string>();
  for (const h of headers) {
    if (seen.has(h)) issues.push({ severity: 'error', code: 'csv-header', file, line: 1, message: `Duplicate column "${h}"` });
    seen.add(h);
  }
  const rows: CsvRow[] = body
    .filter((r) => r.record.some((v) => v.trim() !== ''))
    .map((r) => ({
      line: r.line,
      values: Object.fromEntries(headers.map((h, i) => [h, (r.record[i] ?? '').trim()])),
    }));
  return { headers, rows, issues };
}

/** Splits a multi-value CSV cell (`a|b|c`), trimming and dropping empties. */
export function splitMulti(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split('|')
    .map((v) => v.trim())
    .filter((v) => v !== '');
}

/** Splits a long-text CSV cell into paragraphs on blank lines. */
export function splitParagraphs(value: string | undefined): string[] | undefined {
  if (!value) return undefined;
  const parts = normaliseLineEndings(value)
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter((p) => p !== '');
  return parts.length > 0 ? parts : undefined;
}

/** Parses yes/no style cells. Unknown values are returned unchanged so the schema reports them. */
export function parseBoolean(value: string | undefined): boolean | string | undefined {
  if (value === undefined || value.trim() === '') return undefined;
  const v = value.trim().toLowerCase();
  if (['yes', 'y', 'true', '1', 'já', 'ja', 'j'].includes(v)) return true;
  if (['no', 'n', 'false', '0', 'nei'].includes(v)) return false;
  return value;
}

/** Parses a strict integer cell; anything else is returned as a string so the schema reports it. */
export function parseInteger(value: string | undefined): number | string | undefined {
  if (value === undefined || value.trim() === '') return undefined;
  const v = value.trim();
  return /^-?\d+$/.test(v) ? Number(v) : v;
}

export interface JsonParseResult {
  records: { record: unknown; line?: number }[];
  issues: Issue[];
}

/**
 * Parses an import JSON file. Accepted shapes: a top-level array of records, or
 * an object `{ "_comment"?: string, "items": [...] }`.
 */
export function parseJsonRecords(text: string, file?: string): JsonParseResult {
  const clean = normaliseLineEndings(stripBom(text));
  let data: unknown;
  try {
    data = JSON.parse(clean);
  } catch (error) {
    return { records: [], issues: [{ severity: 'error', code: 'json-parse', file, message: `JSON could not be parsed: ${(error as Error).message}` }] };
  }
  let items: unknown;
  if (Array.isArray(data)) items = data;
  else if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)) items = (data as { items: unknown[] }).items;
  else {
    return {
      records: [],
      issues: [{ severity: 'error', code: 'json-shape', file, message: 'JSON must be an array of records or an object with an "items" array' }],
    };
  }
  const lines = locateJsonItemLines(clean);
  return { records: (items as unknown[]).map((record, i) => ({ record, line: lines[i] })), issues: [] };
}

/**
 * Best-effort line numbers for the top-level items of the records array
 * (lines of `{` at nesting depth 1 within the array). Only used for messages.
 */
function locateJsonItemLines(text: string): number[] {
  const result: number[] = [];
  let depth = 0;
  let arrayDepth = -1;
  let inString = false;
  let line = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\n') line++;
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === '[' || c === '{') {
      if (c === '[' && arrayDepth === -1 && (depth === 0 || depth === 1)) arrayDepth = depth + 1;
      else if (c === '{' && depth === arrayDepth) result.push(line);
      depth++;
    } else if (c === ']' || c === '}') depth--;
  }
  return result;
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

export type ImageFormat = 'png' | 'jpeg' | 'webp' | 'gif' | 'svg' | 'avif';

export interface SniffedImage {
  format: ImageFormat;
  width?: number;
  height?: number;
}

export function sha256(buffer: Uint8Array): string {
  return createHash('sha256').update(buffer).digest('hex');
}

function ascii(buf: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...buf.subarray(start, start + length));
}

/**
 * Identifies an image by its magic bytes and reads its pixel dimensions where
 * cheap to do so. Returns `null` for anything that is not PNG/JPEG/WebP/GIF/SVG/AVIF.
 */
export function sniffImage(input: Uint8Array): SniffedImage | null {
  const buf = Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  if (buf.length < 4) return null;

  // PNG
  if (buf.length >= 24 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { format: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // GIF
  if (buf.length >= 10 && (ascii(buf, 0, 6) === 'GIF87a' || ascii(buf, 0, 6) === 'GIF89a')) {
    return { format: 'gif', width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1]!;
      if (marker === 0xff) {
        offset++;
        continue;
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      const length = buf.readUInt16BE(offset + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { format: 'jpeg', height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
      offset += 2 + length;
    }
    return { format: 'jpeg' };
  }
  // WebP
  if (buf.length >= 16 && ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 4) === 'WEBP') {
    const chunk = ascii(buf, 12, 4);
    if (chunk === 'VP8 ' && buf.length >= 30) {
      return { format: 'webp', width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const b0 = buf[21]!;
      const b1 = buf[22]!;
      const b2 = buf[23]!;
      const b3 = buf[24]!;
      return { format: 'webp', width: 1 + (b0 | ((b1 & 0x3f) << 8)), height: 1 + ((b1 >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10)) };
    }
    if (chunk === 'VP8X' && buf.length >= 30) {
      return { format: 'webp', width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    }
    return { format: 'webp' };
  }
  // AVIF (ISO-BMFF with avif/avis brand)
  if (buf.length >= 16 && ascii(buf, 4, 4) === 'ftyp') {
    const boxSize = Math.min(buf.readUInt32BE(0), buf.length);
    const brands: string[] = [ascii(buf, 8, 4)];
    for (let o = 16; o + 4 <= boxSize; o += 4) brands.push(ascii(buf, o, 4));
    if (brands.includes('avif') || brands.includes('avis')) {
      const ispe = buf.indexOf('ispe', 0, 'latin1');
      if (ispe > 0 && ispe + 16 <= buf.length) {
        return { format: 'avif', width: buf.readUInt32BE(ispe + 8), height: buf.readUInt32BE(ispe + 12) };
      }
      return { format: 'avif' };
    }
    return null;
  }
  // SVG (text)
  const head = stripBom(buf.subarray(0, 4096).toString('utf8'))
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .trimStart();
  if (/^<svg[\s>]/i.test(head)) {
    const tag = head.match(/^<svg[^>]*>/i)?.[0] ?? '';
    const num = (name: string) => {
      const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*["']\\s*([\\d.]+)\\s*(px)?\\s*["']`, 'i'));
      return m ? Math.round(Number(m[1])) : undefined;
    };
    let width = num('width');
    let height = num('height');
    const viewBox = tag.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i);
    if ((width === undefined || height === undefined) && viewBox) {
      width ??= Math.round(Number(viewBox[1]));
      height ??= Math.round(Number(viewBox[2]));
    }
    return { format: 'svg', width, height };
  }
  return null;
}

/** True when an SVG contains script/event handlers/external references that must not be served as-is. */
export function svgHasActiveContent(buffer: Uint8Array): boolean {
  const text = Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength).toString('utf8');
  return /<script[\s>]|\son[a-z]+\s*=|javascript:|<foreignObject[\s>]/i.test(text);
}

export const EXTENSION_FORMAT: Record<string, ImageFormat> = {
  png: 'png',
  jpg: 'jpeg',
  jpeg: 'jpeg',
  webp: 'webp',
  gif: 'gif',
  svg: 'svg',
  avif: 'avif',
};
