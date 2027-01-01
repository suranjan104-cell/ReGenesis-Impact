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

/* POST /api/ask: who may call it, what it sends the model, and how it fails. */
{
  const lib = readFileSync(`${ROOT}/knowledge/library.json`, 'utf8'), [one, two] = JSON.parse(lib).passages;
  const assets = { fetch: async req => new URL(req.url).pathname === '/knowledge/library.json' ? new Response(lib) : env.ASSETS.fetch(req) };
  const calls = [];
  const ai = run => ({ run: async (model, input) => { calls.push({ model, input }); return run(model); } });
  const stream = () => new Response('data: {"choices":[{"delta":{"content":"Yes [1]."}}]}\n\ndata: [DONE]\n\n').body;
  const post = (body, { AI = ai(stream), origin = ORIGIN, method = 'POST', limit, ...rest } = {}) => worker.fetch(new Request(ORIGIN + '/api/ask', {
    method, headers: { ...(origin ? { Origin: origin } : {}), 'Content-Type': 'application/json' }, ...(method === 'POST' ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  }), { ASSETS: assets, AI, ...(limit === undefined ? {} : { ASK_LIMIT: { limit: async () => ({ success: limit }) } }), ...rest });
  const good = { task: 'ask', question: 'What applies?', ids: [one.id, two.id] };
  const want = async (name, res, status, error) => {
    res = await res; const body = await res.text();
    if (res.status !== status) fail.push(`ask, ${name}: expected ${status}, got ${res.status}`);
    if (error && JSON.parse(body).error !== error) fail.push(`ask, ${name}: expected "${error}", got ${body}`);
    if (!res.headers.get('x-frame-options') || res.headers.get('cache-control') !== 'no-store') fail.push(`ask, ${name}: missing headers`);
    return body;
  };
  const body = await want('a good question', post(good), 200);
  if (!body.includes('Yes [1].')) fail.push('ask: the answer was not streamed through');
  const user = calls[0].input.messages[1].content;
  if (!user.includes(`[1] ${one.title}`) || !user.includes(`[2] ${two.title}`) || !user.includes('What applies?')) fail.push('ask: passages are not numbered in the order the reader sees');
  await want('another website', post(good, { origin: 'https://example.com' }), 403, 'origin');
  await want('no origin', post(good, { origin: '' }), 403, 'origin');
  await want('GET', post(null, { method: 'GET' }), 405, 'method');
  await want('the mirror asking first', post(null, { method: 'OPTIONS', origin: 'https://suranjan104-cell.github.io' }), 204);
  await want('not JSON', post('{'), 400, 'request');
  await want('no passages', post({ ...good, ids: [] }), 400, 'request');
  await want('an unknown task', post({ ...good, task: 'constructor' }), 400, 'request');
  await want('a passage that no longer exists', post({ ...good, ids: [one.id, 'gone'] }), 409, 'library-changed');
  await want('far too much text', post({ ...good, question: 'x'.repeat(70000) }), 413, 'too-long');
  await want('too many questions', post(good, { limit: false }), 429, 'busy');
  await want('no model bound', post(good, { AI: null }), 503, 'unavailable');
  await want('the daily allowance used up', post(good, { AI: ai(() => { throw new Error('3036: you have used up your daily free allocation'); }) }), 429, 'daily-limit');
  calls.length = 0;
  await want('the first model down', post(good, { AI: ai(m => { if (m.endsWith('120b')) throw new Error('3040: capacity'); return stream(); }) }), 200);
  if (calls.length !== 2) fail.push(`ask: a failed model should hand over to the next one (${calls.length} tried)`);
  await want('every model down', post(good, { AI: ai(() => { throw new Error('5028: deprecated'); }) }), 503, 'unavailable');
}

if (fail.length) {
  console.error(`✗ worker — ${fail.length} problem${fail.length > 1 ? 's' : ''}:`);
  for (const f of fail) console.error('  - ' + f);
  process.exit(1);
}
console.log(`  ✓ worker — ${urls.length} sitemap URLs answer 200 without redirects; old links, directories and missing pages behave; no page loads code from another host; the assistant answers only us and fails with a reason`);
