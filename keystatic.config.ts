import { config, collection, fields, singleton } from '@keystatic/core';
import { block, inline, wrapper } from '@keystatic/core/content-components';
import { sceneNames } from './src/scenes/registry';

/*
 * The CMS. Every entry is a file in this repo (src/content/…), so there is no
 * database or hosted service. Locally (`pnpm dev`) Keystatic edits the files on
 * disk; on the live site (cms.maximillianphelps.com) it signs in with GitHub and
 * saves each change as a commit, which triggers a Cloudflare rebuild.
 */

const IMAGES = { directory: 'public/images/content', publicPath: '/images/content/' } as const;

const wide = fields.checkbox({ label: 'Wide', description: 'Break out wider than the text column on large screens.' });

/** Blocks available in essays and slides. Names match the renderers in src/lib/markdoc.ts. */
const blocks = {
  Figure: block({
    label: 'Figure',
    description: 'A numbered image with a caption.',
    schema: {
      src: fields.image({ label: 'Image', ...IMAGES, validation: { isRequired: true } }),
      alt: fields.text({ label: 'Alt text', description: 'What the image shows, for screen readers.', validation: { length: { min: 1 } } }),
      caption: fields.text({ label: 'Caption', multiline: true }),
      credit: fields.text({ label: 'Credit' }),
      wide,
    },
  }),
  Chart: block({
    label: 'Chart',
    description: 'Line or bar chart drawn from CSV. First column is the label; each other column is a series.',
    schema: {
      kind: fields.select({ label: 'Kind', options: [{ label: 'Line', value: 'line' }, { label: 'Bar', value: 'bar' }], defaultValue: 'line' }),
      title: fields.text({ label: 'Title' }),
      data: fields.text({ label: 'Data (CSV)', multiline: true, validation: { length: { min: 1 } } }),
      yLabel: fields.text({ label: 'Y-axis label' }),
      unit: fields.text({ label: 'Unit', description: 'e.g. %, $, ms' }),
      source: fields.text({ label: 'Source' }),
      caption: fields.text({ label: 'Caption', multiline: true }),
      wide,
    },
  }),
  Diagram: block({
    label: 'Diagram (Mermaid)',
    description: 'Flowcharts, sequence diagrams and more, written in Mermaid syntax.',
    schema: {
      code: fields.text({ label: 'Mermaid code', multiline: true, validation: { length: { min: 1 } } }),
      alt: fields.text({ label: 'Description', description: 'One sentence describing the diagram, for screen readers.' }),
      caption: fields.text({ label: 'Caption', multiline: true }),
      wide,
    },
  }),
  PullQuote: block({
    label: 'Pull quote',
    schema: {
      text: fields.text({ label: 'Quote', multiline: true, validation: { length: { min: 1 } } }),
      attribution: fields.text({ label: 'Attribution' }),
    },
  }),
  Scene: block({
    label: '3D scene',
    description: 'An interactive three.js scene from src/scenes. Loads only when it scrolls into view.',
    schema: {
      name: fields.select({ label: 'Scene', options: sceneNames.map((n) => ({ label: n, value: n })), defaultValue: sceneNames[0] }),
      caption: fields.text({ label: 'Caption' }),
      alt: fields.text({ label: 'Description', description: 'What the scene shows, for screen readers.' }),
    },
  }),
  Presentation: block({
    label: 'Presentation (reveal.js)',
    description: 'An interactive slide deck readers can click through. Write slides in Markdown here, or link a reveal.js deck hosted elsewhere.',
    schema: {
      title: fields.text({ label: 'Title', description: 'Names the deck for screen readers.' }),
      slides: fields.text({
        label: 'Slides (Markdown)',
        description: 'Separate slides with a line containing only ---. Use -- for a slide below the current one. Lines after "Note:" are speaker notes. Leave empty if you use a link instead.',
        multiline: true,
      }),
      src: fields.url({ label: 'Or: link to a hosted reveal.js deck', description: 'Shown in a frame instead of the Markdown slides.' }),
      caption: fields.text({ label: 'Caption', multiline: true }),
    },
  }),
  Footnote: inline({
    label: 'Footnote',
    description: 'Numbered automatically and listed under Notes at the end.',
    schema: { note: fields.text({ label: 'Note', multiline: true, validation: { length: { min: 1 } } }) },
  }),
};

const bodyOptions = {
  image: IMAGES,
  heading: [2, 3, 4] as const,
  table: true,
  divider: true,
};

