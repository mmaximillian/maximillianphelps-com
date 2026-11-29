import type { APIRoute, GetStaticPaths } from 'astro';
import { getEssay, getEssaySlugs, getSettings } from '../../lib/content';
import { renderOgImage } from '../../lib/og';

export const getStaticPaths: GetStaticPaths = async () => {
  const slugs = await getEssaySlugs();
  return [{ params: { slug: 'default' } }, ...slugs.map((slug) => ({ params: { slug } }))];
};

export const GET: APIRoute = async ({ params, site }) => {
  const host = new URL(site!).host;
  let png: Buffer;
  if (params.slug === 'default') {
    const s = await getSettings();
    png = await renderOgImage({ title: s.title, summary: s.description, footer: host });
  } else {
    const e = await getEssay(params.slug!);
    if (!e) return new Response('Not found', { status: 404 });
    png = await renderOgImage({ title: e.title, summary: e.summary, footer: host });
  }
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
