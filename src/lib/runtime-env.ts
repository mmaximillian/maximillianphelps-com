// Server-only secrets for on-demand routes. On Cloudflare they come from the Worker's
// environment (wrangler secret put / .dev.vars locally).
import { env } from 'cloudflare:workers';

export function getReadToken(): string | undefined {
  return (env as Record<string, string | undefined>).SANITY_API_READ_TOKEN;
}
