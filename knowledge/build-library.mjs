#!/usr/bin/env node
/* Compiles knowledge/library.json: everything Ask ReGenesis may answer from,
   as short passages that each carry their own source.

     node knowledge/build-library.mjs

   One passage is one thing a reader could be pointed at: a rule, a factor, a
   company's method, a section of a briefing, a glossary term. The browser
   searches this file (scripts/ask.js) and sends the best few passages with the
   question. The assistant is told to use nothing else, so what is not in here
   it cannot say.

   What is left out, on purpose:
     - guide FAQs, which restate the entries without a source of their own
     - figures in a draft briefing that were not read at a primary source
     - the software comparison and the fictional ESRS cases
   The output is deterministic, and CI fails if it is stale. */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');
const json = p => JSON.parse(read(p));
const MAX = 1100;                          // characters in one passage
const passages = [], errors = [];

const host = u => new URL(u).hostname.replace(/^www\./, '');
function add(p) {
  p.text = p.text.trim();
  passages.push({ id: p.id, c: p.c, title: p.title, text: p.text, url: p.url || '', sources: p.sources,
    date: p.date, conf: p.conf || 'high', market: p.market || 'global', tags: p.tags || [] });
}
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

/* ── rules and methods: the hand-written entries ─────────────────────────── */
const PUBLISHER = {
  'legislation.gov.au': 'Federal Register of Legislation', 'ifrs.org': 'IFRS Foundation', 'ghgprotocol.org': 'GHG Protocol',
  'sciencebasedtargets.org': 'SBTi', 'carbonaccountingfinancials.com': 'PCAF', 'ngfs.net': 'NGFS', 'acra.gov.sg': 'ACRA',
  'mas.gov.sg': 'MAS', 'auasb.gov.au': 'AUASB', 'efta.int': 'EFTA', 'epa.ie': 'EPA Ireland', 'skadden.com': 'Skadden',
  'icaew.com': 'ICAEW', 'arendt.com': 'Arendt', 'gov.uk': 'UK Government', 'ipcc.ch': 'IPCC', 'icvcm.org': 'ICVCM',
  'iaasb.org': 'IAASB', 'globalreporting.org': 'GRI', 'finance.ec.europa.eu': 'European Commission',
};
for (const e of json('knowledge/kb.json').entries)
  add({ id: e.id, c: 'rules', title: e.title, text: e.facts.join('\n'), market: e.market, tags: e.tags,
    sources: [{ n: PUBLISHER[host(e.source)] || host(e.source), u: e.source }], date: e.reviewed, conf: e.confidence });

/* ── the twelve ESRS ─────────────────────────────────────────────────────── */
const esrs = json('knowledge/esrs.json');
for (const s of esrs.standards)
  add({ id: 'esrs-std-' + s.code.toLowerCase().replace(/\s+/g, ''), c: 'rules', market: 'eu', title: `${s.code} ${s.name}`,
    text: `${s.note}${s.dr_count ? `\n${s.code} has ${s.dr_count} disclosure requirements in the 2023 set.` : ''}`,
    tags: ['esrs', s.code.toLowerCase(), s.name.toLowerCase(), s.pillar], url: '#esrs', date: esrs.scope.reviewed, conf: s.confidence,
    sources: [{ n: esrs.scope.sources[0].publisher, u: esrs.scope.sources[0].url }] });
const tr = esrs.transition;
add({ id: 'esrs-fy2026', c: 'rules', market: 'eu', title: 'FY2026: three ways to apply the ESRS', url: '#esrs', date: tr.reviewed, conf: tr.confidence,
  text: tr.entry_into_force.note + '\n' + tr.options.map(o => `${o.name}: ${o.summary} ${o.cost}`).join('\n'),
  tags: ['esrs', 'fy2026', 'early adoption', 'reliefs', 'set 1', 'transition'], sources: tr.sources.slice(0, 2).map(s => ({ n: s.publisher, u: s.url })) });

