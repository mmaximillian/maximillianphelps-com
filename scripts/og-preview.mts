// Dev helper: render a social card to .og-test/og-test.png to check the layout.
import { writeFileSync, mkdirSync } from 'node:fs';
import { renderOgImage } from '../src/lib/og.ts';
mkdirSync('.og-test', { recursive: true });
writeFileSync('.og-test/og-test.png', await renderOgImage({ title: process.argv[2] ?? 'A title for checking the card', summary: 'A summary line under it.', footer: 'maximillianphelps.com' }));
