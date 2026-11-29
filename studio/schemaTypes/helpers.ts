import { defineField } from 'sanity';

/** Alt text that is required whenever an image is set. */
export const altField = defineField({
  name: 'alt',
  title: 'Alt text',
  type: 'string',
  description: 'Describe what the image shows for people who can’t see it. Required.',
  validation: (rule) =>
    rule.custom((alt, ctx) => {
      const parent = ctx.parent as { asset?: unknown } | undefined;
      if (parent?.asset && !alt?.trim()) return 'Alt text is required';
      return true;
    }),
});
