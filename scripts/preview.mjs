#!/usr/bin/env node
// The private preview of Buddhism.net's edition: its build, the checks on what it carries, and its
// deploy to Buddhism.net's own Cloudflare account behind Cloudflare Access. BUDDHISM-NET.md's
// "Private preview" gives the setup and the order the steps run in.
//
//   node scripts/preview.mjs check-config            the preview config against Sutamaya's
//   node scripts/preview.mjs build                   build web/dist for the preview, then verify it
//   node scripts/preview.mjs verify                  check web/dist carries nothing it shouldn't
//   node scripts/preview.mjs check-access [host…]    show unauthenticated requests are refused
//   node scripts/preview.mjs deploy --bootstrap      deploy a Worker that refuses everything, no files
//   node scripts/preview.mjs deploy --confirm        build, verify and deploy the preview
//
// Account-specific values live in preview.env.local, which git ignores (*.local):
//   CLOUDFLARE_ACCOUNT_ID  Buddhism.net's Cloudflare account
//   PREVIEW_ORIGIN         the preview's workers.dev origin, e.g. https://buddhism-net-preview.<subdomain>.workers.dev
//   ACCESS_TEAM_DOMAIN     the Zero Trust team domain, e.g. <team>.cloudflareaccess.com
//   ACCESS_AUD             the Access application's audience tag
//   PREVIEW_TRANSLATORS    the other translations the preview carries: both (default, as the pilot), "none", or a list
//   PREVIEW_CONTACT_EMAIL  the address Help and Settings offer for feedback, if any

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'web', 'dist');
const CONFIG = 'wrangler.preview.jsonc';
const LOCAL_ENV = path.join(ROOT, 'preview.env.local');

// Sutamaya's own pages, which the preview leaves out of web/dist: its landing, privacy and terms
// pages and the landing page's images, all naming Sutamaya and linking its live app.
const SUTAMAYA_PAGES = ['landing.html', 'landing', 'privacy.html', 'terms.html'];

// The translations besides Sujato's that a build can carry.
const OTHER_TRANSLATORS = ['bodhi', 'thanissaro'];

// Help's credit to the other translations: its licence links and the publishers it names.
const HELP_TERMS = [
  'https://creativecommons.org/licenses/by-nc-nd/3.0/',
  'https://creativecommons.org/licenses/by-nc/4.0/',
  'Buddhist Publication Society',
  'Access to Insight',
];

// Text the preview must never carry, with the one place each is allowed.
//   sutamaya.org        – Help's credit to Sutamaya links it, in the app's script
//   cloudflareinsights  – the analytics beacon's address stays in the script, never loaded
//   metta@sutamaya.org  – nowhere
const FORBIDDEN = [
  { text: 'metta@sutamaya.org', allowedIn: [] },
  { text: 'app.sutamaya.org', allowedIn: ['assets/'] },
  { text: 'cloudflareinsights.com', allowedIn: ['assets/'] },
];

// The paths check-access asks for, between them every kind of thing the preview serves.
const PROBE_PATHS = [
  '/',
  '/index.html',
  '/help',
  '/settings',
  '/read/mn1',
  '/browse/dn',
  '/sw.js',
  '/manifest.webmanifest',
  '/sitemap.xml',
  '/robots.txt',
  '/data/corpus.json',
  '/data/text/mn1.json',
  '/data/text-shards/000.json',
  '/brand/bn-logo-primary_dark-text.png',
  '/favicon-32-v3.png',
  '/landing.html',
  '/api/auth/me',
  '/api/health',
  '/a/path/nothing/serves',
];

// stripJsonc returns a JSONC document's JSON: comments and trailing commas removed, strings kept.
function stripJsonc(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      const start = i;
      for (i++; i < text.length && text[i] !== '"'; i++) if (text[i] === '\\') i++;
      out += text.slice(start, i + 1);
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2) + 1;
    } else {
      out += c;
    }
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

function readJsonc(file) {
  return JSON.parse(stripJsonc(fs.readFileSync(path.join(ROOT, file), 'utf8')));
}

// localEnv returns preview.env.local's values, KEY=value per line.
function localEnv() {
  if (!fs.existsSync(LOCAL_ENV)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(LOCAL_ENV, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()])
  );
}

// requireEnv returns the named values from preview.env.local, failing on any that are unset.
function requireEnv(env, names) {
  const missing = names.filter((name) => !env[name]);
  if (missing.length) fail(`preview.env.local is missing ${missing.join(', ')}`);
  return env;
}

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function ok(message) {
  console.log(`✓ ${message}`);
}

