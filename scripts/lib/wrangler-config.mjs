/**
 * Reads wrangler.jsonc (JSONC: comments and trailing commas) for the Cloudflare build scripts.
 * `targetEnv` selects a named environment; '' is the top level (Worker `aromaiceland-web`).
 */
import { readFileSync } from 'node:fs';

export function parseJsonc(text) {
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === '\\') out += text[++i] ?? '';
      else if (c === '"') inString = false;
    } else if (c === '"') {
      inString = true;
      out += c;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2) + 1;
    } else out += c;
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

export function readWranglerConfig(file = 'wrangler.jsonc') {
  return parseJsonc(readFileSync(file, 'utf8'));
}

/** The config of one environment ('' = top level), or null when it does not exist. */
export function wranglerTarget(config, targetEnv = '') {
  return targetEnv ? (config.env?.[targetEnv] ?? null) : config;
}
