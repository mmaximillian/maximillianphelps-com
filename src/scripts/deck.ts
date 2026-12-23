/*
 * Talk decks. Without JavaScript the slides simply stack down the page.
 * With it:
 *   Present (button, or Enter)  one slide at a time, scaled to the window
 *   → ↓ Space PageDown / ← ↑ PageUp   next / previous;  Home / End
 *   F   fullscreen          P   presenter view in a new window (notes, next slide, timer)
 *   Esc leave presenting    #3 in the address bar opens slide 3
 * The audience window and the presenter window stay in step over a BroadcastChannel.
 */
export function initDeck() {
  const article = document.querySelector<HTMLElement>('[data-deck]');
  if (!article || article.dataset.ready) return;
  article.dataset.ready = 'true';
  // Everything listening on the window lets go when the reader moves to another page.
  const leaving = new AbortController(), { signal } = leaving;
  const slides = [...article.querySelectorAll<HTMLElement>('.slide')];
  const total = slides.length;
  if (!total) return;

  const params = new URLSearchParams(location.search);
  const isPresenter = params.has('presenter');
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(`deck:${article.dataset.deck}`) : null;
  let index = Math.min(Math.max(Number(location.hash.slice(1)) || 1, 1), total);
  let presenting = false;

  document.addEventListener('astro:before-swap', () => { leaving.abort(); channel?.close(); }, { once: true });

  const presentBtn = article.querySelector<HTMLButtonElement>('[data-present]');
  const help = article.querySelector<HTMLElement>('.deck-help');
  if (presentBtn) presentBtn.hidden = false;
  if (help) help.hidden = false;

  function show(i: number, broadcast = true) {
    index = Math.min(Math.max(i, 1), total);
    slides.forEach((s, n) => {
      s.classList.toggle('is-current', n + 1 === index);
      s.classList.toggle('is-next', n + 1 === index + 1);
    });
    if (presenting || isPresenter) {
      history.replaceState(null, '', `${location.pathname}${location.search}#${index}`);
      slides[index - 1].focus({ preventScroll: true });
    }
    if (isPresenter) renderPresenter();
    if (broadcast) channel?.postMessage({ index });
  }

  function enter() {
    presenting = true;
    document.documentElement.classList.add('deck-presenting');
    slides.forEach((s) => s.setAttribute('tabindex', '-1'));
    show(index);
  }

  function exit() {
    presenting = false;
    document.documentElement.classList.remove('deck-presenting');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    slides[index - 1].scrollIntoView({ block: 'center' });
    presentBtn?.focus({ preventScroll: true });
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  function openPresenter() {
    const u = new URL(location.href);
    u.searchParams.set('presenter', '');
    u.hash = String(index);
    window.open(u.href, `presenter:${article!.dataset.deck}`, 'popup,width=1200,height=760');
  }

  // Presenter window: current slide, next slide, notes, counter and a timer.
  let panel: HTMLElement | null = null;
  let started = 0;
  function renderPresenter() {
    if (!panel) {
      panel = document.createElement('aside');
      panel.className = 'presenter-panel';
      panel.innerHTML = `
        <div class="presenter-bar">
          <span class="presenter-count" aria-live="polite"></span>
          <button type="button" class="presenter-timer" title="Click to restart">0:00</button>
          <span><button type="button" data-prev>← Prev</button> <button type="button" data-next>Next →</button></span>
        </div>
        <h2 class="visually-hidden">Speaker notes</h2>
        <div class="presenter-notes"></div>`;
      document.body.append(panel);
      panel.querySelector('[data-prev]')!.addEventListener('click', () => show(index - 1));
      panel.querySelector('[data-next]')!.addEventListener('click', () => show(index + 1));
      const timer = panel.querySelector<HTMLButtonElement>('.presenter-timer')!;
      started = Date.now();
      timer.addEventListener('click', () => { started = Date.now(); });
      setInterval(() => {
        const s = Math.floor((Date.now() - started) / 1000);
        timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      }, 1000);
    }
    panel.querySelector('.presenter-count')!.textContent = `Slide ${index} of ${total}`;
    const notes = slides[index - 1].querySelector('.slide-notes');
    panel.querySelector('.presenter-notes')!.innerHTML = notes ? notes.innerHTML : '<p class="muted">No notes for this slide.</p>';
  }

  presentBtn?.addEventListener('click', enter);

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable]')) return;
    const active = presenting || isPresenter;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ':
        if (!active) return; e.preventDefault(); show(index + 1); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp':
        if (!active) return; e.preventDefault(); show(index - 1); break;
      case 'Home': if (!active) return; e.preventDefault(); show(1); break;
      case 'End': if (!active) return; e.preventDefault(); show(total); break;
      case 'Escape': if (presenting) exit(); break;
      case 'Enter': if (!active && t === document.body) { e.preventDefault(); enter(); } break;
      case 'f': case 'F': if (!active) enter(); toggleFullscreen(); break;
      case 'p': case 'P': if (!isPresenter) { if (!presenting) enter(); openPresenter(); } break;
    }
  }, { signal });

  // Click the right two thirds of a slide to advance, the left third to go back; swipe on touch.
  let touchX: number | null = null;
  article.querySelector('.deck')!.addEventListener('click', (e) => {
    if (!presenting) return;
    const ev = e as MouseEvent;
    if ((ev.target as HTMLElement).closest('a, button, canvas, summary, details')) return;
    show(ev.clientX < innerWidth / 3 ? index - 1 : index + 1);
  });
  document.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true, signal });
  document.addEventListener('touchend', (e) => {
    if (!presenting || touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(dx < 0 ? index + 1 : index - 1);
    touchX = null;
  }, { signal });

  channel?.addEventListener('message', (e) => {
    if (typeof e.data?.index === 'number') show(e.data.index, false);
  });

  window.addEventListener('hashchange', () => {
    const n = Number(location.hash.slice(1));
    if (n && n !== index) show(n, true);
    if (n && !presenting && !isPresenter) slides[index - 1].scrollIntoView({ block: 'center' });
  }, { signal });

  if (isPresenter) {
    document.documentElement.classList.add('deck-presenter');
    show(index);
  } else if (location.hash.match(/^#\d+$/)) {
    slides[index - 1].scrollIntoView({ block: 'center' });
  }
}
