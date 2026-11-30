# maximillianphelps.com

Personal site and essay blog. Astro (static) on Cloudflare Workers, content in Sanity, analytics in PostHog.

- **Site** (this folder): Astro 7, every public page pre-rendered at build time. Readers need no JavaScript.
- **Studio** (`studio/`): Sanity Studio, hosted by Sanity at `https://<name>.sanity.studio`.
- **Hosting**: one Cloudflare Worker serving static assets, plus a few on-demand routes for draft previews.

```
Sanity Studio ──publish──▶ Sanity webhook ──POST──▶ Cloudflare deploy hook ──▶ Workers Build ──▶ live site
      │
      └─ Presentation tab ──▶ /api/preview/enable ──▶ /preview/essays/<slug>/ (drafts, private)
```

---

## 1. Run it locally

Requirements: **Node ≥ 22.23.4** (Astro 7's minimum; Node 24 or 25 is fine) and **pnpm 10**.

```bash
pnpm install
```

```bash
pnpm dev
```

Open http://localhost:4321. With no Sanity project configured the site renders the bundled **placeholder** content from `src/fixtures/`: one sample essay that uses every block type, a placeholder About page and placeholder site settings. Everything placeholder is labelled `[Placeholder]`.

Other commands:

| Command | What it does |
|---|---|
| `pnpm build` | Production build into `dist/` |
| `pnpm preview` | Build, then serve it with Wrangler exactly as Cloudflare will (http://localhost:8787) |
| `pnpm check` | Type-check |
| `pnpm studio` | Run the Studio locally (http://localhost:3333), once `studio/.env.local` exists |
| `pnpm og:preview "A title"` | Render a sample social card to `seed/out/og-test.png` |
| `pnpm seed` | Turn the placeholder fixtures into a Sanity import file (see step 3 below) |

**Diagrams** are rendered to SVG at build time in headless Chromium. The first time, run:

```bash
pnpm exec playwright install chromium-headless-shell
```

If Chromium isn't available, the build still succeeds: the diagram's source text ships instead, and a small script draws it in the reader's browser.

---

## 2. Writing and publishing an essay

1. Open the Studio and go to **Essays → New**.
2. Fill in **Title**, **Slug** (click *Generate*), **Summary** (the one line under the title) and the **Body**.
3. Body blocks, from the **+** menu or the toolbar:
   - **Headings**: *Heading* (h2) and *Subheading* (h3). Four or more headings turn on the table of contents automatically. You can force it on or off under *Publishing → Table of contents*.
   - **Footnote**: select text, then the **¹** button in the toolbar. Footnotes are numbered automatically and listed under *Notes* at the end.
   - **Image**: an image with alt text (required) and an optional caption. Tick *Wider than the text column* to let it break out of the column.
   - **Figure (numbered)**: an image, alt text, caption and credit, numbered "Figure 1, 2, …" together with charts and diagrams.
   - **Chart**: pick *Line* or *Bar*, give it a title, and type the data as comma-separated rows:
     ```
     Month,Revenue,Costs
     Jan,12,8
     Feb,15,9
     ```
     The first column holds the labels and every other column is a series (up to four). The Studio rejects malformed rows. Readers get an accessible SVG chart plus a *Data table*.
   - **Diagram (Mermaid)**: paste Mermaid code (test it at https://mermaid.live first) and add a one-sentence text description.
   - **Pull quote**: a short line set large, with an optional attribution.
   - **Quote** style: a regular block quote, for quoting a source at length.
4. Use the **Presentation** tab to see the draft rendered on the real site design. It is private and needs the setup in §4.
5. When it's ready, set **Status** to **Published**, check the **Published date**, and press **Publish**.
6. Sanity calls the deploy hook, Cloudflare rebuilds, and the essay is live in about a minute or two.

**Both** conditions must be true for an essay to appear on the site: *Status = Published* in the form **and** the document is published in Sanity (the Publish button). A future published date keeps it hidden until a rebuild happens after that date.

Optional fields:
- **Cover image**: off by default.
- **Tags**.
- **Updated date**: shown as "Updated …".
- **Canonical URL**: only if the essay first appeared elsewhere.
- **Social image**: replaces the generated card.

**Social cards**: every essay automatically gets a 1200×630 Open Graph / X card in the site's style (title, summary, name, domain), so you don't need to make one.

**Delete the placeholder**: once your first real essay is up, delete the "Placeholder essay" in Sanity if you imported it. The local fixture is only used when no Sanity project is configured.

---

## 3. One-time setup, in order

Status (30 November 2026):

| Step | State |
|---|---|
| a. GitHub repo | Done: private `mmaximillian/maximillianphelps-com` |
| b. Sanity project | Done: project `e7gxnx70`, public `production` dataset, placeholder content imported (essay as draft). Viewer token and hosted Studio not done yet |
| c. PostHog | On hold |
| d. Cloudflare Worker | Worker `maximillianphelps-com` deployed from this machine with `wrangler deploy`. Git connection (Workers Builds) and deploy hook not done yet |
| e. Sanity webhook | Waiting on the deploy hook |
| f. Draft previews | Waiting on the viewer token |
| g. Domain | Done: `maximillianphelps.com` and `www.maximillianphelps.com` are custom domains on the Worker |

### a. GitHub repository
Workers Builds deploys from a Git repo. Create a **private** repo, then:

```bash
git remote add origin git@github.com:<you>/maximillianphelps-com.git
```

```bash
git push -u origin main
```

### b. Sanity project
1. Sign in at https://www.sanity.io/manage and **create a project** (Free plan is enough) with a dataset named `production`, visibility **Public**. A public dataset means published documents can be read without a token; drafts are never public.
2. Note the **Project ID**.
3. Create the Studio's environment file:

   ```bash
   cp studio/.env.example studio/.env.local
   ```

   Then set `SANITY_STUDIO_PROJECT_ID` in it.
4. Install and run the Studio:

   ```bash
   pnpm --dir studio install
   ```

   ```bash
   pnpm studio
   ```

   Sign in at http://localhost:3333.
5. Deploy the hosted Studio:

   ```bash
   pnpm --dir studio run deploy
   ```

   Pick a host name. The Studio is then at `https://<name>.sanity.studio`, and only invited project members can sign in.
6. Optional: import the placeholder content to see every block in the Studio:

   ```bash
   pnpm seed
   ```

   ```bash
   cd studio && npx sanity dataset import ../seed/out/placeholder.ndjson production
   ```

   The essay is imported with Status = Draft, so it never appears on the live site.
7. **API → Tokens → Add API token**: name it `site-preview`, permission **Viewer**. This is `SANITY_API_READ_TOKEN`. Keep it secret.
8. **API → CORS origins**: add `http://localhost:3333` (local Studio). The hosted `*.sanity.studio` origin is added automatically.
9. In Sanity, open **Site settings** and fill in the title, description, home intro, and your X and LinkedIn URLs. Then open **About** and write the page.

### c. PostHog project
1. Create a project at https://posthog.com in **US** or **EU** cloud.
2. Copy the **Project API key** (`phc_…`). It's public by design.
3. Project settings that match the site's privacy setup:
   - Session replay: **off**
   - Autocapture: **off**
   - Discard client IP data: **on**

### d. Cloudflare Worker (Workers Builds)
The Worker already exists (it was first deployed with `wrangler deploy`), so connect the repo to it rather than creating a new one:

1. In Cloudflare (guymaxphelps@gmail.com's account), open **Workers & Pages → maximillianphelps-com → Settings → Builds → Connect**, authorise the Cloudflare GitHub app for `mmaximillian/maximillianphelps-com`, and choose branch `main`.
2. Build settings:

   | Setting | Value |
   |---|---|
   | Build command | `pnpm exec playwright install chromium-headless-shell && pnpm build` |
   | Deploy command | `npx wrangler deploy` |
   | Non-production branch deploy command | `npx wrangler versions upload` (this gives a preview URL per branch) |
   | Root directory | `/` |

3. **Build variables**: none needed. The public build-time values (site URL, Sanity project and dataset, PostHog key and host) are in the committed `.env.production`, because none of them are secret. To turn on analytics later, put the `phc_…` key in that file and push.

4. **Runtime secret** (needed only for draft previews, read by the Worker at request time). Run it from this folder:

   ```bash
   npx wrangler secret put SANITY_API_READ_TOKEN
   ```

   Or set it in the dashboard under Settings → Variables and Secrets, type *Secret*.
5. **Deploy hook**: go to Settings → Builds → **Deploy Hooks**, create `sanity-publish` on branch `main`, and copy the URL. Treat the URL as a secret.

### e. Sanity webhook to rebuild on publish
Go to sanity.io/manage → your project → **API → Webhooks → Create webhook**:

| Field | Value |
|---|---|
| URL | the Cloudflare deploy hook URL |
| Dataset | `production` |
| Trigger on | Create, Update, Delete |
| Filter | `_type in ["essay", "about", "siteSettings"]` |
| HTTP method | POST |
| Trigger on drafts | **off** (only published changes rebuild) |
| API version | v2025-02-19 or later |

Repeated publishes in quick succession don't pile up: Cloudflare de-duplicates builds that haven't started yet.

### f. Draft previews (Presentation tab)
Set `SANITY_STUDIO_PREVIEW_URL` to the site the Studio should embed:
- in `studio/.env.local` for the local Studio
- in the environment before running `pnpm --dir studio run deploy` for the hosted Studio

Use `https://maximillianphelps.com` (or a `*.workers.dev` preview URL before the domain switch). The flow:
1. The Studio mints a short-lived secret in your dataset and opens `/api/preview/enable`.
2. The Worker checks it with the viewer token and sets a signed, http-only cookie for 8 hours.
3. `/preview/essays/<slug>/` then shows drafts and reloads as you type.

Preview pages are `noindex`, `no-store`, and disallowed in robots.txt.

To test previews locally, run `pnpm preview` (port 8787) with `.dev.vars` containing the token (copy `.dev.vars.example`), and point `SANITY_STUDIO_PREVIEW_URL` at `http://localhost:8787`.

### g. Domain
Done through `routes` in `wrangler.jsonc`: both `maximillianphelps.com` and `www.maximillianphelps.com` are Worker custom domains, so Cloudflare manages their DNS records and certificates. `www` serves the same pages, and every page's canonical URL points at the apex. For a hard redirect from `www` to the apex, add a Redirect Rule in the zone (Rules → Redirect Rules → "Redirect from WWW to root" template).

---

## 4. Every environment variable and where it lives

| Variable | Secret? | Where | Used for |
|---|---|---|---|
| `PUBLIC_SITE_URL` | no | `.env.production` (committed); `.env` locally (optional) | Canonical URLs, sitemap, RSS, OG |
| `PUBLIC_SANITY_PROJECT_ID` | no | `.env.production` (committed); `.env` | Reading content. Unset = placeholder fixtures |
| `PUBLIC_SANITY_DATASET` | no | `.env.production` (committed); `.env` | Default `production` |
| `PUBLIC_POSTHOG_KEY` | no (public key) | `.env.production` (committed) | Analytics; unset = no analytics |
| `PUBLIC_POSTHOG_HOST` | no | `.env.production` (committed) | US or EU ingest host |
| `SANITY_API_READ_TOKEN` | **yes** | Worker secret (`wrangler secret put`); `.dev.vars` locally | Draft previews only |
| `SANITY_STUDIO_PROJECT_ID` | no | `studio/.env.local` | Studio |
| `SANITY_STUDIO_DATASET` | no | `studio/.env.local` | Studio |
| `SANITY_STUDIO_PREVIEW_URL` | no | `studio/.env.local` / env at `sanity deploy` | Presentation tab |
| `SANITY_STUDIO_HOST` | no | env at `sanity deploy` (optional) | Hosted Studio name |
| Deploy hook URL | **yes** | Only in the Sanity webhook | Rebuild on publish |

`.env`, `.env.*` (except `.env.example`), `.dev.vars` and `studio/.env.local` are git-ignored. No secrets live in the repo.

---

## 5. Analytics (PostHog)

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
src/
  styles/global.css      design tokens (colour, type scale, spacing), base, prose, blocks
  layouts/Base.astro     <head> meta/OG/X tags, header, footer, theme toggle, analytics
  pages/
    index.astro          intro + essays, newest first
    essays/[slug].astro  essay page (static)
    about.astro, 404.astro, rss.xml.ts, robots.txt.ts
    og/[slug].png.ts     social cards, built with Satori + resvg
    preview/…, api/preview/…   on-demand draft previews (the only server code)
  components/
    EssayView.astro      header, TOC, body, notes (shared by static and preview pages)
    pt/*.astro           Portable Text blocks: Image, Figure, Chart, Mermaid, PullQuote, Heading, Link, FootnoteRef
  lib/
    content.ts           all content reads; falls back to fixtures without Sanity
    queries.ts           GROQ
    pt.ts                heading ids, footnote and figure numbering, reading time
    chart.ts, mermaid.ts, og.ts, image.ts, preview.ts
  fixtures/              placeholder essay, about, settings
studio/                  Sanity Studio (schema in studio/schemaTypes)
scripts/build-seed.mjs   fixtures → Sanity import file
```

Design system:
- **Typeface**: Literata (variable, optical sizing), self-hosted from `@fontsource-variable/literata`, with no request to Google.
- **Size and measure**: body text is 19px on desktop, scaling down on phones, with a 66-character measure and 1.65 line height.
- **Type scale**: a 1.25 ratio.
- **Colour**: bone `#f5f2eb` and charcoal `#262624`. Night mode is `#151513` and `#e7e3da`.
- **Theme**: follows the system setting. A header toggle overrides it and is remembered in localStorage. That's the only localStorage use, and it isn't analytics. With JavaScript off, the system setting applies.
- **Charts and diagrams** use CSS colour variables (charts) or two pre-rendered variants (diagrams), so they switch with the theme.

---

## 7. Checks done so far

- Built and served through Wrangler. Screenshots checked at 390px, 820px and 1440px wide, in light and dark.
- Lighthouse:

  | Page | Performance | Accessibility | Best practices | SEO |
  |---|---|---|---|---|
  | Home | 100 | 100 | 100 | 100 |
  | Placeholder essay | 97 | 100 | 100 | 69 |

  The essay's SEO score is low only because the placeholder is deliberately marked `noindex`.
- PostHog was checked against a local stand-in endpoint: pageviews, referrers and read-depth events fired; no cookies or storage were set; a Do Not Track visit sent nothing.
- **Live (30 November 2026)**: built against Sanity project `e7gxnx70` and deployed to maximillianphelps.com. Home, about, RSS, robots, sitemap and OG image return 200; unknown paths 404; `/preview/` returns 401 without a preview cookie.
- **Not yet verified**: Git-triggered builds, the deploy hook, the Sanity webhook, the Presentation-tab preview, and PostHog.

## Troubleshooting

- **"Node.js vXX is not supported by Astro"**: use Node ≥ 22.23.4. `.node-version` pins Node 24 for Cloudflare.
- **Diagram shows as code on the live site**: Chromium couldn't run in the build. Check the build log for `[mermaid]`; readers with JavaScript still see the diagram.
- **Essay not showing after publish**: check Status = Published, the published date isn't in the future, the webhook fired (Sanity → API → Webhooks → attempts) and the build succeeded (Worker → Deployments).
