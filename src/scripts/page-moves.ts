/*
 * Moving between pages. The router swaps pages in place, and this animates the change:
 *   - the map and the menu are never touched, so they can't blink
 *   - the old words fade out while the new ones fade in
 *   - a title you open becomes its page's headline, and returns to the list when you close it
 *   - on phones the map's window slides and resizes from one page's shape to the next
 * Done by hand rather than with browser view transitions: those swap everything for
 * snapshots, and in Safari's engine the live map disappears while they run.
 */
const HEADLINE = '.essay-header h1, .talk-header h1';
const EASE = 'cubic-bezier(0.3, 0.75, 0.2, 1)';
const small = matchMedia('(max-width: 63.99rem)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

type Title = { rect: DOMRect; size: number };
interface Leaving {
  main: HTMLElement; mainRect: DOMRect;
  header: HTMLElement | null; headerRect: DOMRect | null;
  title: Title | null; headline: HTMLElement | null; map: DOMRect | null; from: string; to: string;
}

const titleIn = (path: string) => {
  const link = document.querySelector<HTMLElement>(`main :is(.post-list, .talk-list) a[href="${path}"]`);
  return link?.closest('h2') ?? link; // whichever of the two is a box that can move
};
const onScreen = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight;
const fontSize = (node: HTMLElement) => parseFloat(getComputedStyle(node).fontSize);

/** A copy that keeps its exact look and line breaks wherever it's put. */
function freeze(node: HTMLElement, rect: DOMRect) {
  const copy = node.cloneNode(true) as HTMLElement, css = getComputedStyle(node);
  copy.removeAttribute('id');
  for (const k of ['fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'color'] as const) copy.style[k] = css[k];
  Object.assign(copy.style, { position: 'fixed', top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`, margin: '0', maxWidth: 'none', zIndex: '2', pointerEvents: 'none' });
  copy.setAttribute('aria-hidden', 'true');
  return copy;
}

const leftAt = new Map<string, number>(); // how far down each list was when an article was opened
let leaving: Leaving | null = null;
let cleanUp = () => {};
let swiped = false;

export function initPageMoves() {
  // A swipe back is already animated by the phone: don't animate it twice.
  addEventListener('popstate', (e) => { swiped = Boolean((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition); });

  document.addEventListener('astro:before-swap', (e) => {
    cleanUp();
    const main = document.querySelector<HTMLElement>('main'), from = e.from.pathname, to = e.to.pathname;
    const opening = titleIn(to), title = opening ?? document.querySelector<HTMLElement>(HEADLINE);
    if (opening) leftAt.set(from, scrollY);
    const header = document.querySelector<HTMLElement>('.site-header');
    leaving = null;
    if (main && !swiped && !reduced.matches) {
      const rect = title?.getBoundingClientRect();
      // Nothing below the fold needs carrying over.
      const below = [...main.querySelectorAll<HTMLElement>('.container > *, .prose > *, .post-list > *')].filter((n) => n.getBoundingClientRect().top > innerHeight);
      leaving = {
        main, mainRect: main.getBoundingClientRect(), header, headerRect: header?.getBoundingClientRect() ?? null,
        title: title && rect && onScreen(rect) ? { rect, size: fontSize(title) } : null,
        headline: !opening && title && rect && onScreen(rect) ? freeze(title, rect) : null,
        map: document.querySelector('.landscape')?.getBoundingClientRect() ?? null, from, to,
      };
      below.forEach((n) => n.remove());
      main.querySelectorAll('iframe').forEach((n) => n.remove());
    }
    const traverse = e.navigationType === 'traverse';
    document.addEventListener('astro:after-swap', () => {
      // Closing an article by its link puts you back where you were, as the back button does.
      if (!traverse && titleIn(from) && leftAt.has(to)) scrollTo({ top: leftAt.get(to), behavior: 'instant' });
      // Runs before the new page is first painted, once the map knows which page it's on.
      if (leaving) { const was = leaving; requestAnimationFrame(() => play(was)); }
      swiped = false;
    }, { once: true });
  });
}

function play(was: Leaving) {
  const main = document.querySelector<HTMLElement>('main');
  if (!main) return;
  const running: Animation[] = [], ghosts: HTMLElement[] = [], restyled: HTMLElement[] = [];
  const animate = (node: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => { running.push(node.animate(frames, { fill: 'backwards', ...options })); };
  cleanUp = () => { running.forEach((a) => a.cancel()); ghosts.forEach((g) => g.remove()); restyled.forEach((n) => { n.style.position = n.style.zIndex = ''; }); cleanUp = () => {}; };

  const title = (was.title && (titleIn(was.from) ?? main.querySelector<HTMLElement>(HEADLINE))) || null;
  const titleRect = title?.getBoundingClientRect(), travels = Boolean(title && titleRect && onScreen(titleRect));

  // Old words out: the real old elements, held where they were.
  const hold = (node: HTMLElement, rect: DOMRect, parent: Element | null) => {
    if (!parent) return;
    node.removeAttribute('id');
    node.inert = true;
    node.setAttribute('aria-hidden', 'true');
    Object.assign(node.style, { position: 'fixed', top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`, margin: '0', pointerEvents: 'none' });
    parent.append(node);
    ghosts.push(node);
    animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: travels ? 130 : 170, easing: 'ease-out', fill: 'both' });
  };
  hold(was.main, was.mainRect, main.parentElement);

  // New words in: everything around the title, so the title itself can lead.
  const arriving: Element[] = [];
  if (travels) { for (let n: Element = title!; n !== main; n = n.parentElement!) arriving.push(...[...n.parentElement!.children].filter((c) => c !== n)); }
  else arriving.push(main);
  arriving.push(...document.querySelectorAll('.site-footer, .rail-extra, .landscape-out'));
  for (const node of arriving) animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: travels ? 130 : 60, easing: 'ease-out' });

  if (travels) {
    // It's always the headline that travels, so its text only ever scales down from full size and stays sharp.
    const { rect, size } = was.title!, now = fontSize(title!), to = titleRect!;
    if (was.headline) {
      // Closing: the old headline shrinks to the list, then hands over to the real link.
      was.main.querySelector<HTMLElement>(HEADLINE)!.style.visibility = 'hidden';
      main.parentElement!.append(was.headline);
      ghosts.push(was.headline);
      animate(was.headline, [
        { transformOrigin: '0 0', transform: 'none' },
        { transformOrigin: '0 0', transform: `translate(${to.left - rect.left}px, ${to.top - rect.top}px) scale(${now / size})` },
      ], { duration: 400, easing: EASE, fill: 'both' });
      animate(was.headline, [{ opacity: 1 }, { opacity: 0 }], { duration: 140, delay: 240, easing: 'ease-in-out', fill: 'both' });
      animate(title!, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 250, easing: 'ease-in-out' });
    } else {
      title!.style.position = 'relative'; title!.style.zIndex = '2'; restyled.push(title!);
      animate(title!, [
        { transformOrigin: '0 0', transform: `translate(${rect.left - to.left}px, ${rect.top - to.top}px) scale(${size / now})` },
        { transformOrigin: '0 0', transform: 'none' },
      ], { duration: 440, easing: EASE });
      animate(title!, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
    }
  }

  // The menu only fades if it's coming or going, when one of the pages is scrolled past it.
  const header = document.querySelector<HTMLElement>('.site-header');
  if (header && was.header && was.headerRect) {
    const before = onScreen(was.headerRect), after = onScreen(header.getBoundingClientRect());
    if (before && !after) hold(was.header, was.headerRect, header.parentElement);
    if (!before && after) animate(header, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 130, easing: 'ease-out' });
  }

  const map = document.querySelector<HTMLElement>('.landscape'), stage = map?.querySelector<HTMLElement>('.landscape-stage');
  if (small.matches && map && stage && was.map) {
    const now = map.getBoundingClientRect(), timing = { duration: 460, easing: EASE };
    if (now.top !== was.map.top) animate(map, [{ transform: `translateY(${was.map.top - now.top}px)` }, { transform: 'none' }], timing);
    if (now.height !== was.map.height) animate(stage, [{ height: `${was.map.height}px` }, { height: `${now.height}px` }], timing);
  }

  map?.dispatchEvent(new Event('landscape:moved'));

  const mine = cleanUp;
  Promise.allSettled(running.map((a) => a.finished)).then(() => { if (cleanUp === mine) mine(); });
}
