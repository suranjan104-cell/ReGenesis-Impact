/* Charts for the data-driven briefings, in the same dots as every other
   figure (seo/briefing/kit.mjs). Each chart says what one dot is worth, sits
   on one scale, labels its values in ink, and ships the numbers as a table.
   A percentage is fifty dots of two points each; a count is one dot each; an
   amount uses the "per" and "dot" the data file gives it. */
import { esc, field, key, figure, svg, dots } from './briefing/kit.mjs';
export { esc };

/* Series tones by the colour name the data file uses. Order of strength: ink,
   the deeper sky, then a ring, so a series never depends on hue alone. */
const TONE = { 'var(--eu)': 'k', 'var(--neutral)': 'm', 'var(--au)': 'o', 'var(--sg)': 'mo' };
const tone = c => TONE[c] || 'k';

/** One row's dots. Out of a fixed total the rest is drawn too; otherwise columns fill top to bottom. */
function row(v, kind, S, text) {
  if (S.of) { const k = v / S.per, rest = Math.floor(S.of - k + 1e-6), whole = Math.floor(k + 1e-9), part = k - whole;
    return field([[kind, whole], ...(part > .12 ? [[kind, part]] : part > 0 ? [[S.rest, 1]] : []), [S.rest, rest]].filter(g => g[1] > 0), S.of > 30 ? { high: 2, label: text } : { cols: S.of, label: text }); }
  const n = v / S.per, high = Math.min(S.high, Math.max(1, Math.ceil(n - .12)));
  return field([[kind, n]], { high, w: S.cols * 10, label: text });
}
function scale({ max, per, high = 1 }, values) {
  if (max === 100) return { of: 50, per: 2, rest: 'q' };
  if (max && Number.isInteger(max) && max > 1) return { of: max, per: 1, rest: 'o' };
  if (!per) throw new Error('chart needs "per": what one dot is worth');
  return { per, high, cols: Math.max(...values.map(v => Math.ceil(v / per / high))) };
}
const line = (label, art, shown, cite = '') => `<div class="dbar"><span class="dl">${label}${cite}</span><span class="dv">${art}</span><b>${shown}</b></div>`;
const wrap = (o, body, items, table) => figure(o.id, esc(o.title), body + (items.length ? key(items) : ''), o.caption ? esc(o.caption) : '', 'data') .replace(/<\/figure>$/, `${table}</figure>`).replace(`id="fig-${o.id}"`, `id="${o.id}"`);
const unitOf = (o, S) => o.dot || (o.max === 100 ? 'One dot is 2%' : o.max ? 'One dot is one company' : '');

/** rows: [{ label, value, display, color?, cite }] */
export function bars(o) {
  const { rows, legend, max } = o, table = tableOf(['', o.title], rows.map(r => [r.label, r.display]));
  if (max === 1) return wrap(o, `<div class="dbars">${rows.map(r => { const at = Math.round(r.value * 50), xs = [...Array(51).keys()];   // a place on a line from 0 to 1
    return line(esc(r.label), svg(510, 14, dots(xs.filter(x => x !== at).map(x => [x * 10 + 5, 7]), 1.4, 'q') + dots([[at * 10 + 5, 7]], 6.6, 'k'), `${r.label}: ${r.display}`), esc(r.display), r.cite); }).join('')}</div>`, [['k', 'Where the two providers land, from 0 on the left to 1 on the right']], table);
  const S = scale(o, rows.map(r => r.value)), u = unitOf(o, S);
  const items = legend ? legend.map((l, i) => [tone(l.color), esc(l.label) + (i ? '' : '')]) : [['k', u]];
  if (legend && u) items.push(['q', u]);
  if (!legend && o.max > 1 && o.max !== 100) items.push(['o', 'The rest of the group']);
  return wrap(o, `<div class="dbars">${rows.map(r => line(esc(r.label), row(r.value, tone(r.color), S, `${r.label}: ${r.display}`), esc(r.display), r.cite)).join('')}</div>`, items, table);
}