// checkConfig fails unless the preview config is isolated from Sutamaya's and in step with it.
async function checkConfig() {
  const preview = readJsonc(CONFIG);
  const sutamaya = readJsonc('wrangler.jsonc');
  const { WORKER_PATHS } = await import(path.join(ROOT, 'worker/src/preview/index.js'));

  if (preview.name !== 'buddhism-net-preview') fail(`${CONFIG} names the Worker ${preview.name}`);
  if (preview.routes?.length !== 0) fail(`${CONFIG} must declare "routes": [], so no custom domain is bound`);
  if (preview.workers_dev !== true) fail(`${CONFIG} must serve on workers.dev`);
  if (preview.preview_urls !== false) fail(`${CONFIG} must turn version preview URLs off`);
  if (preview.assets?.run_worker_first !== true) fail(`${CONFIG} must run the Worker before every static file`);
  if (preview.account_id) fail(`${CONFIG} must not name an account: CLOUDFLARE_ACCOUNT_ID comes from preview.env.local`);
  for (const key of ['d1_databases', 'r2_buckets', 'kv_namespaces', 'services', 'env']) {
    if (preview[key]) fail(`${CONFIG} declares ${key}; the preview has no storage or environments`);
  }
  for (const value of JSON.stringify(preview).match(/sutamaya[\w.-]*/gi) ?? []) {
    fail(`${CONFIG} names ${value}`);
  }
  const theirs = JSON.stringify(sutamaya.assets.run_worker_first);
  if (theirs !== JSON.stringify(WORKER_PATHS)) {
    fail(`worker/src/preview/index.js's WORKER_PATHS differ from wrangler.jsonc's run_worker_first: ${theirs}`);
  }
  for (const key of ['not_found_handling', 'html_handling', 'directory', 'binding']) {
    if (preview.assets[key] !== sutamaya.assets[key]) fail(`${CONFIG}'s assets.${key} differs from wrangler.jsonc's`);
  }
  ok(`${CONFIG}: own Worker name, no routes, no storage, preview URLs off, Worker before every file, paths in step`);
}

// walk returns every file under `dir`, relative to it.
function walk(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full, base) : [path.relative(base, full)];
  });
}

// sujatoText returns Sujato's English as the build takes it in, before and after the editorial
// rules, for telling a translator's own passage from a stock phrase both translations share.
function sujatoText() {
  return ['sujato', 'sujato.post']
    .map((dir) => path.join(ROOT, 'data', dir))
    .filter((dir) => fs.existsSync(dir))
    .flatMap((dir) => walk(dir).filter((file) => file.endsWith('.json')).map((file) => fs.readFileSync(path.join(dir, file), 'utf8')))
    .join('\n');
}

