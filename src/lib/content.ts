import { getClient, sanityEnabled } from './sanity';
import { aboutQuery, essayBySlugQuery, essayListQuery, essaySlugsQuery, settingsQuery } from './queries';
import { readingMinutes, wordCount } from './pt';
import type { AboutPage, Essay, EssaySummary, SiteSettings } from './types';
import placeholderEssay from '../fixtures/placeholder-essay.json';
import placeholderAbout from '../fixtures/about.json';
import placeholderSettings from '../fixtures/settings.json';

/*
 * All content reads go through here. With no Sanity project configured
 * (PUBLIC_SANITY_PROJECT_ID unset), the site renders the bundled placeholder
 * fixtures so it runs out of the box.
 */

const fixtureEssays = [placeholderEssay as unknown as Essay];

export async function getEssays(): Promise<EssaySummary[]> {
  if (!sanityEnabled) {
    return fixtureEssays.map((e) => ({
      _id: e._id, title: e.title, slug: e.slug, summary: e.summary, publishedAt: e.publishedAt,
      isPlaceholder: e.isPlaceholder, readingMinutes: readingMinutes(wordCount(e.body)),
    }));
  }
  const rows = await getClient().fetch<(Omit<EssaySummary, 'readingMinutes'> & { words: number })[]>(essayListQuery);
  // `words` here is the character count of the body text; ~5.7 characters per English word incl. spaces.
  return rows.map(({ words, ...r }) => ({ ...r, readingMinutes: readingMinutes(Math.round((words || 0) / 5.7)) }));
}

export async function getEssaySlugs(): Promise<string[]> {
  if (!sanityEnabled) return fixtureEssays.map((e) => e.slug);
  return getClient().fetch<string[]>(essaySlugsQuery);
}

export async function getEssay(slug: string): Promise<Essay | null> {
  if (!sanityEnabled) return fixtureEssays.find((e) => e.slug === slug) ?? null;
  return getClient().fetch<Essay | null>(essayBySlugQuery, { slug });
}

export async function getAbout(): Promise<AboutPage> {
  if (!sanityEnabled) return placeholderAbout as unknown as AboutPage;
  const about = await getClient().fetch<AboutPage | null>(aboutQuery);
  return about ?? { title: 'About', body: [] };
}

let settingsCache: Promise<SiteSettings> | null = null;
export function getSettings(): Promise<SiteSettings> {
  settingsCache ??= (async () => {
    const fallback = placeholderSettings as unknown as SiteSettings;
    if (!sanityEnabled) return fallback;
    const s = await getClient().fetch<Partial<SiteSettings> | null>(settingsQuery);
    return {
      title: s?.title || 'Maximillian Phelps',
      description: s?.description || '',
      authorName: s?.authorName || 'Maximillian Phelps',
      intro: s?.intro || [],
      xUrl: s?.xUrl ?? null,
      linkedinUrl: s?.linkedinUrl ?? null,
      defaultSocialImage: s?.defaultSocialImage ?? null,
    };
  })();
  return settingsCache;
}
