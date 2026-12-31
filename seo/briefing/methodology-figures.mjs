/* Every drawing in "Same standard, different maths", from the numbers it shows.
   The company data is knowledge/research/australia-climate-methodology-benchmark.json. */
import { readFileSync } from 'node:fs';
import { dots, rings, mark, svg, field, dotbars, tally, key, figure, tone, esc } from './kit.mjs';
import { art } from '../../brand/covers.mjs';

const DATA = JSON.parse(readFileSync(new URL('../../knowledge/research/australia-climate-methodology-benchmark.json', import.meta.url), 'utf8'));
export const COS = DATA.companies;

/* ── five basics, one die per company ───────────────────────────────── */
const BASICS = ['Reporting standard', 'Boundary', 'Warming potentials', 'Factor source', 'Factor edition'];
const PIP = [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]];
export const pips = c => c.code === 'RIO' ? 'qqqqq'.split('') : [
  'k', 'k',
  /^AR/.test(c.gwp) ? 'k' : c.gwp === 'values only' ? 'o' : 'h',
  c.factor_source_named === 'yes' ? 'k' : 'h',
  c.edition_status === 'dated' ? 'k' : c.edition_status === 'partly' ? 'o' : 'h'];
const score = c => pips(c).reduce((s, x) => s + (x === 'k' ? 1 : x === 'o' ? .5 : 0), 0);
const ORDER = [...COS].sort((a, b) => score(b) - score(a) || (a.code < b.code ? -1 : 1));
const full = COS.filter(c => pips(c).join('') === 'kkkkk').map(c => c.code);
const tot = (i, k) => COS.filter(c => pips(c)[i] === k).length;
if (full.join() !== '29M,DDR,GRR,SCG') throw new Error('five basics: ' + full);
if ([tot(2, 'k'), tot(2, 'o'), tot(2, 'h'), tot(3, 'k'), tot(4, 'k'), tot(4, 'o'), tot(4, 'h')].join() !== '7,3,19,28,15,3,11') throw new Error('five basics: counts moved');

const DIE_ALT = 'Thirty groups of five dots, one group for each company. Four groups are solid throughout. In nineteen the centre dot, warming potentials, is red because the report does not name it.';
/** The cover: thirty dice, most complete first. */
export function dice({ cols = 6, p = 150, s = 38, r = 17 } = {}) {
  const by = { k: [], o: [], h: [], q: [] };
  ORDER.forEach((c, i) => { const cx = (i % cols + .5) * p, cy = (((i / cols) | 0) + .5) * p; pips(c).forEach((k, j) => by[k].push([cx + PIP[j][0] * s, cy + PIP[j][1] * s])); });
  return svg(cols * p, Math.ceil(ORDER.length / cols) * p, Object.entries(by).map(([k, pts]) => mark(k, pts, r)).join(''), DIE_ALT, 'dice');
}
/** The same thirty, named; on the web each one opens. */
const BLURB = { k: 'in the report', o: 'in part', h: 'not found', q: 'not assessed' };
const five = () => figure('five', 'What each report prints, company by company',
  `<div class="co30" data-explore>${ORDER.map(c => { const k = pips(c);
    return `<button type="button" class="co1" data-co="${c.code}" aria-label="${c.code}, ${esc(c.company)}: ${BASICS.map((b, i) => `${b.toLowerCase()} ${BLURB[k[i]]}`).join(', ')}">${svg(100, 100, ['k', 'o', 'h', 'q'].map(x => mark(x, PIP.filter((_, i) => k[i] === x).map(([a, b]) => [50 + a * 25, 50 + b * 25]), 11.5)).join(''))}<span>${c.code}</span></button>`; }).join('')}</div>` +
  `<div class="dielegend"><span class="die5">${svg(100, 100, dots(PIP.map(([a, b]) => [50 + a * 25, 50 + b * 25]), 11.5))}</span><p>Top row: reporting standard, boundary. Centre: warming potentials. Bottom row: factor source, factor edition.</p></div>` +
  key([['k', 'Printed in the report'], ['o', 'In part'], ['h', 'Not found in the report'], ['q', 'Not assessed (Rio Tinto)']]), '', 'full');

