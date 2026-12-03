import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getEssays, getSettings } from '../lib/content';

export async function GET(context: APIContext) {
  const [settings, essays] = await Promise.all([getSettings(), getEssays()]);
  return rss({
    title: settings.title,
    description: settings.description,
    site: context.site!,
    items: essays.filter((e) => !e.draft).map((e) => ({ title: e.title, description: e.summary, pubDate: new Date(e.publishedAt), link: `/essays/${e.slug}/` })),
    customData: '<language>en</language>',
  });
}
