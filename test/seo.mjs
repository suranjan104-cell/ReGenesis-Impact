/* SEO and AI-discoverability invariants.
   Run:  node test/seo.mjs

   These are the things that break silently: a page drops out of the sitemap, a
   canonical points at the wrong URL, structured data stops parsing, an OG image
   goes missing, or a crawler directive quietly starts excluding the AI agents
   the site deliberately allows. None of it shows up in a browser.

   It checks facts about files, not rankings. Nothing here can tell you whether
   the site ranks — only whether the things that make ranking possible are
   present and consistent. */
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const SITE = 'https://regenesisimpact.in';
const fail = [];
const read = p => readFileSync(join(ROOT, p), 'utf8');

// ── every indexable page, and what it must carry ──────────────────────
const PAGES = [
  'index.html', 'esrs/index.html', 'research/index.html',
  // The built workspace. Its static #root content is what crawlers that do
  // not run JavaScript read, so it is held to the same bar as every page.
  'app/index.html',
  'research/australia-climate-methodology-benchmark.html', 'research/the-denominator-problem.html',
  'research/from-ledger-to-forecast.html', 'research/emission-factor-register.html',
  'privacy.html', 'terms.html',
  ...readdirSync(join(ROOT, 'guides')).filter(f => f.endsWith('.html')).map(f => `guides/${f}`),
];

for (const p of PAGES) {
  if (!existsSync(join(ROOT, p))) { fail.push(`${p}: missing`); continue; }
  const h = read(p);
  const has = (re, what) => { if (!re.test(h)) fail.push(`${p}: no ${what}`); };

  has(/<title>[^<]{15,140}<\/title>/, 'usable <title> (15–140 chars)');
  has(/<meta name="description" content="[^"]{60,320}"/, 'meta description (60–320 chars)');
  has(/<link rel="canonical" href="https:\/\/regenesisimpact\.in\/[^"]*"/, 'canonical');
  has(/<meta property="og:title"/, 'og:title');
  has(/<meta property="og:description"/, 'og:description');
  has(/<meta property="og:image"/, 'og:image');
  has(/<h1[^>]*>/, 'h1');

  // A canonical pointing at the wrong page de-indexes it, and copy-pasting a
  // template is exactly how that happens.
  const canon = (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  if (canon) {
    const expect = p === 'index.html' ? `${SITE}/`
                 : p.endsWith('/index.html') ? `${SITE}/${p.replace(/index\.html$/, '')}`
                 : `${SITE}/${p}`;
    if (canon !== expect) fail.push(`${p}: canonical is ${canon}, should be ${expect}`);
  }

  /* Exactly one h1 per page — except index.html, which is a single-file app
     holding thirteen routes, each with its own h1 and only one ever visible.
     There the meaningful assertion is that the homepage route has exactly one. */
  if (p === 'index.html') {
    const home = h.slice(h.indexOf('id="page-home"'), h.indexOf('<div class="page" id="page-issb"'));
    const n = (home.match(/<h1[\s>]/g) || []).length;
    if (n !== 1) fail.push(`${p}: the home route has ${n} h1 elements, expected 1`);
  } else {
    const h1s = (h.match(/<h1[\s>]/g) || []).length;
    if (h1s !== 1) fail.push(`${p}: ${h1s} h1 elements, expected 1`);
  }

  // Structured data must parse. A broken block is silently ignored by every
  // search engine, so it fails as "no rich result" rather than as an error.
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const d = JSON.parse(m[1]);
      if (!d['@context'] || !d['@type']) fail.push(`${p}: structured data missing @context or @type`);
    } catch (e) { fail.push(`${p}: structured data does not parse — ${e.message}`); }
  }
}

// ── sitemap covers every indexable page, and nothing that is gone ──────
const sitemap = read('sitemap.xml');
const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
for (const p of PAGES) {
  const url = p === 'index.html' ? `${SITE}/`
            : p.endsWith('/index.html') ? `${SITE}/${p.replace(/index\.html$/, '')}`
            : `${SITE}/${p}`;
  if (!listed.includes(url)) fail.push(`sitemap: ${url} is published but not listed`);
}
for (const url of listed) {
  const rel = url.replace(`${SITE}/`, '');
  const file = rel === '' ? 'index.html' : (rel.endsWith('/') ? `${rel}index.html` : rel);
  if (!existsSync(join(ROOT, file))) fail.push(`sitemap: ${url} is listed but ${file} does not exist`);
}
if (new Set(listed).size !== listed.length) fail.push('sitemap: duplicate <loc> entries');

/* A research draft is built noindex until every figure is verified at its
   source. Listing it in the sitemap would ask search engines to crawl a page
   that tells them not to index it, and would mean the draft gate was skipped. */
for (const f of readdirSync(join(ROOT, 'research')).filter(f => f.endsWith('.html'))) {
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(read(`research/${f}`));
  if (noindex && listed.includes(`${SITE}/research/${f}`)) fail.push(`sitemap: research/${f} is a noindex draft but is listed`);
  if (noindex && PAGES.includes(`research/${f}`)) fail.push(`research/${f} is a noindex draft but is in the indexable PAGES list`);
}

/* A card must open the briefing it names. "From ledger to forecast" once
   downloaded the denominator PDF, on two pages, and every link was live. */