// translationSamples returns passages from a translator's own texts, `count` of them, each long
// enough to be his alone and none found anywhere in Sujato's (`sujato`).
function translationSamples(translator, count, sujato) {
  const files = walk(path.join(ROOT, 'data', translator, 'sutta')).filter((file) => file.endsWith('.json'));
  const passages = [];
  for (const file of files) {
    const segments = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', translator, 'sutta', file), 'utf8'));
    for (const value of Object.values(segments)) {
      const line = String(value).trim();
      if (line.length >= 90 && !/["\\<>&]/.test(line) && !sujato.includes(line.slice(20, 70))) passages.push(line.slice(20, 70));
    }
  }
  const step = Math.max(1, Math.floor(passages.length / count));
  return passages.filter((_, i) => i % step === 0).slice(0, count);
}

// previewTranslators returns the other translations the preview carries, from PREVIEW_TRANSLATORS.
function previewTranslators(value = localEnv().PREVIEW_TRANSLATORS) {
  if (!value) return [...OTHER_TRANSLATORS];
  return value === 'none' ? [] : value.split(',').map((name) => name.trim());
}

// verify fails unless web/dist carries what the preview should: each carried translation with
// its source credit and Help's terms, none of the left-out translations' texts, none of
// Sutamaya's pages, and no address of Sutamaya's beyond its credit.
function verify(translators) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) fail('web/dist has no build; run "build" first');
  const files = walk(DIST);
  const excluded = OTHER_TRANSLATORS.filter((name) => !translators.includes(name));

  // The index and the offline bundles.
  const corpus = JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'corpus.json'), 'utf8'));
  const offered = Object.entries(corpus.suttas).filter(([, sutta]) => sutta.by && Object.keys(sutta.by).some((by) => excluded.includes(by)));
  if (offered.length) fail(`corpus.json offers an excluded translation for ${offered.length} texts, e.g. ${offered[0][0]}`);
  for (const by of excluded) {
    const leaked = files.filter((file) => file.startsWith(`data/text/${by}/`));
    if (leaked.length) fail(`web/dist carries ${leaked.length} files under data/text/${by}/`);
  }
  for (const file of files.filter((f) => f.startsWith('data/text-shards/'))) {
    const keys = Object.keys(JSON.parse(fs.readFileSync(path.join(DIST, file), 'utf8')));
    const leaked = keys.filter((key) => excluded.some((by) => key.startsWith(`${by}/`)));
    if (leaked.length) fail(`${file} bundles ${leaked.length} excluded texts, e.g. ${leaked[0]}`);
  }
  ok(`index and offline bundles offer no ${excluded.join(' or ') || 'excluded'} text`);

  // Each carried translation: its texts, and a source page credited for every one of them.
  for (const by of translators) {
    const offeredBy = Object.values(corpus.suttas).filter((sutta) => sutta.by && by in sutta.by);
    const texts = files.filter((file) => file.startsWith(`data/text/${by}/`));
    if (!offeredBy.length || !texts.length) fail(`web/dist carries no ${by} translation`);
    const uncredited = offeredBy.filter((sutta) => !/^https:\/\//.test(sutta.by[by]));
    if (uncredited.length) fail(`${uncredited.length} of ${by}'s texts name no source page`);
    ok(`${by}: ${offeredBy.length} texts offered, ${texts.length} files, each crediting its source page`);
  }

  // The texts themselves, wherever in the build they might have gone.
  const textFiles = files.filter((file) => /\.(json|txt|js|html|css|webmanifest|xml)$/.test(file));
  const contents = textFiles.map((file) => [file, fs.readFileSync(path.join(DIST, file), 'utf8')]);
  const sujato = excluded.length ? sujatoText() : '';
  for (const by of excluded) {
    const samples = translationSamples(by, 150, sujato);
    for (const sample of samples) {
      const hit = contents.find(([, text]) => text.includes(sample));
      if (hit) fail(`${hit[0]} holds ${by}'s text: "${sample}"`);
    }
    ok(`none of ${samples.length} passages from ${by}'s translation appears in any of ${textFiles.length} text files`);
  }

  // Sutamaya's pages and addresses.
  const pages = SUTAMAYA_PAGES.filter((name) => fs.existsSync(path.join(DIST, name)));
  if (pages.length) fail(`web/dist still has Sutamaya's ${pages.join(', ')}`);
  for (const { text, allowedIn } of FORBIDDEN) {
    const hits = contents.filter(([file, body]) => body.includes(text) && !allowedIn.some((prefix) => file.startsWith(prefix)));
    if (hits.length) fail(`${text} appears in ${hits.map(([file]) => file).join(', ')}`);
  }
  ok(`no Sutamaya landing, privacy or terms page; no Sutamaya address outside the credit`);

  // Help's section on the other translations and their licences, present exactly when one is carried.
  const bundle = contents.filter(([file]) => file.startsWith('assets/') && file.endsWith('.js')).map(([, body]) => body).join('\n');
  const terms = HELP_TERMS.filter((text) => bundle.includes(text));
  if (translators.length && terms.length < HELP_TERMS.length) fail(`Help lacks ${HELP_TERMS.filter((t) => !terms.includes(t)).join(', ')}`);
  ok(translators.length ? 'Help credits the other translations with their licences' : 'Help names no other translation');
}

