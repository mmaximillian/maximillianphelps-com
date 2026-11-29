import { defineCliConfig } from 'sanity/cli';

export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_STUDIO_PROJECT_ID,
    dataset: process.env.SANITY_STUDIO_DATASET || 'production',
  },
  // Hosted at https://<studioHost>.sanity.studio after `pnpm deploy`. Pick a free name on first deploy.
  studioHost: process.env.SANITY_STUDIO_HOST,
  deployment: { autoUpdates: true },
});
