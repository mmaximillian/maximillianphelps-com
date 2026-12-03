// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';

const buildTimeOnly = ['@resvg/resvg-js', 'satori', 'mermaid-isomorphic', 'playwright', 'playwright-core', 'qrcode', 'image-size'];

const site = process.env.PUBLIC_SITE_URL || 'https://maximillianphelps.com';

// `pnpm dev` runs on Node so the CMS can write content files to disk; builds target Cloudflare.
const isDev = process.argv.includes('dev');

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  output: 'static', // everything is prerendered except the CMS (/keystatic, /api/keystatic)
  adapter: isDev
    ? node({ mode: 'standalone' })
    : cloudflare({
        // Pages are prerendered in Node so build-time tools (Satori, resvg, Mermaid) can run.
        prerenderEnvironment: 'node',
        imageService: 'passthrough',
      }),
  integrations: [
    react(), // only the CMS admin uses React; no React ships on public pages
    keystatic(),
    sitemap({
      filter: (page) => !page.includes('/keystatic') && !page.includes('/api/'),
    }),
  ],
  // No Astro sessions: avoids an auto-provisioned KV namespace on Cloudflare.
  session: false,
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  vite: {
    // Build-time-only tools (social cards, diagrams) are native/Node-only: never pre-bundle them.
    optimizeDeps: { exclude: buildTimeOnly },
    // Keystatic's file reader is used at build time from page frontmatter.
    ssr: { external: buildTimeOnly, optimizeDeps: { exclude: buildTimeOnly } },
  },
});
