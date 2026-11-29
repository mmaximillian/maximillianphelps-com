/* Tiny SVG chart engine: line and bar charts from inline CSV. No JavaScript at runtime. */

export interface ChartData { labels: string[]; series: { name: string; values: (number | null)[] }[] }

export function parseCsv(csv: string): ChartData {
  const rows = csv.trim().split(/\r?\n/).map((r) => r.split(',').map((c) => c.trim()));
  if (rows.length < 2) return { labels: [], series: [] };
  const [header, ...data] = rows;
  const series = header.slice(1).map((name, i) => ({
    name,
    values: data.map((r) => {
      const v = parseFloat((r[i + 1] ?? '').replace(/[^0-9.\-eE]/g, ''));
      return Number.isFinite(v) ? v : null;
    }),
  }));
  return { labels: data.map((r) => r[0]), series };
}

export function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) { max = min + 1; }
  const span = max - min;
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Number(v.toFixed(10)));
  return ticks;
}

export function formatNumber(n: number, unit = ''): string {
  const abs = Math.abs(n);
  const s = abs >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : abs >= 1e4 ? `${+(n / 1e3).toFixed(1)}k` : n.toLocaleString('en-GB', { maximumFractionDigits: 2 });
  return unit === '%' ? `${s}%` : unit ? `${unit === '$' || unit === '£' || unit === '€' ? unit + s : s + ' ' + unit}` : s;
}