/* ── emission factors ────────────────────────────────────────────────────── */
for (const f of json('knowledge/factors.json').factors) {
  const sourced = f.source.publisher !== 'Not established';
  add({ id: 'factor-' + f.id, c: 'factors', title: f.name.replace(' — ', ': '), url: '#factors', date: f.reviewed, conf: f.confidence,
    market: { AU: 'au', SG: 'sg', IN: 'in' }[f.region] || 'global',
    text: `${f.name.replace(' — ', ': ')}: ${f.value.toLocaleString('en-AU', { maximumFractionDigits: 6 })} ${f.unit}. `
      + (sourced ? `Publisher: ${f.source.publisher}, ${f.source.document}, ${f.vintage}.`
                 : 'Publisher: Not established. We could not find where this value comes from, so treat any result built on it as an estimate.')
      + ` Our confidence grade: ${f.confidence}.` + (f.note ? '\n' + f.note : ''),
    tags: ['emission factor', f.category.replace(/_/g, ' '), f.unit, f.region || ''].filter(Boolean),
    sources: [{ n: sourced ? f.source.publisher : 'ReGenesis factor register', u: sourced && f.source.url ? f.source.url : 'https://regenesisimpact.in/#factors' }] });
}
{
  const no = json('knowledge/factors.json').factors.filter(f => f.source.publisher === 'Not established');
  add({ id: 'factor-unsourced', c: 'factors', title: 'Factors in our register with no source', url: '#factors', date: '2027-01',
    text: `${no.length} of the 27 factors in our register have a publisher marked Not established: ${list(no.map(f => f.name.replace(' — ', ', ')))}. `
      + 'The calculators flag them next to the input. Replace them with your own sourced value before you publish a result.',
    tags: ['no source', 'unsourced', 'not established', 'register', 'quality'], sources: [{ n: 'ReGenesis factor register', u: 'https://regenesisimpact.in/#factors' }] });
}

/* ── thirty companies ────────────────────────────────────────────────────── */
const asx = d => `https://www.asx.com.au/asx/v2/statistics/displayAnnouncement.do?display=pdf&idsId=${d}`;
const bench = json('knowledge/research/australia-climate-methodology-benchmark.json');
const BURL = 'research/australia-climate-methodology-benchmark.html', YURL = 'research/australia-year-one-climate-reports.html';
const OURS = { n: 'ReGenesis Impact, methods benchmark of 30 ASX companies', u: 'https://regenesisimpact.in/' + BURL };
const COHORT = { n: 'ReGenesis Impact, coding of 30 ASX year-one reports', u: 'https://regenesisimpact.in/' + BURL };
const year1 = json('knowledge/research/australia-year-one-climate-reports.json');
const primary = new Map(year1.sources.filter(s => s.verified === 'primary').map(s => [s.id, s]));
const C = bench.companies, N = C.length;
const say = { 'not assessed': 'not assessed by us' };

