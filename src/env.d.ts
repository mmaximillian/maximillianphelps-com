/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_POSTHOG_KEY?: string;
  readonly PUBLIC_POSTHOG_HOST?: string;
  readonly PUBLIC_KEYSTATIC_GITHUB_APP_SLUG?: string;
  readonly PUBLIC_CMS_GITHUB?: string;
}