/* ── part 1 ─────────────────────────────────────────────────────────── */
const big = (n, t, d = '') => `<div class="eqn"><b>${n}</b><span>${t}</span>${d}</div>`;
const op = s => `<i class="eqo" aria-hidden="true">${s}</i>`;
const icon = (fn, n) => tone(fn, n);
const FACT = (x, y) => {                                   // a works with two stacks
  if (y > .82 || y < -.92) return 0;
  if (y > .1) return Math.abs(x) < .88 ? (y > .38 && y < .6 && (Math.floor((x + .88) / .22) % 2) ? .1 : 1) : 0;
  const saw = ((x + .88) % .44 + .44) % .44; if (y > -.22 && x > -.88 && x < .44 && y > .1 - saw * .8) return 1;
  if (x > .56 && x < .8 && y > -.9) return 1; if (x > .2 && x < .4 && y > -.62) return 1;
  return 0;
};
const RES = [6, 10, 15, 25];

export const FIGS = {
  five,
  'p-formula': (t, n) => figure('formula', t, `<div class="eq">${big('1,000,000 kWh', 'What you used: electricity bought in New South Wales')}${op('×')}${big('0.64 kg', 'The emission factor: CO2-e for each kWh, NGER, from July 2025')}${op('=')}${big('640 t CO2-e', 'The number that goes in the report')}</div>${field([['k', 640]], { cols: 64, p: 10, label: '640 dots, one for each tonne' })}${key([['k', 'One dot is one tonne of CO2-e']])}`, n),
  'p-scopes': (t, n) => { const col = (h, s, dotsN, kind, items) => `<div><p class="ch">${h}</p><p class="cs2">${s}</p>${svg(80, 10, mark(kind, Array.from({ length: dotsN }, (_, i) => [5 + i * 10, 5]), 4.1))}<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul></div>`;
    return figure('scopes', t, `<div class="c3">${col('Upstream', 'Scope 3, categories 1 to 8', 8, 'o', ['Goods and services bought', 'Capital equipment', 'Fuel and energy supply chain', 'Freight and waste', 'Business travel, commuting', 'Assets you lease'])}${col('Your operations', 'Scope 1 and Scope 2', 2, 'k', ['Scope 1: what you burn or leak (diesel, gas, mine methane, refrigerants, process gases)', 'Scope 2: electricity, heat or steam you buy'])}${col('Downstream', 'Scope 3, categories 9 to 15', 7, 'o', ['Freight to customers', 'Processing your products', 'Using your products', 'Disposing of them', 'Leased assets, franchises', 'Investments and lending'])}</div>${key([['k', 'A scope measured inside the business'], ['o', 'A Scope 3 category']])}`, n); },
  'p-boundary': (t, n) => { const one = (g, b, s) => `<div>${field(g, { cols: 10, p: 10 })}<p class="cv2">${b}</p><p class="cs2">${s}</p></div>`;
    return figure('boundary', t, `<div class="c3 sq">${one([['k', 40], ['o', 60]], '400,000 t', 'Equity share: you own 40%')}${one([['k', 100]], '1,000,000 t', 'Operational control: you run it')}${one([['o', 100]], '0 t', 'Operational control: your partner runs it')}</div>${key([['k', 'One dot is 10,000 t that you count'], ['o', '10,000 t that you do not']])}`, n); },
  'p-gwp': (t, n) => { const one = (v, b, s) => `<div>${field([['k', v]], { cols: 12, p: 10, w: 120 })}<p class="cv2">${b}</p><p class="cs2">${s}</p></div>`;
    return figure('gwp', t, `<div class="c3 bot">${one(28, '28 t', 'Australian NGER law, 100 years')}${one(29.8, '29.8 t', 'Newest IPCC report, fossil methane, 100 years')}${one(84, '84 t', 'The 20-year view Woodside uses for decisions')}</div>${key([['k', 'One dot is one tonne of CO2, for one tonne of methane']])}`, n); },
  'p-scope2': (t, n) => figure('scope2', t, `<div class="split2">${field([['k', 127], ['o', 77]], { high: 6, p: 10, label: '204 dots. 127 are solid.' })}<div class="pair"><p><b>204.1 kt</b>Location-based: the grid average. All the dots.</p><p><b>126.9 kt</b>Market-based: the power contracted. The solid dots, 38% fewer.</p></div></div>${key([['k', 'One dot is 1,000 t CO2-e, TPG Telecom, 2025']])}`, n),
  'p-ladder': (t, n) => figure('ladder', t, `<div class="c4">${[['Spend-based', 'Dollars spent × average emissions per dollar', 'For example, $2m on IT'], ['Average-data', 'Physical quantity × industry average per unit', 'For example, 500 t of steel'], ['Hybrid', 'Some supplier data, averages for the gaps', 'For example, their energy use'], ['Supplier-specific', 'Your supplier’s own figure for what you buy', 'For example, a product life-cycle study']].map(([h, a, b], i) =>
    `<div>${icon(FACT, RES[i])}<p class="ch">${h}</p><p class="cs2">${a}</p><p class="cs3">${b}</p></div>`).join('')}</div>`, `${n} The same works, drawn with more and more data: closer to what actually happened in your value chain.`),
  'p-scenarios': (t, n) => { const R = [['SSP1-1.9', 1.4, 1.0, 1.8, 'Meets the 1.5°C case'], ['SSP1-2.6', 1.8, 1.3, 2.4, 'Well below 2°C, not 1.5°C'], ['SSP2-4.5', 2.7, 2.1, 3.5, 'Middle road'], ['SSP3-7.0', 3.6, 2.8, 4.6, 'High'], ['SSP5-8.5', 4.4, 3.3, 5.7, 'Very high']], X = v => (v - .9) / 5 * 500;
    return figure('scenarios', t, `<div class="rng">${R.map(([a, b, lo, hi, s]) => { const pts = []; for (let v = lo; v <= hi + .001; v += .1) if (Math.abs(v - b) > .12) pts.push([X(v), 12]);
      return `<div><span class="dl">${a}<small>${s}</small></span>${svg(500, 24, `<path class="ax" d="M${X(1.5)} 0V24"/>${dots(pts, 2.6, 'm')}${dots([[X(b), 12]], 8)}`)}<b>${b}°C</b></div>`; }).join('')}<div class="rax"><span></span>${`<div>${[1, 2, 3, 4, 5].map(v => `<i style="left:${X(v) / 5}%">${v}°C</i>`).join('')}<i class="on" style="left:${X(1.5) / 5}%">1.5</i></div>`}<b></b></div></div>`, n); },

  /* ── part 2 ───────────────────────────────────────────────────────── */
  'method-recipe': (t, n) => figure('recipe', t, tally([['Reporting standard named', [['k', 29]], '29'], ['Boundary approach stated', [['k', 29]], '29'], ['Factor source named', [['k', 28], ['h', 1]], '28'], ['Factor edition dated', [['k', 15], ['o', 3], ['h', 11]], '15'], ['Warming-potential report named', [['k', 7], ['o', 3], ['h', 19]], '7'], ['Factor values printed', [['k', 4], ['o', 1], ['h', 24]], '4']], { of: 29 }) + key([['k', 'One company that prints it'], ['o', 'In part'], ['h', 'Not found']]), n),
  'method-scenarios': (t, n) => figure('choices', t, tally([['High-warming case (2.5°C or more)', 30], ['1.5°C case', 26], ['IPCC pathways', 25], ['NGFS scenarios', 16], ['IEA scenarios', 11], ['Scope 1 and 2 target', 15], ['Internal carbon price, incl. 1 partial', 10], ['Hazard or climate data source named', 12], ['Science Based Targets validation', 2]].map(([l, v]) => [l, [['k', v]], String(v)]), { of: 30 }) + key([['k', 'One company that does'], ['o', 'One that does not say so']]), n),
  'method-horizons': (t, n) => { const by = {}; for (const c of COS) (by[c.long_term_starts_after_years] ||= []).push(c.code);
    const years = Object.keys(by).map(Number).sort((a, b) => a - b), top = Math.max(...years.map(y => by[y].length));
    return figure('horizons', t, `<div class="hz" style="--n:${years.length}">${years.map(y => `<div><div class="hzc">${by[y].map(c => `<span>${c}</span>`).join('')}</div><b>${y}</b><small>${2025 + y}</small></div>`).join('')}</div>`, `${n} Bottom row: years after 2025, and the year that is.`); },
  /* the sector table, each cell a small count */
  sector: (rows, heads) => `<div class="tbl"><table class="sec-t"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([l, ...v]) => `<tr><th scope="row">${l}</th>${v.map(x => { const [a, b] = x.split('/').map(Number); return `<td>${field([['k', a], ['o', b - a]], { cols: 5, p: 10, w: 50 })}<b>${a}</b> of ${b}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`,

  /* ── case studies ─────────────────────────────────────────────────── */
  'c-santos-rules': (t, n) => figure('santos-rules', t, `${field([['k', 255], ['o', 7], ['m', 119]], { high: 6, p: 10, label: '381 dots in three groups' })}<div class="c3 tight"><p><b>67%</b>NGER, Australia</p><p><b>1.8%</b>US EPA rules, Alaska</p><p><b>About 31%</b>GHG Protocol, mostly Papua New Guinea</p></div>${key([['k', 'NGER'], ['o', 'US EPA'], ['m', 'GHG Protocol'], ['', '']].slice(0, 3))}`, `${n} One dot is 10,000 t; 3.81 million tonnes in all.`),
  'c-santos-s3': (t, n) => figure('santos-s3', t, dotbars([['11. Use of sold products', 20.8, '20.8 Mt'], ['10. Processing of sold products', 4.3, '4.3 Mt'], ['1. Purchased goods and services', 2.1, '2.1 Mt'], ['Other upstream', .7, '0.7 Mt'], ['Other downstream', .4, '0.4 Mt']], { per: .1, high: 5 }), `${n} One dot is 100,000 t. Total 28.4 Mt CO2-e on an equity share basis.`),
  'c-yancoal-gas': (t, n) => figure('yancoal-gas', t, `<div class="eq eq4">${big('1,000 m³', 'Methane read from ventilation reports')}${op('→')}${big('0.6784 t', 'Of methane, using the law’s density factor')}${op('×')}${big('28', 'Warming potential set in NGER law')}${op('=')}${big('19.0 t', 'CO2-e, the number reported')}</div>${field([['k', 19]], { cols: 64, p: 10 })}${key([['k', 'One dot is one tonne of CO2-e']])}`, n),
  'c-yancoal-year': (t, n) => { const M = 'JFMAMJJASOND'.split(''), row = (l, k, s) => `<div><span class="dl">${l}</span>${svg(480, 40, ['k', 'm', 'o'].map(x => mark(x, k.split('').flatMap((c, i) => c === x ? [[i * 40 + 20, 20]] : []), 15)).join(''))}<small>${s}</small></div>`;
    return figure('yancoal-year', t, `<div class="yr"><div class="yrm"><span></span><div>${M.map(m => `<i>${m}</i>`).join('')}</div></div>${row('Mines', 'kkkkkkmmmmoo', 'FY25 NGER return, then collected data, then an extrapolation')}${row('Ports', 'kkkkkkoooooo', 'FY25 NGER return, then an estimate from FY25 data')}<div class="yrf"><span class="dl">NSW factor</span><div><i>0.66 kg per kWh</i><i>0.64 kg per kWh</i></div></div><div class="yrf"><span class="dl">QLD factor</span><div><i>0.71 kg per kWh</i><i>0.67 kg per kWh</i></div></div></div>${key([['k', 'A month already filed under NGER'], ['m', 'Collected with NGER methods'], ['o', 'Estimated']])}`, n); },
  'c-karoon': (t, n) => figure('karoon', t, `${field([['k', 97], ['m', 21]], { high: 4, p: 10, label: '118 dots: 97 operated, 21 equity share' })}<div class="c2"><div><p class="cv2">96,876 t</p><p class="ch">Brazil: operated by Karoon</p><ul><li>Boundary: operational control (100% of what it runs)</li><li>Fugitive method: NGER factors</li><li>Bauna floating production vessel</li></ul></div><div><p class="cv2">21,360 t</p><p class="ch">United States: run by a partner</p><ul><li>Boundary: equity share (Karoon’s working interest)</li><li>Fugitive method: US EPA and OCSAQS, methane weighted at 28</li></ul></div></div>${key([['k', 'Operational control'], ['m', 'Equity share']])}`, `${n} One dot is 1,000 t; 118,236 t CO2-e in all.`),
  'c-karoon-s3': (t, n) => figure('karoon-s3', t, dotbars([['11. Use of sold products', 4434688, '4,434,688 t'], ['10. Processing of sold products', 155204, '155,204 t'], ['2. Capital goods', 35724, '35,724 t'], ['1. Purchased goods and services', 22885, '22,885 t'], ['4. Upstream transport', 14585, '14,585 t'], ['All others', 10740, '10,740 t']], { per: 20000, high: 5 }), `${n} One dot is 20,000 t. Total 4,673,826 t CO2-e: about 40 times its Scope 1 and 2.`),
  'c-tpg': (t, n) => figure('tpg', t, dotbars([['Purchased and capital goods (1 and 2)', 745.4, '745.4 kt'], ['Use of sold devices (11)', 348, '348.0 kt'], ['All other categories', 29, '29.0 kt']], { per: 5, high: 4 }), `${n} One dot is 5,000 t. Total 1,122.4 kt CO2-e, reported voluntarily. All other categories is our subtraction.`),
  'c-amp': (t, n) => figure('amp', t, `<ol class="chain">${[['State data', 'Home energy use by fuel, projected forward to 2025'], ['Multiply', 'By NGA factors: 2024 to June, 2025 from July'], ['Divide', 'By the number of dwellings in each state'], ['Weight', 'By each loan’s loan-to-value ratio at the start'], ['Add up', '117 kt CO2-e (128 kt in 2024). PCAF score 5']].map(([h, s]) => `<li><b>${h}</b><span>${s}</span></li>`).join('')}</ol>${field([['k', 117], ['o', 11]], { cols: 64, p: 10, label: '117 solid dots and 11 hollow' })}${key([['k', 'One dot is 1,000 t CO2-e in 2025'], ['o', 'The rest of the 2024 figure']])}`, n),
  'c-woodside': (t, n) => figure('woodside', t, `<div class="wd">${field([['k', 28], ['m', 56]], { cols: 28, p: 10, label: 'Three rows of 28 dots' })}<div class="c2"><div><p class="ch">What goes in the report</p><p class="cv2">28 t CO2-e</p><p class="cs2">1 t methane × 28, the 100-year view. The first row.</p></div><div><p class="ch">What goes in the decision</p><p class="cv2">US$6,720 per t methane</p><p class="cs2">US$80 per t CO2-e × 84, the 20-year view. All three rows.</p></div></div></div>${key([['k', 'The weight used to report'], ['m', 'What the 20-year view adds']])}`, n),
  'c-nickel': (t, n) => { const R = [['Semi-coking coal (mass balance)', 10, 15, '±10 to 15%'], ['Sub-bituminous coal reductant', 15, 15, '±15%'], ['Bituminous smelting coal', 15, 15, '±15%'], ['Anthracite (supplier data)', 10, 10, '±10%'], ['Biodiesel blend B35', 5, 10, '±5 to 10%']];
    return figure('nickel', t, `<div class="rng">${R.map(([l, lo, hi, s]) => { const a = [], b = []; for (let i = 1; i <= hi; i++) for (const d of [-1, 1]) (i <= lo ? a : b).push([250 + d * i * 15.6, 11]);
      return `<div><span class="dl">${l}</span>${svg(500, 22, `${dots(a, 4.6, 'm')}${rings(b, 4.6, 1.3, 'm')}${dots([[250, 11]], 8)}`)}<b>${s}</b></div>`; }).join('')}</div>${key([['k', 'The figure printed'], ['m', 'One dot is 1% either side'], ['mo', 'The wider end of the stated range']])}`, n); },
  'c-resolute': (t, n) => { const H = [
      ['Heat', 'IPCC projections; site records', (x, y) => { const d = Math.hypot(x, y), a = Math.atan2(y, x); return d < .46 ? 1 : d > .6 && d < .95 && Math.cos(a * 8) > .45 ? .85 : 0; }],
      ['Storms and cyclones', 'IPCC; IBTrACS cyclone tracks', (x, y) => { const d = Math.hypot(x, y), a = Math.atan2(y, x); return d < .16 ? 0 : d > .95 ? 0 : Math.max(0, Math.cos(2 * a - d * 6.4)) * (1.1 - d * .4); }],
      ['Flooding', 'Fathom-Global 2.0 flood depths; IPCC rainfall', (x, y) => { const s = .12 * Math.sin(x * 6); return y > .05 + s ? Math.min(1, .35 + (y - s) * .9) : 0; }],
      ['Water stress and drought', 'World Resources Institute; IPCC', (x, y) => { const cy = .28, d = Math.hypot(x, y - cy), drop = d < .56 || (y < cy && y > -.86 && Math.abs(x) < .5 * (y + .86) / 1.14 * 1.05); return drop ? (y > .3 ? 1 : .22) : 0; }],
      ['Wildfire', 'IPCC fire danger; European Space Agency burned area', (x, y) => { const w = .62 * Math.sqrt(Math.max(0, 1 - ((y - .32) / .6) ** 2)); const body = y > .1 ? Math.abs(x) < w : Math.abs(x - .16 * Math.sin((y - .1) * 4)) < .56 * Math.pow(Math.max(0, (y + .92) / 1.02), 1.25); return y < .92 && body ? (Math.hypot(x, (y - .55) * 1.1) < .26 ? .2 : 1) : 0; }]];
    return figure('resolute', t, `<div class="c5">${H.map(([h, s, fn]) => `<div>${tone(fn, 15)}<p class="ch">${h}</p><p class="cs2">${s}</p></div>`).join('')}</div>`, n); },
};
export { DATA, art };
