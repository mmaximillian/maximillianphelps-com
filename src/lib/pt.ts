import { toPlainText } from '@portabletext/toolkit';
import type { PTBlock } from './types';

export const WORDS_PER_MINUTE = 230;

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80);
}

/** Text that a reader actually reads: prose blocks, captions, quotes. */
export function wordCount(body: PTBlock[] = []): number {
  let text = toPlainText(body as any);
  for (const b of body) {
    if (b._type === 'pullQuote') text += ' ' + (b.text || '');
    if (b.caption) text += ' ' + b.caption;
  }
  return text.split(/\s+/).filter(Boolean).length;
}

export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

export interface Heading { id: string; text: string; level: 2 | 3 }
export interface Footnote { key: string; number: number; text: PTBlock[] | string }

export interface PreparedBody {
  body: PTBlock[];
  headings: Heading[];
  footnotes: Footnote[];
  words: number;
}

/**
 * Walks the body once to:
 *  - give every h2/h3 a stable, unique id (for the table of contents and deep links)
 *  - number footnotes in reading order (stored on the markDef as `number`)
 *  - number figures, charts and diagrams ("Figure 1", "Figure 2", ...)
 */
export function prepareBody(input: PTBlock[] = []): PreparedBody {
  const body: PTBlock[] = structuredClone(input ?? []);
  const headings: Heading[] = [];
  const footnotes: Footnote[] = [];
  const usedIds = new Set<string>();
  let figure = 0;

  for (const block of body) {
    if (block._type === 'block') {
      if (block.style === 'h2' || block.style === 'h3') {
        const text = toPlainText([block] as any);
        let id = slugify(text) || 'section';
        let n = 2;
        while (usedIds.has(id)) id = `${slugify(text)}-${n++}`;
        usedIds.add(id);
        block.headingId = id;
        headings.push({ id, text, level: block.style === 'h2' ? 2 : 3 });
      }
      // Footnotes in the order their references appear in the text.
      const defs = new Map<string, any>((block.markDefs ?? []).map((d: any) => [d._key, d]));
      for (const child of block.children ?? []) {
        for (const mark of child.marks ?? []) {
          const def = defs.get(mark);
          if (def?._type === 'footnote' && def.number === undefined) {
            def.number = footnotes.length + 1;
            footnotes.push({ key: def._key, number: def.number, text: def.text ?? '' });
          }
        }
      }
    } else if (block._type === 'figure' || block._type === 'chart' || block._type === 'mermaid') {
      block.figureNumber = ++figure;
    }
  }

  return { body, headings, footnotes, words: wordCount(body) };
}

export function shouldShowToc(toc: string | null | undefined, headings: Heading[]): boolean {
  if (toc === 'show') return headings.length > 0;
  if (toc === 'hide') return false;
  return headings.filter((h) => h.level === 2).length >= 4;
}
