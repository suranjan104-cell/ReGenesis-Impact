/* The four report tools.
   Run:  node test/reports.mjs

   Each framework's form has to be on screen when it is picked. Three of the
   four once sat inside the hidden IFRS S2 container, so they showed nothing. */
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
const out = { errs: [], panels: {} };
const done = () => document.body.setAttribute('data-r', btoa(unescape(encodeURIComponent(JSON.stringify(out)))));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const frame = document.querySelector('iframe');
const FIRST = { ifrs2: 'c-name', gri: 'gri-org-name', assb: 'assb-gov-body', cdp: 'cdp-c1-board' };
(async () => {
  try {
    localStorage.clear();
    await new Promise(res => { frame.onload = res; frame.src = '/index.html#issb'; });
    const w = frame.contentWindow, d = w.document;
    w.addEventListener('error', e => out.errs.push(e.message));
    for (let i = 0; i < 100 && typeof w.srSwitchFw !== 'function'; i++) await sleep(100);
    for (const fw of Object.keys(FIRST)) {
      w.srSwitchFw(fw);
      const el = d.getElementById(FIRST[fw]);
      out.panels[fw] = !!el && el.getBoundingClientRect().width > 0;
    }
  } catch (e) { out.errs.push(String(e && e.stack || e)); }
  done();
})();`;

const srv = await serve(ROOT, { routes: {
  '/__probe.html': ['text/html', `<!doctype html><body><iframe width="1280" height="900"></iframe><script>${probe}</script></body>`],
} });
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? '  ✓' : '  ✗'} ${msg}`); if (!ok) failed++; };
try {
  const { stdout } = await promisify(execFile)(CHROME, ['--headless', '--no-sandbox', '--disable-gpu',
    '--window-size=1300,950', '--virtual-time-budget=60000', '--dump-dom', `${srv.origin}/__probe.html`],
    { maxBuffer: 1 << 27, timeout: 150000 });
  const m = stdout.match(/data-r="([^"]+)"/);
  if (!m) throw new Error('probe did not report');
  const r = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));

  console.log('Report forms');
  for (const [fw, ok] of Object.entries(r.panels)) check(ok, `${fw}: form is on screen when picked`);
  check(Object.keys(r.panels).length === 4, 'all four frameworks were checked');
  check(r.errs.length === 0, `no script errors${r.errs.length ? ': ' + r.errs.join(' | ') : ''}`);
} finally {
  await srv.close();
}
console.log(failed ? `\n✗ ${failed} failed` : '\n✓ report tools pass');
process.exit(failed ? 1 : 0);
