import type { AstroGlobal } from 'astro';
import { getReadToken } from './runtime-env';
import { PREVIEW_COOKIE, verifyPreviewCookie } from './preview';
import { sanityEnabled } from './sanity';

/** Returns the viewer token if this request may see drafts, otherwise null. */
export async function previewToken(Astro: AstroGlobal): Promise<string | null> {
  Astro.response.headers.set('Cache-Control', 'private, no-store');
  Astro.response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  const token = getReadToken();
  if (!sanityEnabled || !token) return null;
  return (await verifyPreviewCookie(token, Astro.cookies.get(PREVIEW_COOKIE)?.value)) ? token : null;
}
