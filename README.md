# maximillianphelps.com

Personal site: essays, talks with web slide decks, About and Connect. Astro on one Cloudflare Worker, with a self-hosted editor (Keystatic) at **cms.maximillianphelps.com**. Free to run: no database and no paid service.

- **Content is files in this repo**, in `src/content/`, written as Markdoc (Markdown plus blocks). There is no external CMS.
- **The editor** (Keystatic) runs on the same Worker at `cms.maximillianphelps.com`.
  - You sign in with GitHub. Only accounts that can push to this repo can save.
  - Saving commits to `main`, which triggers a Cloudflare rebuild. The change is live in a minute or two.
- **Readers need no JavaScript.** Every public page is pre-rendered. Small scripts add the theme toggle, presenting slides, 3D scenes and (if switched on) analytics.

```
cms.maximillianphelps.com ──save──▶ commit to GitHub (main) ──▶ Cloudflare Workers Build ──▶ maximillianphelps.com
pnpm dev (localhost:4321/keystatic) ──save──▶ files in src/content ──▶ git push ──▶ same build
```

---

## 1. Run it locally

Requirements: **Node ≥ 22.23.4** (Node 24 or 25 is fine) and **pnpm 10**.

```bash
pnpm install
```

```bash
pnpm exec playwright install chromium-headless-shell
```

```bash
pnpm dev
```

- **Site:** http://localhost:4321
- **Editor:** http://localhost:4321/keystatic. Locally it edits the files in `src/content/` directly, with no sign-in; commit and push when you're happy.
- **Drafts** show locally, marked "Draft", with a banner at the top.

