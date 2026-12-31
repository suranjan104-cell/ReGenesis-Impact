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
   Chart types: bars, grouped (several series per label), stacked (one whole).
   Amounts need "per" and "dot" in the data file: what one dot is worth.
   A source dated "n.d." must carry a note.                                    */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bars, grouped, stacked, tiles, esc } from './charts.mjs';
import { page } from './briefing/page.mjs';
import { COVERS } from './briefing/covers.mjs';
import { field } from './briefing/kit.mjs';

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
    return bars({ ...c, rows });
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
    return grouped({ ...c, rows });
  }
  if (c.type === 'stacked') {
    const rows = c.rows.map(r => {
      const parts = {}, shown = {};
      for (const [k, figId] of Object.entries(r.parts)) {
        const f = FIG.get(figId);
        if (!f) { errors.push(`chart ${id}: unknown figure ${figId}`); continue; }
        parts[k] = f.value; shown[k] = f.display;
      }
      const srcs = [...new Set(Object.values(r.parts).map(x => FIG.get(x)?.source).filter(Boolean))];
      return { label: r.label, parts, shown, cite: srcs.map(cite).join('') };
    });
    return stacked({ ...c, rows });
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
  return `<li id="src-${i + 1}"><span class="src-pub">${esc(s.publisher)}</span>, <a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a>, ${s.date === 'n.d.' ? 'undated' : esc(s.date)}.`
    + (s.verified === 'excerpt' ? ` <em class="pending-tag">Excerpt only.</em>` : '')
    + (s.note ? ` <span class="src-note">${esc(s.note)}</span>` : '') + `</li>`;
}).join('')}</ol>`;

// The template's own heading becomes the masthead; the page builds its own contents list.
const [, hero] = body.match(/<header class="hero">([\s\S]*?)<\/header>/) || [];
if (!hero) { console.error(`✗ ${slug}: the template needs a <header class="hero">`); process.exit(1); }
const grab = re => (hero.match(re) || [, ''])[1].trim();
const [, aside] = body.match(/(<aside class="related">[\s\S]*?<\/aside>)/) || [, ''];
let rung = 0;
const taken = new Set([...body.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
const slugId = t => { const base = t.replace(/<[^>]+>|&\w+;|['’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 7).join('-'); let id = base, n = 2; while (taken.has(id)) id = `${base}-${n++}`; taken.add(id); return id; };
body = body
  .replace(/<header class="hero">[\s\S]*?<\/header>/, '').replace(/<nav class="toc"[\s\S]*?<\/nav>/, '').replace(aside, '')
  .replace(/<\/?article>|<\/?section[^>]*>/g, '')
  .replace(/<h3>([\s\S]*?)<\/h3>/g, (_, t) => `<h3 id="${slugId(t)}">${t}</h3>`)
  .replace(/(<h[34](?: [^>]*)?>)/g, (h, _, at, all) => /^<h3/.test(h) && !/<\/h2>\s*$/.test(all.slice(0, at)) ? `<div class="gap"></div>${h}` : h)
  .replace(/<i style="background:var\(--dq-(\d)\)"><\/i>/g, (_, n) => field([['k', 6 - n], ['o', n - 1]].filter(g => g[1]), { cols: 5 }));
const draft = isDraft ? `<div class="draft" role="note"><b>Draft.</b> ${pending.length} of ${order.length} sources have been checked only against a search excerpt of the publisher's page, not the full document. They are marked “Excerpt only” in the source list.<span class="web"> This page is not indexed until every figure is verified at its source.</span></div>\n` : '';
const [art, artNote] = COVERS[m.cover] || (() => { console.error(`✗ ${slug}: meta.cover is not in seo/briefing/covers.mjs`); process.exit(1); })();

writeFileSync(join(root, 'research', `${slug}.html`), page({
  slug, title: m.title, description: m.description, h1: grab(/<h1>([\s\S]*?)<\/h1>/), dek: grab(/<p class="dek">([\s\S]*?)<\/p>/),
  art: art(), artNote, published: m.published, reviewed: m.reviewed, meta: `${order.length} sources, ${(data.charts || []).length} charts.`, draft: isDraft, pdf: true, faq: m.faq,
  citations: order.map(id => ({ '@type': 'CreativeWork', name: SRC.get(id).title, url: SRC.get(id).url, publisher: SRC.get(id).publisher })),
  body: `${draft}${body}
<h2 id="sources-h">Sources</h2>
<p>${order.length} sources, numbered in the order they are first cited. Every figure in this briefing links to one.</p>
${sourcesHtml}
<p class="note-s">Educational analysis, not investment or legal advice. Figures are as published by each source on the date given; verify against the source before relying on them.</p>
${aside}` }));
console.log(`✓ research/${slug}.html: ${data.figures.length} figures, ${order.length} sources cited`
  + (isDraft ? `. DRAFT: ${pending.length} awaiting primary verification (noindex)` : ', published'));
