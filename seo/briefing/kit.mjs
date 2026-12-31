/* The figures in our briefings, drawn in dots.

   A dot stands for one countable thing (a company, a tonne, a month) and
   every figure says what its dot is worth, so a reader can check a picture by
   counting it. Labels are HTML and only the dots are SVG: an SVG scaled down
   to a phone takes its text with it, where HTML stays at reading size.

   Solid ink is the thing being counted. A ring is the rest of the group, or
   an estimate. The deeper sky is a second series. Heat is only ever something
   missing. Colours come from styles/site.css, so dark mode follows. */

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f = n => String(Math.round(n * 100) / 100);

/** One path for many equal dots. Zero-length strokes with round caps: about nine bytes a dot. */
export const dots = (pts, r, cls = 'k') => pts.length ? `<path class="${cls}" stroke-width="${f(r * 2)}" d="${pts.map(([x, y]) => `M${f(x)} ${f(y)}h0`).join('')}"/>` : '';
/** Rings: a dot with a smaller dot of the ground colour on top. */
export const rings = (pts, r, w = r * .24, cls = 'k') => dots(pts, r, cls) + dots(pts, r - w, 'g');
export const mark = (kind, pts, r) => kind === 'o' ? rings(pts, r) : kind === 'mo' ? rings(pts, r, r * .24, 'm') : dots(pts, kind === 'q' ? r * .42 : r, kind === 'q' ? 'q' : kind);

export const svg = (w, h, body, label, cls = '') => `<svg class="dz${cls ? ' ' + cls : ''}" viewBox="0 0 ${f(w)} ${f(h)}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${body}</svg>`;

/** Lay groups of dots into a grid. by:'col' fills columns top to bottom, so a bar grows sideways. */
export function field(groups, { cols, high, p = 10, r = p * .4, w, label, by = high ? 'col' : 'row', cls, pad = p * .1 } = {}) {
  const n = groups.reduce((s, g) => s + g[1], 0);
  const C = cols || Math.ceil(n / high), at = i => by === 'col'
    ? [((i / high) | 0) * p + p / 2, (i % high) * p + p / 2] : [(i % C) * p + p / 2, ((i / C) | 0) * p + p / 2];
  let i = 0, out = '';
  for (const [kind, k] of groups) { const whole = Math.floor(k + 1e-9), part = k - whole, pts = [];
    for (let j = 0; j < whole; j++) pts.push(at(i++));
    out += mark(kind, pts, r);
    if (part > .12) out += mark(kind, [at(i++)], r * Math.sqrt(part)); }  // a part-dot, by area
  const W = w || C * p, H = (high || Math.ceil(n / C)) * p;
  return svg(W, H, out, label, cls);
}

/** Rows of dots on one scale. rows: [label, value, shown, kind?, note?]. per: what one dot is worth. */
export function dotbars(rows, { per, high = 4, p = 10, unit }) {
  const cols = Math.max(...rows.map(r => Math.ceil(r[1] / per / high)));
  return `<div class="dbars">${rows.map(([l, v, d, k = 'k', note]) => `<div class="dbar"><span class="dl">${l}${note ? `<small>${note}</small>` : ''}</span>` +
    `<span class="dv">${field([[k, v / per]], { high: Math.min(high, Math.max(1, Math.ceil(v / per - .12))), p, w: cols * p })}</span><b>${d}</b></div>`).join('')}</div>${unit ? key([['k', unit]]) : ''}`;
}

/** n of a group, one dot each. rows: [label, groups, shown]. */
export function tally(rows, { of, p = 10, r = p * .4 }) {
  return `<div class="dbars tally">${rows.map(([l, g, d]) => { const used = g.reduce((s, x) => s + x[1], 0);
    return `<div class="dbar"><span class="dl">${l}</span><span class="dv">${field(used < of ? [...g, ['o', of - used]] : g, { cols: of, p, r })}</span><b>${d}</b></div>`; }).join('')}</div>`;
}

export const key = items => `<p class="dkey">${items.map(([k, t]) => `<span>${svg(10, 10, mark(k, [[5, 5]], 4.2))}<em>${t}</em></span>`).join('')}</p>`;

/** A figure: a plain title that says what it shows, the drawing, then the note. */
export const figure = (id, title, body, note, cls = '') => `<figure class="fg${cls ? ' ' + cls : ''}" id="fig-${id}">${title ? `<p class="fgt">${title}</p>` : ''}${body}${note ? `<figcaption>${note}</figcaption>` : ''}</figure>`;

/** A halftone picture: f(x,y) in [-1,1] gives how full each dot is. */
export function tone(fn, n, { size = 100, hot, label, clip } = {}) {
  const s = size / n, by = {}; let h = null, best = 9;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) / n * 2 - 1, y = (j + .5) / n * 2 - 1, v = Math.min(1, Math.max(0, fn(x, y)));
    if (clip && !clip(x, y)) continue;
    const d = [(i + .5) * s, (j + .5) * s], k = Math.round((.14 + .86 * v) * 8) / 8;
    if (hot) { const q = Math.hypot(x - hot[0], y - hot[1]); if (q < best) { best = q; h = d; } }
    (by[k] ||= []).push(d);
  }
  return svg(size, size, Object.entries(by).map(([k, pts]) => dots(pts.filter(q => q !== h), k * s * .46)).join('') + (h ? dots([h], s * .47, 'h') : ''), label);
}
