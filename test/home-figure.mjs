/* The homepage's worked example, checked against the factor register.
   Run:  node test/home-figure.mjs

   The front page says every number opens, and shows one opening. The amounts
   are invented; the factors, publishers, years and confidence grades are not.
   They are typed in scripts/home.js, again in the table under the figure and
   again in the story beside it, so this holds all three to the register and to
   each other. If a factor is re-sourced, the example has to be redone. */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('..', import.meta.url).pathname;
const html = readFileSync(ROOT + 'index.html', 'utf8');
const register = new Map(JSON.parse(readFileSync(ROOT + 'knowledge/factors.json', 'utf8')).factors.map(f => [f.id, f]));
const fail = [];

// Run the script far enough to read its data; nothing here draws.
const quiet = { matches: false, addEventListener() {} };
const win = { matchMedia: () => quiet, addEventListener() {} };
const doc = { readyState: 'loading', addEventListener() {}, getElementById: () => null, documentElement: {} };
vm.runInNewContext(readFileSync(ROOT + 'scripts/home.js', 'utf8'),
  { window: win, document: doc, MutationObserver: class { observe() {} } });
const { lines, total } = win.RG_FIGURE || {};
if (!lines || lines.length !== 9) { console.error('✗ homepage figure — no example data found in scripts/home.js'); process.exit(1); }

const say = n => n.toLocaleString('en-AU');
let exact = 0;
for (const l of lines) {
  const f = register.get(l.id);
  if (!f) { fail.push(`${l.id} is not in the register`); continue; }
  const t = l.amount * l.k * f.value;
  exact += t;
  if (Math.round(t) !== l.t) fail.push(`${l.name}: ${l.amount} × ${f.value} is ${t.toFixed(1)} t, the page says ${l.t}`);
  if (l.conf !== f.confidence) fail.push(`${l.name}: the register grades it ${f.confidence}, the page says ${l.conf}`);
  const unsourced = f.source.publisher === 'Not established';
  if (l.weak !== unsourced) fail.push(`${l.name}: flagged ${l.weak}, but the register's publisher is "${f.source.publisher}"`);
  if (!unsourced && !l.src.startsWith(f.source.publisher.split(/[ ,(]/)[0])) fail.push(`${l.name}: the page credits "${l.src}", the register "${f.source.publisher}"`);
  if (!unsourced && !l.src.endsWith(String(f.vintage))) fail.push(`${l.name}: the page dates it "${l.src}", the register ${f.vintage}`);
  // The factor as printed, and the amount as printed, are the ones multiplied.
  const printed = Number(l.fx.replace(/,/g, '').match(/[\d.]+/)[0]);
  if (![1, 1000].some(k => Math.abs(printed * k - f.value) < 1e-9)) fail.push(`${l.name}: prints a factor of ${printed}, the register has ${f.value}`);
  const m = l.act.replace(/,/g, '').match(/([\d.]+)(m?)/), amount = Number(m[1]) * (m[2] ? 1e6 : 1);
  if (![1, 1000, 1e6].some(k => Math.abs(l.amount * k - amount) < 1e-6 * amount)) fail.push(`${l.name}: prints "${l.act}" but computes with ${l.amount}`);
}
const sum = f => lines.filter(f).reduce((a, l) => a + l.t, 0);
if (sum(() => true) !== total) fail.push(`the lines add up to ${sum(() => true)}, the figure says ${total}`);
if (Math.round(exact) !== total) fail.push(`unrounded, the lines come to ${exact.toFixed(1)}, the figure says ${total}`);

const from = html.indexOf('<section class="fig"'), to = html.indexOf('</section>', from);
const part = html.slice(from, to), text = part.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const story = part.slice(0, part.indexOf('id="fig-table"')).replace(/<[^>]+>/g, ' ');
for (const [what, n] of [['total', total], ['Scope 1', sum(l => l.scope === 1)], ['Scope 2', sum(l => l.scope === 2)],
  ['Scope 3', sum(l => l.scope === 3)], ['unsourced', sum(l => l.weak)]])
  if (!story.includes(say(n))) fail.push(`the story never says ${say(n)}, the ${what} figure`);

// The table under the figure is the text version of the drawing.
const after = html.slice(from), rows = [...after.slice(after.indexOf('id="fig-table"')).split('</table>')[0].matchAll(/<tr>(<td>.*?)<\/tr>/g)]
  .map(r => [...r[1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(c => c[1]));
if (rows.length !== lines.length) fail.push(`the table has ${rows.length} lines, the figure ${lines.length}`);
rows.forEach((r, i) => {
  const l = lines[i], want = [String(l.scope), `${l.name}, ${l.act}`, l.fx, l.src, l.conf[0].toUpperCase() + l.conf.slice(1), say(l.t)];
  want.forEach((w, k) => { if (r[k] !== w) fail.push(`table line ${i + 1} says "${r[k]}", the figure "${w}"`); });
});
if (!/example company/.test(text)) fail.push('the figure no longer says that the company is an example');

if (fail.length) { console.error(`✗ homepage figure — ${fail.length} problem(s):`); fail.forEach(f => console.error('  - ' + f)); process.exit(1); }
console.log(`  ✓ homepage figure — ${lines.length} lines, ${say(total)} t, every factor, publisher, grade and total as registered`);
