/* Work must survive closing the page.
   Run:  node test/persistence.mjs

   Typed fields are saved by the shared field saver. The ESRS tool also holds
   choices made by clicking — materiality, disclosure statuses, Taxonomy rows
   and tags — which used to live in memory only, while the page said changes
   were saved. This makes those choices, reloads, and checks they are there;
   then checks that loading a worked example never overwrites them. */
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { serve } from './lib/serve.mjs';

const CHROME = [process.env.CHROME, process.env.PUPPETEER_EXECUTABLE_PATH,
  '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'].filter(Boolean).find(existsSync);
if (!CHROME) { console.error('✗ no Chromium found — set CHROME'); process.exit(1); }
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');

const probe = `
const out = { errs: [] };
const done = () => document.body.setAttribute('data-r', btoa(unescape(encodeURIComponent(JSON.stringify(out)))));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const frame = document.querySelector('iframe');
async function open(tag) {
  await new Promise(res => { frame.onload = res; frame.src = '/index.html?' + tag + '#esrs'; });
  const w = frame.contentWindow;
  w.addEventListener('error', e => out.errs.push(e.message));
  w.confirm = () => true;
  for (let i = 0; i < 100 && !w.document.querySelector('#es-cases .es-case'); i++) await sleep(100);
  return w;
}
// What the reader sees, not what is in storage.
function seen(w) {
  const d = w.document, q = s => d.querySelector(s);
  const on = s => !!(q(s) && q(s).classList.contains('on'));
  return {
    material: on('[onclick="esrsMat(\\'ESRS E1\\',\\'i\\',true)"]'),
    status: [...d.querySelectorAll('.es-dr-sw button.on')].filter(b => (b.getAttribute('onclick') || '').includes("'done'")).length,
    rows: [...d.querySelectorAll('#es-tx-rows input[type=text]')].map(e => e.value),
    tags: [...d.querySelectorAll('[onclick^="esrsTagToggle"].on')].length,
    note: !!(q('#es-saved') && !q('#es-saved').hidden),
  };
}
(async () => {
  try {
    localStorage.clear();
    let w = await open('a');
    out.fresh = seen(w);
    const code = w.document.querySelector('[onclick^="esrsMat("]').getAttribute('onclick').match(/esrsMat\\('([^']+)'/)[1];
    out.code = code;
    w.esrsMat(code, 'i', true);
    const dr = w.document.querySelector('[onclick^="esrsDrSet("][onclick$="\\'done\\')"]');
    dr.click();
    w.esrsTxAdd();
    const name = w.document.querySelector('#es-tx-rows input[type=text]');
    name.value = 'Heat pump manufacture'; name.dispatchEvent(new w.Event('change'));
    w.document.querySelector('[onclick^="esrsTagToggle("]').click();
    out.made = seen(w);
    out.after = seen(await open('b'));
    w = frame.contentWindow;
    w.esrsCaseLoad(w.document.querySelector('#es-cases button').getAttribute('onclick').match(/'([^']+)'/)[1]);
    w.esrsTxAdd();
    out.inCase = seen(w);
    w.esrsCaseClear();
    out.cleared = seen(w);
    out.again = seen(w = await open('c'));
    w.esrsReset();
    out.reset = seen(await open('d'));
  } catch (e) { out.threw = String(e && e.stack || e); }
  done();
})();
`;

const srv = await serve(ROOT, { routes: {
  '/__persist.html': ['text/html; charset=utf-8', '<!DOCTYPE html><meta charset="utf-8"><body><iframe width="1200" height="800"></iframe><script src="/__persist.js"></script>'],
  '/__persist.js': ['text/javascript', probe],
} });
let dom;
try {
  ({ stdout: dom } = await promisify(execFile)(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--virtual-time-budget=90000', '--dump-dom', `${srv.origin}/__persist.html`], { maxBuffer: 1 << 28 }));
} finally { await srv.close(); }

const m = dom.match(/data-r="([A-Za-z0-9+/=]+)"/);
if (!m) { console.error("✗ persistence — the probe did not report"); if (process.env.DEBUG) console.error(dom.slice(0, 600)); process.exit(1); }
const r = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));
const fail = [];
const want = (label, got) => {
  if (!got) return fail.push(`${label}: not reached`);
  if (got.status < 1) fail.push(`${label}: the disclosure status is gone`);
  if (!got.rows.includes('Heat pump manufacture')) fail.push(`${label}: the Taxonomy row is gone`);
  if (got.tags < 1) fail.push(`${label}: the tag is gone`);
  if (!got.material) fail.push(`${label}: the materiality choice is gone`);
};
if (r.threw) fail.push('probe threw — ' + r.threw);
if (r.fresh && (r.fresh.rows.length || r.fresh.note)) fail.push('a first visit already shows saved work');
want('after reload', r.after);
if (r.inCase && r.inCase.rows.includes('Heat pump manufacture')) fail.push('a worked example kept the reader\'s row on screen');
want('after clearing a worked example', r.cleared);
want('after reload following a worked example', r.again);
if (r.reset && (r.reset.rows.length || r.reset.status || r.reset.tags || r.reset.note)) fail.push('"Clear it" left saved work behind');
for (const e of r.errs || []) fail.push('console error — ' + e);

if (fail.length) {
  console.error(`✗ persistence — ${fail.length} problem${fail.length > 1 ? 's' : ''}:`);
  for (const f of fail) console.error('  - ' + f);
  process.exit(1);
}
console.log('  ✓ persistence — ESRS choices survive a reload, worked examples never overwrite them, and "Clear it" removes them');
