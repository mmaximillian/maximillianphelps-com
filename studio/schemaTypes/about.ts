import { defineField, defineType } from 'sanity';

export const about = defineType({
  name: 'about',
  title: 'About page',
  type: 'document',
  fields: [
    defineField({ name: 'title', type: 'string', initialValue: 'About', validation: (r) => r.required() }),
    defineField({ name: 'description', type: 'string', description: 'For search results and link previews.' }),
    defineField({ name: 'body', type: 'blockContent' }),
  ],
});