for (const c of C) {
  const own = year1.figures.filter(f => f.source === 'asx-' + c.code.toLowerCase() && primary.has(f.source));
  const lines = [
    `${c.company} (ASX: ${c.code}) is in ${c.sector.toLowerCase()}. This is what its first AASB S2 report, for the year to 31 December 2025, says about method.`,
    `Measurement standard: ${c.standard}. Organisational boundary: ${c.boundary}. Scope 2: ${c.scope2 === 'location only' ? 'location-based only' : 'location-based and market-based'}.`,
    `Warming potentials: ${c.gwp === 'not stated' ? 'it does not say which edition it used' : c.gwp === 'values only' ? 'values printed, edition not named' : say[c.gwp] || c.gwp}. Emission factor source named: ${c.factor_source_named}. Factor values printed: ${say[c.factor_values_printed] || c.factor_values_printed}.`,
    `Scenarios: lower-warming case ${c.low_case === '1.5C' ? '1.5°C' : 'about 1.8°C, used as a proxy'}; sources ${c.scenario_sources}. Long term starts after ${c.long_term_starts_after_years} years. Hazard or climate data: ${c.hazard_data_source || 'not named'}.`,
    `Internal carbon price: ${c.internal_carbon_price}. Scope 1 and 2 target: ${c.scope12_target}. SBTi validated: ${c.sbti_validated}.`,
    ...own.map(f => `${f.refers_to}: ${f.display}.`),
  ];
  add({ id: 'co-' + c.code.toLowerCase(), c: 'companies', market: 'au', title: `${c.company}: how it built its climate numbers`, url: BURL + '#measurement-table',
    text: lines.join('\n'), date: '2026-12', tags: [c.company.toLowerCase(), c.code.toLowerCase(), c.sector.toLowerCase(), 'asx', 'company'],
    sources: [{ n: `${c.company}, ASX announcement ${c.doc}${c.pages[0] ? ', ' + c.pages[0].p : ''}`, u: asx(c.doc) }] });
}

const names = f => list(C.filter(f).map(c => c.company));
const count = f => C.filter(f).length;
function roll(id, title, tags, text, anchor = 'measuring') {
  add({ id: 'roll-' + id, c: 'companies', market: 'au', title, text, tags: ['asx', 'companies', 'which companies', 'how many', ...tags], url: BURL + '#' + anchor, date: '2026-12', sources: [OURS] });
}
const is = (k, v) => c => c[k] === v;
const COH = 'In our sample of 30 ASX-listed companies reporting for 31 December 2025 year ends, ';
roll('boundary', 'Which companies use which boundary', ['boundary', 'operational control', 'equity share', 'financial control', 'consolidation'],
  `${COH}${count(is('boundary', 'operational control'))} of 30 use operational control.\n`
  + `Equity share, ${count(is('boundary', 'equity share'))} of 30: ${names(is('boundary', 'equity share'))}.\n`
  + `Financial control, ${count(is('boundary', 'financial control'))} of 30: ${names(is('boundary', 'financial control'))}.\n`
  + `Operational control in one country and equity share in another: ${names(is('boundary', 'operational control + equity share'))}.\n`
  + `The choice decides whose emissions count, so totals of companies on different boundaries do not compare directly.`);
roll('scope2', 'Which companies report market-based Scope 2', ['scope 2', 'market-based', 'location-based'],
  `${COH}${count(is('scope2', 'location and market'))} of 30 report Scope 2 on both the location-based and market-based method: ${names(is('scope2', 'location and market'))}.\n`
  + `The other ${count(is('scope2', 'location only'))} report location-based only.`);
roll('gwp', 'Which companies say which warming potentials they used', ['gwp', 'global warming potential', 'ar5', 'ar6', 'edition'],
  `${COH}one was not assessed. Of the other 29, ${count(is('gwp', 'not stated'))} of 29 do not say which IPCC edition their warming potentials come from.\n`
  + `AR5: ${names(is('gwp', 'AR5'))}. AR6: ${names(is('gwp', 'AR6'))}. Both, for different purposes: ${names(is('gwp', 'AR5 and AR6'))}. Values printed without an edition: ${names(is('gwp', 'values only'))}.`);
roll('nger', 'Which companies measure with NGER methods', ['nger', 'ghg protocol', 'standard'],
  `${COH}${count(c => /NGER/.test(c.standard))} of 30 use Australia's NGER methods, nearly all alongside the GHG Protocol: ${names(c => /NGER/.test(c.standard))}.\n`
  + `The other ${count(is('standard', 'GHG Protocol'))} name the GHG Protocol only.`);
