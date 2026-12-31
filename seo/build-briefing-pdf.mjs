#!/usr/bin/env node
/* Prints a built briefing page to A4.  node seo/build-briefing-pdf.mjs <slug>
     reads  research/<slug>.html      writes research/<slug>.pdf
   The PDF is the web page laid out again, not a second copy of the words.
   seo/briefing/print.js does the pagination inside the page and leaves a
   report on <html>; anything it could not place fails this build. */
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { serve } from '../test/lib/serve.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), slug = process.argv[2];
if (!slug || !existsSync(join(root, 'research', `${slug}.html`))) { console.error('usage: node seo/build-briefing-pdf.mjs <slug>   (build the page first)'); process.exit(2); }
let html = readFileSync(join(root, 'research', `${slug}.html`), 'utf8');
const mast = html.match(/<div class="mast">[\s\S]*?<article/)[0], pick = re => (mast.match(re) || [, ''])[1].trim();
const [date, ...meta] = pick(/<p class="meta">([\s\S]*?)<\/p><\/div>\s*<div class="mast-art">/).split('. ');
const B = { slug, title: pick(/<h1[^>]*>([\s\S]*?)<\/h1>/).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), h1: pick(/<h1[^>]*>([\s\S]*?)<\/h1>/), dek: pick(/<\/h1>\s*<p>([\s\S]*?)<\/p>/), date, meta: meta.join('. ').replace(/\.$/, ''),
  key: pick(/<div class="mast-art">[\s\S]*?<\/svg><p class="meta">([\s\S]*?)<\/p>/), contents: true };
html = html.replace('<html lang="en">', '<html lang="en" data-theme="light">').replace(/<script>try\{var t=localStorage[\s\S]*?<\/script>/, '').replace(/<script src="\.\.\/scripts\/briefing\.js"[^>]*><\/script>/, '')
  .replace('</head>', `<style>${readFileSync(join(root, 'seo/briefing/print.css'), 'utf8')}</style></head>`)
  .replace('</body>', `<script>window.BRIEFING=${JSON.stringify(B).replace(/</g, '\\u003c')}</script><script src="/__print.js"></script></body>`);
const CHROME = [process.env.CHROME, '/opt/pw-browsers/chromium', '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => p && existsSync(p));
if (!CHROME) { console.error('✗ no Chromium found: set CHROME=/path/to/chrome'); process.exit(1); }
const out = join(root, 'research', `${slug}.pdf`), url = `/research/__print-${slug}.html`;
const srv = await serve(root, { routes: { [url]: ['text/html', html], '/__print.js': ['text/javascript', readFileSync(join(root, 'seo/briefing/print.js'), 'utf8')] } });
const run = (...a) => promisify(execFile)(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--no-first-run', '--window-size=900,1200', '--virtual-time-budget=20000', ...a, srv.origin + url], { timeout: 120000, maxBuffer: 1 << 26 });
let report;
try {
  const { stdout } = await run('--dump-dom');
  report = JSON.parse((stdout.match(/data-report="([^"]*)"/) || [, '{"pages":0,"warn":["the page engine did not finish"],"fill":[]}'])[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
  await run('--run-all-compositor-stages-before-draw', '--no-pdf-header-footer', '--generate-pdf-document-outline', `--print-to-pdf=${out}`);
} finally { await srv.close(); }
console.log(`${report.warn.length ? '✗' : '✓'} research/${slug}.pdf: ${report.pages} pages, ${(statSync(out).size / 1024).toFixed(0)} KB. Fill ${report.fill.join(' ')}`);
if (readFileSync(out).includes('http://127.0.0.1')) report.warn.push('a link in the PDF points at this machine');
if (report.warn.length) { console.error('  ' + report.warn.join('\n  ')); process.exit(1); }
