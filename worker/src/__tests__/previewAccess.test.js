import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import preview, { workerAnswers } from '../preview/index.js';
import { clearAccessKeys, verifyAccessToken } from '../preview/access.js';

const TEAM = 'team.cloudflareaccess.com';
const AUD = 'aud-tag';

// A key pair standing in for the Access team's, and its public half as the certs endpoint lists it.
let keyPair;
let publicJwk;

// base64url returns bytes or a string, base64url-encoded as a JWT segment.
function base64url(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// sign returns a token over `claims`, signed with the test key under key id `kid`.
async function sign(claims, { kid = 'k1', key = keyPair.privateKey } = {}) {
  const head = `${base64url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }))}.${base64url(JSON.stringify(claims))}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head));
  return `${head}.${base64url(signature)}`;
}

// claims returns a valid token's claims, with `overrides` laid over them.
function claims(overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  return { aud: [AUD], iss: `https://${TEAM}`, email: 'reader@example.org', iat: now, exp: now + 600, ...overrides };
}

// certs answers the certs endpoint with the test key.
const certs = vi.fn(async () => new Response(JSON.stringify({ keys: [publicJwk] })));

beforeAll(async () => {
  keyPair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );
  publicJwk = { ...(await crypto.subtle.exportKey('jwk', keyPair.publicKey)), kid: 'k1' };
});

beforeEach(() => {
  clearAccessKeys();
  certs.mockClear();
});

describe('verifyAccessToken', () => {
  const options = () => ({ teamDomain: TEAM, aud: AUD, fetchImpl: certs });

  it('returns the claims of a valid token', async () => {
    expect((await verifyAccessToken(await sign(claims()), options()))?.email).toBe('reader@example.org');
    expect(certs).toHaveBeenCalledWith(`https://${TEAM}/cdn-cgi/access/certs`);
  });

  it('refuses a token for another application, another team, or out of date', async () => {
    expect(await verifyAccessToken(await sign(claims({ aud: ['other'] })), options())).toBeNull();
    expect(await verifyAccessToken(await sign(claims({ iss: 'https://other.cloudflareaccess.com' })), options())).toBeNull();
    expect(await verifyAccessToken(await sign(claims({ exp: Math.floor(Date.now() / 1000) - 1 })), options())).toBeNull();
    expect(await verifyAccessToken(await sign(claims({ nbf: Math.floor(Date.now() / 1000) + 600 })), options())).toBeNull();
  });

  it('refuses a token signed by another key or altered after signing', async () => {
    const other = await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify']
    );
    expect(await verifyAccessToken(await sign(claims(), { key: other.privateKey }), options())).toBeNull();
    const [head, , signature] = (await sign(claims())).split('.');
    const altered = `${head}.${base64url(JSON.stringify(claims({ email: 'someone@example.org' })))}.${signature}`;
    expect(await verifyAccessToken(altered, options())).toBeNull();
  });

  it('refuses a missing or malformed token, and any token without its configuration', async () => {
    expect(await verifyAccessToken(null, options())).toBeNull();
    expect(await verifyAccessToken('not.a.token', options())).toBeNull();
    expect(await verifyAccessToken(await sign(claims()), { ...options(), aud: undefined })).toBeNull();
    expect(await verifyAccessToken(await sign(claims()), { ...options(), teamDomain: undefined })).toBeNull();
  });

  it('fetches the keys again for a key id it has not seen', async () => {
    await verifyAccessToken(await sign(claims()), options());
    expect(await verifyAccessToken(await sign(claims(), { kid: 'k2' }), options())).toBeNull();
    expect(certs).toHaveBeenCalledTimes(2);
  });
});

describe('the preview Worker', () => {
  // A stand-in for the static files, answering every path it is asked for.
  const assets = {
    fetch: vi.fn(async (request) => {
      const { pathname } = new URL(request instanceof Request ? request.url : String(request));
      if (pathname === '/data/corpus.json') return Response.json({ nikayas: [], suttas: {} });
      return new Response(`asset ${pathname}`, { headers: { 'Cache-Control': 'public, max-age=60' } });
    }),
  };
  const env = (overrides = {}) => ({ ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD, ASSETS: assets, ...overrides });
  const request = async (path, token) =>
    new Request(`https://preview.example.workers.dev${path}`, token ? { headers: { 'Cf-Access-Jwt-Assertion': token } } : {});

  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(certs);
    assets.fetch.mockClear();
  });
  afterEach(() => vi.restoreAllMocks());

  it('refuses every path without a token, serving nothing', async () => {
    for (const path of ['/', '/index.html', '/data/corpus.json', '/assets/index.js', '/api/auth/me', '/read/mn1', '/landing.html']) {
      const res = await preview.fetch(await request(path), env(), {});
      expect(res.status, path).toBe(403);
    }
    expect(assets.fetch).not.toHaveBeenCalled();
  });

  it('refuses a valid token while Access is not configured', async () => {
    const token = await sign(claims());
    expect((await preview.fetch(await request('/data/corpus.json', token), env({ ACCESS_AUD: undefined }), {})).status).toBe(403);
    expect((await preview.fetch(await request('/data/corpus.json', token), env({ ACCESS_TEAM_DOMAIN: undefined }), {})).status).toBe(403);
  });

  it('serves static files and the API to a valid token, kept out of shared caches', async () => {
    const token = await sign(claims());
    const file = await preview.fetch(await request('/data/text/mn1.json', token), env(), {});
    expect(await file.text()).toBe('asset /data/text/mn1.json');
    expect(file.headers.get('Cache-Control')).toBe('private, max-age=60');
    expect(file.headers.get('X-Robots-Tag')).toBe('noindex');
    const me = await preview.fetch(await request('/api/auth/me', token), env(), {});
    expect(await me.json()).toEqual({ user: null });
  });

  it('serves the app’s own pages on its workers.dev address, never redirecting to Sutamaya’s', async () => {
    const token = await sign(claims());
    for (const path of ['/', '/read/mn1', '/browse/dn', '/help', '/settings', '/index.html']) {
      const res = await preview.fetch(await request(path, token), env(), {});
      expect(res.status, path).toBe(200);
      expect(res.headers.get('Location'), path).toBeNull();
    }
  });

  it('sends the paths Sutamaya’s Worker answers to it, and the rest to the static files', () => {
    for (const path of ['/', '/api/auth/me', '/api', '/.well-known/assetlinks.json', '/read/mn1', '/browse/dn', '/help', '/settings', '/sw.js']) {
      expect(workerAnswers(path), path).toBe(true);
    }
    for (const path of ['/data/corpus.json', '/assets/index.js', '/landing.html', '/apiary', '/helpful', '/fonts/x.woff2']) {
      expect(workerAnswers(path), path).toBe(false);
    }
  });
});
