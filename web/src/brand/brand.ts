import type { ThemeColors } from '../lib/types';

// Buddhism.net's edition of the app: everything in it that differs from Sutamaya's own identity.
// BUDDHISM-NET.md's "Branding" lists every file that reads from here.

/** The app's name, wherever a reader sees it. */
export const APP_NAME = 'Buddhism.net';

/** The project this edition is built on, credited in Help. */
export const UPSTREAM = {
  name: 'Sutamaya',
  author: 'Gabriel Aszalos',
  url: 'https://sutamaya.org',
  source: 'https://github.com/gbbr/sutamaya.org',
};

/** This edition's source repository. */
export const SOURCE_URL = 'https://github.com/Buddhism-net/buddhism-net-app';

/** The primary logo from the Buddhism.net brand kit, one file per ground it sits on. */
export const LOGO = {
  light: '/brand/bn-logo-primary_dark-text.png',
  dark: '/brand/bn-logo-primary_light-text.png',
};

/** Warm Cream, the light page colour, as a hex for the browser's theme-color. */
export const PAPER_HEX = '#FFF4E7';

/** Whether to load Sutamaya's Cloudflare Web Analytics beacon, which reports to Sutamaya's account. */
export const ANALYTICS = false;

/** Whether Help offers Sutamaya's App Store and Google Play apps. */
export const STORE_LINKS = false;

/** Whether the app offers signing in and sync; a build with VITE_SIGN_IN=off offers neither. */
export const SIGN_IN = import.meta.env.VITE_SIGN_IN !== 'off';

/**
 * Whether this build carries Bodhi's or Ṭhānissaro's translation, read from VITE_TRANSLATORS as the
 * corpus build reads it (scripts/lib/editionTranslators.js): unset carries both, "none" neither.
 */
export const OTHER_TRANSLATIONS = !['none', ''].includes(import.meta.env.VITE_TRANSLATORS ?? 'all');

/** The address feedback goes to, from VITE_CONTACT_EMAIL; null offers none, and never Sutamaya's. */
export const FEEDBACK_EMAIL: string | null = import.meta.env.VITE_CONTACT_EMAIL || null;

/**
 * The reader's light theme in the brand palette.
 *   bg   – Warm Cream
 *   fg   – Deep Brown
 *   dim  – Deep Brown over cream at 72%, 5.6:1
 *   pali – Sage Green darkened for text, 6.0:1 on cream
 */
export const READER_LIGHT: ThemeColors = {
  bg: '#FFF4E7',
  fg: '#35261D',
  dim: '#6E6056',
  rule: 'rgba(53,38,29,.18)',
  panel: '#FFFAF3',
  pali: '#55633F',
  tint: 'rgba(53,38,29,.1)',
  paliTint: 'rgba(85,99,63,.15)',
  focusTint: 'rgba(85,99,63,.09)',
  highlightPalette: null,
  selection: '#DCD8C5',
};
