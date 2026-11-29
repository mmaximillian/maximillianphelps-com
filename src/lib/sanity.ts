import { createClient, type SanityClient } from '@sanity/client';

export const projectId = import.meta.env.PUBLIC_SANITY_PROJECT_ID as string | undefined;
export const dataset = (import.meta.env.PUBLIC_SANITY_DATASET as string | undefined) || 'production';
export const apiVersion = '2026-11-01';

/** True when a Sanity project is configured. Without one the site renders local fixtures. */
export const sanityEnabled = Boolean(projectId);

let publicClient: SanityClient | null = null;

/** Published content only, via the CDN. Used at build time. */
export function getClient(): SanityClient {
  if (!projectId) throw new Error('PUBLIC_SANITY_PROJECT_ID is not set');
  publicClient ??= createClient({ projectId, dataset, apiVersion, useCdn: false, perspective: 'published' });
  return publicClient;
}

/** Drafts included. Server side only (draft preview routes), needs a viewer token. */
export function getPreviewClient(token: string): SanityClient {
  if (!projectId) throw new Error('PUBLIC_SANITY_PROJECT_ID is not set');
  return createClient({ projectId, dataset, apiVersion, useCdn: false, token, perspective: 'drafts' });
}
