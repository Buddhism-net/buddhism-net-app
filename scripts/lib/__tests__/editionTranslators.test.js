import { describe, expect, it } from 'vitest';
import { editionTranslators } from '../editionTranslators.js';
import { TRANSLATORS } from '../translations.js';

describe('editionTranslators', () => {
  it('carries every translator when the variable is unset', () => {
    expect(editionTranslators(undefined)).toEqual(TRANSLATORS);
  });

  it('carries none for "none" or an empty value', () => {
    expect(editionTranslators('none')).toEqual([]);
    expect(editionTranslators('')).toEqual([]);
  });

  it('carries only those named, in the build order', () => {
    expect(editionTranslators(' thanissaro ')).toEqual(['thanissaro']);
    expect(editionTranslators('thanissaro,bodhi')).toEqual(['bodhi', 'thanissaro']);
  });

  it('refuses a name it does not know', () => {
    expect(() => editionTranslators('bodi')).toThrow(/bodi/);
  });
});
