/* Ask ReGenesis in a real browser, with a stand-in for the model.
   Run:  node test/ask-page.mjs

   What has to hold: nothing is sent until the reader says yes; a figure the
   sources do not contain is marked; a question the library cannot answer gets
   no answer; when the model is unavailable the passages stand and no error is
   dressed up as an answer; a reader's report is read without being sent. */
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { serve } from './lib/serve.mjs';

const CHROME = [process.env.CHROME, process.env.PUPPETEER_EXECUTABLE_PATH,
  '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/opt/pw-browsers/chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'].filter(Boolean).find(existsSync);
if (!CHROME) { console.error('✗ no Chromium found — set CHROME'); process.exit(1); }
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');

const probe = `
const out = { errs: [] };
const done = () => document.body.setAttribute('data-r', btoa(unescape(encodeURIComponent(JSON.stringify(out)))));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const frame = document.querySelector('iframe');
(async () => {
  try {
    localStorage.clear();
    localStorage.setItem('rg_sage_hist', JSON.stringify([{ role: 'user', content: 'An old question' }, { role: 'assistant', content: 'An old answer' }, { role: 'user', content: 'A broken one' }, { role: 'assistant', content: "I couldn't process that. Please try again." }]));
    const sent = []; let reply = null, w, d;
    const boot = async q => {
      await new Promise(res => { frame.onload = res; frame.src = '/index.html' + q + '#advisor'; });
      w = frame.contentWindow; d = w.document; w.addEventListener('error', e => out.errs.push(e.message));
      const real = w.fetch.bind(w);
      w.fetch = (u, o) => { if (!String(u).includes('/api/ask')) return real(u, o); sent.push(JSON.parse(o.body)); return Promise.resolve(reply()); };
      await till(() => d.querySelectorAll('#ask-map circle').length);
    };
    const till = async f => { for (let i = 0; i < 100; i++) { const v = f(); if (v) return v; await sleep(50); } throw new Error('waited too long for ' + f); };
    const say = text => () => new w.Response('data: ' + JSON.stringify({ choices: [{ delta: { content: text } }] }) + '\\n\\ndata: [DONE]\\n\\n', { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    const last = () => d.querySelector('.ask-turn:last-child');
    const ask = async q => { const n = d.querySelectorAll('.ask-turn').length; d.getElementById('ask-q').value = q; d.getElementById('ask-form').requestSubmit(); await till(() => d.querySelectorAll('.ask-turn').length > n); await sleep(60); await till(() => last().getAttribute('aria-busy') !== 'true'); return last(); };

    await boot('');
    out.dots = d.querySelectorAll('#ask-map circle').length; out.count = d.getElementById('ask-n').textContent;
    d.getElementById('ask-q').value = 'equity share'; d.getElementById('ask-q').dispatchEvent(new w.Event('input')); await sleep(300);
    out.live = { hits: d.querySelectorAll('#ask-map .hit').length, links: d.querySelectorAll('#ask-live button').length };

    // Before consent: passages only.
    let t = await ask('When does Group 3 have to report in Australia?');
    out.before = { sent: sent.length, quote: /1 July 2027/.test(t.querySelector('.ask-words').textContent), offer: /Cloudflare/.test(t.querySelector('.ask-offer').textContent), cards: t.querySelectorAll('.ask-src li').length, lit: d.querySelectorAll('#ask-map .hit').length };

    // After it: an answer, checked. 1 July 2027 is in the sources, 1,450 is not.
    reply = say('Group 3 reports for years starting on or after 1 July 2027 [1]. About 1,450 companies are affected [1].');
    t.querySelector('[data-do=ai]').click(); await till(() => d.querySelector('.ask-check')); t = last();
    out.answer = { sent: sent.length, keys: Object.keys(sent[0]).filter(k => sent[0][k] && sent[0][k].length).sort().join(), bad: [...t.querySelectorAll('.ask-bad')].map(x => x.textContent).join(), line: t.querySelector('.ask-check').textContent, cites: t.querySelectorAll('.ask-a .ask-cite').length, remembered: w.localStorage.getItem('rg_ai_ok_v3') };
    t.querySelector('.ask-a .ask-cite').click(); out.jump = d.activeElement.tagName === 'LI' && d.activeElement.id.endsWith('-1');

    // Markup in an answer stays text.
    reply = say('<img src=x onerror="window.__hit=1"> and [a link](javascript:alert(1)) [1].');
    t = await ask('What is EVIC?'); out.safe = !t.querySelector('img') && !t.querySelector('a[href^=javascript]') && !w.__hit;

    // Nothing in the library: no answer, and nothing sent.
    let n = sent.length; t = await ask('What does BHP report?');
    out.none = { sent: sent.length - n, text: t.querySelector('.ask-a').textContent };
    reply = say('NOT COVERED'); t = await ask('Which banks publish financed emissions for shipping?'); out.declined = /does not cover this|nothing on/.test(t.querySelector('.ask-a').textContent);

    // The model is out: the passages stand.
    for (const [status, error] of [[429, 'daily-limit'], [503, 'unavailable'], [500, '']]) {
      reply = () => new w.Response(error ? JSON.stringify({ error }) : '<h1>Error</h1>', { status });
      t = await ask('How do PCAF data quality scores work?');
      (out.down = out.down || []).push(t.querySelectorAll('.ask-words blockquote').length > 0 && !!t.querySelector('.ask-note') && !t.querySelector('.ask-check'));
    }

    // A report of the reader's own.
    n = sent.length;
    const pages = ['The Board oversees climate-related risks and opportunities through its Risk Committee. '.repeat(3), 'Our Scope 1 and Scope 2 greenhouse gas emissions were 12,345 tCO2e in 2026. '.repeat(3)];
    // In memory: the headless clock skips ahead without waiting for a file read.
    w.RGAskPage.attach({ name: 'Our report.txt', size: 900, text: () => Promise.resolve(pages.join('\\f')) });
    await till(() => d.querySelector('.ask-doc'));
    out.doc = { sent: sent.length - n, rows: d.querySelectorAll('.ask-doc tbody tr').length, gaps: d.querySelectorAll('.ask-doc .gap').length, board: d.querySelector('.ask-doc tbody td').textContent };
    reply = say('Your report gives 12,345 tCO2e [7].'); t = await ask('What were our Scope 1 and Scope 2 emissions?');
    out.docq = { passages: (sent[sent.length - 1].doc || []).length, flagged: t.querySelectorAll('.ask-bad').length };

    // Keeping and clearing.
    const q = d.querySelectorAll('.ask-turn').length; await boot('?again'); await till(() => d.querySelector('.ask-turn')); out.kept = d.querySelectorAll('.ask-turn').length === q;
    d.querySelector('[data-do=new]').click(); await sleep(50); out.home = d.querySelectorAll('.ask-turn').length === 0 && d.querySelector('.ask-lead').getBoundingClientRect().height > 0;
    d.querySelector('[data-do=past]').click(); const past = [...d.querySelectorAll('.ask-past .ask-open')].map(x => x.textContent); out.past = past; d.getElementById('ask-read').close();

    // The drafting buttons elsewhere share the same path.
    w.localStorage.removeItem('rg_ai_ok_v3'); n = sent.length;
    const box = d.createElement('div'); d.body.appendChild(box); w.rgDraft(box, 'Write a governance section about 40 sites.'); await sleep(50);
    out.draftAsk = { sent: sent.length - n, shows: box.querySelector('pre').textContent === 'Write a governance section about 40 sites.' };
    reply = say('We operate 40 sites. [to be completed: who oversees climate risk]'); box.querySelector('.ask-go').click(); await till(() => box.querySelector('.rg-ai-draft'));
    out.draft = { sent: sent.length - n, task: sent[sent.length - 1].task, todo: box.querySelectorAll('.ask-todo').length, bad: box.querySelectorAll('.ask-bad').length };
    out.scrolls = w.getComputedStyle(d.getElementById('page-advisor')).overflowY === 'visible';
    out.wide = d.documentElement.scrollWidth - w.innerWidth;
  } catch (e) { out.errs.push(String(e && e.stack || e)); }
  done();
})();`;

