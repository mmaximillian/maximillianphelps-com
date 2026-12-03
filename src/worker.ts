/*
 * Worker entry: Astro's Cloudflare handler, plus host routing for the CMS.
 *   cms.maximillianphelps.com/           → /keystatic (the editor)
 *   maximillianphelps.com/keystatic…     → the same path on cms.
 * Everything else is served exactly as Astro would.
 */
import { handle } from '@astrojs/cloudflare/handler';

const SITE_HOST = 'maximillianphelps.com';
const CMS_HOST = `cms.${SITE_HOST}`;

const isAdminPath = (p: string) => p === '/keystatic' || p.startsWith('/keystatic/') || p.startsWith('/api/keystatic');

export default {
  async fetch(request: Request, env: Record<string, unknown>, ctx: { waitUntil(p: Promise<unknown>): void; passThroughOnException(): void }) {
    const url = new URL(request.url);
    if (url.hostname === CMS_HOST && url.pathname === '/') {
      return Response.redirect(`https://${CMS_HOST}/keystatic`, 302);
    }
    if ((url.hostname === SITE_HOST || url.hostname === `www.${SITE_HOST}`) && isAdminPath(url.pathname)) {
      url.hostname = CMS_HOST;
      return Response.redirect(url.href, 301);
    }
    const response = await handle(request, env as any, ctx as any);
    if (url.hostname === CMS_HOST) {
      const r = new Response(response.body, response);
      r.headers.set('X-Robots-Tag', 'noindex, nofollow');
      return r;
    }
    return response;
  },
};
