// Dev helper: render a social card to seed/out/og-test.png to check the layout.
import { writeFileSync, mkdirSync } from 'node:fs';
import { renderOgImage } from '../src/lib/og.ts';
mkdirSync('seed/out', { recursive: true });
writeFileSync('seed/out/og-test.png', await renderOgImage({ title: process.argv[2] ?? 'A title for checking the card', summary: 'A summary line under it.', footer: 'maximillianphelps.com' }));
