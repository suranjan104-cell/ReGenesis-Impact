#!/usr/bin/env node
/* Builds a long-form research piece from a data file and a body template.
   Usage: node seo/build-research.mjs <slug>
     reads  knowledge/research/<slug>.json   (sources, figures, charts, meta)
            seo/research/<slug>.html         (the prose, with placeholders)
     writes research/<slug>.html

   The rule this exists to enforce: no number reaches the page without a
   source, and nothing is presented as verified that was not read at its
   source. Every source records how it was checked:
     primary — the figure was read in the publisher's own document
     excerpt — the figure was seen only in a search excerpt of the
               publisher's page, not in the document itself
   While any cited source is excerpt-only the page builds as a DRAFT: a
   banner says how many figures await verification, the page is noindex,
   and it stays out of the sitemap. Publishing requires every cited source
   to be primary; the build refuses otherwise.

   Placeholders in the template:
     {{fig:ID}}    the figure's display value followed by its citation
     {{val:ID}}    the display value alone (for headings)
     {{cite:SRC}}  a citation marker for a source
     {{chart:ID}}  a chart defined in the data file
     {{tiles:ID}}  a row of headline figures
   Chart types: bars, grouped (several series per label), stacked (100%).
   A source dated "n.d." must carry a note.                                    */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bars, grouped, stacked, tiles, esc, CHART_CSS } from './charts.mjs';
import { HEAD, header, footer } from './chrome.mjs';
import { cover } from '../brand/covers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const slug = process.argv[2];
if (!slug) { console.error('usage: node seo/build-research.mjs <slug>'); process.exit(2); }
const data = JSON.parse(readFileSync(join(root, 'knowledge/research', `${slug}.json`), 'utf8'));
const tpl = readFileSync(join(root, 'seo/research', `${slug}.html`), 'utf8');
const SITE = 'https://regenesisimpact.in';
const errors = [];

/* ── validate ─────────────────────────────────────────────────────────── */
const SRC = new Map();
for (const s of data.sources) {
  if (SRC.has(s.id)) errors.push(`duplicate source ${s.id}`);
  SRC.set(s.id, s);
  if (!s.publisher || !s.title) errors.push(`${s.id}: publisher and title required`);
  if (!/^https:\/\//.test(s.url || '')) errors.push(`${s.id}: https url required`);
  /* "n.d." is allowed — many publisher pages carry no date — but only with a
     note saying so, so an undated source is never silently undated. */
  if (s.date === 'n.d.') { if (!s.note) errors.push(`${s.id}: an undated source needs a note`); }
  else if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(s.date || '')) errors.push(`${s.id}: date must be YYYY, YYYY-MM, YYYY-MM-DD or n.d.`);
  if (!['primary', 'excerpt'].includes(s.verified)) errors.push(`${s.id}: verified must be primary|excerpt`);
}
const FIG = new Map();
for (const f of data.figures) {
  if (FIG.has(f.id)) errors.push(`duplicate figure ${f.id}`);
  FIG.set(f.id, f);
  if (!f.display) errors.push(`${f.id}: display required`);
  if (!f.source || !SRC.has(f.source)) errors.push(`${f.id}: source "${f.source}" is not in the source list`);
  if (!f.refers_to) errors.push(`${f.id}: refers_to required — which year or period the figure describes`);
}

/* ── citations, numbered by first use ─────────────────────────────────── */
const order = [];
const cite = id => {
  if (!SRC.has(id)) { errors.push(`citation to unknown source ${id}`); return ''; }
  if (!order.includes(id)) order.push(id);
  const n = order.indexOf(id) + 1, s = SRC.get(id);
  return `<sup class="cite${s.verified === 'excerpt' ? ' pending' : ''}"><a href="#src-${n}" aria-label="Source ${n}: ${esc(s.publisher)}">${n}</a></sup>`;
};
const fig = (id, withCite = true) => {
  const f = FIG.get(id);
  if (!f) { errors.push(`unknown figure ${id}`); return '??'; }
  return withCite ? `${esc(f.display)}${cite(f.source)}` : esc(f.display);
};

