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
| `worker/vitest.config.ts` | The home-screen name in the placeholder app page the Worker's tests use without a web build |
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
| What Buddhism.net has changed | `git diff main edition` |
| The brand values | [web/src/brand/](web/src/brand/) |
