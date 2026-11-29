import type { SanityImage } from './types';

const WIDTHS = [480, 720, 960, 1280, 1600, 2000];

function isSanityCdn(url: string) {
  return url.startsWith('https://cdn.sanity.io/');
}

/** URL, srcset and intrinsic size for an image from Sanity or the local fixtures. */
export function imageAttrs(image: SanityImage, maxWidth = 1600) {
  const url = image.asset?.url ?? '';
  const dims = image.asset?.metadata?.dimensions;
  const width = dims?.width ?? 1600;
  const height = dims?.height ?? 900;

  if (!isSanityCdn(url)) return { src: url, srcset: undefined, width, height };

  const widths = WIDTHS.filter((w) => w <= Math.min(width, maxWidth * 2));
  const src = `${url}?w=${Math.min(width, maxWidth)}&auto=format&fit=max&q=80`;
  const srcset = widths.map((w) => `${url}?w=${w}&auto=format&fit=max&q=80 ${w}w`).join(', ');
  return { src, srcset: srcset || undefined, width, height };
}
