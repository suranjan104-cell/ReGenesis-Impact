#!/usr/bin/env node
// Generates crawlable guide pages (guides/*.html) + sitemap.xml from
// seo/guides-data.mjs, pulling verified facts from knowledge/kb.json so
// the guides always say what the AI says. Run after editing either input:
//   node seo/build-guides.mjs

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES } from './guides-data.mjs';
import { HEAD, header, footer, mast } from './chrome.mjs';
import { art } from '../brand/covers.mjs';
import './build-chrome.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const kb = JSON.parse(readFileSync(join(root, 'knowledge', 'kb.json'), 'utf8'));
const kbById = new Map(kb.entries.map(e => [e.id, e]));
const SITE = 'https://regenesisimpact.in';
// Deterministic date stamp: newest KB review month (not "today"), so
// rebuilding unchanged sources yields byte-identical pages and sitemap.
const today = kb.entries.map(e => e.reviewed).sort().pop() + '-01';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function factsBlock(ids, slug) {
  return ids.map(id => {
    const e = kbById.get(id);
    if (!e) throw new Error(`${slug}: unknown kb id ${id}`);
    const host = new URL(e.source).hostname.replace(/^www\./, '');
    return `<div class="fact">
      <h3>${esc(e.title)}</h3>
      <div><ul>${e.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <p class="src">Source: <a href="${esc(e.source)}" rel="noopener" target="_blank">${esc(host)}</a>. Reviewed ${esc(e.reviewed)}.</p></div>
    </div>`;
  }).join('\n');
}

// "AASB S2 — Australia's Mandatory…" reads as one line on the page.
const lead = t => t.replace(' — ', ': ');
const short = t => t.split(' — ')[0];
const ART = {
  'esrs-csrd-reporting-guide': 'esrs', 'ifrs-s2-reporting-guide': 'issb', 'aasb-s2-australia-climate-reporting': 'phase',
  'sgx-climate-reporting-singapore': 'tiers', 'ghg-protocol-inventory-guide': 'ghg', 'scope-3-emissions-guide': 'cats',
  'pcaf-financed-emissions-guide': 'share', 'tcfd-scenario-analysis-guide': 'pillars', 'ngfs-climate-scenarios-explained': 'climate',
  'carbon-credits-buyers-guide': 'credits', 'sustainability-assurance-issa-5000': 'assurance',
};
const card = (g, h) => `    <a href="${g.slug}.html"><span class="pic">${art(ART[g.slug], 21)}</span><${h}>${esc(short(g.title))}</${h}><p>${esc(g.description)}</p></a>`;
// The next three round the list, so every guide is linked from three others.
const more = g => { const i = GUIDES.indexOf(g); return [1, 2, 3].map(k => GUIDES[(i + k) % GUIDES.length]); };

function index() {
  const title = 'Climate disclosure guides', description = 'Plain guides to ESRS and CSRD, IFRS S2, AASB S2, SGX, the GHG Protocol, Scope 3, PCAF, scenarios, carbon credits and assurance. Every fact is sourced.';
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description, url: `${SITE}/guides/`,
    hasPart: GUIDES.map(g => ({ '@type': 'Article', headline: g.title, url: `${SITE}/guides/${g.slug}.html` })) };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} | ReGenesis Impact</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${SITE}/guides/">
