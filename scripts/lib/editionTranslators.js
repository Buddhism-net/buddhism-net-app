import { TRANSLATORS } from './translations.js';

/**
 * Returns the translators besides Sujato a build carries, read from VITE_TRANSLATORS:
 *   unset          – every one in TRANSLATORS, as Sutamaya builds
 *   "none" or ""   – none
 *   "a,b"          – those named; an unknown name throws, so a typo can't quietly drop a text
 * The app reads the same variable (web/src/brand/brand.ts), so its credits match the texts built.
 */
export function editionTranslators(value = process.env.VITE_TRANSLATORS) {
  if (value === undefined) return [...TRANSLATORS];
  const named = value
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name && name !== 'none');
  const unknown = named.filter((name) => !TRANSLATORS.includes(name));
  if (unknown.length) throw new Error(`VITE_TRANSLATORS names no such translator: ${unknown.join(', ')}`);
  return TRANSLATORS.filter((name) => named.includes(name));
}
