import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

/* Social cards (1200×630) drawn at build time in the site's own style. */

const require = createRequire(import.meta.url);
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 600; style: 'normal' }[]> | null = null;

function loadFonts() {
  fonts ??= Promise.all(
    ([400, 600] as const).map(async (weight) => ({
      name: 'Literata',
      weight,
      style: 'normal' as const,
      data: await readFile(require.resolve(`@fontsource/literata/files/literata-latin-${weight}-normal.woff`)),
    })),
  );
  return fonts;
}

const h = (type: string, style: Record<string, unknown>, children?: unknown) => ({ type, props: { style, children } });

export async function renderOgImage({ title, summary, footer }: { title: string; summary?: string; footer: string }) {
  const titleSize = title.length > 70 ? 56 : title.length > 40 ? 66 : 76;
  const tree = h('div', {
    width: 1200, height: 630, display: 'flex', position: 'relative',
    background: '#f5f2eb', color: '#262624', fontFamily: 'Literata',
  }, [
    h('div', { display: 'flex', flexDirection: 'column', position: 'absolute', left: 80, top: 72, width: 1040 }, [
      h('div', { display: 'flex', width: 1040, fontSize: titleSize, fontWeight: 600, lineHeight: 1.12, letterSpacing: '-0.015em' }, title),
      summary ? h('div', { display: 'flex', width: 960, marginTop: 28, fontSize: 32, lineHeight: 1.4, color: '#66635d' }, summary) : null,
    ].filter(Boolean)),
    h('div', { display: 'flex', position: 'absolute', left: 80, bottom: 64, width: 1040, justifyContent: 'space-between', alignItems: 'center', borderTop: '2px solid #dcd7cc', paddingTop: 28, fontSize: 26, color: '#66635d' }, [
      h('div', { display: 'flex', fontWeight: 600, color: '#262624' }, 'Maximillian Phelps'),
      h('div', { display: 'flex' }, footer),
    ]),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts: await loadFonts() });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