// build builds web/dist for the preview: the confirmed translations only, no sign-in, the
// edition's contact, and none of Sutamaya's own pages; then verifies it.
function build() {
  const env = localEnv();
  const translators = previewTranslators(env.PREVIEW_TRANSLATORS);
  execFileSync('npm', ['run', 'build'], {
    cwd: ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_TRANSLATORS: translators.join(',') || 'none',
      VITE_SIGN_IN: 'off',
      VITE_CONTACT_EMAIL: env.PREVIEW_CONTACT_EMAIL ?? '',
    },
  });
  for (const name of SUTAMAYA_PAGES) fs.rmSync(path.join(DIST, name), { recursive: true, force: true });
  // robots.txt names Sutamaya's sitemap; the preview is behind Access, so it asks for nothing.
  fs.writeFileSync(path.join(DIST, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  verify(translators);
}

// checkAccess fails unless every probe of every host is refused or sent to the Access login.
async function checkAccess(hosts) {
  const env = localEnv();
  const origins = hosts.length ? hosts.map((host) => (host.startsWith('http') ? host : `https://${host}`)) : [requireEnv(env, ['PREVIEW_ORIGIN']).PREVIEW_ORIGIN];
  const team = env.ACCESS_TEAM_DOMAIN;
  const asset = walk(path.join(DIST, 'assets')).find((file) => file.endsWith('.js'));
  const paths = [...PROBE_PATHS, ...(asset ? [`/assets/${asset}`] : [])];
  // Each probe: a method, and the headers a visitor without access might try.
  const probes = [
    { method: 'GET' },
    { method: 'HEAD' },
    { method: 'GET', headers: { 'Cf-Access-Jwt-Assertion': 'forged.token.value', Cookie: 'CF_Authorization=forged' } },
  ];
  let failures = 0;
  for (const origin of origins) {
    for (const p of paths) {
      for (const probe of probes) {
        const res = await fetch(`${origin}${p}`, { ...probe, redirect: 'manual' });
        const location = res.headers.get('Location') ?? '';
        const toLogin = [301, 302, 303, 307].includes(res.status) && (!team || new URL(location, origin).hostname === team);
        const refused = [401, 403, 404].includes(res.status);
        if (!toLogin && !refused) {
          failures++;
          console.error(`✗ ${probe.method} ${origin}${p}${probe.headers ? ' (forged token)' : ''} answered ${res.status} ${location}`);
        }
      }
      const post = await fetch(`${origin}/api/auth/email/request`, { method: 'POST', redirect: 'manual', body: '{}' });
      if (![301, 302, 303, 307, 401, 403, 404].includes(post.status)) {
        failures++;
        console.error(`✗ POST ${origin}/api/auth/email/request answered ${post.status}`);
      }
    }
    const insecure = await fetch(origin.replace('https://', 'http://'), { redirect: 'manual' });
    if (![301, 302, 303, 307, 308, 401, 403].includes(insecure.status)) {
      failures++;
      console.error(`✗ http:// ${origin} answered ${insecure.status} rather than refusing or redirecting`);
    }
  }
  if (failures) fail(`${failures} unauthenticated requests were not refused`);
  ok(`${origins.length} host(s) × ${paths.length} paths: every unauthenticated request refused or sent to ${team ?? 'a login'}`);
}

// deploy uploads the preview. --bootstrap deploys the Worker with no files and no Access audience,
// so it refuses every request while Access is being set up for its address; --confirm deploys the
// real build once Access is in place.
async function deploy(args) {
  const env = localEnv();
  const bootstrap = args.includes('--bootstrap');
  if (!bootstrap && !args.includes('--confirm')) fail('deploy needs --bootstrap or --confirm');
  requireEnv(env, bootstrap ? ['CLOUDFLARE_ACCOUNT_ID', 'PREVIEW_ORIGIN', 'ACCESS_TEAM_DOMAIN'] : ['CLOUDFLARE_ACCOUNT_ID', 'PREVIEW_ORIGIN', 'ACCESS_TEAM_DOMAIN', 'ACCESS_AUD']);
  await checkConfig();
  const vars = ['--var', `WEB_ORIGIN:${env.PREVIEW_ORIGIN}`, '--var', `ACCESS_TEAM_DOMAIN:${env.ACCESS_TEAM_DOMAIN}`];
  let assets = [];
  if (bootstrap) {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'bn-preview-'));
    fs.writeFileSync(path.join(empty, '.keep'), '');
    assets = ['--assets', empty];
  } else {
    // Access must already refuse strangers before any content goes up.
    await checkAccess([]);
    build();
    vars.push('--var', `ACCESS_AUD:${env.ACCESS_AUD}`);
  }
  execFileSync('npx', ['wrangler', 'deploy', '-c', CONFIG, ...assets, ...vars], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: env.CLOUDFLARE_ACCOUNT_ID },
  });
  if (!bootstrap) await checkAccess([]);
}

const [command, ...args] = process.argv.slice(2);
switch (command) {
  case 'check-config':
    await checkConfig();
    break;
  case 'build':
    build();
    break;
  case 'verify': {
    verify(previewTranslators());
    break;
  }
  case 'check-access':
    await checkAccess(args);
    break;
  case 'deploy':
    await deploy(args);
    break;
  default:
    fail('usage: node scripts/preview.mjs check-config | build | verify | check-access [host…] | deploy --bootstrap|--confirm');
}
