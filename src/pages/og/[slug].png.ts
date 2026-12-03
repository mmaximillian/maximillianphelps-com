import type { APIRoute, GetStaticPaths } from 'astro';
import { getEssays, getSettings, getTalks } from '../../lib/content';
import { renderOgImage } from '../../lib/og';

// One share image per essay (/og/<slug>.png), per talk (/og/talk-<slug>.png), plus a default.
export const getStaticPaths: GetStaticPaths = async () => {
  const [essays, talks, s] = await Promise.all([getEssays(), getTalks(), getSettings()]);
  return [
    { params: { slug: 'default' }, props: { title: s.title, summary: s.tagline || s.description } },
    ...essays.map((e) => ({ params: { slug: e.slug }, props: { title: e.title, summary: e.summary } })),
    ...talks.map((t) => ({ params: { slug: `talk-${t.slug}` }, props: { title: t.title, summary: [t.event, t.subtitle].filter(Boolean).join(' · ') } })),
  ];
};

export const GET: APIRoute = async ({ props, site }) => {
  const png = await renderOgImage({ title: props.title, summary: props.summary, footer: new URL(site!).host });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