<link rel="icon" type="image/svg+xml" href="../favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="../favicon-32.png">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${SITE}/guides/">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script>try{var t=localStorage.getItem('rg_ws_theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}</script>
${HEAD('../')}
</head>
<body>
${header('../', 'guides')}
<main id="main">
${mast(`<h1>Guides to the rules, and the maths under them</h1>
  <p>Each one says who is caught, what is asked and where it goes wrong. Every fact links to its source and carries the month it was last checked.</p>`)}
<div class="wrap">
  <div class="idx">
${GUIDES.map(g => card(g, 'h2')).join('\n')}
  </div>
</div>
</main>
${footer('../')}
</body>
</html>
`;
}

function page(g) {
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: g.faq.map(([q, a]) => ({
      '@type': 'Question', name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'ReGenesis Impact', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: g.title, item: `${SITE}/guides/${g.slug}.html` },
    ],
  };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(g.title)} | ReGenesis Impact</title>
<meta name="description" content="${esc(g.description)}">
<link rel="canonical" href="${SITE}/guides/${g.slug}.html">
<link rel="icon" type="image/svg+xml" href="../favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="../favicon-32.png">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(g.title)}">
<meta property="og:description" content="${esc(g.description)}">
<meta property="og:url" content="${SITE}/guides/${g.slug}.html">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(faqLd)}</script>
<script type="application/ld+json">${JSON.stringify(crumbs)}</script>
<script>try{var t=localStorage.getItem('rg_ws_theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}</script>
${HEAD('../')}
</head>
<body>
${header('../', 'guides')}
<main id="main">
${mast(`<h1>${esc(lead(g.title))}</h1>
  <p>${esc(g.intro)}</p>
  <p class="meta">${esc(g.market)}. Updated ${today}.</p>`, ART[g.slug])}
<div class="wrap">
  <h2>Key facts, each with its source</h2>
  ${factsBlock(g.kbIds, g.slug)}

  <h2>Questions people ask</h2>
  <div class="fq">
  ${g.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n  ')}
  </div>

  <nav class="next" aria-label="Next steps">
    <a href="../app/"><b>See what applies to you</b><span>Describe your company once. Every rulebook decides itself, with sources.</span></a>
    <a href="../#${g.toolHash}"><b>${esc(g.toolLabel)}</b><span>The tool this guide is about. No sign-up, and it runs in your browser.</span></a>
  </nav>

  <h2>Keep reading</h2>
  <div class="idx">
${more(g).map(x => card(x, 'h3')).join('\n')}
  </div>
  <p class="fine" style="margin-top:40px">Facts are drawn from the <a href="https://github.com/suranjan104-cell/ReGenesis-Impact/tree/main/knowledge">ReGenesis verified knowledge base</a>.</p>
</div>
</main>
${footer('../')}
</body>
</html>
`;
}

mkdirSync(join(root, 'guides'), { recursive: true });
for (const g of GUIDES) {
  writeFileSync(join(root, 'guides', `${g.slug}.html`), page(g));
}
writeFileSync(join(root, 'guides', 'index.html'), index());

// Sitemap: homepage + every guide + every hand-authored research page.
//
// RESEARCH is listed here rather than hand-edited into sitemap.xml, because
// sitemap.xml is regenerated by this script and kb-validate.yml fails the
// build when the committed file differs from the generated one. A hand-added
// entry survives until the next regeneration and then reads as drift — which
// is exactly what broke that workflow. Add research pages here.
const RESEARCH = [
  // The product landing page. Highest priority after the homepage: it is the
  // page shared externally, and the one that carries the SoftwareApplication
  // and FAQPage schema.
  { path: 'esrs/', priority: '0.95' },
  // The workspace: one entity in, every regime's verdict and date out. Its
  // index.html carries a static, crawlable version of the landing inside the
  // React root, so crawlers that do not run JavaScript still read it.
  { path: 'app/', priority: '0.95' },
  { path: 'guides/', priority: '0.9' },
  { path: 'research/', priority: '0.9' },
  // The two briefings still marked draft are noindex, so they are not listed.
  { path: 'research/australia-climate-methodology-benchmark.html', priority: '0.9' },
  { path: 'research/the-denominator-problem.html', priority: '0.9' },
  { path: 'research/from-ledger-to-forecast.html', priority: '0.9' },
  { path: 'research/emission-factor-register.html', priority: '0.9' },
  { path: 'demo/how-it-works.html', priority: '0.8' },
  // Legal pages: indexable so the privacy notice and terms are findable.
  { path: 'privacy.html', priority: '0.3' },
  { path: 'terms.html', priority: '0.3' },
];
const urls = [
  `  <url><loc>${SITE}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
  ...GUIDES.map(g =>
    `  <url><loc>${SITE}/guides/${g.slug}.html</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`),
  ...RESEARCH.map(r =>
    `  <url><loc>${SITE}/${r.path}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>${r.priority}</priority></url>`),
];
writeFileSync(join(root, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);

console.log(`✓ ${GUIDES.length} guides + sitemap.xml written`);
