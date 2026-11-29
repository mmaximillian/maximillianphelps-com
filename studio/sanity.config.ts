import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { presentationTool, defineLocations } from 'sanity/presentation';
import { visionTool } from '@sanity/vision';
import { schemaTypes, singletonTypes } from './schemaTypes';

const projectId = process.env.SANITY_STUDIO_PROJECT_ID!;
const dataset = process.env.SANITY_STUDIO_DATASET || 'production';
const previewUrl = process.env.SANITY_STUDIO_PREVIEW_URL || 'http://localhost:4321';

export default defineConfig({
  name: 'default',
  title: 'Maximillian Phelps',
  projectId,
  dataset,
  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title('Content')
          .items([
            S.documentTypeListItem('essay').title('Essays'),
            S.divider(),
            S.listItem().title('About page').id('about').child(S.document().schemaType('about').documentId('about')),
            S.listItem().title('Site settings').id('siteSettings').child(S.document().schemaType('siteSettings').documentId('siteSettings')),
          ]),
    }),
    presentationTool({
      previewUrl: {
        initial: `${previewUrl}/preview/`,
        previewMode: { enable: `${previewUrl}/api/preview/enable`, disable: `${previewUrl}/api/preview/disable` },
      },
      resolve: {
        locations: {
          essay: defineLocations({
            select: { title: 'title', slug: 'slug.current' },
            resolve: (doc) => ({
              locations: doc?.slug ? [{ title: doc.title || 'Untitled', href: `/preview/essays/${doc.slug}/` }] : [],
            }),
          }),
        },
      },
    }),
    visionTool({ defaultApiVersion: '2026-11-01' }),
  ],
  schema: {
    types: schemaTypes,
    // Singletons can't be created from the "new document" menu.
    templates: (templates) => templates.filter(({ schemaType }) => !singletonTypes.has(schemaType)),
  },
  document: {
    // Singletons can't be duplicated or deleted.
    actions: (input, { schemaType }) =>
      singletonTypes.has(schemaType) ? input.filter(({ action }) => action && ['publish', 'discardChanges', 'restore'].includes(action)) : input,
  },
});
