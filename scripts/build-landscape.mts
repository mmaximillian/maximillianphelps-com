/*
 * Builds the homepage landscape: real elevation around each place, blended into one
 * country, plus the path walked through it. Output goes to public/landscape/.
 * Elevation: Mapzen/Tilezen terrain tiles on AWS Open Data (cached in .cache/).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { places, groundOf, project, PATCH, WORLD } from '../src/lib/places.ts';

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('astro'))('sharp');

const NX = 448, NZ = Math.round((448 * WORLD.d) / WORLD.w);
const SEA = -0.45;
const cache = '.cache/terrain';
mkdirSync(cache, { recursive: true });

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(0, 1, x - xi), v = smooth(0, 1, y - yi);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
};
const fbm = (x: number, y: number) => (noise(x, y) + noise(x * 2.1, y * 2.1) / 2 + noise(x * 4.3, y * 4.3) / 4 + noise(x * 8.7, y * 8.7) / 8) / 1.875 - 0.5;

// ---- real elevation ----
const tiles = new Map<string, Promise<Uint8Array>>();
function tile(z: number, x: number, y: number) {
  const key = `${z}-${x}-${y}`;
  if (!tiles.has(key)) tiles.set(key, (async () => {
    const file = `${cache}/${key}.png`;
    if (!existsSync(file)) {
      const res = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`);
      if (!res.ok) throw new Error(`${res.status} for tile ${key}`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    }
    return new Uint8Array(await sharp(readFileSync(file)).removeAlpha().raw().toBuffer());
  })());
  return tiles.get(key)!;
}
async function patch(g: ReturnType<typeof groundOf>) {
  // Oversample, then average down, so ridges stay clean instead of aliasing.
  const N = 200, S = 3, M = N * S, [lat0, lon0] = g.centre;
  const cos = Math.cos((lat0 * Math.PI) / 180);
  const z = Math.min(11, Math.max(7, Math.round(Math.log2((156543 * cos) / ((g.km * 1000) / M)))));
  const n = 256 * 2 ** z, out = new Float32Array(N * N);
  const px = (i: number) => ((lon0 + (((i + 0.5) / M - 0.5) * g.km) / (111.32 * cos) + 180) / 360) * n;
  const py = (j: number) => {
    const r = ((lat0 - (((j + 0.5) / M - 0.5) * g.km) / 110.57) * Math.PI) / 180;
    return ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n;
  };
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const X = Math.floor(px(i)), Y = Math.floor(py(j));
    const t = await tile(z, X >> 8, Y >> 8), k = ((Y & 255) * 256 + (X & 255)) * 3;
    out[Math.floor(j / S) * N + Math.floor(i / S)] += (t[k] * 256 + t[k + 1] + t[k + 2] / 256 - 32768) / (S * S);
  }
  // Metres to landscape height: linear above the sea, gently compressed below it.
  for (let k = 0; k < out.length; k++) {
    const m = out[k];
    out[k] = m >= 0 ? (m / g.metres) * g.peak + 0.006 : Math.max(SEA, -0.012 - 0.09 * Math.log1p(-m / 25));
  }
  const span = PATCH * (g.size ?? 1);
  return (x: number, zz: number) => {
    const u = Math.min(N - 1.001, Math.max(0, ((x - g.at[0]) / span + 0.5) * N - 0.5)), v = Math.min(N - 1.001, Math.max(0, ((zz - g.at[1]) / span + 0.5) * N - 0.5));
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i;
    return (out[k] * (1 - a) + out[k + 1] * a) * (1 - b) + (out[k + N] * (1 - a) + out[k + N + 1] * a) * b;
  };
}

const grounds = places.filter((p) => p.ground).map((p) => p.ground!);
const samplers = await Promise.all(grounds.map(patch));

// ---- blend into one country ----
const order = places.map((p) => groundOf(p).at);
const toRoute = (x: number, z: number) => {
  let best = 1e9;
  for (let i = 1; i < order.length; i++) {
    const [ax, az] = order[i - 1], [bx, bz] = order[i], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
};
const H = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = WORLD.x0 + (i / (NX - 1)) * WORLD.w, z = WORLD.z0 + (j / (NZ - 1)) * WORLD.d;
  const wob = fbm(x * 0.55 + 9, z * 0.55 + 4);
  let sw = 0, sh = 0;
  grounds.forEach((g, k) => {
    const d = Math.hypot(x - g.at[0], z - g.at[1]) / (g.size ?? 1) + wob * 1.5;
    const w = 1 - smooth(1.15, 2.85, d);
    if (w > 0) { sw += w; sh += w * samplers[k](x, z); }
  });
  // Between places, low rolling country; beyond them, open sea.
  const inland = 1 - smooth(0.7, 2.6, toRoute(x, z) + wob * 1.8);
  const base = SEA + (0.1 - SEA) * inland + inland * 0.3 * Math.max(0, fbm(x * 1.1, z * 1.1) + 0.12);
  H[j * NX + i] = sw >= 1 ? sh / sw : sh + (1 - sw) * base;
}

// ---- the path: least effort over the land, the way a trail would go ----
const step = 2, GX = Math.floor(NX / step), GZ = Math.floor(NZ / step), cell = (WORLD.w / (NX - 1)) * step;
const gh = (i: number, j: number) => H[j * step * NX + i * step];
const toCell = ([x, z]: [number, number]): [number, number] => [Math.round((x - WORLD.x0) / cell), Math.round((z - WORLD.z0) / cell)];
function route(a: [number, number], b: [number, number]) {
  const [ai, aj] = toCell(a), [bi, bj] = toCell(b);
  const dist = new Float64Array(GX * GZ).fill(Infinity), prev = new Int32Array(GX * GZ).fill(-1);
  const heap: [number, number][] = [];
  const push = (d: number, k: number) => { let c = heap.push([d, k]) - 1; while (c && heap[(c - 1) >> 1][0] > heap[c][0]) { const p = (c - 1) >> 1; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) { heap[0] = last; let c = 0; for (;;) { let m = c; const l = 2 * c + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } }
    return top;
  };
  dist[aj * GX + ai] = 0; push(0, aj * GX + ai);
  while (heap.length) {
    const [d, k] = pop(); if (d > dist[k]) continue;
    const i = k % GX, j = (k - i) / GX; if (i === bi && j === bj) break;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= GX || nj >= GZ) continue;
      const run = Math.hypot(di, dj) * cell, h0 = gh(i, j), h1 = gh(ni, nj), slope = Math.abs(h1 - h0) / run;
      const nd = d + run * (1 + 7 * slope + Math.max(0, h1) * 0.8 + (h1 < 0 ? 2.2 : 0)), nk = nj * GX + ni;
      if (nd < dist[nk]) { dist[nk] = nd; prev[nk] = k; push(nd, nk); }
    }
  }
  const pts: [number, number][] = [];
  for (let k = bj * GX + bi; k >= 0; k = prev[k]) pts.push([WORLD.x0 + (k % GX) * cell, WORLD.z0 + Math.floor(k / GX) * cell]);
  pts.reverse(); pts[0] = a; pts[pts.length - 1] = b;
  // Even spacing, then relax the grid steps out with the ends pinned.
  let line = resample(pts, 0.05);
  for (let n = 0; n < 14; n++) line = line.map((p, i) => i && i < line.length - 1 ? [(line[i - 1][0] + 2 * p[0] + line[i + 1][0]) / 4, (line[i - 1][1] + 2 * p[1] + line[i + 1][1]) / 4] : p);
  return line;
}
function resample(pts: [number, number][], gap: number) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1], n = Math.max(2, Math.round(total / gap)), out: [number, number][] = []; let k = 1;
  for (let i = 0; i <= n; i++) { const s = (i / n) * total; while (k < pts.length - 1 && cum[k] < s) k++; const t = (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1); out.push([pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t]); }
  return out;
}
const path: [number, number][] = [], stops: Record<string, number> = {};
let last: [number, number] | null = null;
for (const p of places) {
  for (const ll of p.through) {
    const q = project(groundOf(p), ll);
    if (last) { const leg = route(last, q); path.push(...(path.length ? leg.slice(1) : leg)); } 
    last = q;
  }
  stops[p.id] = Math.max(0, path.length - 1);
}

// Round off the corners where one leg meets the next.
for (let n = 0; n < 8; n++) for (let i = 1; i < path.length - 1; i++) path[i] = [0, 1].map((c) => (path[i - 1][c] + 2 * path[i][c] + path[i + 1][c]) / 4) as [number, number];

// ---- write: 12-bit heights, delta-coded and gzipped (the page inflates them) ----
let lo = Infinity, hi = -Infinity; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
const q = new Uint16Array(H.length), planes = new Uint8Array(H.length * 2);
for (let k = 0; k < H.length; k++) q[k] = Math.round(((H[k] - lo) / (hi - lo)) * 4095);
for (let k = 0; k < H.length; k++) {
  const left = k % NX ? q[k - 1] : 0, up = k >= NX ? q[k - NX] : 0, diag = k % NX && k >= NX ? q[k - NX - 1] : 0;
  const d = (q[k] - (left + up - diag)) & 0xffff; planes[k] = d & 255; planes[H.length + k] = d >> 8;
}
const gz = gzipSync(planes, { level: 9 });
mkdirSync('public/landscape', { recursive: true });
writeFileSync('public/landscape/terrain.bin', gz);
writeFileSync('public/landscape/path.json', JSON.stringify({ nx: NX, nz: NZ, lo, hi, stops, path: path.flat().map((v) => +v.toFixed(3)) }));
console.log(`${NX}x${NZ}, heights ${lo.toFixed(2)}..${hi.toFixed(2)}, ${(gz.length / 1024).toFixed(0)} KB, path ${path.length} points`, stops);

// A flat proof for eyeballing the layout.
const img = Buffer.alloc(NX * NZ * 3);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, h = H[k], r = H[j * NX + Math.min(NX - 1, i + 1)] - h, s = h < 0 ? 215 + h * 60 : Math.max(0, Math.min(255, 160 + h * 40 + r * 2200)); img.set(h < 0 ? [s - 40, s - 15, s] : [s, s, s * 0.9], k * 3); }
path.forEach(([x, z]) => { const i = Math.round(((x - WORLD.x0) / WORLD.w) * (NX - 1)), j = Math.round(((z - WORLD.z0) / WORLD.d) * (NZ - 1)); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) img.set([200, 60, 20], ((j + a) * NX + i + b) * 3); });
await sharp(img, { raw: { width: NX, height: NZ, channels: 3 } }).resize(NX * 2).png().toFile('.cache/landscape-proof.png');
