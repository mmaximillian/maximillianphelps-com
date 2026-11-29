import { defineField, defineType } from 'sanity';
import { altField } from './helpers';

export const essay = defineType({
  name: 'essay',
  title: 'Essay',
  type: 'document',
  groups: [
    { name: 'content', title: 'Content', default: true },
    { name: 'publishing', title: 'Publishing' },
    { name: 'sharing', title: 'Sharing & SEO' },
  ],
  fields: [
    defineField({ name: 'title', type: 'string', group: 'content', validation: (r) => r.required().max(120) }),
    defineField({
      name: 'slug', type: 'slug', group: 'content',
      options: { source: 'title', maxLength: 80 },
      description: 'The URL: /essays/<slug>/. Avoid changing it after publishing.',
      validation: (r) => r.required(),
    }),
    defineField({
      name: 'summary', type: 'text', rows: 2, group: 'content',
      description: 'One line under the title, in the essay list, and on social cards.',
      validation: (r) => r.required().max(220),
    }),
    defineField({ name: 'body', type: 'blockContent', group: 'content' }),
    defineField({
      name: 'cover', title: 'Cover image (optional)', type: 'image', group: 'content',
      description: 'Off by default. Most essays should not need one.',
      options: { hotspot: true },
      fields: [altField, defineField({ name: 'caption', type: 'string' })],
    }),
    defineField({
      name: 'status', type: 'string', group: 'publishing', initialValue: 'draft',
      description: 'Only "Published" essays appear on the site, and only after you press Publish.',
      options: { list: [{ title: 'Draft', value: 'draft' }, { title: 'Published', value: 'published' }], layout: 'radio', direction: 'horizontal' },
      validation: (r) => r.required(),
    }),
    defineField({
      name: 'publishedAt', title: 'Published date', type: 'datetime', group: 'publishing',
      initialValue: () => new Date().toISOString(),
      description: 'Shown on the essay. A future date keeps it hidden until a rebuild after that time.',
      validation: (r) => r.required(),
    }),
    defineField({ name: 'updatedAt', title: 'Updated date (optional)', type: 'datetime', group: 'publishing' }),
    defineField({ name: 'tags', type: 'array', group: 'publishing', of: [{ type: 'string' }], options: { layout: 'tags' } }),
    defineField({
      name: 'toc', title: 'Table of contents', type: 'string', group: 'publishing', initialValue: 'auto',
      options: {
        list: [
          { title: 'Automatic (4+ headings)', value: 'auto' },
          { title: 'Always show', value: 'show' },
          { title: 'Hide', value: 'hide' },
        ],
        layout: 'radio',
      },
    }),
    defineField({
      name: 'canonicalUrl', title: 'Canonical URL (optional)', type: 'url', group: 'sharing',
      description: 'Only if this essay was first published somewhere else.',
    }),
    defineField({
      name: 'socialImage', title: 'Social image (optional)', type: 'image', group: 'sharing',
      description: 'Leave empty to use the generated card (title and summary). 1200×630.',
      fields: [altField],
    }),
  ],
  orderings: [{ title: 'Published, newest', name: 'publishedDesc', by: [{ field: 'publishedAt', direction: 'desc' }] }],
  preview: {
    select: { title: 'title', status: 'status', date: 'publishedAt', media: 'cover' },
    prepare: ({ title, status, date, media }) => ({
      title,
      media,
      subtitle: `${status === 'published' ? 'Published' : 'Draft'}${date ? ' · ' + new Date(date).toLocaleDateString('en-GB') : ''}`,
    }),
  },
});
