import app from '../index.js';
import { verifyAccessToken } from './access.js';

// The private preview's Worker: Sutamaya's own Worker and static files, answered only to a request
// that carries a valid Cloudflare Access token for this application. wrangler.preview.jsonc runs it
// before every request, static files included, so nothing is served on Access's word alone.
// BUDDHISM-NET.md's "Private preview" gives the setup.

/**
 * The paths Sutamaya's Worker answers, as wrangler.jsonc's `assets.run_worker_first` lists them;
 * every other path is a static file. scripts/preview/check-config.mjs holds the two lists equal.
 */
export const WORKER_PATHS = [
  '/api/*',
  '/.well-known/*',
  '/',
  '/sitemap.xml',
  '/index.html',
  '/sw.js',
  '/manifest.webmanifest',
  '/browse/*',
  '/read/*',
  '/settings',
  '/help',
];

// workerAnswers reports whether `pathname` is one of WORKER_PATHS, a trailing /* matching the
// path itself and everything under it.
export function workerAnswers(pathname) {
  return WORKER_PATHS.some((pattern) =>
    pattern.endsWith('/*') ? pathname === pattern.slice(0, -2) || pathname.startsWith(pattern.slice(0, -1)) : pathname === pattern
  );
}

// The refusal for a request without a valid token: no body worth caching, and no content.
function forbidden() {
  return new Response('Forbidden', { status: 403, headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env, ctx) {
    let claims = null;
    try {
      claims = await verifyAccessToken(request.headers.get('Cf-Access-Jwt-Assertion'), {
        teamDomain: env.ACCESS_TEAM_DOMAIN,
        aud: env.ACCESS_AUD,
      });
    } catch (err) {
      console.error('Access token check failed', err);
    }
    if (!claims) return forbidden();

    const response = workerAnswers(new URL(request.url).pathname)
      ? await app.fetch(request, env, ctx)
      : await env.ASSETS.fetch(request);
    // Kept out of shared caches, since every response is for an approved reader only; the reader's
    // own browser still caches as the build intends.
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', (headers.get('Cache-Control') ?? '').replace(/\bpublic\b/, 'private') || 'private, no-cache');
    headers.set('X-Robots-Tag', 'noindex');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};