roll('targets', 'Which companies have emissions targets, and SBTi validation', ['target', 'net zero', 'sbti', 'science based', 'validated'],
  `${COH}${count(is('scope12_target', 'yes'))} of 30 disclose a Scope 1 and 2 target: ${names(is('scope12_target', 'yes'))}.\n`
  + `The other ${count(is('scope12_target', 'no'))} of 30 disclose no Scope 1 and 2 target: ${names(is('scope12_target', 'no'))}.\n`
  + `SBTi-validated targets, ${count(is('sbti_validated', 'yes'))} of 30: ${names(is('sbti_validated', 'yes'))}.`, 'risk');
const icp = year1.figures.filter(f => /^icp-/.test(f.id) && primary.has(f.source));
roll('icp', 'Which companies disclose an internal carbon price', ['internal carbon price', 'shadow price', 'carbon price'],
  `${COH}${count(is('internal_carbon_price', 'yes'))} of 30 disclose an internal carbon price: ${names(is('internal_carbon_price', 'yes'))}. One more discloses it in part: ${names(is('internal_carbon_price', 'partial'))}.\n`
  + icp.map(f => `${f.refers_to}: ${f.display}.`).join('\n'), 'risk');
const yrs = C.map(c => c.long_term_starts_after_years).sort((a, b) => a - b), med = (yrs[14] + yrs[15]) / 2;
roll('horizon', 'Where “long term” begins', ['time horizon', 'long term', 'medium term', 'horizon', 'years'],
  `${COH}long term starts anywhere from ${yrs[0]} to ${yrs[29]} years out. The median is ${med} years.\n`
  + [...new Set(yrs)].map(y => `After ${y} years: ${names(is('long_term_starts_after_years', y))}.`).join('\n'), 'risk');
const fam = k => count(c => new RegExp(k).test(c.scenario_sources));
roll('scenarios', 'Which climate scenarios the companies used', ['scenario', 'ngfs', 'ipcc', 'iea', '1.5', 'warming'],
  `${COH}the scenario sources named are IPCC (${fam('IPCC')} of 30), NGFS (${fam('NGFS')} of 30) and IEA (${fam('IEA')} of 30). Most name more than one.\n`
  + `A 1.5°C case, ${count(is('low_case', '1.5C'))} of 30: ${names(is('low_case', '1.5C'))}. The other ${count(c => c.low_case !== '1.5C')} use a case of about 1.8°C as a proxy: ${names(c => c.low_case !== '1.5C')}.\n`
  + `NGFS: ${names(c => /NGFS/.test(c.scenario_sources))}.\nIEA: ${names(c => /IEA/.test(c.scenario_sources))}.`, 'risk');
const hazard = c => c.hazard_data_source && !/^none/i.test(c.hazard_data_source);
roll('hazard', 'Which companies name their climate hazard data', ['hazard data', 'physical risk', 'climate data', 'dataset'],
  `${COH}${count(hazard)} of 30 name a hazard, water-stress or national climate-data source behind their physical risk work.\n`
  + C.filter(hazard).map(c => `${c.company}: ${c.hazard_data_source}.`).join('\n')
  + `\nThe other ${count(c => !hazard(c))} name no source beyond the scenario pathway: ${names(c => !hazard(c))}.`, 'risk');
roll('factors', 'Which companies show their emission factors', ['emission factor', 'factor source', 'printed', 'transparency'],
  `${COH}${count(is('factor_source_named', 'yes'))} of 30 name where their emission factors come from.\n`
  + `${count(is('factor_values_printed', 'yes'))} print the factor values behind their main sources: ${names(is('factor_values_printed', 'yes'))}.\n`
  + `${count(is('edition_status', 'dated'))} give the year of the factor set they used.`);

