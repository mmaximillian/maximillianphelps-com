import Markdoc, { type Config, type Node, type RenderableTreeNode, type Schema } from '@markdoc/markdoc';

// Markdoc is CommonJS: take the classes off the default export.
const { Ast, Tag } = Markdoc;

export const WORDS_PER_MINUTE = 230;

export interface Heading { id: string; text: string; level: 2 | 3 }
export interface Footnote { number: number; text: string }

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

export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Plain text of a node: prose plus the text a reader reads inside blocks (captions, quotes). */
export function plainText(node: Node): string {
  const parts: string[] = [];
  for (const n of [node, ...node.walk()]) {
    if (n.type === 'text' && typeof n.attributes.content === 'string') parts.push(n.attributes.content);
    if (n.type === 'tag' && n.tag !== 'Footnote' && n.tag !== 'Notes') {
      for (const k of ['caption', 'text']) if (typeof n.attributes[k] === 'string') parts.push(n.attributes[k]);
    }
  }
  return parts.join(' ');
}

export function wordCount(node: Node): number {
  return plainText(node).split(/\s+/).filter(Boolean).length;
}

const str = { type: String };
const bool = { type: Boolean };
const num = { type: Number };
const tag = (render: string, attributes: Schema['attributes'], selfClosing = true): Schema => ({ render, attributes, selfClosing });

/**
 * Markdoc config. Custom blocks (Keystatic content components) render to Astro
 * components of the same name in src/components/content/; see Render.astro.
 */
export const markdocConfig: Config = {
  nodes: {
    document: { render: undefined },
    heading: {
      children: ['inline'],
      attributes: { id: str, level: { type: Number, required: true } },
      transform(node, config) {
        return new Tag('Heading', node.transformAttributes(config), node.transformChildren(config));
      },
    },
    image: {
      attributes: { src: { type: String, required: true }, alt: str, title: str },
      transform(node, config) {
        return new Tag('Image', node.transformAttributes(config), []);
      },
    },
    fence: {
      attributes: { content: str, language: str },
      transform(node, config) {
        const attrs = node.transformAttributes(config);
        return new Tag('pre', attrs.language ? { 'data-language': attrs.language } : {}, [new Tag('code', {}, [node.attributes.content])]);
      },
    },
    table: {
      transform(node, config) {
        return new Tag('div', { class: 'table-wrap' }, [new Tag('table', {}, node.transformChildren(config))]);
      },
    },
  },
  tags: {
    Figure: tag('Figure', { src: { type: String, required: true }, alt: str, caption: str, credit: str, wide: bool, number: num }),
    Chart: tag('Chart', { kind: str, title: str, data: str, yLabel: str, unit: str, source: str, caption: str, wide: bool, number: num, key: str }),
    Diagram: tag('Diagram', { code: str, alt: str, caption: str, wide: bool, number: num }),
    PullQuote: tag('PullQuote', { text: str, attribution: str }),
    Scene: tag('Scene', { name: str, caption: str, alt: str }),
    Presentation: tag('Presentation', { slides: str, src: str, title: str, caption: str }),
    Footnote: { render: 'FootnoteRef', inline: true, selfClosing: true, attributes: { note: str, number: num } },
    Notes: { render: 'Notes', attributes: {} },
  },
};

export interface Prepared {
  content: RenderableTreeNode;
  headings: Heading[];
  footnotes: Footnote[];
  words: number;
  diagrams: string[];
}

/**
 * Walks the document once, in reading order, to:
 *  - give every h2/h3 a stable, unique id (table of contents, deep links)
 *  - number footnotes ("1, 2, 3") and collect their text for the Notes list
 *  - number figures, charts and diagrams ("Figure 1, 2, …")
 * then renders it to a tree for Render.astro.
 */
export function prepare(input: Node | undefined, opts: { prefix?: string; numberFigures?: boolean } = {}): Prepared {
  const { prefix = '', numberFigures = true } = opts;
  const node = input ?? new Ast.Node('document');
  const headings: Heading[] = [];
  const footnotes: Footnote[] = [];
  const diagrams: string[] = [];
  const used = new Set<string>();
  let figure = 0;
  let chartKey = 0;

  for (const n of node.walk()) {
    if (n.type === 'heading') {
      const level = n.attributes.level as number;
      if (level === 2 || level === 3) {
        const text = plainText(n).trim();
        const base = prefix + (slugify(text) || 'section');
        let id = base;
        for (let i = 2; used.has(id); i++) id = `${base}-${i}`;
        used.add(id);
        n.attributes.id = id;
        headings.push({ id, text, level });
      }
    } else if (n.type === 'tag') {
      if (n.tag === 'Footnote') {
        n.attributes.number = footnotes.length + 1;
        footnotes.push({ number: n.attributes.number, text: String(n.attributes.note ?? '') });
      } else if (n.tag === 'Figure' || n.tag === 'Chart' || n.tag === 'Diagram') {
        if (numberFigures) n.attributes.number = ++figure;
        if (n.tag === 'Chart') n.attributes.key = `${prefix}c${++chartKey}`;
        if (n.tag === 'Diagram' && n.attributes.code) diagrams.push(String(n.attributes.code).trim());
      }
    }
  }

  return { content: Markdoc.transform(node, markdocConfig), headings, footnotes, words: wordCount(node), diagrams };
}

export interface Slide { content: RenderableTreeNode; notes: RenderableTreeNode | null; title: string; diagrams: string[] }

/** Splits a talk at each divider (---) into slides, pulling speaker notes out of each one. */
export function prepareSlides(input: Node | undefined): Slide[] {
  const node = input ?? new Ast.Node('document');
  const groups: Node[][] = [[]];
  for (const child of node.children) {
    if (child.type === 'hr') groups.push([]);
    else groups[groups.length - 1].push(child);
  }
  return groups
    .filter((g) => g.length > 0)
    .map((children, i) => {
      const notesNodes = children.filter((c) => c.type === 'tag' && c.tag === 'Notes');
      const body = children.filter((c) => !(c.type === 'tag' && c.tag === 'Notes'));
      const doc = new Ast.Node('document', {}, body);
      const { content, headings, diagrams } = prepare(doc, { prefix: `s${i + 1}-`, numberFigures: false });
      const firstHeading = body.find((c) => c.type === 'heading');
      const notes = notesNodes.length
        ? Markdoc.transform(new Ast.Node('document', {}, notesNodes.flatMap((n) => n.children)), markdocConfig)
        : null;
      return { content, notes, diagrams, title: headings[0]?.text ?? (firstHeading ? plainText(firstHeading).trim() : '') };
    });
}

export function shouldShowToc(toc: string | null | undefined, headings: Heading[]): boolean {
  if (toc === 'show') return headings.length > 0;
  if (toc === 'hide') return false;
  return headings.filter((h) => h.level === 2).length >= 4;
}