/* ── charts ───────────────────────────────────────────────────────────── */
const chart = id => {
  const c = (data.charts || []).find(x => x.id === id);
  if (!c) { errors.push(`unknown chart ${id}`); return ''; }
  if (c.type === 'bars') {
    const rows = c.rows.map(r => {
      const f = FIG.get(r.fig);
      if (!f) { errors.push(`chart ${id}: unknown figure ${r.fig}`); return null; }
      if (typeof f.value !== 'number') errors.push(`chart ${id}: figure ${r.fig} has no numeric value`);
      return { label: r.label, value: f.value, display: f.display, color: r.color, cite: cite(f.source) };
    }).filter(Boolean);
    return bars({ id, title: c.title, caption: c.caption, rows, max: c.max, legend: c.legend });
  }
  if (c.type === 'grouped') {
    const rows = c.rows.map(r => {
      const values = {}, srcs = new Set();
      for (const [k, figId] of Object.entries(r.values)) {
        const f = FIG.get(figId);
        if (!f) { errors.push(`chart ${id}: unknown figure ${figId}`); continue; }
        if (typeof f.value !== 'number') errors.push(`chart ${id}: figure ${figId} has no numeric value`);
        values[k] = { value: f.value, display: f.display }; srcs.add(f.source);
      }
      return { label: r.label, values, cite: [...srcs].map(cite).join('') };
    });
    return grouped({ id, title: c.title, caption: c.caption, series: c.series, rows, max: c.max });
  }
  if (c.type === 'stacked') {
    const rows = c.rows.map(r => {
      const parts = {};
      for (const [k, figId] of Object.entries(r.parts)) {
        const f = FIG.get(figId);
        if (!f) { errors.push(`chart ${id}: unknown figure ${figId}`); continue; }
        parts[k] = f.value;
      }
      const srcs = [...new Set(Object.values(r.parts).map(x => FIG.get(x)?.source).filter(Boolean))];
      return { label: r.label, parts, cite: srcs.map(cite).join('') };
    });
    return stacked({ id, title: c.title, caption: c.caption, segments: c.segments, rows });
  }
  errors.push(`chart ${id}: unknown type ${c.type}`); return '';
};
const tileRow = id => {
  const t = (data.tiles || []).find(x => x.id === id);
  if (!t) { errors.push(`unknown tiles ${id}`); return ''; }
  return tiles(t.items.map(i => ({ value: FIG.get(i.fig)?.display ?? '??', label: i.label, cite: FIG.get(i.fig) ? cite(FIG.get(i.fig).source) : '' })));
};

let body = tpl
  .replace(/\{\{chart:([\w-]+)\}\}/g, (_, id) => chart(id))
  .replace(/\{\{tiles:([\w-]+)\}\}/g, (_, id) => tileRow(id))
  .replace(/\{\{fig:([\w-]+)\}\}/g, (_, id) => fig(id))
  .replace(/\{\{val:([\w-]+)\}\}/g, (_, id) => fig(id, false))
  .replace(/\{\{cite:([\w-]+)\}\}/g, (_, id) => cite(id));
if (/\{\{[^}]*\}\}/.test(body)) errors.push(`unresolved placeholder: ${body.match(/\{\{[^}]*\}\}/)[0]}`);

const unused = data.sources.filter(s => !order.includes(s.id)).map(s => s.id);
if (unused.length) errors.push(`sources never cited: ${unused.join(', ')} — cite them or remove them`);
const pending = order.filter(id => SRC.get(id).verified === 'excerpt');
const isDraft = data.meta.status !== 'published';
if (!isDraft && pending.length)
  errors.push(`status is "published" but ${pending.length} cited source(s) are excerpt-only: ${pending.join(', ')}`);