// The year-one cohort: only figures read in the companies' own reports or ASIC's.
const y = id => { const f = year1.figures.find(x => x.id === id); if (!f || !primary.has(f.source)) { errors.push(`year-one figure ${id} is missing or not primary`); return '?'; } return f.display; };
const ASIC = primary.get('asic-rep839');
add({ id: 'roll-scope3', c: 'companies', market: 'au', title: 'Scope 3 in the first Australian reports', url: BURL, date: '2026-12', sources: [COHORT, { n: 'ASIC Report 839', u: ASIC.url }],
  tags: ['scope 3', 'relief', 'first year', 'how many', 'companies', 'asx', 'printed', 'figure'],
  text: `${COH}${y('relief')} used the first-year Scope 3 relief, so ${y('s3-due')} must publish a first required Scope 3 figure for FY2026.\n`
    + `${y('no-s3')} printed no Scope 3 figure. ${y('n-inreport')} printed one in the report and ${y('n-outside')} more published one elsewhere.\n`
    + `ASIC found the same pattern in its own sample of 40 reports: ${y('asic-relief')} relied on the relief.\n`
    + `For the six companies that publish both, Scope 3 is a median of ${y('median-multiple')} Scope 1 and 2.` });
add({ id: 'roll-auditors', c: 'companies', market: 'au', title: 'Who assures the first Australian climate reports', url: BURL, date: '2026-12', sources: [COHORT],
  tags: ['assurance', 'auditor', 'audit', 'big four', 'big 4', 'ey', 'kpmg', 'pwc', 'deloitte', 'fee', 'asx'],
  text: `${COH}${y('big4')} were assured by a Big 4 firm: EY ${y('as-ey')}, KPMG ${y('as-kpmg')}, PwC ${y('as-pwc')}, Deloitte ${y('as-deloitte')}. ${y('as-other')} used another firm.\n`
    + `In every case the assurer was also the auditor of the financial statements. All 25 conclusions we could read were unmodified.\n`
    + `Scope 3 was inside an assurance scope at ${y('s3-assured')}.\n`
    + year1.figures.filter(f => /^fee-/.test(f.id) && primary.has(f.source)).map(f => `${f.refers_to}: ${f.display}.`).join('\n') });
add({ id: 'roll-effects', c: 'companies', market: 'au', title: 'Financial effects in the first Australian reports', url: BURL, date: '2026-12', sources: [COHORT, { n: 'ASIC Report 839', u: ASIC.url }],
  tags: ['anticipated financial effects', 'quantified', 'qualitative', 'money', 'asx', 'companies'],
  text: `${COH}${y('qual-only')} describe anticipated financial effects in words only. The other 12 put a number on them: a dollar amount, a range or a percentage.\n`
    + `In ASIC's sample of 40 reports, ${y('asic-qual')} gave only qualitative current and anticipated financial effects.` });

