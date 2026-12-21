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
| `main` | Sutamaya's `main`, unchanged. Only ever fast-forwarded from `upstream/main`, never committed or merged to |
| `edition` | Buddhism.net's edition: Sutamaya's `main` plus everything Buddhism.net has changed. Long-lived; it takes in Sutamaya's changes by merging `main` |
| `buddhism-net/*` | One change each, cut from `edition` and merged back into it by pull request |

Keeping `main` identical to Sutamaya's means `git diff main edition` always shows exactly what
Buddhism.net has changed, and a fix meant for Sutamaya can start from `main` with nothing of the
edition in it. Every pull request on this fork targets `edition`.

### Branch rules

GitHub enforces the model through three rulesets on this fork (Settings → Rules → Rulesets).
`edition` is the fork's default branch, so a clone checks it out and a new pull request proposes it.

| Ruleset | Branches | Enforces |
|---|---|---|
| main and edition are never rewritten | `main`, `edition` | No deletion and no force-push, for anyone |
| main mirrors Sutamaya | `main` | Only repository admins can update it |
| edition takes pull requests | `edition` | Changes only by pull request, merged with a merge commit; review threads resolved; the `test` and `e2e` checks passing on a branch up to date with `edition` |

- **Merge commits only**, because a squashed or rebased sync loses its link to Sutamaya's commits,
  and the next sync then conflicts over the same lines again.
- **`test` and `e2e`** are the two jobs of Sutamaya's own workflow, `.github/workflows/ci.yml`,
  required from GitHub Actions. It also runs on every push to `main`, which gives each sync the
  result for Sutamaya's unchanged code to compare against.
- **No approving review is required** while one person maintains the fork; raising
  `required_approving_review_count` to 1 waits for a second maintainer with write access.
- **Point `gh` at the fork in every clone**: `gh repo set-default Buddhism-net/buddhism-net-app`.
  Without it, `gh` can resolve a pull request number against Sutamaya's repository. GitHub's own
  "New pull request" page on a fork proposes Sutamaya's repository as the base too; switch it to
  this one.

## Bringing in Sutamaya's changes

Sutamaya's changes come in by merge, never rebase, so the edition's history is never rewritten and
nothing needs a force-push. Each sync is one pull request into `edition`.

1. **Update `main`.** `git fetch upstream`, then `git switch main`, `git merge --ff-only
   upstream/main` and `git push origin main`. A fast-forward that fails means someone committed to
   `main`; move that commit to a `buddhism-net/` branch first.
2. **Read what is coming in**, before merging: `git log --oneline edition..main` lists Sutamaya's
   new commits and `git diff edition...main` shows their changes (three dots: Sutamaya's side
   only). Read it all, with Sutamaya's [CHANGELOG.md](CHANGELOG.md) for what readers will notice.
3. **Merge on a branch of its own.** `git switch -c buddhism-net/sync-<date> edition`, then
   `git merge main`, and review the result (below).
4. **Run the checks and verify the behaviour** (below).
5. **Open a pull request into `edition`** that lists what Sutamaya changed, how each conflict was
   resolved, what else needed the edition's attention, and what was checked.

A fix that helps both projects goes to Sutamaya as a pull request from a branch cut from `main`,
with nothing from Buddhism.net's branding in it.

### Reviewing the merge

A conflict can fall in any file both projects have changed, and the files under "Branding" are only
where it is likeliest. A merge with no conflicts can still be wrong, since Git merges lines, not
intent: Sutamaya can add a new place that shows its own name without touching any file the edition
changed. So the review covers all of Sutamaya's change, not only the conflicts.

- **Resolve each conflict by keeping Sutamaya's change and re-applying the edition's**, never by
  taking one side whole.