const srv = await serve(ROOT, { routes: {
  '/__probe.html': ['text/html', `<!doctype html><meta charset="utf-8"><body><iframe width="390" height="844"></iframe><script>${probe}</script></body>`],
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
  check(r.errs.length === 0, `no script errors${r.errs.length ? ': ' + r.errs.join(' | ') : ''}`);
  check(r.dots > 250 && String(r.dots) === r.count, `the map has one dot for each of the ${r.count} passages (${r.dots})`);
  check(r.live?.hits > 0 && r.live.links > 0, 'typing lights the passages that match');
  check(r.before?.sent === 0 && r.before.quote && r.before.offer && r.before.cards > 0, 'before consent the passages are shown, who would receive the question is named, and nothing is sent');
  check(r.before?.lit === r.before?.cards, `the map lights the passages used (${r.before?.lit} of ${r.before?.cards})`);
  check(r.answer?.sent === 1 && r.answer.keys === 'ids,question,task', `a question sends the question and passage ids only (${r.answer?.keys})`);
  check(r.answer?.bad === '1,450' && /not in the sources/.test(r.answer.line), `a figure the sources do not contain is marked (${r.answer?.bad})`);
  check(r.answer?.cites === 2 && r.jump, 'a source number takes you to its source');
  check(r.answer?.remembered === '1', 'the choice is remembered');
  check(r.safe, 'markup in an answer is shown as text');
  check(r.none?.sent === 0 && /nothing on BHP/.test(r.none.text), 'a question the library cannot answer is declined without asking the model');
  check(r.declined, 'when the model finds no answer in the passages, neither do we');
  check(r.down?.length === 3 && r.down.every(Boolean), 'when the model is unavailable the passages stand, with the reason');
  check(r.doc?.sent === 0 && r.doc.rows === 14 && r.doc.gaps > 0 && /Board oversees/.test(r.doc.board), `a report is checked on the device (${r.doc?.rows} rows, ${r.doc?.gaps} gaps, nothing sent)`);
  check(r.docq?.passages > 0 && r.docq.flagged === 0, 'questions then search the report as well, and its figures count as found');
  check(r.kept, 'the conversation survives a reload');
  check(r.home, 'New clears the page');
  check(r.past?.length === 2 && r.past.includes('An old question'), `past conversations keep the old assistant's, without its errors (${r.past?.join(' | ')})`);
  check(r.draftAsk?.sent === 0 && r.draftAsk.shows, 'the first draft shows the exact text before sending it');
  check(r.draft?.sent === 1 && r.draft.task === 'draft' && r.draft.todo === 1 && r.draft.bad === 0, 'a draft marks what is left to fill in, and does not flag the reader’s own figures');
  check(r.scrolls, 'the page scrolls with the window');
  check(r.wide <= 0, `nothing is wider than a phone screen (${r.wide}px)`);
} finally {
  await srv.close();
}
console.log(failed ? `\n✗ ${failed} failed` : '\n✓ Ask ReGenesis page passes');
process.exit(failed ? 1 : 0);
