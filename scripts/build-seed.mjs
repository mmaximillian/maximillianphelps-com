// Turns the local placeholder fixtures into a Sanity import file (seed/out/placeholder.ndjson).
// Usage: pnpm seed [--published]   then: cd studio && pnpm seed
// By default the sample essay is imported as a draft-status essay so it never shows on the live site.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const published = process.argv.includes('--published');

function convertImages(value) {
  if (Array.isArray(value)) return value.map(convertImages);
  if (value && typeof value === 'object') {
    if (value.asset?.url?.startsWith('/')) {
      const { asset, ...rest } = value;
      return { ...rest, _type: 'image', _sanityAsset: `image@${pathToFileURL(resolve(root, 'public' + asset.url)).href}` };
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, convertImages(v)]));
  }
  return value;
}

const strip = ({ isPlaceholder, ...doc }) => doc;
const essay = read('src/fixtures/placeholder-essay.json');
const about = read('src/fixtures/about.json');
const settings = read('src/fixtures/settings.json');

const docs = [
  {
    ...convertImages(strip(essay)),
    _id: 'placeholder-essay',
    _type: 'essay',
    slug: { _type: 'slug', current: essay.slug },
    status: published ? 'published' : 'draft',
  },
  { ...convertImages(strip(about)), _id: 'about', _type: 'about' },
  { ...strip(settings), _id: 'siteSettings', _type: 'siteSettings', xUrl: null, linkedinUrl: null },
].map((d) => Object.fromEntries(Object.entries(d).filter(([, v]) => v !== null)));

mkdirSync(resolve(root, 'seed/out'), { recursive: true });
writeFileSync(resolve(root, 'seed/out/placeholder.ndjson'), docs.map((d) => JSON.stringify(d)).join('\n') + '\n');
console.log(`Wrote seed/out/placeholder.ndjson (${docs.length} documents, essay status: ${published ? 'published' : 'draft'})`);
