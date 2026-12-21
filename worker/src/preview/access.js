// Cloudflare Access's signed assertion, checked on every request the private preview answers.
// BUDDHISM-NET.md's "Private preview" gives the setup this belongs to.

// How long the team's signing keys are reused before they are fetched again.
const KEYS_TTL_MS = 10 * 60 * 1000;

// The team's signing keys, by team domain: the keys and when they were fetched.
const keyCache = new Map();

// base64urlBytes returns a JWT segment's raw bytes.
function base64urlBytes(part) {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

// decodePart returns a JWT segment's JSON, or null when it isn't base64url-encoded JSON.
function decodePart(part) {
  try {
    return JSON.parse(new TextDecoder().decode(base64urlBytes(part)));
  } catch {
    return null;
  }
}

// signingKeys returns the team's public keys, from its certs endpoint or the cache.
// refresh forces a fetch, for a token signed by a key the cache doesn't hold yet.
async function signingKeys(teamDomain, fetchImpl, refresh) {
  const cached = keyCache.get(teamDomain);
  if (cached && !refresh && Date.now() - cached.at < KEYS_TTL_MS) return cached.keys;
  const res = await fetchImpl(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`Access certs answered ${res.status}`);
  const { keys } = await res.json();
  keyCache.set(teamDomain, { keys, at: Date.now() });
  return keys;
}

/**
 * Returns the claims of a valid Access token, or null for one that is missing, malformed, signed
 * by another key, for another application or team, or out of date.
 */
export async function verifyAccessToken(token, { teamDomain, aud, fetchImpl = fetch, now = Date.now() }) {
  if (!token || !teamDomain || !aud) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const header = decodePart(parts[0]);
  const claims = decodePart(parts[1]);
  if (!header || !claims || header.alg !== 'RS256' || !header.kid) return null;

  let jwk = (await signingKeys(teamDomain, fetchImpl, false)).find((key) => key.kid === header.kid);
  if (!jwk) jwk = (await signingKeys(teamDomain, fetchImpl, true)).find((key) => key.kid === header.kid);
  if (!jwk) return null;

  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, base64urlBytes(parts[2]), signed);
  if (!valid) return null;

  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  const seconds = Math.floor(now / 1000);
  if (!audiences.includes(aud)) return null;
  if (claims.iss !== `https://${teamDomain}`) return null;
  if (typeof claims.exp !== 'number' || claims.exp <= seconds) return null;
  if (typeof claims.nbf === 'number' && claims.nbf > seconds) return null;
  return claims;
}

// clearAccessKeys empties the key cache, for tests that sign with keys of their own.
export function clearAccessKeys() {
  keyCache.clear();
}
