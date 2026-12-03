import type { APIContext } from 'astro';

export function GET({ site }: APIContext) {
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /keystatic',
    'Disallow: /api/',
    '',
    `Sitemap: ${new URL('/sitemap-index.xml', site).href}`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
