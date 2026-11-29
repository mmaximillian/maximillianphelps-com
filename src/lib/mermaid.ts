import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

/*
 * Build-time Mermaid rendering. Diagrams are rendered to static SVG (one light,
 * one night variant) in a headless Chromium via mermaid-isomorphic, so readers get
 * diagrams with no JavaScript. If no browser is available at build time this returns
 * null and the page falls back to client-side rendering of the diagram source.
 */

type Rendered = { light: string; dark: string } | null;
const cache = new Map<string, Promise<Rendered>>();
let renderer: ((d: string[], o?: any) => Promise<PromiseSettledResult<{ svg: string }>[]>) | null = null;
let unavailable = false;

const FONT = "'Literata Variable', Literata, Georgia, serif";

function themeVars(dark: boolean) {
  return dark
    ? { background: '#151513', primaryColor: '#1d1c1a', primaryTextColor: '#e7e3da', primaryBorderColor: '#6f6b63',
        lineColor: '#a39e94', secondaryColor: '#24231f', tertiaryColor: '#1d1c1a', textColor: '#e7e3da',
        mainBkg: '#1d1c1a', nodeBorder: '#6f6b63', clusterBkg: '#1a1917', edgeLabelBackground: '#151513', fontFamily: FONT }
    : { background: '#f5f2eb', primaryColor: '#eeeae1', primaryTextColor: '#262624', primaryBorderColor: '#a9a499',
        lineColor: '#66635d', secondaryColor: '#e6e1d6', tertiaryColor: '#eeeae1', textColor: '#262624',
        mainBkg: '#eeeae1', nodeBorder: '#a9a499', clusterBkg: '#f0ece4', edgeLabelBackground: '#f5f2eb', fontFamily: FONT };
}

async function getRenderer() {
  if (renderer || unavailable) return renderer;
  try {
    // Indirect import keeps Playwright out of the Worker bundle (draft previews fall back to client rendering).
    const mod = 'mermaid-isomorphic';
    const { createMermaidRenderer } = await import(/* @vite-ignore */ mod);
    renderer = createMermaidRenderer() as any;
  } catch (e) {
    unavailable = true;
    console.warn('[mermaid] renderer unavailable, falling back to client-side rendering:', (e as Error).message);
  }
  return renderer;
}

function fontCssUrl() {
  try {
    const require = createRequire(import.meta.url);
    return pathToFileURL(require.resolve('@fontsource-variable/literata/opsz.css'));
  } catch {
    return undefined;
  }
}

export function renderMermaid(code: string): Promise<Rendered> {
  const hash = createHash('sha1').update(code).digest('hex').slice(0, 10);
  if (!cache.has(hash)) {
    cache.set(hash, (async () => {
      if (process.env.MERMAID_CLIENT_ONLY === '1') return null;
      const render = await getRenderer();
      if (!render) return null;
      try {
        const css = fontCssUrl();
        const [light, dark] = await Promise.all(
          [false, true].map((isDark) =>
            render([code], {
              prefix: `mm-${hash}-${isDark ? 'd' : 'l'}`,
              css,
              mermaidConfig: { theme: 'base', themeVariables: themeVars(isDark), fontFamily: FONT, securityLevel: 'strict' },
            }),
          ),
        );
        if (light[0].status !== 'fulfilled' || dark[0].status !== 'fulfilled') {
          const reason = light[0].status === 'rejected' ? light[0].reason : (dark[0] as PromiseRejectedResult).reason;
          console.warn('[mermaid] diagram failed to render:', reason?.message ?? reason);
          return null;
        }
        return { light: light[0].value.svg, dark: dark[0].value.svg };
      } catch (e) {
        unavailable = true;
        console.warn('[mermaid] build-time rendering failed, falling back to client-side:', (e as Error).message);
        return null;
      }
    })());
  }
  return cache.get(hash)!;
}
