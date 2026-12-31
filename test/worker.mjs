/* The Cloudflare Worker, against a stand-in for the asset layer that behaves
   like `html_handling: "none"`: exact files only, 404 otherwise.
   Run:  node test/worker.mjs */
import { existsSync, statSync, readFileSync } from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
// worker.js is an ES module in a package that is not typed as one (deck/*.js is
// CommonJS), so load its source as a module explicitly.
const { default: worker } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(`${ROOT}/worker.js`, 'utf8')));
const env = {
  ASSETS: {
    async fetch(req) {
      const path = new URL(req.url).pathname;
      const file = ROOT + path;
      const ok = existsSync(file) && statSync(file).isFile();
      return new Response(ok && req.method !== 'HEAD' ? 'file' : null, { status: ok ? 200 : 404 });
    },
  },
};
const ORIGIN = 'https://regenesisimpact.in';
const get = path => worker.fetch(new Request(ORIGIN + path), env);
const fail = [];

/* Every URL in the sitemap answers 200 on its own address, with no redirect. */
const urls = [...readFileSync(`${ROOT}/sitemap.xml`, 'utf8').matchAll(/<loc>https:\/\/regenesisimpact\.in([^<]*)<\/loc>/g)].map(m => m[1]);
for (const u of urls) {
  // Files with an extension never reach the Worker in production; check them too.
  const res = await get(u);
  if (res.status !== 200) fail.push(`${u} answered ${res.status}`);
}

const expect = async (path, status, location) => {
  const res = await get(path);
  if (res.status !== status) fail.push(`${path}: expected ${status}, got ${res.status}`);
  if (location && res.headers.get('location') !== ORIGIN + location) fail.push(`${path}: expected redirect to ${location}, got ${res.headers.get('location')}`);
  if (!res.headers.get('x-frame-options')) fail.push(`${path}: no security headers`);
};
await expect('/', 200);
await expect('/app', 301, '/app/');
await expect('/research', 301, '/research/');
await expect('/guides/scope-3-emissions-guide', 301, '/guides/scope-3-emissions-guide.html');
await expect('/guides/brsr-core-assurance-india.html', 301, '/guides/sustainability-assurance-issa-5000.html');
await expect('/research/financed-emissions.html', 301, '/research/the-denominator-problem.html');
await expect('/nope', 404);
await expect('/nope/', 404);
await expect('/guides/nope.html', 404);
if (!existsSync(`${ROOT}/404.html`)) fail.push('404.html is missing');

/* Development files stay out of the published site. */
const ignore = readFileSync(`${ROOT}/.assetsignore`, 'utf8').split('\n');
for (const need of ['test', 'worker.js', '*.md', '*.sql', 'workspace-app', 'platform-app'])
  if (!ignore.includes(need)) fail.push(`.assetsignore no longer excludes ${need}`);

/* The privacy promise: no page loads code or styling from another host, so
   visiting tells no third party. Libraries live in vendor/. */
const pages = ['index.html', '404.html', 'privacy.html', 'terms.html', 'app/index.html', 'platform/index.html', 'research/index.html', 'esrs/index.html'];
for (const f of pages) {
  const html = readFileSync(`${ROOT}/${f}`, 'utf8');
  for (const m of html.matchAll(/<script[^>]+src=["'](https?:\/\/[^"']+)|<link[^>]+rel=["'](?:stylesheet|preload|modulepreload)["'][^>]*href=["'](https?:\/\/[^"']+)|\.(?:src|href)\s*=\s*'(https?:\/\/[^']+\.(?:js|css|mjs))'/g))
    fail.push(`${f} loads from another host: ${m[1] || m[2] || m[3]}`);
}

if (fail.length) {
  console.error(`✗ worker — ${fail.length} problem${fail.length > 1 ? 's' : ''}:`);
  for (const f of fail) console.error('  - ' + f);
  process.exit(1);
}
console.log(`  ✓ worker — ${urls.length} sitemap URLs answer 200 without redirects; old links, directories and missing pages behave; no page loads code from another host`);
