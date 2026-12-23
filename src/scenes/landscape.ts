// One country made from the real ground of every place on the path. See src/lib/places.ts.
import { BufferAttribute, BufferGeometry, Color, Mesh, NoBlending, PerspectiveCamera, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { groundOf, places, project, WORLD } from '../lib/places';

interface PathData { nx: number; nz: number; lo: number; hi: number; stops: Record<string, number>; path: number[] }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Critically damped spring: smooth from any state, however often the target changes. */
class Spring {
  v = 0;
  target: number;
  constructor(public x: number, public time: number) { this.target = x; }
  step(dt: number) {
    const w = 2 / this.time, d = this.x - this.target, e = Math.exp(-w * dt), t = (this.v + w * d) * dt;
    this.v = (this.v - w * t) * e;
    this.x = this.target + (d + t) * e;
  }
  jump(x = this.target) { this.x = this.target = x; this.v = 0; }
  moving(eps: number) { return Math.abs(this.x - this.target) > eps || Math.abs(this.v) > eps; }
}

/** Two springs in a row: also eases into motion, so a new target never tugs the camera. */
class Glide {
  private lead: Spring;
  private follow: Spring;
  constructor(x: number, time: number) { this.lead = new Spring(x, time); this.follow = new Spring(x, time); }
  get x() { return this.follow.x; }
  get target() { return this.lead.target; }
  set target(v: number) { this.lead.target = v; }
  step(dt: number) { this.lead.step(dt); this.follow.target = this.lead.x; this.follow.step(dt); }
  jump() { this.lead.jump(); this.follow.jump(this.lead.x); }
  moving(eps: number) { return this.lead.moving(eps) || this.follow.moving(eps); }
}

/** The land rises once per visit, not every time you come back from an essay. */
function seen() {
  try { const was = sessionStorage.getItem('landscape'); sessionStorage.setItem('landscape', '1'); return was !== null; } catch { return false; }
}

async function loadHeights({ nx, nz, lo, hi }: PathData) {
  const res = await fetch('/landscape/terrain.bin');
  if (!res.ok || !res.body) throw new Error(`terrain ${res.status}`);
  const bytes = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = nx * nz, q = new Uint16Array(n), out = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const i = k % nx;
    const left = i ? q[k - 1] : 0, up = k >= nx ? q[k - nx] : 0, diag = i && k >= nx ? q[k - nx - 1] : 0;
    q[k] = bytes[k] + (bytes[n + k] << 8) + left + up - diag;
    out[k] = lo + (q[k] / 4095) * (hi - lo);
  }
  return out;
}