const words = t => t.replace(/<[^>]+>/g, ' ').replace(/&[lr]squo;|’/g, "'").replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const h1of = f => words((read(f).match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [, ''])[1]);
const cards = [
  ...[...read('research/index.html').matchAll(/<a(?: class="lead")? href="([\w-]+\.\w+)"><span class="pic">[\s\S]*?<h2>([\s\S]*?)<\/h2>/g)].map(m => ['research/index.html', `research/${m[1]}`, m[2]]),
  ...[...read('index.html').matchAll(/<a class="rs-item[^"]*" href="(research\/[\w-]+\.\w+)">[\s\S]*?<h3>([\s\S]*?)<\/h3>/g)].map(m => ['index.html', m[1], m[2]]),
];
if (cards.length < 8) fail.push(`research cards: found ${cards.length}, expected at least 8`);
for (const [from, to, title] of cards) {
  if (!to.endsWith('.html') || !existsSync(join(ROOT, to))) fail.push(`${from}: the card "${words(title)}" opens ${to}, which is not a page`);
  else if (!h1of(to).includes(words(title))) fail.push(`${from}: the card "${words(title)}" opens ${to}, whose heading is "${h1of(to)}"`);
}
for (const f of readdirSync(join(ROOT, 'research')).filter(f => f.endsWith('.html') && f !== 'index.html' && !/http-equiv="refresh"/.test(read(`research/${f}`))))
  if (!cards.some(c => c[0] === 'research/index.html' && c[1] === `research/${f}`)) fail.push(`research/index.html: no card for research/${f}`);

/* The first five briefing PDFs shipped with links to the build machine. */
for (const f of readdirSync(join(ROOT, 'research')).filter(f => f.endsWith('.pdf')))
  if (/https?:\/\/(127\.0\.0\.1|localhost)/.test(readFileSync(join(ROOT, 'research', f), 'latin1'))) fail.push(`research/${f}: links to the machine that built it — rerun seo/build-briefing-pdf.mjs`);

// ── crawler directives ────────────────────────────────────────────────
const robots = read('robots.txt');
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) fail.push('robots.txt: no sitemap reference');
if (/^\s*Disallow:\s*\/\s*$/m.test(robots)) fail.push('robots.txt: a blanket Disallow: / is present');
/* The AI agents are allowed on purpose. If one of these disappears it is far
   more likely to be an accident than a decision, so the list is asserted. */
for (const bot of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot',
                   'Google-Extended', 'Applebot-Extended', 'CCBot'])
  if (!new RegExp(`User-agent:\\s*${bot}\\b`, 'i').test(robots))
    fail.push(`robots.txt: ${bot} is no longer explicitly allowed`);

// ── llms.txt, the AI-facing summary ───────────────────────────────────
const llms = read('llms.txt');
if (!/^# /m.test(llms)) fail.push('llms.txt: no H1 title');
if (!/^> /m.test(llms)) fail.push('llms.txt: no blockquote summary');
/* The caveats are the point. An AI answer that quotes our thresholds without
   the confidence grade is worse than one that does not quote us at all. */
for (const must of ['medium confidence', 'no establishable source'])
  if (!llms.includes(must)) fail.push(`llms.txt: no longer states "${must}"`);
for (const u of [...llms.matchAll(/https:\/\/regenesisimpact\.in\/(\S*?)\)/g)].map(m => m[1])) {
  const file = u === '' ? 'index.html' : (u.endsWith('/') ? `${u}index.html` : u);
  if (!existsSync(join(ROOT, file))) fail.push(`llms.txt: links to /${u}, which does not exist`);
}

/* The worked cases on esrs/index.html are generated from cases.json. If the
   data changes and the page is not rebuilt, the site and the tool describe the
   same case differently — which is the drift the generated guides already
   guard against. */
{
  const esrsPage = read('esrs/index.html');
  const cases = JSON.parse(read('knowledge/esrs.json')).cases.cases;
  for (const c of cases) {
    if (!esrsPage.includes(c.name)) fail.push(`esrs/index.html: worked case "${c.name}" is not on the page — rerun seo/build-esrs-page.mjs`);
    if (!esrsPage.includes(c.teaches.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')))
      fail.push(`esrs/index.html: the lesson for "${c.name}" is stale — rerun seo/build-esrs-page.mjs`);
  }
  const faq = (esrsPage.match(/<script type="application\/ld\+json" id="cases-faq">([\s\S]*?)<\/script>/) || [])[1];
  if (!faq) fail.push('esrs/index.html: the cases FAQ schema block is missing');
  else {
    try {
      const n = JSON.parse(faq).mainEntity.length;
      if (n !== cases.length) fail.push(`esrs/index.html: FAQ schema has ${n} entries, ${cases.length} cases exist`);
    } catch (e) { fail.push(`esrs/index.html: cases FAQ schema does not parse — ${e.message}`); }
  }
}

// ── the assets the social cards need ──────────────────────────────────
for (const f of ['og-image.png', 'favicon-32.png', 'sitemap.xml', 'robots.txt', 'llms.txt'])
  if (!existsSync(join(ROOT, f))) fail.push(`${f}: missing`);

if (fail.length) {
  console.error(`✗ SEO checks — ${fail.length} problem${fail.length === 1 ? '' : 's'}:\n`);
  for (const f of fail) console.error('  - ' + f);
  process.exit(1);
}
console.log(`  ✓ SEO — ${PAGES.length} pages carry title, description, canonical, OG and valid structured data; sitemap matches; ${7} AI crawlers allowed; llms.txt states its caveats`);