| Command | What it does |
|---|---|
| `pnpm build` | Production build into `dist/` (drafts left out) |
| `pnpm preview` | Build, then serve it with Wrangler as Cloudflare will (http://localhost:8787) |
| `pnpm check` | Type-check |
| `pnpm og:preview "A title"` | Render a sample social card to `.og-test/og-test.png` |
| `pnpm cms:setup` | One-off: run the editor in GitHub mode to create its GitHub App (§3) |

`pnpm dev` runs on Node, so the editor can write files. Builds and the live site run on Cloudflare.

---

## 2. Writing

### Essays
In the editor, go to **Essays → Add**. Fill in the **title**, **summary**, **published date** and **body**.

**Draft** is ticked by default. Untick it and save to publish. Drafts never appear on the live site; they do appear locally and on preview builds of other branches.

**Body:** headings (h2 to h4), lists, quotes, links, tables, code and images, plus these blocks from the **+** menu:

| Block | What it is |
|---|---|
| **Figure** | Image, alt text, caption and credit. Numbered "Figure 1, 2, …". Can be **Wide** |
| **Chart** | Line or bar chart from CSV typed in. The first column holds labels; each other column is a series (up to four). Readers get an SVG chart plus a data table |
| **Diagram (Mermaid)** | Mermaid code (test it at https://mermaid.live), drawn at build time in light and dark |
| **Pull quote** | One line set large, with optional attribution |
| **3D scene** | An interactive three.js scene from `src/scenes/` that loads only when scrolled into view |
| **Footnote** | Inline: put the cursor where the reference goes, then **+ → Footnote**. Numbered automatically and listed under Notes |

**Table of contents:** appears automatically at four or more h2 sections. You can force it on or off per essay.

### Talks
**Talks → Add** has these fields:

- the title, subtitle, event, date, location and abstract;
- an optional recording link;
- the **Slides**.

How slides work:

- **Slide breaks:** each **divider** (the — button, or `---`) starts a new slide. A slide's first heading is its title.
- **Blocks:** every essay block works in slides, including charts, diagrams and 3D scenes.
- **Speaker notes:** **+ → Speaker notes** wraps notes that only show in presenter view.
- **Talk page:** each talk is at `/talks/<slug>/`, which is the "follow along" link to put on your first slide. The page shows the abstract and every slide stacked; it ends with a link to Connect.

Presenting:

| Action | Keys |
|---|---|
| Start presenting | **Present** button or Enter |
| Next / previous slide | → / ←, Space, PageUp / PageDown |
| First / last slide | Home / End |
| Fullscreen | F |
| Presenter view | P: opens a second window with the current slide, the next slide, your notes and a timer, kept in sync with the audience window |
| Stop presenting | Esc |

- **Slide links:** each slide has its own link (`…/talks/<slug>/#3`).
- **Touch screens:** swipe to move between slides.
- **Without JavaScript:** the slides simply stack down the page.

### New 3D scenes
A scene is code, so it's written here rather than in the editor:

1. Add `src/scenes/<name>.ts` exporting `mount(canvas, opts)`. Copy `demo-wireframe.ts` as a starting point.
2. Register the scene in `src/scenes/registry.ts`.

It then appears in the editor's 3D scene picker. three.js loads only on pages that use a scene.

### Pages and settings
- **Site settings:**
  - your name, plus the one-line tagline under it;
  - the description used for search results and share cards;
  - your public email, X, LinkedIn and GitHub links. These appear in the footer and on Connect.
- **About:** a free-form page.
- **Connect:**
  - the intro, headshot and location;
  - extra links;
  - "What I do" cards;
  - speaking topics, each optionally linked to a talk;
  - a short bio with a Copy button for event organisers.

  The page also shows a QR code back to itself, generated at build time.

Anything containing `[Placeholder]` shows a reminder banner. The sample essay and sample talk are drafts. Delete them once real ones exist.

**Social cards:** every essay and talk gets a 1200×630 share card for X and LinkedIn, generated at build time.

---

## 3. One-time setup: the GitHub-backed editor

Status as of 3 December 2026:

| Step | State |
|---|---|
| GitHub repo | Done: private `mmaximillian/maximillianphelps-com` |
| Cloudflare Worker + Git builds | Done: Worker `maximillianphelps-com`, building from `main` |
| Domains | Done: `maximillianphelps.com` and `www.`. `cms.` is added by the next deploy |
| Editor GitHub App and secrets | **To do**: steps below |
| PostHog | On hold |

The live editor needs a GitHub App, so it can sign you in and commit on your behalf. It's free.

1. **Create the app.** Locally, run the command below and open http://localhost:4321/keystatic:

   ```bash
   pnpm cms:setup
   ```

   Keystatic offers to **create a GitHub App**.
   - Name it something like `maximillianphelps-cms`.
   - Install it on **only** the `maximillianphelps-com` repository.

   Keystatic then writes three values into your local `.env`:
   - `KEYSTATIC_GITHUB_CLIENT_ID`
   - `KEYSTATIC_GITHUB_CLIENT_SECRET`
   - `KEYSTATIC_SECRET`

   It also writes the app's slug as `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG`.
2. **Add the live callback URL.** On GitHub, open Settings → Developer settings → GitHub Apps → your app. Under **Callback URL**, add:

   `https://cms.maximillianphelps.com/api/keystatic/github/oauth/callback`

   Keep the localhost one too, if you want GitHub mode locally.
3. **Put the secrets on the Worker.** Run each of these from this folder and paste the value from `.env` when asked:

   ```bash
   pnpm exec wrangler secret put KEYSTATIC_GITHUB_CLIENT_ID
   ```

   ```bash
   pnpm exec wrangler secret put KEYSTATIC_GITHUB_CLIENT_SECRET
   ```

   ```bash
   pnpm exec wrangler secret put KEYSTATIC_SECRET
   ```

4. **Make the slug public.** Copy the slug into `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG=` in `.env.production`, which is committed (it isn't a secret), and push.
5. **Sign in.** Open https://cms.maximillianphelps.com and sign in with GitHub.

**Cloudflare Git builds** (already set up):

| Setting | Value |
|---|---|
| Build command | `pnpm exec playwright install chromium-headless-shell && pnpm build` |
| Deploy command | `npx wrangler deploy` |
| Non-production branches | `npx wrangler versions upload`: a preview URL per branch, with drafts shown |

**The cms subdomain** is a Worker custom domain in `wrangler.jsonc`. `src/worker.ts` handles the routing:

- it sends `cms.…/` to the editor;
- it sends `/keystatic` on the main domain over to `cms.`;
- it marks every cms page `noindex`.

---

## 4. Environment variables and where they live

| Variable | Secret? | Where | Used for |
|---|---|---|---|
| `PUBLIC_SITE_URL` | no | `.env.production` (committed) | Canonical URLs, sitemap, RSS, OG |
| `PUBLIC_POSTHOG_KEY`, `PUBLIC_POSTHOG_HOST` | no | `.env.production` | Analytics; empty = off |
| `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` | no | `.env.production` | Editor sign-in |
| `KEYSTATIC_GITHUB_CLIENT_ID` | **yes** | Worker secret; `.env` locally | Editor sign-in |
| `KEYSTATIC_GITHUB_CLIENT_SECRET` | **yes** | Worker secret; `.env` locally | Editor sign-in |
| `KEYSTATIC_SECRET` | **yes** | Worker secret; `.env` locally | Signs the editor's session cookie |

Secrets never go in the repo. `.env` and `.dev.vars` are git-ignored.

---

## 5. Analytics (PostHog, on hold)

- Loads only in **production builds** with `PUBLIC_POSTHOG_KEY` set. It's off in `pnpm dev`. It loads after the page is idle.
- **No cookies, no localStorage**: `persistence: 'memory'`, so no consent banner is needed.
  - The trade-off: each page load counts as a new anonymous visitor, so "unique visitors" is really "visits". Pageviews, referrers and paths are exact.
- **Not collected**: session recording, autocapture, surveys, feature flags, person profiles.
- **Do Not Track** and **Global Privacy Control** are respected: nothing loads at all.
- **Events**:
  - `$pageview`, with referrer and path
  - `$pageleave`, which includes PostHog's max scroll %
  - `essay_read_depth`, with `essay` (slug) and `depth` 25/50/75/100, measured against the essay body
- PostHog drops traffic from headless browsers as bots, which also keeps your own automated checks out of the numbers.
- Optional later: proxy PostHog through the Worker so ad blockers don't drop events.

---

## 6. How it's built

```
keystatic.config.ts        the editor's schema: essays, talks, settings, about, connect, and the blocks
src/
  content/                 all content (Markdoc + YAML), written by the editor
  worker.ts                Worker entry: cms. host routing, then Astro
  scenes/                  three.js scenes for the 3D scene block
  lib/
    content.ts             reads content at build time (Keystatic reader); drafts filter
    markdoc.ts             heading ids, footnote/figure numbering, reading time, slide splitting
    chart.ts, mermaid.ts, og.ts, image.ts, format.ts
  components/
    Render.astro           renders Markdoc; blocks map to components/content/*.astro
    EssayView.astro, Toc.astro, Footnotes.astro, Img.astro
  scripts/deck.ts          presenting, presenter view, slide links
  pages/                   index (by year), essays/[slug], talks/, talks/[slug], about, connect, og, rss, robots, 404
  styles/global.css        design tokens and every style
public/images/content/     images uploaded in the editor, one folder per entry
```

Design: Literata (self-hosted variable font), bone `#f5f2eb` and charcoal `#262624`, true-night dark mode `#151513` / `#e7e3da`, 66-character measure. Slides use container-query units so a slide looks the same in the page, fullscreen and presenter view; on phones they stack and grow taller rather than shrinking their text.

---

## Troubleshooting

- **"Node.js vXX is not supported by Astro"**: use Node ≥ 22.23.4. `.node-version` pins Node 24 for Cloudflare.
- **Diagram shows as code on the live site**: Chromium couldn't run in the build. Check the build log for `[mermaid]`. Readers with JavaScript still see the diagram.
- **Saved in the editor but not live**: check that Draft is unticked and that the build passed (Cloudflare → Worker → Deployments). Every save is a commit, visible in GitHub history.
- **Editor says "not authorised"**: your GitHub account needs push access to the repo, and the GitHub App must be installed on it.
