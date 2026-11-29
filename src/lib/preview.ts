/*
 * Draft previews. Sanity's Presentation tool opens /api/preview/enable with a short-lived
 * secret it stores in your dataset; we validate it with the viewer token, then set a signed,
 * httpOnly cookie that unlocks /preview/* for 8 hours.
 */
export const PREVIEW_COOKIE = 'mp_preview';
const MAX_AGE = 60 * 60 * 8;

async function hmac(key: string, data: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c]!);
}

export async function signPreviewCookie(secret: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  return { value: `${exp}.${await hmac(secret, `preview:${exp}`)}`, maxAge: MAX_AGE };
}

export async function verifyPreviewCookie(secret: string, value: string | undefined) {
  if (!value) return false;
  const [exp, sig] = value.split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return (await hmac(secret, `preview:${exp}`)) === sig;
}
