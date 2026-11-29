import type { APIRoute } from 'astro';
import { validatePreviewUrl } from '@sanity/preview-url-secret';
import { getPreviewClient, sanityEnabled } from '../../../lib/sanity';
import { getReadToken } from '../../../lib/runtime-env';
import { PREVIEW_COOKIE, signPreviewCookie } from '../../../lib/preview';

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, redirect }) => {
  const token = getReadToken();
  if (!sanityEnabled || !token) return new Response('Draft preview is not configured.', { status: 501 });

  const { isValid, redirectTo = '/preview/' } = await validatePreviewUrl(getPreviewClient(token), request.url);
  if (!isValid) return new Response('Invalid preview secret.', { status: 401 });

  const { value, maxAge } = await signPreviewCookie(token);
  cookies.set(PREVIEW_COOKIE, value, { path: '/', httpOnly: true, secure: true, sameSite: 'none', maxAge });
  const target = redirectTo.startsWith('/preview') ? redirectTo : `/preview${redirectTo}`;
  return redirect(target, 307);
};
