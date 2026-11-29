import { defineArrayMember, defineField, defineType } from 'sanity';
import { altField } from './helpers';

export const imageBlock = defineArrayMember({
  name: 'image',
  title: 'Image',
  type: 'image',
  options: { hotspot: true },
  fields: [
    altField,
    defineField({ name: 'caption', type: 'string' }),
    defineField({ name: 'wide', title: 'Wider than the text column', type: 'boolean', initialValue: false }),
  ],
});

export const figure = defineType({
  name: 'figure',
  title: 'Figure (numbered)',
  type: 'object',
  fields: [
    defineField({ name: 'image', type: 'image', options: { hotspot: true }, fields: [altField], validation: (r) => r.required() }),
    defineField({ name: 'caption', type: 'text', rows: 2, validation: (r) => r.required() }),
    defineField({ name: 'credit', type: 'string' }),
    defineField({
      name: 'layout', type: 'string', initialValue: 'normal',
      options: { list: [{ title: 'Text width', value: 'normal' }, { title: 'Wide', value: 'wide' }], layout: 'radio', direction: 'horizontal' },
    }),
  ],
  preview: { select: { title: 'caption', media: 'image' }, prepare: ({ title, media }) => ({ title: title || 'Figure', subtitle: 'Figure', media }) },
});

export const chart = defineType({
  name: 'chart',
  title: 'Chart',
  type: 'object',
  fields: [
    defineField({
      name: 'kind', type: 'string', initialValue: 'line', validation: (r) => r.required(),
      options: { list: [{ title: 'Line', value: 'line' }, { title: 'Bar', value: 'bar' }], layout: 'radio', direction: 'horizontal' },
    }),
    defineField({ name: 'title', type: 'string', validation: (r) => r.required() }),
    defineField({
      name: 'data',
      type: 'text',
      rows: 8,
      description: 'Comma-separated. First row: label column name, then one name per series. Then one row per point, e.g. "Jan,12,8".',
      validation: (r) =>
        r.required().custom((csv?: string) => {
          if (!csv) return true;
          const rows = csv.trim().split(/\r?\n/).map((l) => l.split(','));
          if (rows.length < 2) return 'Add a header row and at least one data row';
          const cols = rows[0].length;
          if (cols < 2) return 'Header needs a label column and at least one series';
          for (const [i, row] of rows.slice(1).entries()) {
            if (row.length !== cols) return `Row ${i + 2} has ${row.length} values, expected ${cols}`;
            for (const v of row.slice(1)) {
              if (v.trim() && !Number.isFinite(parseFloat(v.replace(/[^0-9.\-eE]/g, '')))) return `Row ${i + 2}: "${v}" is not a number`;
            }
          }
          return true;
        }),
    }),
    defineField({ name: 'yLabel', title: 'Y-axis label', type: 'string' }),
    defineField({ name: 'unit', type: 'string', description: 'Optional: %, $, £, € or a word like "hours"' }),
    defineField({ name: 'caption', type: 'text', rows: 2 }),
    defineField({ name: 'source', type: 'string' }),
    defineField({ name: 'wide', title: 'Wider than the text column', type: 'boolean', initialValue: false }),
  ],
  preview: { select: { title: 'title', kind: 'kind' }, prepare: ({ title, kind }) => ({ title: title || 'Chart', subtitle: `${kind ?? 'line'} chart` }) },
});

export const mermaid = defineType({
  name: 'mermaid',
  title: 'Diagram (Mermaid)',
  type: 'object',
  fields: [
    defineField({
      name: 'code', title: 'Mermaid code', type: 'text', rows: 10,
      description: 'Mermaid syntax, e.g. "flowchart LR\\n  A --> B". Try it at mermaid.live first.',
      validation: (r) => r.required(),
    }),
    defineField({ name: 'alt', title: 'Text description', type: 'string', description: 'What the diagram shows, in one sentence. Required.', validation: (r) => r.required() }),
    defineField({ name: 'caption', type: 'text', rows: 2 }),
    defineField({ name: 'wide', title: 'Wider than the text column', type: 'boolean', initialValue: false }),
  ],
  preview: { select: { title: 'caption', alt: 'alt' }, prepare: ({ title, alt }) => ({ title: title || alt || 'Diagram', subtitle: 'Mermaid diagram' }) },
});

export const pullQuote = defineType({
  name: 'pullQuote',
  title: 'Pull quote',
  type: 'object',
  fields: [
    defineField({ name: 'text', type: 'text', rows: 3, validation: (r) => r.required().max(280) }),
    defineField({ name: 'attribution', type: 'string' }),
  ],
  preview: { select: { title: 'text' }, prepare: ({ title }) => ({ title, subtitle: 'Pull quote' }) },
});

const linkAnnotation = defineArrayMember({
  name: 'link',
  title: 'Link',
  type: 'object',
  fields: [
    defineField({
      name: 'href', title: 'URL', type: 'url',
      validation: (r) => r.required().uri({ allowRelative: true, scheme: ['http', 'https', 'mailto'] }),
    }),
  ],
});

/** Short rich text used inside footnotes: paragraphs with links and emphasis only. */
export const footnoteText = defineType({
  name: 'footnoteText',
  title: 'Footnote text',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: [{ title: 'Normal', value: 'normal' }],
      lists: [],
      marks: { decorators: [{ title: 'Italic', value: 'em' }, { title: 'Bold', value: 'strong' }], annotations: [linkAnnotation] },
    }),
  ],
});

export const blockContent = defineType({
  name: 'blockContent',
  title: 'Body',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: [
        { title: 'Normal', value: 'normal' },
        { title: 'Heading', value: 'h2' },
        { title: 'Subheading', value: 'h3' },
        { title: 'Minor heading', value: 'h4' },
        { title: 'Quote', value: 'blockquote' },
      ],
      lists: [{ title: 'Bullets', value: 'bullet' }, { title: 'Numbered', value: 'number' }],
      marks: {
        decorators: [
          { title: 'Bold', value: 'strong' },
          { title: 'Italic', value: 'em' },
          { title: 'Code', value: 'code' },
        ],
        annotations: [
          linkAnnotation,
          defineArrayMember({
            name: 'footnote',
            title: 'Footnote',
            type: 'object',
            icon: () => '¹',
            fields: [defineField({ name: 'text', type: 'footnoteText', validation: (r) => r.required() })],
          }),
        ],
      },
    }),
    imageBlock,
    defineArrayMember({ type: 'figure' }),
    defineArrayMember({ type: 'chart' }),
    defineArrayMember({ type: 'mermaid' }),
    defineArrayMember({ type: 'pullQuote' }),
  ],
});