- **Look for what the merge cannot flag:**
  - Sutamaya's name, wordmark, icons, colours, links, contact address or store apps in new or
    moved places: search with `git grep -n -i sutamaya -- web/src web/index.html web/vite.config.ts`,
    and read the diff for new colour values and image files;
  - new theme tokens in `web/src/index.css` or new fields in the reader's themes, which show
    Sutamaya's values until `web/src/brand/` sets them;
  - new requests to Sutamaya's services: analytics, store apps, over-the-air updates, its hostnames;
  - changes to the texts in `data/`, above all to Bhikkhu Bodhi's and Ṭhānissaro Bhikkhu's
    translations (see "The texts");
  - new database migrations, a new mirror version, or new settings in `wrangler.jsonc`;
  - new rules in [CLAUDE.md](CLAUDE.md) or the docs, which apply here too;
  - a new feature, which may need Buddhism.net's decision before the edition ships it.
- **Confirm the edition's own change survived.** After the merge, `git diff main HEAD --stat`
  lists the same files as before the merge, and `git diff main HEAD` shows each still holding only
  its brand change. A file new to that list, or a brand change that has grown, is a resolution to
  look at again.

### Checks

From a clean install, in order: `npm ci`, `npm run typecheck`, `npm test`, `npm run build` and
`npm run test:e2e`. The end-to-end suite drives the signed-out journeys in Chromium, WebKit and a
phone-width browser, and reading offline on a production build.

A test that waits for Sutamaya's name or wordmark is the edition's to update, as the tests under
"Branding" are. Any other failure is real unless `main` fails the same way. A unit test that times
out on a busy machine is judged by running its file alone, `npx vitest run <file>`.

### Verifying the behaviour

The tests cover the reader's journeys, not how the edition looks or whom it talks to. With
`npm run dev`, at desktop width and at 375 px, in light and dark:

- **Library**: the logo in the header and on the splash, the palette, headings in Cormorant
  Infant; browse a collection and open a sutta.
- **Reader**: show a line's Pali, tap a word for the dictionary, highlight a line, add a note, add
  the sutta to a list; reload and find all three still there.
- **Search**: a phrase in English and a word in Pali.
- **Help**: "This edition" credits Sutamaya, and nothing offers Sutamaya's store apps.
- **Identity**: the tab title and the web app manifest (DevTools → Application) read
  Buddhism.net, and the network panel shows no request to `static.cloudflareinsights.com` or any
  other Sutamaya service.
- **Whatever Sutamaya's change touched**, opened and used.

## Running the pilot

Exactly as [README.md](README.md)'s "Getting started": `npm install`, then `npm run dev`, and the
app is on http://localhost:5173. It runs signed out, with the reader's lists, notes and highlights
kept in the browser. Signing in and sync need secrets in `.dev.vars` and are not part of the pilot.

`wrangler.jsonc` names Sutamaya's Worker, database and hostnames, so never run `deploy:*`,
`seed:staging`, `release:ota` or `usage-report` from this fork. The one deployment of Buddhism.net's
own is the private preview, below.

## Private preview

A preview for named reviewers runs on Buddhism.net's own Cloudflare account, at a temporary
`workers.dev` address, behind Cloudflare Access. It shares nothing with Sutamaya's deployment: its
own Worker, `buddhism-net-preview` ([wrangler.preview.jsonc](wrangler.preview.jsonc)), with no
database, storage, secrets, custom domain or version preview URLs.

- **What it runs** is the edition signed out: browsing, reading, the Pali and dictionary, search,
  highlights, notes, lists and offline reading, kept in each reviewer's browser. There is no sign-in
  or sync. With no secrets or database the Worker refuses every sign-in route, and the build hides
  every prompt to sign in.
- **Two locks.** Access admits only the approved addresses, at Cloudflare's edge. Behind it, the
  preview Worker ([worker/src/preview/](worker/src/preview/)) checks Access's signed token on every
  request, static files included, and refuses any request without a valid one for this application.
  A Worker with no Access audience configured refuses everything.
- **What the build carries**: the pilot's content, the other translations included, each with
  its source credit and Help's licence section (see "The texts"); not Sutamaya's landing, privacy
  and terms pages. Its `robots.txt` disallows everything. `verify` checks the built files
  themselves, not the menus: each carried translation is there and credited, each left-out one is
  absent.
- **Nothing reaches Sutamaya's services**: no analytics, no feedback address, no sign-in, and no
  request to Sutamaya's hostnames. Help's credit links Sutamaya's site and source, as the licence
  asks.

