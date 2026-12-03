import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { imageSize as measure } from 'image-size';

const cache = new Map<string, { width: number; height: number } | null>();

/** Width and height of an image in /public, or null for remote or unreadable images. */
export function imageSize(src: string): { width: number; height: number } | null {
  if (!src.startsWith('/')) return null;
  if (cache.has(src)) return cache.get(src)!;
  let result: { width: number; height: number } | null = null;
  try {
    const { width, height } = measure(readFileSync(join(process.cwd(), 'public', decodeURI(src))));
    if (width && height) result = { width, height };
  } catch { /* leave unsized */ }
  cache.set(src, result);
  return result;
}
