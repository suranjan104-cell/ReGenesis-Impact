/* The report tools, and what the drafting tools claim.
   Run:  node test/reports.mjs

   Each framework's form has to be on screen when it is picked. Three of the
   four once sat inside the hidden IFRS S2 container, so they showed nothing.

   A draft may say only what the preparer entered. The builders once filled
   empty fields with a board committee, climate-linked pay, scenario analysis
   and limited assurance, and left out much of what had been typed. So: an
   empty form yields only gaps, and every field filled in reaches the draft. */
import { existsSync, readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { serve } from './lib/serve.mjs';

const CHROME = [process.env.CHROME, process.env.PUPPETEER_EXECUTABLE_PATH,
  '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'].filter(Boolean).find(existsSync);
if (!CHROME) { console.error('✗ no Chromium found — set CHROME'); process.exit(1); }
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');

const probe = `
const out = { errs: [], panels: {}, empty: {}, full: {} };
const done = () => document.body.setAttribute('data-r', btoa(unescape(encodeURIComponent(JSON.stringify(out)))));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const frame = document.querySelector('iframe');
const FIRST = { ifrs2: 'c-name', gri: 'gri-org-name', assb: 'assb-gov-body', cdp: 'cdp-c1-board' };
(async () => {
  try {
    localStorage.clear();
    await new Promise(res => { frame.onload = res; frame.src = '/index.html#issb'; });
    const w = frame.contentWindow, d = w.document;
    w.addEventListener('error', e => out.errs.push(e.message));
    for (let i = 0; i < 100 && typeof w.srSwitchFw !== 'function'; i++) await sleep(100);
    for (const fw of Object.keys(FIRST)) {
      w.srSwitchFw(fw);
      const el = d.getElementById(FIRST[fw]);
      out.panels[fw] = !!el && el.getBoundingClientRect().width > 0;
    }

    const report = () => d.getElementById('rpt-content');
    const make = fw => { w.issb_backToForm(); w.srSwitchFw(fw); w.srGenerateReport(fw); return report(); };

    // Nothing entered: every answer is a gap, and nothing is claimed.
    for (const fw of Object.keys(FIRST)) {
      const r = make(fw);
      // (The one default on the form, the framework being drafted, is not a claim.)
      const answers = [...r.querySelectorAll('.rpt-qa td, .rpt-metric-val')]
        .filter(c => c.textContent.trim() !== 'IFRS S2 (standalone)');
      out.empty[fw] = {
        answers: answers.length,
        claimed: answers.filter(c => !(c.querySelector('.rpt-gap') &&
          /^To be completed( Category [\\d, ]+)?$/.test(c.textContent.trim()))).map(c => c.textContent.trim().slice(0, 80)),
        claims: (r.textContent.match(/Zero incidents|independent verifier|ISAE 3410|Board Sustainability|dedicated committee|Virtually certain|board-approved|NGFS|Scope 3 relief for Group|FY Select|Select sector|undefined|NaN/g) || []),
        index: [...[...r.querySelectorAll('.rpt-sec')].pop().querySelectorAll('tbody tr td:last-child')].map(c => c.textContent)
      };
    }

    // Everything entered: each value is in the draft.
    let n = 1000;
    for (const fw of Object.keys(FIRST)) {
      const want = {};
      for (const el of d.querySelectorAll('#sr-panels-' + fw + ' input[id], #sr-panels-' + fw + ' select[id], #sr-panels-' + fw + ' textarea[id]')) {
        if (el.type === 'checkbox') continue;
        n++;
        if (el.multiple) {
          el.options[0].selected = el.options[1].selected = true;
          want[el.id] = el.options[0].text + '; ' + el.options[1].text;
        } else if (el.tagName === 'SELECT') {
          const real = [...el.options].filter(o => o.value !== '');
          if (!real.length) continue;
          const pick = /^s3c\\d+i$/.test(el.id) ? real[0] : real[real.length - 1];
          el.value = pick.value;
          want[el.id] = /^s3c\\d+i$/.test(el.id) ? 'Included' : pick.text.trim();
        } else if (el.type === 'number') {
          el.value = String(n); want[el.id] = n.toLocaleString('en-GB');
        } else {
          el.value = 'v' + n + 'q'; want[el.id] = el.value;
        }
      }
      if (fw === 'ifrs2') for (const card of d.querySelectorAll('#sr-panels-ifrs2 .chk-card:not(.sel)')) card.click();
      const r = make(fw), text = r.textContent;
      out.full[fw] = {
        fields: Object.keys(want).length,
        missing: Object.entries(want).filter(([, v]) => !text.includes(v)).map(([id]) => id),
        cards: fw === 'ifrs2' ? [...d.querySelectorAll('#sr-panels-ifrs2 .chk-title')].filter(t => !text.includes(t.textContent)).map(t => t.textContent) : []
      };
    }

    // What was typed is printed as text, on screen and in the exported copy.
    w.issb_backToForm(); w.srSwitchFw('ifrs2');
    d.getElementById('c-name').value = 'A <img src=x> B';
    out.escaped = !make('ifrs2').querySelector('.rpt-title img');
    let blob = null;
    w.URL.createObjectURL = b => { blob = b; return 'blob:x'; };
    w.open = () => null;
    w.srExportPDF();
    const copy = blob ? await blob.text() : '';
    out.exported = copy.includes('A &lt;img src=x&gt; B') && !copy.includes('<img src=x>') && !copy.includes('AI Engine');

    // Section drafting is handed the facts, and told not to add to them.
    let prompt = '';
    w.call_sage_ai = (a, b, p) => { prompt = p; };
    d.getElementById('g-mandate').value = 'Set out in the audit committee charter';
    await w.issb_ask(2, 'gov');
    out.grounded = prompt.includes('Set out in the audit committee charter') && /Never invent/.test(prompt);

    // The investor and lender tools: claim only what the code does.
    w.location.hash = '#tools'; await sleep(300);
    const prompts = [];
    w.call_sage_ai = (a, b, p) => { prompts.push(p); };
    w.open_tool('am'); w.am_add_company(); w.am_sage_quick(); w.am_gen_ai_report();
    w.am_ai_comment('Company', 50, 'C');
    w.open_tool('bank'); w.bk_add_company(); w.bk_gen_spo(); w.bk_gen_ai_report();
    const tools = d.getElementById('page-tools').textContent;
    out.tools = {
      prompts: prompts.length,
      unruled: prompts.filter(p => !/Do not invent facts/.test(p)).length,
      rated: prompts.some(p => p.includes(': 50/100')),
      opinion: prompts.some(p => p.startsWith('Generate a Second Party Opinion')),
      claims: ['Altman', 'probability of default (PD)', 'RCP 4.5', 'Peer Average', 'Peer Avg', 'Generate SPO', 'SPO Generator'].filter(t => tools.includes(t))
    };

    // Nothing is answered for the reader, and an unanswered check does not pass.
    w.location.hash = '#assurance'; await sleep(300);
    out.preset = ['am-esg-policy', 'am-pri', 'am-controversy', 'am-legal', 'bk-credit-rating', 'bk-p1', 'bk-p4', 'axs-dq-bound', 'axs-dq-units']
      .filter(id => !['', null].includes(w.__initial ? w.__initial[id] : d.getElementById(id).querySelector('option').value));
    w.axsRunDQ();
    const tags = [...d.querySelectorAll('#axs-dq-flags .tag')].map(e => e.textContent);
    out.dq = { n: tags.length, open: tags.filter(t => t.toUpperCase() === 'OPEN').length, pass: tags.filter(t => t.toUpperCase() === 'PASS').length };

    // The inventory: labels match the maths, and the draft comes from the entries.
    w.location.hash = '#ghg'; await sleep(300);
    const opts = [...d.querySelectorAll('#g-refrig-type option')];
    out.gwp = opts.filter(o => !o.textContent.includes('GWP: ' + w.ghgGwp(o.value))).map(o => o.textContent);
    d.getElementById('g-diesel-vol').value = '1000';
    let inventory = '';
    w.call_sage_ai = (a, b, p) => { inventory = p; };
    await w.ghg_generate();
    out.inventory = {
      lines: inventory.includes('tCO2e (data quality'),
      ruled: inventory.includes('Do not invent targets'),
      invites: ['net-zero commitment', 'year-on-year commentary', 'sector comparison, year', 'audit-ready', 'satisfies the applicable'].filter(t => inventory.includes(t))
    };

    // The scenario screen: no defaults for the company, no invented governance.
    w.location.hash = '#climate'; await sleep(300);
    w.cipRunCompanyScenario();
    out.csaEmpty = !w._CSA_LAST;
    d.getElementById('csa-revenue').value = '1000';
    d.getElementById('csa-intensity').value = '100';
    w.cipRunCompanyScenario();
    const draft = d.getElementById('csa-tcfd-text').textContent;
    out.csa = {
      invented: /Climate Risk Committee|quarterly reporting cadence|Board of/.test(draft),
      gaps: draft.split('[to be completed').length - 1,
      // 100,000 t x 120 EUR x (2035-2025)/25 = 4.8 mn under Net Zero 2050
      carbon: draft.includes('Carbon cost: €4.8 mn'),
      crore: d.getElementById('csa-result').textContent.includes(' Cr')
    };

    // Climate dashboards: examples say so, calculators start empty.
    w.location.hash = '#climate'; await sleep(200);
    const ids = ['cips-targets', 'cips-physical', 'cips-tnfd', 'ciprp-case', 'cips-cases', 'cips-transition'];
    out.unlabelled = ids.filter(id => !d.getElementById(id).querySelector('.cip-example'));
    w.cipDcCalc();
    out.dcEmpty = ['cip-dc-base', 'cip-dc-abs', 'cip-dc-rate'].every(id => d.getElementById(id).textContent === '\u2014');
    d.getElementById('cip-dc-s12').value = '1000'; d.getElementById('cip-dc-pct').value = '40'; w.cipDcCalc();
    out.dcMath = d.getElementById('cip-dc-abs').textContent === '400';
    out.preticked = d.querySelectorAll('#cips-transition input[type=checkbox]:checked').length;
    out.boxWidth = (w.cipNav('transition'), await sleep(100), d.getElementById('tp-m1').getBoundingClientRect().width);
    let outline = '';
    w.cipCallSage = (p) => { outline = p; };
    w.cipGenerateTCFD();
    out.outline = outline.includes('to be completed') && outline.includes('paragraphs 5-7') && !outline.includes('executive remuneration');

    // Tick boxes and multi-selects come back after a reload.
    for (const id of ['g-mandate', 'assb-sc-scenarios']) d.getElementById(id).dispatchEvent(new w.Event('input', { bubbles: true }));
    await sleep(900);
    await new Promise(res => { frame.onload = res; frame.src = '/index.html?again#issb'; });
    await sleep(900);
    const d2 = frame.contentDocument;
    out.restored = {
      cards: d2.querySelectorAll('#sr-panels-ifrs2 .chk-card.sel').length,
      scenarios: d2.getElementById('assb-sc-scenarios').selectedOptions.length
    };
  } catch (e) { out.errs.push(String(e && e.stack || e)); }
  done();
})();`;

const srv = await serve(ROOT, { routes: {
  '/__probe.html': ['text/html', `<!doctype html><meta charset="utf-8"><body><iframe width="1280" height="900"></iframe><script>${probe}</script></body>`],
} });
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? '  ✓' : '  ✗'} ${msg}`); if (!ok) failed++; };
try {
  const { stdout } = await promisify(execFile)(CHROME, ['--headless', '--no-sandbox', '--disable-gpu',
    '--window-size=1300,950', '--virtual-time-budget=90000', '--dump-dom', `${srv.origin}/__probe.html`],
    { maxBuffer: 1 << 27, timeout: 150000 });
  const m = stdout.match(/data-r="([^"]+)"/);
  if (!m) throw new Error('probe did not report');
  const r = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));

  console.log('Report forms');
  for (const [fw, ok] of Object.entries(r.panels)) check(ok, `${fw}: form is on screen when picked`);
  check(Object.keys(r.panels).length === 4, 'all four frameworks were checked');

  console.log('Empty drafts');
  for (const [fw, e] of Object.entries(r.empty)) {
    check(e.answers > 20 && e.claimed.length === 0, `${fw}: all ${e.answers} answers are gaps${e.claimed.length ? ' — not: ' + e.claimed.join(' | ') : ''}`);
    check(e.claims.length === 0, `${fw}: no invented claim in the text${e.claims.length ? ': ' + e.claims.join(', ') : ''}`);
  }
  check((r.empty.gri?.index || []).length > 20 && r.empty.gri.index.every(t => t === 'Nothing entered'), 'gri: the content index claims nothing');

  console.log('Filled drafts');
  for (const [fw, f] of Object.entries(r.full)) {
    check(f.fields > 20 && f.missing.length === 0, `${fw}: all ${f.fields} fields reach the draft${f.missing.length ? ' — missing: ' + f.missing.join(', ') : ''}`);
    check(f.cards.length === 0, `${fw}: ticked risks and opportunities are listed${f.cards.length ? ' — missing: ' + f.cards.join(', ') : ''}`);
  }
  check(r.escaped, 'typed markup is shown as text');
  check(r.exported, 'the exported copy escapes it too, and does not claim an AI wrote it');
  check(r.grounded, 'section drafting is given the entered facts and told not to add any');
  check(r.tools?.prompts === 5 && r.tools.unruled === 0, `tools: all ${r.tools?.prompts} drafting buttons are told to add no facts`);
  check(r.tools?.rated && !r.tools.opinion, 'tools: drafts work from the ratings, and no Second Party Opinion is generated');
  check(r.tools?.claims.length === 0, `tools: no method or benchmark the code does not have${r.tools?.claims.length ? ': ' + r.tools.claims.join(', ') : ''}`);
  check(r.preset?.length === 0, `no claim is pre-selected for the reader${r.preset?.length ? ': ' + r.preset.join(', ') : ''}`);
  check(r.dq?.n === 7 && r.dq.open === 7 && r.dq.pass === 0, `an unanswered data check passes nothing (${r.dq?.open} of ${r.dq?.n} open)`);
  check(r.gwp?.length === 0, `refrigerant labels show the GWP the calculator uses${r.gwp?.length ? ': ' + r.gwp.join(', ') : ''}`);
  check(r.inventory?.lines && r.inventory.ruled && !r.inventory.invites.length, 'the inventory draft is built from the calculation lines and invites nothing else');
  check(r.csaEmpty && r.csa && !r.csa.invented && r.csa.gaps >= 4, 'scenario screen needs real inputs and leaves governance for the company to write');
  check(r.csa?.carbon && !r.csa.crore, 'scenario carbon cost is tonnes x price, in €mn');
  check(r.unlabelled?.length === 0, `made-up dashboards are labelled as examples${r.unlabelled?.length ? ': missing on ' + r.unlabelled.join(', ') : ''}`);
  check(r.dcEmpty && r.dcMath, 'reduction calculator shows nothing until given figures, then does the sum');
  check(r.preticked === 0 && r.boxWidth > 0 && r.boxWidth < 30, `transition milestones start unticked at checkbox size (${r.preticked} ticked, ${Math.round(r.boxWidth)}px)`);
  check(r.outline, 'climate disclosure outline is asked for gaps, not invented governance');
  const src = readFileSync(`${ROOT}/index.html`, 'utf8');
  check(!/rgLogQuery\('(report_draft|climate)', prompt\)/.test(src), 'entries sent for a draft are not written to the analytics log');
  check(!src.includes('Nothing else you have entered is sent'), 'the consent wording says form entries go with a draft');
  check(r.restored?.cards === 16, `tick boxes survive a reload (${r.restored?.cards} of 16)`);
  check(r.restored?.scenarios === 2, `multi-select choices survive a reload (${r.restored?.scenarios} of 2)`);
  check(r.errs.length === 0, `no script errors${r.errs.length ? ': ' + r.errs.join(' | ') : ''}`);
} finally {
  await srv.close();
}
console.log(failed ? `\n✗ ${failed} failed` : '\n✓ report tools pass');
process.exit(failed ? 1 : 0);
