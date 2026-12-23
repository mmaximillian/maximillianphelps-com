/*
 * Privacy-friendly PostHog:
 *  - no cookies or localStorage (persistence: 'memory'), so no consent banner is needed
 *  - no session recording, no autocapture, no surveys, no feature-flag calls
 *  - respects Do Not Track and Global Privacy Control
 *  - pageviews + referrers (built in), page leave with max scroll depth (built in),
 *    and explicit 25/50/75/100% read-depth events on essays
 * Loaded after the page is idle so it never competes with reading.
 */
const KEY = import.meta.env.PUBLIC_POSTHOG_KEY as string | undefined;
const HOST = (import.meta.env.PUBLIC_POSTHOG_HOST as string | undefined) || 'https://us.i.posthog.com';

function optedOut(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const w = window as Window & { doNotTrack?: string };
  return n.globalPrivacyControl === true || n.doNotTrack === '1' || w.doNotTrack === '1' || n.msDoNotTrack === '1';
}

export function initAnalytics() {
  if (!KEY || optedOut()) return;
  const start = async () => {
    const { default: posthog } = await import('posthog-js');
    posthog.init(KEY, {
      api_host: HOST,
      persistence: 'memory',
      disable_persistence: true,
      autocapture: false,
      capture_pageview: 'history_change', // the main pages change without a reload
      capture_pageleave: true,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,
      respect_dnt: true,
      person_profiles: 'never',
      ip: false,
    } as any);
    trackReadDepth(posthog);
    document.addEventListener('astro:after-swap', () => trackReadDepth(posthog));
  };
  if ('requestIdleCallback' in window) requestIdleCallback(() => void start(), { timeout: 4000 });
  else setTimeout(() => void start(), 1500);
}

function trackReadDepth(posthog: { capture: (e: string, p?: Record<string, unknown>) => void }) {
  const article = document.querySelector<HTMLElement>('[data-essay]');
  if (!article) return;
  const slug = article.dataset.essay;
  const marks = [25, 50, 75, 100];
  const seen = new Set<number>();
  const onScroll = () => {
    const rect = article.getBoundingClientRect();
    const read = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / rect.height));
    for (const m of marks) {
      if (read * 100 >= m && !seen.has(m)) {
        seen.add(m);
        posthog.capture('essay_read_depth', { essay: slug, depth: m });
      }
    }
    if (seen.size === marks.length) window.removeEventListener('scroll', onScroll);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('astro:before-swap', () => window.removeEventListener('scroll', onScroll), { once: true });
  onScroll();
}
