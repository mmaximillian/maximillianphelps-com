/*
 * Worker entry: Astro's Cloudflare handler, plus host routing for the CMS.
 *   cms.maximillianphelps.com/           → /keystatic (the editor)
 *   maximillianphelps.com/keystatic…     → the same path on cms.
 *   http://… on any of our hosts          → the same URL on https (301).
 *   www.maximillianphelps.com/…           → https://maximillianphelps.com/… (301).
 * The CMS routes go to Astro's handler; every other path is a static file from the asset store.
 * The worker runs first for every request (wrangler.jsonc) so the http redirect covers static pages too.
 */
import { handle } from '@astrojs/cloudflare/handler';

const SITE_HOST = 'maximillianphelps.com';
const CMS_HOST = `cms.${SITE_HOST}`;

const OUR_HOSTS = new Set([SITE_HOST, `www.${SITE_HOST}`, CMS_HOST]);

const isAdminPath = (p: string) => p === '/keystatic' || p.startsWith('/keystatic/') || p.startsWith('/api/keystatic');
/** Paths that need Astro's server handler; everything else is a pre-rendered file. */
const needsHandler = (p: string) => p === '/' || isAdminPath(p) || p.startsWith('/api/');

/**
 * The scheme the visitor used, as Cloudflare's edge reports it (CF-Visitor: {"scheme":"http"}).
 * Unknown (header missing, e.g. in `wrangler dev`) means no redirect, so this can never loop.
 */
function visitorScheme(request: Request): string | undefined {
  try {
    return JSON.parse(request.headers.get('cf-visitor') ?? '{}').scheme;
  } catch {
    return undefined;
  }
}

type Env = { ASSETS: { fetch(req: Request): Promise<Response> } } & Record<string, unknown>;

export default {
  async fetch(request: Request, env: Env, ctx: { waitUntil(p: Promise<unknown>): void; passThroughOnException(): void }) {
    const url = new URL(request.url);
    if (visitorScheme(request) === 'http' && OUR_HOSTS.has(url.hostname)) {
      url.protocol = 'https:';
      if (url.hostname === `www.${SITE_HOST}`) url.hostname = SITE_HOST;
      return Response.redirect(url.href, 301);
    }
    if (url.hostname === `www.${SITE_HOST}`) {
      url.protocol = 'https:';
      url.hostname = SITE_HOST;
      return Response.redirect(url.href, 301);
    }
    if (url.hostname === CMS_HOST && url.pathname === '/') {
      return Response.redirect(`https://${CMS_HOST}/keystatic`, 302);
    }
    if (url.hostname === SITE_HOST && isAdminPath(url.pathname)) {
      url.hostname = CMS_HOST;
      return Response.redirect(url.href, 301);
    }
    // Static files skip Astro entirely, exactly as before the worker ran first for everything.
    const response = needsHandler(url.pathname) ? await handle(request, env as any, ctx as any) : await env.ASSETS.fetch(request);
    if (url.hostname === CMS_HOST) {
      const r = new Response(response.body, response);
      r.headers.set('X-Robots-Tag', 'noindex, nofollow');
      return r;
    }
    return response;
  },
};
