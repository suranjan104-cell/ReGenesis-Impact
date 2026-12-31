#!/usr/bin/env node
/* Builds a hand-drawn briefing page.   node seo/build-briefing.mjs [slug …]
     knowledge/research/<slug>.json   headline figures, sources, cover and data
     seo/research/<slug>.html         the words
     seo/briefing/*-figures.mjs       the drawings
   Placeholders: {{fig:NAME}} {{art:KEY}} {{cite:a,b}} {{sector}}
   A source that is never cited, or a citation with no source, fails the build.
   Then print it: node seo/build-briefing-pdf.mjs <slug>
   (Briefings driven wholly by a table of figures use seo/build-research.mjs.) */
import { readFileSync, writeFileSync } from 'node:fs';
import * as method from './briefing/methodology-figures.mjs';
import { FIGS as board } from './briefing/board-figures.mjs';
import { COVERS } from './briefing/covers.mjs';
import { page } from './briefing/page.mjs';
import { esc } from './briefing/kit.mjs';
const at = p => new URL('../' + p, import.meta.url), read = p => readFileSync(at(p), 'utf8');
const FIGURES = { 'australia-climate-methodology-benchmark': method.FIGS, 'from-ledger-to-forecast': board, 'the-denominator-problem': board };
const SLUGS = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(FIGURES);

for (const slug of SLUGS) {
  const FIGS = FIGURES[slug]; if (!FIGS) { console.error(`✗ ${slug} is not one of ${Object.keys(FIGURES).join(', ')}`); process.exit(2); }
  const data = JSON.parse(read(`knowledge/research/${slug}.json`)), m = data.meta, order = [];
  const cite = id => { const s = (data.sources || {})[id]; if (!s) throw new Error(`${slug}: no source ${id}`); if (!order.includes(id)) order.push(id); const n = order.indexOf(id) + 1;
    return `<sup class="cite"><a href="#src-${n}" aria-label="Source ${n}: ${esc(s.title)}">${n}</a></sup>`; };
  const cites = s => s.replace(/\{\{cite:([\w,]+)\}\}/g, (_, ids) => ids.split(',').map(cite).join(''));
  // Headline figures come first on the page, so their sources are numbered first.
  const stats = m.stats && m.stats.map(([v, l]) => [v, cites(l)]);
  let body = read(`seo/research/${slug}.html`)
    .replace(/\{\{fig:([\w-]+)\}\}/g, (_, id) => { if (!FIGS[id]) throw new Error(`${slug}: no drawing for ${id}`); return FIGS[id](...((data.captions || {})[id] || [])); })
    .replace('{{sector}}', () => method.FIGS.sector(data.sector.rows, data.sector.heads))
    .replace(/\{\{art:(\w+)\}\}/g, (_, k) => method.art(k))
    .replace(/(In plain English|Take this from it)\.<\/strong>/g, '$1</strong>').replace(/<strong>(AMP|QBE)<\/strong> \1/g, '<strong>$1</strong>');
  body = cites(body);
  if (data.sources) {
    const unused = Object.keys(data.sources).filter(k => !order.includes(k)); if (unused.length) throw new Error(`${slug}: never cited: ${unused.join(', ')}`);
    body += `\n<h2 id="sources-h">Sources</h2>\n<ol class="sources">${order.map((id, i) => { const s = data.sources[id];
      return `<li id="src-${i + 1}"><a href="${esc(s.url || 'https://' + s.host + '/')}" rel="noopener">${esc(s.title)}</a>, ${esc(s.date)}. <span class="src-note">${esc(s.host)}</span></li>`; }).join('')}</ol>
<p class="note-s">General information only, not accounting, legal or other professional advice, and not a substitute for the sources above. Figures are quoted as published by the issuing body.</p>`;
  }
  if (/\{\{/.test(body)) throw new Error(`${slug}: unresolved ${body.match(/\{\{[^}]*\}\}/)[0]}`);
  // Subscripts, in text only: never inside a tag's attributes.
  body = body.split(/(<[^>]+>)/).map(t => t[0] === '<' ? t : t.replace(/CO2-e/g, '<span class="nb">CO<sub>2</sub>-e</span>').replace(/CO2/g, 'CO<sub>2</sub>')).join('');
  const [art, note] = m.cover ? COVERS[m.cover] : [method.dice, 'Each group of five dots is one company. A red dot is a basic of the method we could not find in its report.'];
  writeFileSync(at(`research/${slug}.html`), page({ slug, title: m.title, description: m.description, dek: m.dek, art: art(), artNote: note, body, stats,
    published: m.published, reviewed: m.reviewed, modified: m.modified, dateNote: m.dateNote, pdf: true, meta: m.meta, faq: m.faq }));
  console.log(`✓ research/${slug}.html${order.length ? `: ${order.length} sources` : ''}`);
}
