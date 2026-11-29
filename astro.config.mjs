// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import sitemap from '@astrojs/sitemap';

const buildTimeOnly = ['@resvg/resvg-js', 'satori', 'mermaid-isomorphic', 'playwright', 'playwright-core'];

const site = process.env.PUBLIC_SITE_URL || 'https://maximillianphelps.com';

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  output: 'static', // everything is prerendered except routes that opt out (draft previews)
  adapter: cloudflare({
    // Pages are prerendered in Node so build-time tools (Satori, resvg, Mermaid) can run.
    prerenderEnvironment: 'node',
    imageService: 'passthrough',
  }),
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/preview/') && !page.includes('/api/'),
    }),
  ],
  // No Astro sessions: avoids an auto-provisioned KV namespace on Cloudflare.
  session: false,
  build: { inlineStylesheets: 'always' },
  vite: {
    // Build-time-only tools (social cards, diagrams) are native/Node-only: never pre-bundle them.
    optimizeDeps: { exclude: buildTimeOnly },
    ssr: { external: buildTimeOnly, optimizeDeps: { exclude: buildTimeOnly } },
  },
});