/** series: [{ key, label, color }]; rows: [{ label, cite, values: { key: { value, display } } }]
    With nest: [part, whole], one row per label: the part solid, the rest of the whole hollow. */
export function grouped(o) {
  const { series, rows, nest } = o, table = tableOf(['', ...series.map(s => s.label)], rows.map(r => [r.label, ...series.map(s => r.values[s.key]?.display ?? 'Not given')]));
  const S = scale(o, rows.flatMap(r => Object.values(r.values).map(v => v.value))), u = unitOf(o, S);
  if (nest) { const [p, w] = nest, by = Object.fromEntries(series.map(s => [s.key, s]));
    return wrap(o, `<div class="dbars">${rows.map(r => { const a = r.values[p], b = r.values[w], n = Math.round(a.value / S.per), all = b ? Math.round(b.value / S.per) : n;
      return line(esc(r.label), field([['k', n], ['o', all - n]], { high: S.high, w: S.cols * 10, label: `${r.label}: ${a.display}${b ? ' of ' + b.display : ''}` }), `${esc(a.display)}${b ? `<small>of ${esc(b.display)}</small>` : ''}`, r.cite); }).join('')}</div>`,
    [['k', esc(by[p].label)], ['o', esc(o.restLabel)], ['q', u]], table); }
  return wrap(o, `<div class="dbars grp">${rows.map(r => `<p class="gl">${esc(r.label)}${r.cite || ''}</p>` + series.filter(s => r.values[s.key]).map(s => { const v = r.values[s.key];
    return line(esc(s.label), row(v.value, tone(s.color), S, `${r.label}, ${s.label}: ${v.display}`), esc(v.display)); }).join('')).join('')}</div>`, [...series.map(s => [tone(s.color), esc(s.label)]), ['q', u]], table);
}

/** One whole split into parts. segments: [{ key, label, color }]; rows: [{ label, parts, shown, cite }] */
export function stacked(o) {
  const { segments, rows } = o, kinds = ['k', 'm', 'o', 'mo', 'q'], r = rows[0], table = tableOf(['', ...segments.map(s => s.label)], rows.map(x => [x.label, ...segments.map(s => x.shown[s.key] ?? '')]));
  if (rows.length !== 1) throw new Error('stacked draws one whole');
  if (o.of) { const n = s => Math.round(r.parts[s.key] / 100 * o.of);   // countable parts: a row each
    if (segments.reduce((t, s) => t + n(s), 0) !== o.of) throw new Error(`${o.id}: parts do not add to ${o.of}`);
    return wrap(o, `<div class="dbars">${segments.map(s => line(esc(s.label), field([[s.tone || 'k', n(s)], ['q', o.of - n(s)]], { cols: o.of, label: `${s.label}: ${r.shown[s.key]}` }), String(n(s)))).join('')}</div>`, [['k', o.dot]], table); }
  return wrap(o, `<div class="whole">${field(segments.map((s, i) => [kinds[i], r.parts[s.key]]), { high: 4, label: segments.map(s => `${s.label}: ${r.shown[s.key]}`).join('; ') })}</div><div class="wl">${segments.map((s, i) => `<div>${svg(10, 10, kindDot(kinds[i]))}<b>${r.shown[s.key]}</b><span>${esc(s.label)}</span></div>`).join('')}</div>${r.cite ? `<p class="gl">${esc(r.label)}${r.cite}</p>` : ''}`, [['q', o.dot || 'One dot is 1%']], table);
}
const kindDot = k => field([[k, 1]], { cols: 1, p: 10, r: 4.4 }).replace(/^<svg[^>]*>|<\/svg>$/g, '');

/** Headline figures. */
export const tiles = list => `<div class="tiles">${list.map(t => `<div class="tile"><b>${esc(t.value)}</b><span>${esc(t.label)}${t.cite || ''}</span></div>`).join('')}</div>`;

const tableOf = (head, rows) => `<details class="as-table"><summary>Show as a table</summary><table>
    <thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody>
  </table></details>`;