/* ── the published briefings, section by section ─────────────────────────── */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#x27': "'", '#39': "'", rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', times: '×', deg: '°', middot: '·', euro: '€', pound: '£', hellip: '…', plusmn: '±', minus: '−' };
const clean = s => s.replace(/<sup class="cite">.*?<\/sup>/gs, '').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')
  .replace(/&(#?\w+);/g, (m, e) => { if (ENT[e] != null) return ENT[e]; if (/^#\d+$/.test(e)) return String.fromCodePoint(+e.slice(1)); if (/^#x/i.test(e)) return String.fromCodePoint(parseInt(e.slice(2), 16)); errors.push('unknown entity ' + m); return m; })
  .replace(/\s+/g, ' ').trim().replace(/^In plain English (?=[A-Z])/, '');   // a label above the line, not part of it
const SKIP = new Set(['sources', 'sources-h', 'corrections', 'contents', 'appendix-a-company-by-company', 'measurement-table', 'risk-table', 'appendix-b-glossary']);

function briefing(slug, short, label, date) {
  const page = read(`research/${slug}.html`);
  const main = page.slice(page.indexOf('<h2'), page.search(/<footer|<nav class="ft-col"/));
  const url = `research/${slug}.html`;
  // numbered source list, where the briefing has one
  const src = {};
  for (const m of page.matchAll(/<li id="src-(\d+)"[^>]*>(.*?)<\/li>/gs)) { const a = m[2].match(/href="(https?:[^"]+)"/); src[m[1]] = a ? { n: clean(m[2]).replace(/\s*\.?\s*[a-z0-9.-]+\.[a-z]{2,}.*$/i, '').slice(0, 110), u: clean(a[1]) } : null; }
  const body = main.replace(/<(svg|script|style|button)\b.*?<\/\1>/gs, '').replace(/<figure\b(?:(?!<\/figure>).)*?<\/figure>/gs, f => {
    const t = f.match(/class="fgt"[^>]*>(.*?)<\/p>/s), bits = [...f.matchAll(/<p(?! class="(?:fgt|dkey))[^>]*>(.*?)<\/p>/gs)].map(x => clean(x[1].replace(/<\/b>/g, ' '))).filter(Boolean), cap = f.match(/<figcaption[^>]*>(.*?)<\/figcaption>/s);
    const s = [t && clean(t[1]) + ':', bits.join('. '), cap && clean(cap[1])].filter(Boolean).join(' ');
    return bits.length && bits.length < 14 ? `<p>${s.replace(/</g, '&lt;')}</p>` : '';
  }).replace(/<div class="(?:rung|tile)"[^>]*>(.*?)<\/div>/gs, (m, x) => `<p>${x.replace(/<\/b>/g, ':</b> ')}</p>`);
  let part = '', head = '', id = '', blocks = [], n = 0, secs = [];
  const flush = () => { if (head && !SKIP.has(id) && blocks.length) secs.push({ id, head, part, blocks }); blocks = []; };
  const rx = /<h([23])([^>]*)>(.*?)<\/h\1>|<table\b.*?<\/table>|<(p|li|dd)\b[^>]*>(.*?)<\/\4>/gs;
  for (const m of body.matchAll(rx)) {
    if (m[1]) {
      const hid = (m[2].match(/id="([^"]+)"/) || [])[1], t = clean(m[3]);
      if (!hid) { blocks.push({ t: t + ':', s: '' }); continue; }   // "Step by step" inside a case
      flush(); head = t; id = hid; if (m[1] === '2') part = t;
      continue;
    }
    if (m[0].startsWith('<table')) {
      const rows = [...m[0].matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)].map(r => [...r[1].matchAll(/<t[hd]\b[^>]*>(.*?)<\/t[hd]>/gs)].map(c => clean(c[1])));
      const hd = /<thead/.test(m[0]) || /<tr[^>]*>\s*<th\b(?![^>]*scope="row")/.test(m[0]) ? rows.shift() : null;
      const cites = m[0];
      for (const r of rows) if (r.some(Boolean)) blocks.push({ t: hd && hd.length === r.length ? r.map((c, i) => i && hd[i] ? `${hd[i]}: ${c}` : c).filter(Boolean).join('; ') + '.' : r.filter(Boolean).join(': ') + '.', s: cites });
      continue;
    }
    const t = clean(m[5]); if (t.length > 2) blocks.push({ t, s: m[5] });
  }
  flush();
  for (const s of secs) {
    // split a long section between blocks, never inside one
    const parts = [[]]; let size = 0;
    for (const b of s.blocks) { if (size + b.t.length > MAX && parts[parts.length - 1].length) { parts.push([]); size = 0; } parts[parts.length - 1].push(b); size += b.t.length + 1; }
    parts.forEach((bs, i) => {
      const text = bs.map(b => b.t).join('\n'); if (text.length < 160) return;      // a part's one-line introduction
      const seen = new Map();
      for (const b of bs) {
        for (const c of b.s.matchAll(/href="#src-(\d+)"/g)) if (src[c[1]]) seen.set(src[c[1]].u, src[c[1]]);
        for (const a of b.s.matchAll(/<a href="(https?:[^"]+)"[^>]*>(.*?)<\/a>/gs)) { const u = clean(a[1]); if (!/regenesisimpact\.in/.test(u) && !seen.has(u)) seen.set(u, { n: `${PUBLISHER[host(u)] || host(u)}, ${clean(a[2])}`.slice(0, 110), u }); }
      }
      add({ id: `${short}-${s.id}${parts.length > 1 ? '-' + (i + 1) : ''}`, c: 'research', market: short === 'bench' ? 'au' : 'global',
        title: s.head.replace(/\.$/, ''), text, url: `${url}#${s.id}`, date,
        tags: [label.toLowerCase(), s.part.toLowerCase()].filter(Boolean),
        sources: [{ n: `ReGenesis briefing: ${label}`, u: `https://regenesisimpact.in/${url}` }, ...[...seen.values()].slice(0, 3)] });
      n++;
    });
  }
  return n;
}
const made = {
  bench: briefing('australia-climate-methodology-benchmark', 'bench', 'Same standard, different maths', '2026-12'),
  ledger: briefing('from-ledger-to-forecast', 'ledger', 'From ledger to forecast', '2026-12'),
  denom: briefing('the-denominator-problem', 'denom', 'The denominator problem', '2026-12'),
};
for (const [k, n] of Object.entries(made)) if (n < 8) errors.push(`${k}: only ${n} passages found in the briefing, the markup must have changed`);

/* ── glossary ────────────────────────────────────────────────────────────── */
const gl = read(BURL).split('<dl class="gloss">')[1].split('</dl>')[0];
let g = 0;
for (const m of gl.matchAll(/<dt>(.*?)<\/dt>\s*<dd>(.*?)<\/dd>/gs)) {
  const t = clean(m[1]);
  add({ id: 'term-' + t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), c: 'terms', title: t, text: `${t}: ${clean(m[2])}`, url: BURL + '#appendix-b-glossary', date: '2026-12',
    tags: ['meaning', 'definition', 'what is'], sources: [{ n: 'ReGenesis glossary', u: 'https://regenesisimpact.in/' + BURL + '#appendix-b-glossary' }] });
  g++;
}
if (g < 20) errors.push(`glossary: only ${g} terms found`);

/* ── checks ──────────────────────────────────────────────────────────────── */
const ids = new Set();
for (const p of passages) {
  if (ids.has(p.id)) errors.push(`duplicate id ${p.id}`); ids.add(p.id);
  if (!p.title || !p.text) errors.push(`${p.id}: empty`);
  if (p.text.length > MAX * 2.2) errors.push(`${p.id}: ${p.text.length} characters, too long to quote`);
  if (!p.sources.length || p.sources.some(s => !/^https:\/\//.test(s.u) || !s.n)) errors.push(`${p.id}: every passage needs a named source with a link (${JSON.stringify(p.sources)})`);
  if (!/^\d{4}-\d{2}$/.test(p.date)) errors.push(`${p.id}: date ${p.date}`);
  if (/\{\{|undefined|\[object|NaN/.test(p.text + p.title)) errors.push(`${p.id}: unresolved text: ${p.text.slice(0, 80)}`);
  if (/<[a-z]/i.test(p.text)) errors.push(`${p.id}: markup left in the text`);
}
if (errors.length) { console.error(`✗ library — ${errors.length} problem(s)\n  - ` + errors.slice(0, 30).join('\n  - ')); process.exit(1); }

const by = {}; for (const p of passages) by[p.c] = (by[p.c] || 0) + 1;
const sources = new Set(passages.flatMap(p => p.sources.map(s => s.u))).size;
const out = JSON.stringify({ fresh: passages.map(p => p.date).sort().pop(), count: passages.length, sources, by, passages });
writeFileSync(join(root, 'knowledge', 'library.json'), out + '\n');
console.log(`✓ library.json built — ${passages.length} passages from ${sources} sources (${Object.entries(by).map(([k, v]) => `${k}: ${v}`).join(', ')}) · ${Math.round(out.length / 1024)} KB`);
