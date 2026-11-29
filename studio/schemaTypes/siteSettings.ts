import { defineArrayMember, defineField, defineType } from 'sanity';
import { altField } from './helpers';

export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Site settings',
  type: 'document',
  fields: [
    defineField({ name: 'title', title: 'Site title', type: 'string', initialValue: 'Maximillian Phelps', validation: (r) => r.required() }),
    defineField({ name: 'authorName', type: 'string', initialValue: 'Maximillian Phelps', validation: (r) => r.required() }),
    defineField({ name: 'description', type: 'text', rows: 2, description: 'Default description for search and link previews.', validation: (r) => r.required().max(200) }),
    defineField({
      name: 'intro', title: 'Home page intro', type: 'array',
      description: 'A short intro above the essay list. One or two sentences.',
      of: [defineArrayMember({
        type: 'block', styles: [{ title: 'Normal', value: 'normal' }], lists: [],
        marks: {
          decorators: [{ title: 'Italic', value: 'em' }, { title: 'Bold', value: 'strong' }],
          annotations: [{ name: 'link', type: 'object', title: 'Link', fields: [{ name: 'href', type: 'url', title: 'URL', validation: (r) => r.uri({ allowRelative: true }) }] }],
        },
      })],
    }),
    defineField({ name: 'xUrl', title: 'X profile URL', type: 'url' }),
    defineField({ name: 'linkedinUrl', title: 'LinkedIn profile URL', type: 'url' }),
    defineField({ name: 'defaultSocialImage', title: 'Default social image (optional)', type: 'image', fields: [altField] }),
  ],
  preview: { prepare: () => ({ title: 'Site settings' }) },
});