if (errors.length) {
  console.error(`✗ research/${slug}.html not built (${errors.length} problem${errors.length > 1 ? 's' : ''}):`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}

/* ── the page ─────────────────────────────────────────────────────────── */
const m = data.meta;
const sourcesHtml = `<ol class="sources">${order.map((id, i) => {
  const s = SRC.get(id);
  return `<li id="src-${i + 1}"><span class="src-pub">${esc(s.publisher)}</span> — <a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a>, ${s.date === 'n.d.' ? 'undated' : esc(s.date)}.`
    + (s.verified === 'excerpt' ? ` <em class="pending-tag">Awaiting check against the full document.</em>` : '')
    + (s.note ? ` <span class="src-note">${esc(s.note)}</span>` : '') + `</li>`;
}).join('')}</ol>`;
const faqLd = m.faq ? { '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: m.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } : null;
const articleLd = { '@context': 'https://schema.org', '@type': 'Report', name: m.title, headline: m.title,
  description: m.description, datePublished: m.published, dateModified: m.reviewed, inLanguage: 'en',
  publisher: { '@type': 'Organization', name: 'ReGenesis Impact', url: SITE + '/' }, url: `${SITE}/research/${slug}.html`,
  citation: order.map(id => ({ '@type': 'CreativeWork', name: SRC.get(id).title, url: SRC.get(id).url, publisher: SRC.get(id).publisher })) };

// The piece's own heading block moves into the sky masthead; the rest is the article.
const COVER = { 'private-markets-climate-ai': 'data-gap' }[slug];
const [, hero] = body.match(/<header class="hero">([\s\S]*?)<\/header>/) || [];
if (!hero) { console.error(`✗ ${slug}: the template needs a <header class="hero">`); process.exit(1); }
const rest = body.replace(/<header class="hero">[\s\S]*?<\/header>/, '');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(m.title)} | ReGenesis Impact</title>
<meta name="description" content="${esc(m.description)}">
<link rel="canonical" href="${SITE}/research/${slug}.html">
${isDraft ? '<meta name="robots" content="noindex">\n' : ''}<link rel="icon" type="image/svg+xml" href="../favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="../favicon-32.png">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(m.title)}">
<meta property="og:description" content="${esc(m.description)}">
<meta property="og:url" content="${SITE}/research/${slug}.html">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(articleLd)}</script>
${faqLd ? `<script type="application/ld+json">${JSON.stringify(faqLd)}</script>\n` : ''}<script>try{var t=localStorage.getItem('rg_ws_theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}</script>
${HEAD('../')}
<style>
.mast .has-cover{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:clamp(32px,5vw,80px);align-items:end}
.mast h1{font-size:clamp(2.8rem,5.4vw,5.25rem)}
.byline{font-size:.9375rem;color:var(--ink-2)}
.wrap{max-width:calc(760px + 2*clamp(20px,5vw,72px))}
.wrap h2{font-size:clamp(2.1rem,3.4vw,2.9rem);line-height:1;margin:4.5rem 0 1.2rem;scroll-margin-top:24px}
.wrap h3{font-size:1.65rem;margin:2.6rem 0 .7rem}
.wrap p{color:var(--ink)}
.draft{margin:0 0 3rem;padding:16px 0;border-top:1.5px solid var(--ink);border-bottom:1px solid var(--line-strong);font-size:.9375rem}
.toc{margin:0 0 1rem;padding:18px 0 0;border-top:1.5px solid var(--ink)}
.toc ol{margin:.8rem 0 0;padding-left:1.4rem;display:grid;gap:7px}
.toc a{text-decoration:none}.toc a:hover{text-decoration:underline}
.plain{padding:22px 26px;margin:2rem 0;background:var(--sky)}
.plain b{display:block;font:700 1.4rem/1.1 var(--f-display);margin-bottom:6px}
.plain p:last-child{margin:0}
.steps{counter-reset:s;list-style:none;padding:0;border-top:1.5px solid var(--ink)}
.steps li{counter-increment:s;position:relative;padding:18px 0 20px 64px;border-bottom:1px solid var(--line-strong)}
.steps li::before{content:counter(s);position:absolute;left:0;top:12px;font:700 2.6rem/1 var(--f-display)}
.steps li b{display:block;margin-bottom:2px}
.cite{font-size:.72rem;font-weight:600;margin-left:1px}
.cite a{text-decoration:none;padding:0 3px;border-radius:2px;background:var(--sunk)}
.sources{padding-left:1.8rem;font-size:.9rem;line-height:1.55;display:grid;gap:10px}
.sources li{padding-left:4px}
.src-pub{font-weight:600}
.src-note{display:block;color:var(--ink-3);font-size:.85rem}
.pending-tag{color:var(--warn);font-style:normal;font-size:.85rem}
table.data{width:100%;border-collapse:collapse;font-size:.9375rem;margin:1.4rem 0 1.8rem}
table.data th,table.data td{text-align:left;vertical-align:top;padding:11px 14px 11px 0;border-bottom:1px solid var(--line-strong)}
table.data thead th{font-weight:600;border-bottom:1.5px solid var(--ink)}
table.data th[scope=row]{font-weight:600;white-space:nowrap}
.takeaways{margin:3rem 0}
.takeaways h2{margin:0 0 1rem}
.takeaways ul{margin:0;padding:0;list-style:none;border-top:1.5px solid var(--ink)}
.takeaways li{padding:14px 0 16px;border-bottom:1px solid var(--line-strong)}
.ladder{border-top:1.5px solid var(--ink);margin:1.4rem 0 .8rem}
.rung{display:grid;grid-template-columns:18px 84px 1fr;gap:14px;align-items:center;padding:13px 0;border-bottom:1px solid var(--line-strong)}
.rung i{width:16px;height:16px;border-radius:50%}
.rung b{font-weight:600}
.rung span{line-height:1.45}
.note-s{font-size:.9rem;color:var(--ink-3)!important}
.evidence{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:28px 36px;margin:2rem 0}
.evidence div{border-top:1.5px solid var(--ink);padding-top:12px;display:flex;flex-direction:column;gap:6px}
.evidence b{font:700 2.6rem/.95 var(--f-display)}
.evidence span{font-size:.9375rem;line-height:1.5;color:var(--ink-2)}
.st{display:inline-block;font-size:.8125rem;font-weight:600;padding:3px 10px;border-radius:999px;border:1px solid currentColor;margin:0 4px 4px 0;white-space:nowrap}
.st.ok{color:var(--good)}.st.wait{color:var(--warn)}.st.stop{color:var(--crit)}
.methods{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:36px 40px;margin:1.8rem 0}
.method{border-top:1.5px solid var(--ink);padding-top:14px}
.method b{display:block;font:700 1.5rem/1.05 var(--f-display);margin-bottom:8px}
.method p{margin:0 0 10px}
.method span{display:block;font-size:.875rem;color:var(--ink-3)}
.callout-warn{border-top:1.5px solid var(--ink);border-bottom:1px solid var(--line-strong);padding:18px 0 20px;margin:2rem 0}
.callout-warn>b{display:block;margin-bottom:8px}
.callout-warn ul{margin:0;padding-left:1.1rem;display:grid;gap:8px}
.facts,.checks{padding-left:1.1rem;display:grid;gap:10px}
.checks{list-style:none;padding:0}
.checks li{position:relative;padding-left:26px}
.checks li::before{content:"";position:absolute;left:0;top:.5em;width:10px;height:10px;border-radius:50%;background:var(--dot)}
.qs{padding-left:1.4rem;display:grid;gap:8px}
.watch{list-style:none;padding:0;margin:1.4rem 0;border-top:1.5px solid var(--ink)}
.watch li{display:grid;grid-template-columns:130px 1fr;gap:18px;padding:14px 0;border-bottom:1px solid var(--line-strong)}
.watch time{font:700 1.35rem/1.15 var(--f-display)}
.faq{border-bottom:1px solid var(--line-strong);padding:0}
.faq summary{cursor:pointer;font-weight:600;font-size:1.125rem;padding:16px 0}
.faq p{margin:0 0 20px}
.related{margin:4.5rem 0 0;padding:18px 0 0;border-top:1.5px solid var(--ink);display:grid;gap:10px}
@media(max-width:980px){.mast .has-cover{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){.rung{grid-template-columns:16px 64px 1fr;gap:10px}.watch li{grid-template-columns:1fr;gap:2px}table.data th[scope=row]{white-space:normal}}
@media print{.mast .cv{display:none}}
${CHART_CSS}
</style>
</head>
<body>
${header('../', 'research')}
<main id="main">
<div class="mast"><div class="in${COVER ? ' has-cover' : ''}">
  <div class="mast-say">${hero}</div>${COVER ? `
  ${cover(COVER, true)}` : ''}
</div></div>
<div class="wrap">
  ${isDraft ? `<div class="draft" role="note"><b>Draft.</b> ${pending.length} of ${order.length} sources have been checked only against a search excerpt of the publisher's page, not the full document. They are marked below. This page is not indexed until every figure is verified at its source.</div>` : ''}
  ${rest}
  <section aria-labelledby="sources-h">
    <h2 id="sources-h">Sources</h2>
    <p class="byline">${order.length} sources, numbered in the order they are first cited. Every figure on this page links to one.</p>
    ${sourcesHtml}
  </section>
  <p class="fine" style="margin-top:48px">Educational analysis, not investment or legal advice. Figures are as published by each source on the date given; verify against the source before relying on them.</p>
</div>
</main>
${footer('../')}
</body>
</html>
`;
// Wide tables scroll sideways, so keyboard users must be able to focus them.
let tables = 0;
const out = html.replace(/<div class="tbl">/g, () => `<div class="tbl" tabindex="0" role="region" aria-label="Data table ${++tables}">`);
writeFileSync(join(root, 'research', `${slug}.html`), out);
console.log(`✓ research/${slug}.html — ${data.figures.length} figures, ${order.length} sources cited`
  + (isDraft ? ` · DRAFT: ${pending.length} awaiting primary verification (noindex)` : ' · published'));
