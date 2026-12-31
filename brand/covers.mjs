/* Research covers, drawn from the number each piece is about.
   Run:  node brand/covers.mjs            prints the names
         import { cover } from './covers.mjs'

   A dot is a zero-length line with a round cap, which is about nine bytes, so
   a cover is small enough to sit inline and take its colours from the page's
   tokens in either theme. The counts are the point, so each one is exact. */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ROOT = new URL('..', import.meta.url).pathname;
const f = n => String(Math.round(n * 10) / 10);
const dots = (pts, r, cls = '') => `<path class="cd${cls}" stroke-width="${f(r * 2)}" d="${pts.map(([x, y]) => `M${f(x)} ${f(y)}h0`).join('')}"/>`;
const ring = (pts, r, w = 4) => dots(pts, r) + dots(pts, r - w, ' cb');
const sun = (cx, cy, n, p) => Array.from({ length: n }, (_, i) => { const r = p * .5642 * Math.sqrt(i + .5), t = i * 2.399963; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });

const ART = {
  // Up to 90% of private-fund emissions data is estimated: ten solid, ninety hollow.
  'data-gap': { w: 960, h: 600, alt: 'One hundred dots. Ten in the middle are solid and ninety around them are hollow.', draw() {
    const p = sun(480, 300, 100, 44); return ring(p.slice(10), 17, 3.5) + dots(p.slice(0, 10), 17); } },
  // The same loan against a company worth half as much again: 60 of 120, then 60 of 180.
  denominator: { w: 640, h: 400, alt: 'The same sixty solid dots are half of one cluster and a third of a larger one.', draw() {
    const a = sun(156, 200, 120, 19.6), b = sun(459, 200, 180, 19.6); return ring([...a.slice(60), ...b.slice(60)], 7.6, 2) + dots([...a.slice(0, 60), ...b.slice(0, 60)], 7.6); } },
  // Thirty listed companies in year one: two published Scope 3 statements, twenty-eight took the relief.
  'year-one': { w: 640, h: 400, alt: 'Thirty dots, one for each company. Two are solid and twenty-eight are hollow.', draw() {
    const p = Array.from({ length: 30 }, (_, i) => [128 + (i % 6) * 76.8, 46.4 + ((i / 6) | 0) * 76.8]); return ring(p.slice(2), 29, 4) + dots(p.slice(0, 2), 29); } },
  // Ruled lines on the left, a spread of futures on the right.
  'ledger-forecast': { w: 640, h: 400, alt: 'Level rows of dots that fan apart from left to right.', draw() {
    const by = {}; let hot = [];
    for (let r = 0; r < 11; r++) for (let c = 0; c < 34; c++) {
      const t = Math.max(0, (c - 11) / 22), y0 = (r - 5) * 15, y = 200 + y0 * (1 + 1.55 * t ** 1.8) + 9 * t * t * Math.sin(r * 2.1 + c * .22), x = 28 + c * 17.7, s = f(5.6 - 3.4 * t);
      if (r === 3) hot.push([x, y, s]); else (by[s] ||= []).push([x, y]); }
    return Object.entries(by).map(([s, p]) => dots(p, +s)).join('') + hot.map(([x, y, s]) => dots([[x, y]], +s + .8, ' ch')).join(''); } },
  // Our own register: one dot per factor, filled by confidence, hot where no source could be established.
  register: { w: 640, h: 400, get alt() { const c = grades(); return `${c.length} dots, one for each emission factor. ${c.filter(x => x === 'none').length} are flagged as having no source.`; }, draw() {
    const g = grades(), at = i => [48 + (i % 9) * 68, 132 + ((i / 9) | 0) * 68], pick = k => g.map((x, i) => x === k ? at(i) : 0).filter(Boolean);
    const half = pick('medium').map(([x, y]) => `<path class="cs" d="M${f(x)} ${f(y - 21)}a21 21 0 0 1 0 42z"/>`).join('');
    return dots(pick('high'), 24) + ring(pick('medium'), 24, 3.5) + half + (pick('low').length ? ring(pick('low'), 24, 3.5) : '') + dots(pick('none'), 24, ' ch'); } },
};
function grades() {
  const order = { high: 0, medium: 1, low: 2, none: 3 };
  return JSON.parse(readFileSync(ROOT + 'knowledge/factors.json', 'utf8')).factors
    .map(x => x.source.publisher === 'Not established' ? 'none' : x.confidence).sort((a, b) => order[a] - order[b]);
}
export function cover(name, decorative = false) {
  const c = ART[name];
  return `<svg class="cv" viewBox="0 0 ${c.w} ${c.h}" ${decorative ? 'aria-hidden="true"' : `role="img" aria-label="${c.alt}"`}>${c.draw()}</svg>`;
}
export const names = Object.keys(ART);

/* A pictogram from scripts/dots.js, drawn still for a page with no script. */
const lib = {}; vm.runInNewContext(readFileSync(ROOT + 'scripts/dots.js', 'utf8'), { window: lib, document: {} });
export function art(key, n = 25) {
  const f = lib.RGDots.icons[key], hot = lib.RGDots.hot[key], s = 20, by = {};
  let best = 9, h = null; const all = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) / n * 2 - 1, y = (j + .5) / n * 2 - 1, d = Math.hypot(x - hot[0], y - hot[1]);
    const dot = { x: (i + .5) * s, y: (j + .5) * s, r: Math.round((.13 + .87 * Math.min(1, Math.max(0, f(x, y)))) * 8) / 8 };
    all.push(dot); if (d < best) { best = d; h = dot; }
  }
  for (const d of all) if (d !== h) (by[d.r] ||= []).push(d);
  // Each row is one subpath of relative steps, which keeps a board near 4 KB.
  const run = ds => { let o = '', px = null, py = null; for (const d of ds) { o += d.y === py ? `m${d.x - px} 0h0` : `M${d.x} ${d.y}h0`; px = d.x; py = d.y; } return o; };
  return `<svg class="art" viewBox="0 0 ${n * s} ${n * s}" aria-hidden="true">` +
    Object.entries(by).map(([r, ds]) => `<path class="cd" stroke-width="${f1(r * s * .94)}" d="${run(ds)}"/>`).join('') +
    `<path class="cd ch" stroke-width="${f1(s * .94)}" d="M${h.x} ${h.y}h0"/></svg>`;
}
function f1(n) { return String(Math.round(n * 10) / 10); }
if (process.argv[1] && process.argv[1].endsWith('covers.mjs')) for (const n of names) console.log(n, cover(n).length + ' bytes');