[scripts/preview.mjs](scripts/preview.mjs) runs each step. Account-specific values stay out of the
repository, in `preview.env.local`, which git ignores:

| Value | What it is |
|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | Buddhism.net's Cloudflare account, so a deploy can only go there |
| `PREVIEW_ORIGIN` | The preview's address, `https://buddhism-net-preview.<subdomain>.workers.dev` |
| `ACCESS_TEAM_DOMAIN` | The Zero Trust team domain |
| `ACCESS_AUD` | The Access application's audience tag |
| `PREVIEW_TRANSLATORS` | The other translations the preview carries: empty for both, as the pilot; `none`, `bodhi` or `thanissaro` for fewer |
| `PREVIEW_CONTACT_EMAIL` | Where Help and Settings send feedback; none is offered without it |

The reviewers' addresses live only in the Access policy, never here.

The first deploy puts Access in place before any content goes up:

1. **Sign in**: `npx wrangler login`, to the Buddhism.net account, and fill in `preview.env.local`.
2. **A Worker that refuses everything**: `node scripts/preview.mjs deploy --bootstrap` deploys it
   with no files and no Access audience.
3. **Access**: on the Worker's Settings → Domains & Routes, enable Cloudflare Access for
   `workers.dev`. In Zero Trust → Access → Applications, give that application one Allow policy for
   the approved addresses, with One-time PIN as its only login method, and copy its audience tag
   into `preview.env.local`.
4. **Check it**: `node scripts/preview.mjs check-access` asks for every kind of path, without a
   session and with a forged one, and fails unless each is refused or sent to the Access login.
5. **Deploy**: `node scripts/preview.mjs deploy --confirm` checks access again, builds, verifies the
   build, deploys, and checks access once more.

Every later deploy is step 5.

The build reads three switches, which the preview sets and a plain build leaves at Sutamaya's
behaviour:

| Variable | Effect |
|---|---|
| `VITE_TRANSLATORS` | The other translations the corpus build writes and Help credits: unset for every one, `none` for none |
| `VITE_SIGN_IN` | `off` hides every sign-in prompt and Settings' sign-in card |
| `VITE_CONTACT_EMAIL` | The feedback address; unset offers none, never Sutamaya's |

## Branding

Every brand value lives in [web/src/brand/](web/src/brand/), and each file below reads from it or
carries one brand asset.

| File | What changes |
|---|---|
| `web/src/brand/brand.ts` | The name, logo paths, page colour, the reader's light theme, and the switches for analytics, store links, sign-in, the other translations and the feedback address |
| `web/src/brand/brand.css` | The shell's colours and the Cormorant Infant headings, over `index.css`'s tokens |
| `web/src/brand/BrandMark.tsx` | The logo, in its light or dark variant |
| `web/src/main.tsx` | Loads `brand.css` after `index.css` |
| `web/index.html` | Title, home-screen name, theme colour and the static splash's logo; no App Store banner |
| `web/vite.config.ts` | The web app manifest's name and colours; no Play Store app; the heading font precached |
| `web/src/App.tsx`, `pages/NotFoundPage.tsx`, `components/library/TreePane.tsx` | The logo in place of the "sutamaya" wordmark; no warning dot on the account badge without sign-in |
| `web/src/components/library/HeaderBanner.tsx` | No banner asking to sign in, without sign-in |
| `web/src/pages/SettingsPage.tsx` | A note in place of the sign-in card, without sign-in; no feedback link without an address |
| `web/src/lib/contact.ts` | The edition's feedback address and name, never Sutamaya's |
| `web/src/lib/ui/theme.ts` | The reader's light theme |
| `web/src/lib/ui/themeColor.ts` | The browser bar's light colour |
| `web/src/lib/navigation/documentMeta.ts` | The default page title |
| `web/src/lib/analytics.ts` | Sutamaya's analytics beacon stays off |
| `web/src/pages/HelpPage.tsx` | A credit to Sutamaya; no links to Sutamaya's store apps or issue tracker; the edition's name, contact and translations; no sign-in steps without sign-in |
| `scripts/build-corpus.mjs`, `scripts/lib/editionTranslators.js` | The other translations a build carries |
| `worker/src/stagingBrand.js` | The home-screen name a staging deploy rewrites |
| `worker/vitest.config.ts` | The home-screen name in the placeholder app page the Worker's tests use without a web build |
| `web/src/pages/__tests__/{addressArrival,mobileSearchReaderFlow,nativeLinks,searchScrollReturn}.test.tsx`, `worker/src/__tests__/stagingBrand.test.js` | Wait for the logo, or expect the new name, instead of the "sutamaya" wordmark |
| `web/src/pages/__tests__/SettingsPage.test.tsx` | Places the danger zone against the footer's Help link, which every build has, rather than the feedback link |
| `web/public/brand/` | The primary logo, from the brand kit's `01_Primary_Horizontal` |
| `web/public/favicon-*-v3.png`, `web/public/icons/*.png` | The brand kit's small digital mark, in place of Sutamaya's icons |
| `web/public/fonts/cormorant-infant-*` | Cormorant Infant SemiBold and its licence |