export async function mount(el: HTMLElement) {
  const canvas = el.querySelector('canvas')!;
  const labelRoot = el.querySelector<HTMLElement>('.landscape-labels')!;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }) /* keeps its picture while pages swap */;
  const data: PathData = await fetch('/landscape/path.json').then((r) => { if (!r.ok) throw new Error(`path ${r.status}`); return r.json(); });
  const H = await loadHeights(data);
  const { nx, nz } = data;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 63.99rem)');
  const darkMq = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (document.documentElement.dataset.theme ?? (darkMq.matches ? 'dark' : 'light')) === 'dark';

  const heightAt = (x: number, z: number) => {
    const u = clamp(((x - WORLD.x0) / WORLD.w) * (nx - 1), 0, nx - 1.001), v = clamp(((z - WORLD.z0) / WORLD.d) * (nz - 1), 0, nz - 1.001);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * nx + i;
    return Math.max(0, mix(mix(H[k], H[k + 1], a), mix(H[k + nx], H[k + nx + 1], a), b));
  };

  // ---- land ----
  const skip = innerWidth < 700 ? 2 : 1; // phones get a quarter of the triangles
  const cx = Math.floor((nx - 1) / skip) + 1, cz = Math.floor((nz - 1) / skip) + 1;
  const pos = new Float32Array(cx * cz * 3), norm = new Float32Array(cx * cz * 3), index: number[] = [];
  const dx = WORLD.w / (nx - 1), dz = WORLD.d / (nz - 1);
  for (let j = 0, k = 0; j < cz; j++) for (let i = 0; i < cx; i++, k++) {
    const I = i * skip, J = j * skip, at = (a: number, b: number) => Math.max(0, H[clamp(J + b, 0, nz - 1) * nx + clamp(I + a, 0, nx - 1)]);
    pos.set([WORLD.x0 + I * dx, H[J * nx + I], WORLD.z0 + J * dz], k * 3);
    norm.set([(at(-1, 0) - at(1, 0)) / (2 * dx), 1, (at(0, -1) - at(0, 1)) / (2 * dz)], k * 3);
    if (i < cx - 1 && j < cz - 1) {
      // Open sea has nothing to draw.
      const deep = Math.max(at(0, 0), H[J * nx + I], H[Math.min(nz - 1, J + skip) * nx + Math.min(nx - 1, I + skip)]) < -0.44;
      if (!deep) index.push(k, k + cx, k + 1, k + 1, k + cx, k + cx + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('normal', new BufferAttribute(norm, 3));
  geo.setIndex(index);

  const uniforms = {
    uInk: { value: new Color() }, uSun: { value: new Vector3() }, uNight: { value: 0 }, uRise: { value: 0 },
    uFocus: { value: new Vector3() }, uNear: { value: 0 }, uFar: { value: new Vector2(30, 60) },
  };
  // Every pixel writes only ink and its opacity, so the page itself is the paper.
  // Blending is off: nearer ground still erases the lines behind it.
  const land = new Mesh(geo, new ShaderMaterial({
    uniforms, blending: NoBlending,
    vertexShader: /* glsl */ `
      uniform float uRise;
      varying float vH; varying vec3 vN; varying vec3 vP; varying float vD;
      void main() {
        vH = position.y;
        vec3 p = vec3(position.x, max(0.0, position.y) * uRise, position.z);
        vN = vec3(normal.x * uRise, 1.0, normal.z * uRise);
        vP = p;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vD = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk, uSun, uFocus; uniform float uNight, uNear, uRise; uniform vec2 uFar;
      varying float vH; varying vec3 vN; varying vec3 vP; varying float vD;
      float lines(float h, float gap, float width) {
        float f = h / gap, w = fwidth(f);
        float d = abs(fract(f - 0.5) - 0.5) / max(w, 1e-5);
        // Where lines would crowd into a solid, settle to an even tone instead.
        return mix(1.0 - smoothstep(width - 0.5, width + 0.5, d), min(1.0, width * 2.0 * w), smoothstep(0.35, 0.8, w));
      }
      void main() {
        float a = 0.0;
        float slope = length(vN.xz);
        float coast = 1.0 - smoothstep(0.3, 1.3, abs(vH) / max(fwidth(vH), 1e-5));
        if (vH > 0.0) {
          float gap = 0.04;
          float steep = smoothstep(0.004, 0.05, slope);
          a = lines(vH + gap * 0.5, gap, 0.45) * 0.42 * steep;
          a = max(a, lines(vH + gap * 0.5, gap * 5.0, 0.7) * 0.72 * steep);
          float lit = dot(normalize(vec3(vN.x * 1.5, 1.0, vN.z * 1.5)), uSun);
          float flatLit = uSun.y;
          float shadow = 0.36 * (1.0 - exp(-max(0.0, flatLit - lit) * 1.5));
          float moon = clamp((lit - flatLit) * 0.6, 0.0, 0.4) + 0.025;
          a = a + (1.0 - a) * mix(shadow + 0.018, moon, uNight);
        } else {
          // A few water lines following the shore, as on an engraved chart.
          float shore = 1.0 - smoothstep(0.0, 0.3, -vH);
          a = lines(vH - 0.02, 0.06, 0.4) * 0.26 * shore;
        }
        a = max(a, coast * 0.85);
        float haze = 1.0 - smoothstep(uFar.x, uFar.y, vD);
        float away = mix(1.0, 1.0 - 0.72 * smoothstep(2.2, 7.5, distance(vP.xz, uFocus.xz)), uNear);
        a *= haze * away * smoothstep(0.0, 0.35, uRise);
        gl_FragColor = vec4(pow(uInk, vec3(1.0 / 2.2)) * a, a);
      }`,
  }));
  land.material.premultipliedAlpha = true;
  const scene = new Scene();
  scene.add(land);

  // ---- path ----
  const pts: Vector3[] = [];
  for (let i = 0; i < data.path.length; i += 2) pts.push(new Vector3(data.path[i], heightAt(data.path[i], data.path[i + 1]), data.path[i + 1]));
  const total = pts.length - 1;
  const at = (s: number, out = new Vector3()) => { const i = Math.min(total - 1, Math.floor(clamp(s, 0, total))); return out.lerpVectors(pts[i], pts[i + 1], clamp(s, 0, total) - i); };
  const lift = 0.022;
  const lineGeo = new LineGeometry();
  lineGeo.setPositions(pts.flatMap((p) => [p.x, p.y + lift, p.z]));
  const segments = lineGeo.instanceCount;
  const walked = new LineMaterial({ linewidth: 2.4, transparent: true, depthWrite: false });
  const ahead = new LineMaterial({ linewidth: 1.4, transparent: true, depthWrite: false, opacity: 0.4 });
  const behind = new LineMaterial({ linewidth: 1.2, transparent: true, depthWrite: false, depthTest: false, opacity: 0.16 });
  const aheadGeo = lineGeo.clone(), hiddenGeo = lineGeo.clone();
  const pathLines = [new Line2(hiddenGeo, behind), new Line2(aheadGeo, ahead), new Line2(lineGeo, walked)];
  pathLines.forEach((l, i) => { l.renderOrder = i + 1; l.frustumCulled = false; scene.add(l); });

  // ---- labels (HTML, so the type stays the site's own) ----
  interface Label { el: HTMLElement; p: Vector3; place: string; spot: boolean; w: number; rank: number }
  const labels: Label[] = [];
  const addLabel = (name: string, p: Vector3, place: string, cls: string, rank: number) => {
    const spot = cls.includes('spot'), node = document.createElement(spot ? 'span' : 'button');
    if (node instanceof HTMLButtonElement) node.type = 'button';
    node.className = `landscape-label ${cls}`;
    node.innerHTML = '<i></i><b></b>';
    node.querySelector('b')!.textContent = name;
    node.addEventListener('click', () => { clearTimeout(timer); select(nearestStop(place)); });
    labelRoot.append(node);
    labels.push({ el: node, p, place, spot, w: 0, rank });
  };
  for (const p of places) {
    if (!p.sameGroundAs) addLabel(p.name, at(data.stops[p.id]), p.id, p.minor ? 'is-minor' : '', p.minor ? 1 : 2);
    for (const s of p.spots ?? []) { const [x, z] = project(groundOf(p), s.at); addLabel(s.name, new Vector3(x, heightAt(x, z), z), p.id, 'is-spot', 0); }
  }
  // The bay and the peninsula are regions: name them at their middle, not at a point on the path.
  for (const l of labels) if (!l.spot && places.find((p) => p.id === l.place)?.spots) { const [x, z] = groundOf(places.find((p) => p.id === l.place)!).at; l.p = new Vector3(x, heightAt(x, z), z); l.el.classList.add('is-region'); }
  const measure = () => labels.forEach((l) => { l.w = l.el.querySelector('b')!.offsetWidth; });
  const walker = document.createElement('span');
  walker.className = 'landscape-walker';
  labelRoot.append(walker);

  // ---- state ----
  const camera = new PerspectiveCamera(26, 1, 0.5, 120);
  /** A place visited twice has two stops on the path: go to the closer one. */
  const nearestStop = (id: string) => places.filter((p) => p.id === id || p.sameGroundAs === id).sort((a, b) => Math.abs(data.stops[a.id] - s.x) - Math.abs(data.stops[b.id] - s.x))[0].id;
  const s = new Glide(total, 0.5), near = new Glide(0, 0.4), night = new Spring(isDark() ? 1 : 0, 0.7);
  const tiltX = new Spring(0, 0.45), tiltY = new Spring(0, 0.45), orbit = new Spring(0, 0.4);
  // What the camera looks at. It glides straight there while the dot walks the path.
  const end = at(total);
  const eyeX = new Glide(end.x, 0.42), eyeY = new Glide(end.y, 0.42), eyeZ = new Glide(end.z, 0.42);
  const pull = new Glide(0, 0.3);
  // The whole-map view: how far back, where centred, and how much of the left is under text.
  const farD = new Glide(30, 0.4), farX = new Glide(0, 0.4), farZ = new Glide(0, 0.4), under = new Glide(0, 0.4);
  const springs = [farD, farX, farZ, under, s, pull, near, night, tiltX, tiltY, orbit, eyeX, eyeY, eyeZ];
  let shown: string | null = null, pinned: string | null = null;
  let rise = reduced.matches || seen() ? 1 : 0, width = 1, height = 1, tucked = 0, arrivedAt = 0;
  // The canvas is one size on every page; a phone page shows more or less of it. `band` is how much.
  let band = 1, showing = 1;
  const stage = el.querySelector<HTMLElement>('.landscape-stage')!;
  const centre = new Vector3();
  const look = new Vector3(), here = new Vector3(), v = new Vector3();
  const day = new Color('#262624'), moonlight = new Color('#e7e3da'), rust = new Color('#9a5b2e'), rustNight = new Color('#d99a67');

  let timer = 0;
  const out = el.querySelector<HTMLButtonElement>('.landscape-out')!;
  function show(id: string | null) {
    if (id === shown) return;
    shown = id;
    near.target = id ? 1 : 0;
    s.target = id ? data.stops[id] : total;
    const place = places.find((p) => p.id === id);
    if (place) {
      // Frame the place with its own hills or coast, not just the point on the path.
      const g = groundOf(place).at, stop = at(s.target);
      eyeX.target = mix(stop.x, g[0], 0.45); eyeY.target = stop.y; eyeZ.target = mix(stop.z, g[1], 0.45);
      // From the overview there is nowhere to glide from: go straight in.
      if (near.x < 0.02) for (const q of [eyeX, eyeY, eyeZ]) q.jump();
    }
    const ground = place?.sameGroundAs ?? id;
    for (const l of labels) l.el.classList.toggle('is-active', l.place === ground);
    if (reduced.matches) { pull.target = 0; springs.forEach((q) => q.jump()); }
    wake();
  }
  // Who decides where the map is: a click, then the paragraph being read, then the page.
  let rest: string | null = null, walk: string | null = null;
  const settle = () => {
    clearTimeout(timer);
    show(pinned ?? walk ?? rest);
    out.hidden = !(pinned ?? rest);
  };
  const select = (id: string) => { pinned = id; settle(); };
  const zoomOut = () => { pinned = walk = rest = null; settle(); };
  out.addEventListener('click', zoomOut);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') zoomOut(); });

  // Hover intent: a short wait going in, a longer one before drifting back.
  const hint = (id: string, wait: number) => { clearTimeout(timer); timer = window.setTimeout(() => show(id), wait); };
  const unhint = () => { clearTimeout(timer); timer = window.setTimeout(settle, 450); };

  /** Hooks the map up to whichever page is showing. */
  let page = new AbortController();
  function arrive() {
    page.abort();
    page = new AbortController();
    const on = { signal: page.signal };
    pinned = walk = null;
    rest = places.some((p) => p.id === document.body.dataset.rest) ? document.body.dataset.rest! : null;

    for (const p of places) for (const href of p.works ?? []) document.querySelectorAll<HTMLElement>(`main a[href="${href}"]`).forEach((a) => {
      a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hint(p.id, 140); }, on);
      a.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') unhint(); }, on);
      a.addEventListener('focus', () => { if (a.matches(':focus-visible')) hint(p.id, 0); }, on);
      a.addEventListener('blur', unhint, on);
    });

    arrivedAt = performance.now();
    fit();

    // Reading steers the map. About: each paragraph that names a place takes it there.
    // Phones have no hover, so on the home page each title does the same as you reach it.
    const { view } = document.body.dataset;
    const steps = view === 'about'
      ? [...document.querySelectorAll<HTMLElement>('main .prose > p')].flatMap((node) => places.filter((p) => p.about && node.textContent!.includes(p.about)).slice(0, 1).map((p) => ({ node, id: p.id })))
      : view === 'home'
        ? [...document.querySelectorAll<HTMLElement>('main .post-list li')].flatMap((node) => places.filter((p) => p.works?.some((href) => node.querySelector(`a[href="${href}"]`))).slice(0, 1).map((p) => ({ node, id: p.id })))
        : [];
    for (const step of steps) step.node.classList.add('walk-step');
    const read = () => {
      const narrow = small.matches, box = el.getBoundingClientRect();
      if (narrow && box.bottom > 0) wake(); // the part that shows changes as you scroll
      // In an article the map shows you where you are, then leaves you to read.
      el.classList.toggle('is-receded', !narrow && (view === 'essay' || view === 'talk') && scrollY > innerHeight * 0.22);
      if (!steps.length) return;
      const most = document.documentElement.scrollHeight - innerHeight, done = most > 0 ? clamp(scrollY / most) : 0;
      // The reading line slides down the screen, so the last steps get their turn too.
      const line = mix(narrow ? box.bottom + 190 : innerHeight * 0.4, innerHeight * 0.92, narrow ? done ** 2 : done);
      const step = scrollY < 24 || (view === 'home' && !narrow) ? undefined : steps.findLast(({ node }) => node.getBoundingClientRect().top < line);
      for (const t of steps) t.node.classList.toggle('is-here', t === step);
      const next = step?.id ?? null;
      if (next !== walk) { walk = next; pinned = null; settle(); }
    };
    addEventListener('scroll', read, { ...on, passive: true });
    addEventListener('resize', read, on);
    read();
    settle();
  }

  // Lean with the cursor; drag the land itself to turn it, and it eases back.
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => {
    if (reduced.matches) return;
    tiltX.target = (e.clientX / innerWidth - 0.5) * 2; tiltY.target = (e.clientY / innerHeight - 0.5) * 2; wake();
  }, { passive: true });
  let dragFrom: number | null = null, dragged = false;
  canvas.addEventListener('pointerdown', (e) => { dragFrom = e.clientX; dragged = false; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (dragFrom === null) return; if (Math.abs(e.clientX - dragFrom) > 5) dragged = true; orbit.target = clamp((dragFrom - e.clientX) / width, -0.6, 0.6) * 1.9; if (reduced.matches) orbit.jump(); wake(); });
  const release = () => { if (dragFrom === null) return; dragFrom = null; orbit.target = 0; if (reduced.matches) orbit.jump(); wake(); };
  canvas.addEventListener('pointerup', () => { release(); if (!dragged) zoomOut(); });
  canvas.addEventListener('pointercancel', release);

  const onTheme = () => { night.target = isDark() ? 1 : 0; if (reduced.matches) night.jump(); wake(); };
  new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  darkMq.addEventListener('change', onTheme);

  /** Frames the real coastline, so the whole country fits any window. */
  const shore: [number, number, number][] = [];
  for (let j = 0; j < nz; j += 5) for (let i = 0; i < nx; i += 5) if (H[j * nx + i] > 0) shore.push([WORLD.x0 + i * dx, H[j * nx + i], WORLD.z0 + j * dz]);
  const OVERVIEW_PITCH = 0.92;
  function fit() {
    band = Math.min(height, el.clientHeight);
    // The map starts where the words stop, wherever this page puts them.
    let clear = 0;
    if (!small.matches) {
      const words = document.querySelector('main :is(.essay-header, .talk-header)') ?? document.querySelector('main');
      clear = clamp((words!.getBoundingClientRect().right + 12 - el.getBoundingClientRect().left) / width, 0, 0.9);
      el.style.setProperty('--clear', `${(clear * 100).toFixed(1)}%`);
    }
    el.classList.toggle('is-cramped', width * (1 - clear) < 240);
    const tanY = Math.tan((camera.fov * Math.PI) / 360), tanX = tanY * camera.aspect;
    const sin = Math.sin(OVERVIEW_PITCH), cos = Math.cos(OVERVIEW_PITCH), wide = !small.matches;
    const roomX = Math.max(0.08, 1 - clear - (2 * (wide ? 34 : 14)) / width), roomY = Math.max(0.1, (band - 2 * (wide ? 44 : Math.max(18, band * 0.085))) / height);
    let d = 30, cx = 0, cz = 0;
    for (let n = 0; n < 14; n++) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const [x, y, z] of shore) {
        const qz = z - cz, depth = d - (y * sin + qz * cos);
        const sx = (x - cx) / (depth * tanX), sy = (y * cos - qz * sin) / (depth * tanY);
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      cx += ((x0 + x1) / 2) * d * tanX;
      cz -= (((y0 + y1) / 2) * d * tanY) / sin;
      d *= Math.max((x1 - x0) / 2 / roomX, (y1 - y0) / 2 / roomY);
    }
    farD.target = d; farX.target = cx; farZ.target = cz; under.target = clear;
  }

  /** Which part of the canvas shows right now, from `tucked` down to `showing`, scrolling and page moves included. */
  function lookThrough() {
    if (!small.matches) { tucked = 0; showing = height; return; }
    showing = Math.min(height, stage.clientHeight);
    tucked = clamp(-el.getBoundingClientRect().top, 0, Math.max(0, showing - 1));
  }

  function resize() {
    if (canvas.clientWidth < 10 || canvas.clientHeight < 10) return; // hidden, e.g. while presenting slides
    width = canvas.clientWidth; height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    for (const m of [walked, ahead, behind]) m.resolution.set(width, height);
    fit();
    for (const q of [farD, farX, farZ, under]) q.jump();
    measure();
    draw(); // resizing clears the canvas: refill it before the browser paints
    wake();
  }

  function draw() {
    lookThrough();
    const n = clamp(night.x), f = ease(clamp(near.x)), up = 1 - (1 - rise) ** 3;
    uniforms.uNight.value = n;
    uniforms.uRise.value = up;
    uniforms.uInk.value.lerpColors(day, moonlight, n);
    // Between day and night the sun swings west and drops, so shadows run long mid-change.
    const az = mix(-2.45, -0.5, n), alt = mix(0.78, 0.62, n) - Math.sin(n * Math.PI) * 0.5;
    uniforms.uSun.value.set(Math.cos(az) * Math.cos(alt), Math.sin(alt), Math.sin(az) * Math.cos(alt));
    for (const m of [walked, ahead, behind]) m.color.lerpColors(rust, rustNight, n);

    // Pull back a little while covering ground, then settle.
    v.set(eyeX.x, eyeY.x, eyeZ.x);
    const dist = mix(farD.x, 15.5, f) + pull.x * f;
    const pitch = mix(OVERVIEW_PITCH, 0.66, f) - tiltY.x * 0.035, yaw = tiltX.x * 0.07 + orbit.x + mix(0.0, 0.12, f);
    look.lerpVectors(centre.set(farX.x, 0, farZ.x), v, f);
    camera.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    camera.setViewOffset(width, height, (-under.x * width) / 2, (height - tucked - showing) / 2, width, height);
    uniforms.uFocus.value.copy(v);
    uniforms.uNear.value = f;
    uniforms.uFar.value.set(dist + mix(11, 5, f), dist + mix(24, 17, f));

    const drawn = reduced.matches ? 1 : ease(clamp((rise - 0.35) / 0.65));
    lineGeo.instanceCount = Math.round(Math.min(s.x / total, drawn) * segments);
    aheadGeo.instanceCount = hiddenGeo.instanceCount = Math.round(drawn * segments);
    pathLines.forEach((l) => { l.visible = drawn > 0; });
    renderer.render(scene, camera);
    placeLabels(f, drawn);
  }

  function placeLabels(f: number, drawn: number) {
    const put = (node: HTMLElement, p: Vector3) => {
      v.set(p.x, p.y + lift, p.z).project(camera);
      const x = (v.x * 0.5 + 0.5) * width, y = (-v.y * 0.5 + 0.5) * height;
      node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      return [x, y] as const;
    };
    at(Math.min(s.x, drawn * total), here);
    put(walker, here);
    walker.style.opacity = drawn > 0 ? '1' : '0';
    const taken: [number, number, number, number][] = [];
    const ordered = [...labels].sort((a, b) => Number(b.el.classList.contains('is-active')) - Number(a.el.classList.contains('is-active')) || b.rank - a.rank);
    for (const l of ordered) {
      const on = l.el.classList.contains('is-active');
      const [x, y] = put(l.el, l.p);
      const flip = x + l.w + (l.el.classList.contains('is-flipped') ? 70 : 16) > width; // no flickering at the edge
      l.el.classList.toggle('is-flipped', flip);
      const box: [number, number, number, number] = [flip ? x - l.w - 12 : x - 4, y - 11, flip ? x + 4 : x + l.w + 12, y + 11];
      const clash = taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]);
      const arrived = drawn * total >= data.stops[l.place] - 1;
      const visible = arrived && !clash && x > 0 && x < width && y > tucked + 8 && y < showing - 8 && (l.spot ? on && f > 0.6 : true);
      if (visible) taken.push(box);
      l.el.style.opacity = visible ? (on ? '1' : String(mix(0.85, 0.4, f))) : '0';
      l.el.style.visibility = visible ? 'visible' : 'hidden';
    }
  }

  // Draws only while something is changing; a still landscape costs nothing.
  let frame = 0, last = 0, onScreen = true;
  function tick(now: number) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    rise = Math.min(1, rise + dt / 2.6);
    const toGo = Math.hypot(eyeX.target - eyeX.x, eyeZ.target - eyeZ.x);
    pull.target = 9 * (1 - Math.exp(-((toGo / 8) ** 2)));
    for (const q of springs) q.step(dt);
    draw();
    const busy = rise < 1 || now - arrivedAt < 600 || s.moving(0.05) || springs.some((q) => q !== s && q.moving(0.0008));
    frame = busy && onScreen ? requestAnimationFrame(tick) : 0;
    if (!frame) last = 0;
  }
  function wake() { if (!frame && onScreen) frame = requestAnimationFrame(tick); }

  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) wake(); }).observe(el);
  new ResizeObserver(() => { if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize(); }).observe(canvas);
  resize();
  arrive();
  if (shown) springs.forEach((q) => q.jump()); // opened directly on a page with its own place
  document.addEventListener('astro:after-swap', () => { arrive(); draw(); });
  el.addEventListener('landscape:moved', draw); // a page move just set its first frame
  document.fonts?.ready.then(() => { measure(); wake(); });
  el.classList.add('is-live');
  if (import.meta.env.DEV) Object.assign(window, { __landscapeCamera: camera }); // for measuring motion
}
