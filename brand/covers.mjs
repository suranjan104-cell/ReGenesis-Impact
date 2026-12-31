/* Research covers, drawn from the number each piece is about.
   Run:  node brand/covers.mjs            prints the names
         import { cover } from './covers.mjs'

   A dot is a zero-length line with a round cap, which is about nine bytes, so
   a cover is small enough to sit inline and take its colours from the page's
   tokens in either theme. The counts are the point, so each one is exact. */
import { readFileSync } from 'node:fs';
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
if (process.argv[1] && process.argv[1].endsWith('covers.mjs')) for (const n of names) console.log(n, cover(n).length + ' bytes');