The logo and icons are the brand kit's own files, scaled down but never redrawn or recoloured.

**Not yet rebranded:** the native apps (`web/ios`, `web/android`, `capacitor.config.ts`), the
Worker's hostnames, emails and cookies, the landing, privacy and terms pages (the preview leaves
them out), the share card, its link previews' site name, and Help's screenshots. Each needs a
decision or an account Buddhism.net does not yet have.

## The texts

The corpus is Sutamaya's, unchanged. What a build carries, and on what terms:

| Content | Terms | In the preview |
|---|---|---|
| The Pali, Bhikkhu Sujato's English and notes, titles, descriptions and markup, from SuttaCentral | CC0 | Yes |
| Sutamaya's editorial changes to Sujato's English, and its own dictionary entries | Sutamaya's licence, CC BY-NC-SA 4.0 | Yes |
| The Digital Pali Dictionary | CC BY-NC-SA 4.0 | Yes |
| Bhikkhu Bodhi: Wisdom Publications' texts; the Buddhist Publication Society's DN 1, 2 and 15; Access to Insight's Thag 8.1 and notes to DN 1 | CC BY-NC-ND 3.0; free distribution; Access to Insight's BPS licence | Yes |
| Ṭhānissaro Bhikkhu: dhammatalks.org's texts, and Access to Insight's older copies of AN 1.31–40, AN 11.16 and 11.17 | CC BY-NC 4.0 | Yes |
| The app's fonts | SIL Open Font License; XCharter's own licence | Yes |

[data/upstream/README.md](data/upstream/README.md)'s "Licences" gives the translations' terms, and
each source page in `data/upstream/` keeps its own notice. The preview carries the other
translations as the pilot does. Buddhism.net confirmed that it may be deployed with them for its
approved reviewers. That confirmation does not settle the points below, which stay open:

- **Non-commercial use**: every licence here but CC0 allows only non-commercial use.
- **Wisdom's "no derivatives"**: whether showing each text line by line beside the Pali, unchanged
  in wording, keeps within CC BY-NC-ND 3.0.
- **Credit**: Wisdom's notices, and Access to Insight's on Ṭhānissaro's older copies, name the
  copyright holder and year, and Wisdom's the book; dhammatalks.org's pages carry none. The Reader
  names the translator and links the source page, and Help names the licences.
- **The Buddhist Publication Society's terms**: sharing "on a free and unrestricted basis", for a
  preview open only to approved reviewers.
- **Access to Insight's BPS licence**, on Thag 8.1 and the notes to DN 1: free of charge, marked
  as derived, and carrying the licence's full text, which the app does not show.

A public release needs each of them answered, with the publishers' own answers where their terms
are unclear.

## Where to look

| For | Read |
|---|---|
| How the app works | [README.md](README.md) and [docs/](docs/) |
| Rules for changing it | [CLAUDE.md](CLAUDE.md) |
| What Buddhism.net has changed | `git diff main edition` |
| The brand values | [web/src/brand/](web/src/brand/) |
| The preview's setup | [wrangler.preview.jsonc](wrangler.preview.jsonc), [worker/src/preview/](worker/src/preview/), [scripts/preview.mjs](scripts/preview.mjs) |
