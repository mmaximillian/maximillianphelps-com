import { createReader } from '@keystatic/core/reader';
import keystaticConfig from '../../keystatic.config';
import { readingMinutes, wordCount } from './markdoc';

/*
 * All content reads go through here, at build time, straight from the files in
 * src/content. Drafts show in `pnpm dev` and in preview builds of other branches,
 * never in production builds of main.
 */

const reader = createReader(process.cwd(), keystaticConfig);

const branch = process.env.WORKERS_CI_BRANCH;
export const showDrafts = import.meta.env.DEV || process.env.SHOW_DRAFTS === '1' || Boolean(branch && branch !== 'main');

export interface EssaySummary {
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  draft: boolean;
  readingMinutes: number;
}

const byDateDesc = <T,>(get: (x: T) => string) => (a: T, b: T) => get(b).localeCompare(get(a));

export async function getEssays(): Promise<EssaySummary[]> {
  const all = await reader.collections.essays.all();
  const list = await Promise.all(
    all
      .filter((e) => showDrafts || !e.entry.draft)
      .map(async ({ slug, entry }) => ({
        slug,
        title: entry.title,
        summary: entry.summary,
        publishedAt: entry.publishedAt ?? '',
        draft: entry.draft,
        readingMinutes: readingMinutes(wordCount((await entry.body()).node)),
      })),
  );
  return list.sort(byDateDesc((e) => e.publishedAt));
}

export async function getEssay(slug: string) {
  const entry = await reader.collections.essays.read(slug);
  if (!entry || (entry.draft && !showDrafts)) return null;
  return { ...entry, slug, body: (await entry.body()).node };
}
export type Essay = NonNullable<Awaited<ReturnType<typeof getEssay>>>;

export async function getTalks() {
  const all = await reader.collections.talks.all();
  return all
    .filter((t) => showDrafts || !t.entry.draft)
    .map(({ slug, entry }) => ({ ...entry, slug }))
    .sort(byDateDesc((t) => t.date ?? ''));
}

export async function getTalk(slug: string) {
  const entry = await reader.collections.talks.read(slug);
  if (!entry || (entry.draft && !showDrafts)) return null;
  return { ...entry, slug, slides: (await entry.slides()).node };
}
export type Talk = NonNullable<Awaited<ReturnType<typeof getTalk>>>;

export interface SiteSettings {
  title: string;
  tagline: string;
  headline: string;
  description: string;
  authorName: string;
  email: string;
  xUrl: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
}

let settingsCache: Promise<SiteSettings> | null = null;
export function getSettings(): Promise<SiteSettings> {
  settingsCache ??= reader.singletons.settings.read().then((s) => ({
    title: s?.title || 'Maximillian Phelps',
    tagline: s?.tagline ?? '',
    headline: s?.headline ?? '',
    description: s?.description ?? '',
    authorName: s?.authorName || 'Maximillian Phelps',
    email: s?.email ?? '',
    xUrl: s?.xUrl ?? null,
    linkedinUrl: s?.linkedinUrl ?? null,
    githubUrl: s?.githubUrl ?? null,
  }));
  return settingsCache;
}

export async function getAbout() {
  const about = await reader.singletons.about.read();
  return {
    title: about?.title || 'About',
    description: about?.description ?? '',
    body: about ? (await about.body()).node : undefined,
  };
}

export async function getConnect() {
  const c = await reader.singletons.connect.read();
  return {
    title: c?.title || 'Connect',
    headshot: c?.headshot ?? null,
    headshotAlt: c?.headshotAlt ?? '',
    location: c?.location ?? '',
    links: (c?.links ?? []).filter((l) => l.label && l.url),
    cards: (c?.cards ?? []).filter((x) => x.title),
    topics: (c?.topics ?? []).filter((t) => t.title),
    bio: c?.bio ?? '',
    intro: c ? (await c.intro()).node : undefined,
  };
}

/** True when text is obviously sample content that still needs replacing. */
export const isPlaceholder = (text: string | null | undefined) => Boolean(text && /\[placeholder\]/i.test(text));
