# Buddhism.net edition

This repository is Buddhism.net's edition of [Sutamaya](https://sutamaya.org), the offline-first
reader for the Early Buddhist Texts made by Gabriel Aszalos. It is a fork of
[gbbr/sutamaya.org](https://github.com/gbbr/sutamaya.org) and keeps its full history, its licence
([LICENSE](LICENSE), CC BY-NC-SA 4.0) and every credit to Sutamaya, SuttaCentral, the translators
and the dictionary.

The edition is a private pilot. It changes the app's name, logo, icons, colours and heading face,
and nothing about what the app does. [README.md](README.md) and [CLAUDE.md](CLAUDE.md) describe the
app and its rules, and apply here unchanged.

## Branches and remotes

| Name | What it is |
|---|---|
| `origin` | This fork, `Buddhism-net/buddhism-net-app` |
| `upstream` | Sutamaya, `gbbr/sutamaya.org`, fetch only: its push URL is disabled |
| `main` | Sutamaya's `main`, unchanged. Only ever fast-forwarded from `upstream/main` |
| `buddhism-net/*` | Buddhism.net's work, each branch built on `main` |

Keeping `main` identical to Sutamaya's means `git diff main` always shows exactly what Buddhism.net
has changed, and a fix meant for Sutamaya can start from it cleanly.

## Bringing in Sutamaya's changes

Sutamaya's changes come in by merge, never rebase, so Buddhism.net's history is never rewritten and
nothing needs a force-push.

1. **Update `main`.** `git fetch upstream`, then `git switch main`, `git merge --ff-only
   upstream/main` and `git push origin main`. A fast-forward that fails means someone committed to
   `main`; move that commit to a `buddhism-net/` branch first.
2. **Read what changed.** `git log --oneline <old>..main` and Sutamaya's
   [CHANGELOG.md](CHANGELOG.md). Changes to `wrangler.jsonc`'s OTA values and `native-release.json`
   are Sutamaya's releases and need nothing here.
3. **Merge on a branch of its own.** From the Buddhism.net branch, `git switch -c
   buddhism-net/sync-<date>` and `git merge main`. Conflicts can only fall in the files the table
   under "Branding" lists; keep Sutamaya's change and re-apply the brand value.
4. **Check it.** `npm ci`, `npm run typecheck`, `npm test` and `npm run test:e2e`, then a look at
   the app (below).
5. **Review and merge** it into the Buddhism.net branch as a pull request on this fork.

A fix that helps both projects goes to Sutamaya as a pull request from a branch cut from `main`,
with nothing from Buddhism.net's branding in it.

## Running the pilot

Exactly as [README.md](README.md)'s "Getting started": `npm install`, then `npm run dev`, and the
app is on http://localhost:5173. It runs signed out, with the reader's lists, notes and highlights
kept in the browser. Signing in and sync need secrets in `.dev.vars` and are not part of the pilot.

Nothing here deploys anywhere: Buddhism.net has no Worker, database or hostname of its own yet, and
`wrangler.jsonc` still names Sutamaya's. Never run `deploy:*`, `seed:staging`, `release:ota` or
`usage-report` from this fork.

## Branding

Every brand value lives in [web/src/brand/](web/src/brand/), and each file below reads from it or
carries one brand asset.

| File | What changes |
|---|---|
| `web/src/brand/brand.ts` | The name, logo paths, page colour, the reader's light theme, and the switches for analytics and store links |
| `web/src/brand/brand.css` | The shell's colours and the Cormorant Infant headings, over `index.css`'s tokens |
| `web/src/brand/BrandMark.tsx` | The logo, in its light or dark variant |
| `web/src/main.tsx` | Loads `brand.css` after `index.css` |
| `web/index.html` | Title, home-screen name, theme colour and the static splash's logo; no App Store banner |
| `web/vite.config.ts` | The web app manifest's name and colours; no Play Store app; the heading font precached |
| `web/src/App.tsx`, `pages/NotFoundPage.tsx`, `components/library/TreePane.tsx` | The logo in place of the "sutamaya" wordmark |
| `web/src/lib/ui/theme.ts` | The reader's light theme |
| `web/src/lib/ui/themeColor.ts` | The browser bar's light colour |
| `web/src/lib/navigation/documentMeta.ts` | The default page title |
| `web/src/lib/analytics.ts` | Sutamaya's analytics beacon stays off |
| `web/src/pages/HelpPage.tsx` | A credit to Sutamaya; no links to Sutamaya's store apps |
| `worker/src/stagingBrand.js` | The home-screen name a staging deploy rewrites |
| `web/src/pages/__tests__/{addressArrival,mobileSearchReaderFlow,nativeLinks,searchScrollReturn}.test.tsx`, `worker/src/__tests__/stagingBrand.test.js` | Wait for the logo, or expect the new name, instead of the "sutamaya" wordmark |
| `web/public/brand/` | The primary logo, from the brand kit's `01_Primary_Horizontal` |
| `web/public/favicon-*-v3.png`, `web/public/icons/*.png` | The brand kit's small digital mark, in place of Sutamaya's icons |
| `web/public/fonts/cormorant-infant-*` | Cormorant Infant SemiBold and its licence |

The logo and icons are the brand kit's own files, scaled down but never redrawn or recoloured.

**Not yet rebranded:** the native apps (`web/ios`, `web/android`, `capacitor.config.ts`), the
Worker's hostnames, emails and cookies, the landing, privacy and terms pages, the contact address,
the share card and Help's screenshots. Each needs a decision or an account Buddhism.net does not yet
have.

## The texts

The corpus is Sutamaya's, unchanged: the Pali and Bhikkhu Sujato's English with Sutamaya's
editorial changes, Bhikkhu Bodhi's and Ṭhānissaro Bhikkhu's translations, and the Digital Pali
Dictionary, each under the terms Help and [data/upstream/README.md](data/upstream/README.md) give.
A build that leaves this machine leaves out Bhikkhu Bodhi's translations until Buddhism.net has
confirmed the terms for distributing them.

## Where to look

| For | Read |
|---|---|
| How the app works | [README.md](README.md) and [docs/](docs/) |
| Rules for changing it | [CLAUDE.md](CLAUDE.md) |
| What Buddhism.net has changed | `git diff main` |
| The brand values | [web/src/brand/](web/src/brand/) |