export default config({
  // Local files in `pnpm dev`; GitHub everywhere else. PUBLIC_CMS_GITHUB=1 forces GitHub mode in dev,
  // which is only needed once, to create the CMS's GitHub App (see README).
  storage: import.meta.env.DEV && import.meta.env.PUBLIC_CMS_GITHUB !== '1'
    ? { kind: 'local' }
    : { kind: 'github', repo: { owner: 'mmaximillian', name: 'maximillianphelps-com' } },
  ui: {
    brand: { name: 'maximillianphelps.com' },
    navigation: { Writing: ['essays', 'talks'], Pages: ['about', 'connect', 'settings'] },
  },
  collections: {
    essays: collection({
      label: 'Essays',
      slugField: 'title',
      path: 'src/content/essays/*',
      format: { contentField: 'body' },
      entryLayout: 'content',
      columns: ['title', 'publishedAt', 'draft'],
      schema: {
        title: fields.slug({ name: { label: 'Title' }, slug: { label: 'URL slug' } }),
        summary: fields.text({ label: 'Summary', description: 'One or two sentences. Used on the home page, in RSS and in share cards.', multiline: true, validation: { length: { min: 1 } } }),
        publishedAt: fields.date({ label: 'Published', defaultValue: { kind: 'today' }, validation: { isRequired: true } }),
        updatedAt: fields.date({ label: 'Updated' }),
        draft: fields.checkbox({ label: 'Draft', description: 'Drafts never appear on the live site.', defaultValue: true }),
        tags: fields.array(fields.text({ label: 'Tag' }), { label: 'Tags', itemLabel: (p) => p.value }),
        toc: fields.select({
          label: 'Table of contents',
          options: [{ label: 'Automatic (4+ sections)', value: 'auto' }, { label: 'Show', value: 'show' }, { label: 'Hide', value: 'hide' }],
          defaultValue: 'auto',
        }),
        canonicalUrl: fields.url({ label: 'Canonical URL', description: 'Only if this was first published elsewhere.' }),
        body: fields.markdoc({ label: 'Body', extension: 'mdoc', options: bodyOptions, components: blocks }),
      },
    }),
    talks: collection({
      label: 'Talks',
      slugField: 'title',
      path: 'src/content/talks/*',
      format: { contentField: 'slides' },
      entryLayout: 'content',
      columns: ['title', 'date', 'event'],
      schema: {
        title: fields.slug({ name: { label: 'Title' }, slug: { label: 'URL slug' } }),
        subtitle: fields.text({ label: 'Subtitle' }),
        event: fields.text({ label: 'Event' }),
        eventUrl: fields.url({ label: 'Event link' }),
        date: fields.date({ label: 'Date', defaultValue: { kind: 'today' }, validation: { isRequired: true } }),
        location: fields.text({ label: 'Location' }),
        abstract: fields.text({ label: 'Abstract', multiline: true }),
        videoUrl: fields.url({ label: 'Recording (YouTube or Vimeo link)' }),
        draft: fields.checkbox({ label: 'Draft', description: 'Drafts never appear on the live site.', defaultValue: true }),
        slides: fields.markdoc({
          label: 'Slides',
          description: 'Insert a divider (---) to start a new slide. Speaker notes only show in presenter view.',
          extension: 'mdoc',
          options: bodyOptions,
          components: {
            ...blocks,
            Notes: wrapper({ label: 'Speaker notes', description: 'Visible only in presenter view.', schema: {} }),
          },
        }),
      },
    }),
  },
  singletons: {
    settings: singleton({
      label: 'Site settings',
      path: 'src/content/settings',
      schema: {
        title: fields.text({ label: 'Site title', validation: { length: { min: 1 } } }),
        tagline: fields.text({ label: 'Tagline', description: 'One line under your name, e.g. what you are building now.' }),
        headline: fields.text({ label: 'Headline', description: 'Opens the home page. Each line stands on its own.', multiline: true }),
        description: fields.text({ label: 'Description', description: 'For search results and share cards.', multiline: true }),
        authorName: fields.text({ label: 'Your name', validation: { length: { min: 1 } } }),
        email: fields.text({ label: 'Public email' }),
        xUrl: fields.url({ label: 'X profile' }),
        linkedinUrl: fields.url({ label: 'LinkedIn profile' }),
        githubUrl: fields.url({ label: 'GitHub profile' }),
      },
    }),
    about: singleton({
      label: 'About',
      path: 'src/content/about',
      format: { contentField: 'body' },
      entryLayout: 'content',
      schema: {
        title: fields.text({ label: 'Title', defaultValue: 'About' }),
        description: fields.text({ label: 'Description', multiline: true }),
        body: fields.markdoc({ label: 'Body', extension: 'mdoc', options: bodyOptions, components: blocks }),
      },
    }),
    connect: singleton({
      label: 'Connect',
      path: 'src/content/connect',
      format: { contentField: 'intro' },
      entryLayout: 'content',
      schema: {
        title: fields.text({ label: 'Title', defaultValue: 'Connect' }),
        headshot: fields.image({ label: 'Headshot', ...IMAGES }),
        headshotAlt: fields.text({ label: 'Headshot alt text' }),
        location: fields.text({ label: 'Based in' }),
        links: fields.array(
          fields.object({ label: fields.text({ label: 'Label' }), url: fields.url({ label: 'URL' }) }),
          { label: 'Extra links', description: 'Email, X, LinkedIn and GitHub come from Site settings.', itemLabel: (p) => p.fields.label.value },
        ),
        cards: fields.array(
          fields.object({
            title: fields.text({ label: 'Title' }),
            body: fields.text({ label: 'Text', multiline: true }),
            url: fields.url({ label: 'Link (optional)' }),
          }),
          { label: 'What I do (cards)', itemLabel: (p) => p.fields.title.value },
        ),
        topics: fields.array(
          fields.object({ title: fields.text({ label: 'Topic' }), talk: fields.relationship({ label: 'Related talk', collection: 'talks' }) }),
          { label: 'Speaking topics', itemLabel: (p) => p.fields.title.value },
        ),
        bio: fields.text({ label: 'Short bio (for event organisers to copy)', multiline: true }),
        intro: fields.markdoc({ label: 'Intro', extension: 'mdoc', options: { image: false, table: false, divider: false, heading: [2, 3] } }),
      },
    }),
  },
});
