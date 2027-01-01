/* Ask ReGenesis: the page, and the drafting buttons in the other tools.
   scripts/ask.js finds passages and checks answers; this file draws them.

   What happens to a question:
     1. The library is searched here, in the browser. Nothing is sent.
     2. The passages found are shown at once, in the library's own words.
     3. Only if the reader has asked for written answers do the question and
        the passage ids go to /api/ask. The answer streams in and is checked.
     4. If the model cannot answer, step 2 stands. It never shows an error as
        if it were an answer. */
(function () {
  'use strict';
  var A = window.RGAsk, $ = function (id) { return document.getElementById(id); }, esc = A.esc;
  var KEY = { ok: 'rg_ai_ok_v3', now: 'rg_ask_now', past: 'rg_ask_past' };
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function put(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function track(a, b) { if (typeof rgTrack === 'function') rgTrack(a, b); }
  function market() { var m = ''; try { m = localStorage.getItem('rg_market') || ''; } catch (e) {} return /^(au|sg|eu|in)$/.test(m) ? m : ''; }
  function aiOn() { return get(KEY.ok, 0) === 1; }
  function month(d) { var m = /^(\d{4})-(\d{2})$/.exec(d || ''); return m ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'][m[2] - 1] + ' ' + m[1] : ''; }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more || one + 's'); }
  var WHO = 'an open-weight AI model run by Cloudflare, the company that hosts this site. Cloudflare says it does not keep what is sent or train on it';
  var SETS = [['rules', 'Rules and methods'], ['research', 'Our briefings'], ['companies', 'Company methods'], ['factors', 'Emission factors'], ['terms', 'Terms']];

  var ix = null, page = $('page-advisor'), form = $('ask-form'), box = $('ask-q'), map = $('ask-map'), thread = $('ask-thread');
  var turns = [], doc = null, busy = null, serial = 0;

  /* ── sources ───────────────────────────────────────────────────────────── */
  function links(p) {
    return p.sources.map(function (s) { return '<a href="' + esc(s.u) + '" target="_blank" rel="noopener">' + esc(s.n) + '</a>'; }).join('; ');
  }
  function best(p, q) {                    // the line of a passage nearest the question
    var w = {}; A.words(q).forEach(function (t) { w[t] = 1; });
    var top = '', s = -1;
    p.text.split('\n').forEach(function (l) { var n = A.words(l).filter(function (t) { return w[t]; }).length; if (n > s && l.length > 20) { s = n; top = l; } });
    return top.length > 260 ? top.slice(0, 256).replace(/\s\S*$/, '') + ' …' : top;
  }
  function card(p, n, key, q, quoted) {
    return '<li id="' + key + '-' + n + '" tabindex="-1"><b class="ask-no">' + n + '</b><div><button type="button" class="ask-open" data-p="' + esc(p.id) + '">' + esc(p.title) + '</button>'
      + (quoted ? '' : '<p>' + esc(best(p, q)) + '</p>') + '<p class="ask-from">' + (p.c === 'doc' ? 'From your document' : links(p) + '. Checked ' + month(p.date)) + (p.conf && p.conf !== 'high' ? '. <span class="ask-conf">' + esc(p.conf[0].toUpperCase() + p.conf.slice(1)) + ' confidence</span>' : '') + '</p></div></li>';
  }
  function sourceList(list, key, q, used, state) {
    var on = [], off = [];
    list.forEach(function (p, i) { (!used || used[i + 1] ? on : off).push(card(p, i + 1, key, q, state === 'found')); });
    if (!on.length) { on = off; off = []; }
    return '<h3>' + (used ? 'Sources' : state === 'none' ? 'Closest passages' : 'Passages found') + '</h3><ol>' + on.join('') + '</ol>'
      + (off.length ? '<details><summary>' + many(off.length, 'more passage') + ' found, not used</summary><ol>' + off.join('') + '</ol></details>' : '');
  }

  /* ── what the check found, in words ────────────────────────────────────── */
  function verdict(c, draft) {
    var n = c.figures, bad = c.bad.length, out = '';
    if (n) {
      var dots = ''; for (var i = 0; i < Math.min(n, 24); i++) dots += '<i' + (i >= Math.min(n, 24) - bad ? ' class="bad"' : '') + '></i>';
      out = '<span class="ask-dots" aria-hidden="true">' + dots + '</span>' + (bad
        ? '<b>' + many(bad, 'figure') + ' of ' + n + (bad === 1 ? ' is' : ' are') + ' not in the sources: ' + c.bad.map(esc).join(', ') + '.</b> ' + (bad === 1 ? 'It is' : 'They are') + ' underlined. Do not use ' + (bad === 1 ? 'it' : 'them') + ' until you have checked.'
        : (n === 1 ? 'The one figure here was' : n === 2 ? 'Both figures here were' : 'All ' + n + ' figures here were') + ' found in the sources' + (c.given ? ' or in what you typed' : '') + '.');
    } else out = 'No figures to check in this answer.';
    if (c.renamed.length) out += ' <b>Wrong name marked: ' + c.renamed.map(esc).join('; ') + '.</b>';
    if (draft) out = (n ? out : out.replace('No figures to check in this answer.', '')) + (c.unsaid ? ' <b>' + many(c.unsaid, 'sentence') + (c.unsaid === 1 ? ' says' : ' say') + ' something about the organisation that you did not tell us.</b> Confirm or delete what is marked.' : ' Check every sentence about the organisation: only obvious inventions get marked.');
    else if (c.uncited) out += ' ' + many(c.uncited, 'statement') + (c.uncited === 1 ? ' has' : ' have') + ' no source number. Check ' + (c.uncited === 1 ? 'it' : 'them') + ' before relying on ' + (c.uncited === 1 ? 'it' : 'them') + '.';
    return '<p class="ask-check' + (bad || c.renamed.length || (draft && c.unsaid) ? ' bad' : '') + '">' + out + '</p>';
  }

  /* ── one turn of the conversation ──────────────────────────────────────── */
  function list(t) { return t.ids.map(function (id) { return ix.byId[id]; }).filter(Boolean).concat(t.doc || []); }
  function given(t) { return t.q + '\n' + (t.ctx || ''); }
  function quotes(t, src) {
    var ex = A.extract(ix, t.q, src.map(function (p, i) { return { p: p, n: i + 1, score: (t.s || [])[i] }; }), t.why || t.state !== 'found' ? 3 : 2);
    return '<div class="ask-words">' + ex.map(function (x) { return '<blockquote><p>' + esc(x.text) + cite(x.n, src, t) + '</p></blockquote>'; }).join('') + '</div>';
  }
  function cite(n, src, t) { return '<a class="ask-cite" href="#' + t.key + '-' + n + '" aria-label="Source ' + n + ': ' + esc(src[n - 1].title) + '">' + n + '</a>'; }

  function answer(t) {
    var src = list(t), NOTE = '<p class="ask-lab">Word for word from the library</p>';
    if (t.state === 'writing') return t.a ? A.html(A.tidy(t.a), src, t.key) : NOTE + quotes(t, src) + '<p class="ask-wait"><span class="ask-dots run" aria-hidden="true"><i></i><i></i><i></i></span> Writing an answer from ' + many(src.length, 'passage') + '</p>';
    if (t.state === 'done') {
      var c = A.check(t.a, src, given(t), t.task === 'draft');
      return (t.task === 'draft' ? '<p class="ask-lab">Draft for you to edit</p>' : '') + A.html(c.text, src, t.key) + (t.cut ? '<p class="ask-note">This answer was cut short. Ask a narrower question to get the rest.</p>' : '') + verdict(c, t.task === 'draft')
        + '<div class="ask-acts"><button type="button" data-do="copy">Copy with sources</button><button type="button" data-do="up">Useful</button><button type="button" data-do="down">Something is wrong</button></div>';
    }
    if (t.state === 'sample') return '<p class="ask-lab">Sample answer, written by us</p>' + A.html(t.a, [], t.key);
    if (t.state === 'old') return '<p class="ask-lab">From the earlier assistant, not checked against sources</p>' + A.html(t.a, [], t.key);
    if (t.state === 'own') return '<p>That is about your own numbers, and the library does not hold them.</p><p>' + (ledgerText()
      ? 'Turn on <b>Use my inventory</b> below the question box and ask again. Only totals, data quality and your weakest lines are sent, never your organisation’s name.'
      : 'Work out your inventory in the <a href="#ghg">Scope 1, 2 and 3 calculator</a>, save it to your <a href="#ledger">ledger</a>, and you can then ask about it here.') + '</p>';
    if (t.state === 'none') return '<p class="ask-big">' + (t.stranger ? 'Our library has nothing on ' + esc(t.stranger) + '.' : 'Our library does not cover this.') + '</p><p>'
      + (src.length ? 'So there is no answer here. The closest passages we have are listed beside this.' : 'So there is no answer here. It holds climate disclosure rules, accounting methods, emission factors, and what 30 ASX companies did in their first reports.') + '</p><div class="ask-acts"><button type="button" data-do="browse">Browse the library</button></div>';
    // passages only: no consent yet, or the model could not be reached
    return NOTE + quotes(t, src) + (t.why ? '<p class="ask-note">' + esc(t.why) + ' These are the passages that answer it.' + (t.again ? ' <button type="button" data-do="again">Try again</button>' : '') + '</p>'
      : '<div class="ask-offer"><p><b>Want this written as one answer?</b> Your question and these passages would go to ' + WHO + '. Every figure in the answer is checked against the passages.</p><button type="button" class="ask-go" data-do="ai">Write answers for me</button></div>');
  }

  function docTurn(t) {
    var got = t.audit.filter(function (x) { return x.hit; }), gaps = t.audit.filter(function (x) { return !x.hit; });
    return '<div class="ask-doc"><p class="ask-big">' + (gaps.length ? 'Found wording for ' + got.length + ' of the ' + t.audit.length + ' things IFRS S2 asks for.' : 'Found wording for all ' + t.audit.length + ' things IFRS S2 asks for.') + '</p>'
      + '<p>Read ' + many(t.pages, t.unit || 'page') + ' in your browser. Nothing was sent. AASB S2 uses the same paragraph numbers. This looks for words, so a match is a place to start reading. It does not mean the requirement is met, and a report can meet one in words we do not look for.</p>'
      + '<table><thead><tr><th scope="col">What is asked for</th><th scope="col">Where we found it</th></tr></thead><tbody>' + t.audit.map(function (x) {
        return '<tr' + (x.hit ? '' : ' class="gap"') + '><th scope="row"><i aria-hidden="true"></i>' + esc(x.t) + '<small>Paragraph ' + esc(x.p) + '</small></th><td>' + (x.hit ? '<b>' + (t.unit === 'part' ? 'Part ' : 'Page ') + x.hit.page + (x.hit.no ? ', and it seems to say no' : '') + '</b><q>' + esc(x.hit.text) + '</q>' : '<b>Not found</b>') + '</td></tr>';
      }).join('') + '</tbody></table><div class="ask-acts">' + (gaps.length ? '<button type="button" data-do="gaps">What does the standard ask for in these gaps?</button>' : '') + '<button type="button" data-do="copy">Copy this check</button></div><p>' + (doc && doc.key === t.key ? 'You can now ask questions about this report as well as the library.' : 'Reports are not stored. Attach this one again to ask about it.') + '</p></div>';
  }

  function draw(t, part) {
    var el = $(t.key);
    if (!el) { el = document.createElement('article'); el.className = 'ask-turn'; el.id = t.key; thread.appendChild(el); part = ''; }
    el.setAttribute('aria-busy', t.state === 'writing');
    if (t.state === 'doc') { el.innerHTML = '<h2>' + esc(t.q) + '</h2>' + docTurn(t); return el; }
    if (part === 'answer') { el.querySelector('.ask-a').innerHTML = answer(t); return el; }
    var src = list(t), used = t.state === 'done' ? A.check(t.a, src, given(t)).used : null;
    el.innerHTML = '<h2>' + esc(t.q) + '</h2><div class="ask-a">' + answer(t) + '</div>' + (src.length ? '<aside class="ask-src" aria-label="Sources">' + sourceList(src, t.key, t.q, used, t.state) + '</aside>' : '');
    return el;
  }

  /* ── asking ────────────────────────────────────────────────────────────── */
  function ledgerText() { return typeof rgLedgerPayload === 'function' ? rgLedgerPayload() : ''; }
  function useOwn() { return !!ledgerText() && typeof rgLedgerAiOn === 'function' && rgLedgerAiOn(); }
  /* The first answer sits under the lit map; later ones come to the top. */
  function arrive(el) { if (turns.length === 1) window.scrollTo(0, 0); else el.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); }
  /* Keeps the cookie choice clear of the docked question box. */
  function lift() { document.documentElement.style.setProperty('--dock', page.classList.contains('on') && page.classList.contains('active') ? $('ask-dock').offsetHeight + 'px' : '0px'); }
  /* "Hong" → "Hong Kong": the whole name, as it was typed. */
  function names(q, list) {
    var out = []; list.forEach(function (w) { var m = new RegExp(w.replace(/[^\w]/g, '\\$&') + '(?:\\s[A-Z][\\w&.-]*)*').exec(q); m = m ? m[0] : w; if (!out.some(function (x) { return x.indexOf(m) >= 0; })) out.push(m); });
    return out.slice(0, 2).join(' or ');
  }
  function say(s) { $('ask-say').textContent = s; }

  function ask(q, opt) {
    opt = opt || {}; q = String(q || '').trim(); if (!q) return Promise.resolve();
    if (busy) busy.abort();
    box.value = ''; grow(); live();
    return ready().then(function () {
      var before = turns.filter(function (x) { return x.state !== 'doc' && x.state !== 'none'; }).pop();
      var r = A.search(ix, opt.about || q, { previous: before && !opt.about ? before.q : '', market: market(), n: doc ? 5 : 6 });
      var d = doc ? A.search(doc.ix, opt.about || q, { n: 4 }) : null, mine = d && d.coverage >= 0.45 ? d.hits.map(function (h) { return h.p; }) : [];
      var own = r.why === 'own-data', draft = opt.draft == null ? $('ask-draft').checked : opt.draft;
      var t = { key: 't' + (Date.now() % 1e8) + (++serial), q: q, at: Date.now(), task: draft ? 'draft' : 'ask', ids: r.hits.map(function (h) { return h.p.id; }), s: r.hits.map(function (h) { return Math.round(h.score * 10) / 10; }), doc: (opt.doc || []).concat(mine), a: '', about: opt.about };
      if (useOwn() && (own || opt.own || /\b(my|our)\b/i.test(q))) t.ctx = ledgerText();
      if (own && !t.ctx && !mine.length) { t.state = 'own'; t.ids = []; }
      else if (!r.covered && !t.ctx && !t.doc.length && r.why !== 'own-data' && !(draft && r.why !== 'outside' && r.hits.length)) { t.state = 'none'; t.stranger = names(q, r.stranger || []); t.ids = r.why === 'outside' || r.coverage < (t.stranger ? 0.6 : 0.34) ? [] : t.ids.slice(0, 3); }
      else t.state = 'found';
      if (before && r.follow) t.earlier = 'Question: ' + before.q + '\nAnswer: ' + before.a.slice(0, 1200);
      turns.push(t); start(); var el = draw(t); light(t);
      if (typeof rgLogQuery === 'function' && !opt.about) rgLogQuery('advisor', q);
      track('ask', t.state === 'found' ? 'covered' : t.state);
      arrive(el);
      say(t.state === 'found' ? many(list(t).length, 'passage') + ' found.' : 'The library does not cover this.');
      save();
      if (t.state === 'found' && aiOn()) return write(t);
    }, function () { say(''); note('The library did not load. Check your connection and try again.'); });
  }

  function write(t) {
    if (busy) busy.abort();
    var ctl = busy = new AbortController(), wait = 0;
    t.state = 'writing'; t.a = ''; t.why = ''; draw(t, 'answer'); stop(true);
    return A.request({ task: t.task, question: (t.task === 'draft' ? 'Write a disclosure paragraph a company could edit and put in its annual report, then a line "## What the rules ask for" and up to four short points on what this disclosure has to cover, each with its passage number. Put passage numbers only in those points. Subject: ' : '') + (t.about || t.q), ids: list(t).filter(function (p) { return p.c !== 'doc'; }).map(function (p) { return p.id; }),
      doc: (t.doc || []).map(function (p) { return { title: p.title, text: p.text }; }), context: t.ctx, earlier: t.earlier }, function (s) {
      t.a = s; if (!wait) wait = requestAnimationFrame(function () { wait = 0; if (t.state === 'writing') draw(t, 'answer'); });
    }, ctl.signal).then(function (r) {
      t.a = r.text; t.cut = r.cut; t.state = 'done';
      var c = A.check(t.a, list(t), given(t));
      if (c.none) { t.state = 'none'; t.a = ''; t.ids = t.ids.slice(0, 3); track('ask', 'model-declined'); } else track('ask', c.bad.length ? 'figure-flagged' : 'answered');
      say(t.state === 'done' ? 'Answer ready. ' + (c.bad.length ? many(c.bad.length, 'figure') + ' not found in the sources.' : 'Every figure was found in the sources.') : 'The library does not cover this.');
    }, function (e) {
      if (e.code === 'stopped') { t.state = t.a.trim() ? 'done' : 'found'; t.cut = !!t.a.trim(); t.why = t.a.trim() ? '' : 'Stopped.'; t.again = 1; return; }
      t.state = 'found'; t.a = ''; t.why = e.message; t.again = e.code !== 'daily-limit' && e.code !== 'library-changed'; track('ask', 'no-model-' + (e.code || 'error')); say(e.message);
    }).then(function () { if (busy === ctl) { busy = null; stop(false); } if (wait) cancelAnimationFrame(wait); draw(t); light(t); save(); });
  }
  function stop(on) { var b = form.querySelector('.ask-go'); b.textContent = on ? 'Stop' : 'Ask'; b.type = on ? 'button' : 'submit'; b.classList.toggle('on', on); }

  /* ── the map: one dot, one passage ─────────────────────────────────────── */
  var dots = [], tip, NS = 'http://www.w3.org/2000/svg', svg, labels = [];
  function calm() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function buildMap() {
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'The library: ' + ix.N + ' passages drawn as dots, in five groups. ' + SETS.map(function (s) { return s[1] + ' ' + ix.lib.by[s[0]]; }).join(', ') + '.');
    SETS.forEach(function (s) {
      var l = document.createElementNS(NS, 'text'); l.textContent = s[1] + '  ' + ix.lib.by[s[0]]; svg.appendChild(l); labels.push(l);
      ix.lib.passages.forEach(function (p) { if (p.c !== s[0]) return; var c = document.createElementNS(NS, 'circle'); c.setAttribute('r', 1); c.dataset.p = p.id; if (p.conf === 'low') c.classList.add('low'); svg.appendChild(c); dots.push({ el: c, p: p, set: s[0] }); });
    });
    tip = document.createElement('p'); tip.className = 'ask-tip'; tip.hidden = true;
    map.textContent = ''; map.appendChild(svg); map.appendChild(tip);
    svg.addEventListener('pointerover', function (e) { var id = e.target.dataset && e.target.dataset.p; if (!id) { tip.hidden = true; return; } tip.textContent = ix.byId[id].title; tip.hidden = false; var b = map.getBoundingClientRect(), x = e.clientX - b.left; tip.style.left = Math.max(0, Math.min(x - 110, b.width - 250)) + 'px'; tip.style.top = e.clientY - b.top + 18 + 'px'; });
    svg.addEventListener('pointerleave', function () { tip.hidden = true; });
    svg.addEventListener('click', function (e) { var id = e.target.dataset && e.target.dataset.p; if (id) read(id); });
    place();
  }
  function place() {
    if (!svg) return;
    var band = page.classList.contains('on'), W = map.clientWidth; if (!W) return;
    var x = 0, y = 0, H, gap, i = 0;
    if (band) {                            // a strip above the conversation
      var rows = 5, cols = SETS.reduce(function (n, s) { return n + Math.ceil(ix.lib.by[s[0]] / rows); }, 0), pitch = Math.min(12, (W - 4 * 12) / cols); gap = Math.min(40, (W - cols * pitch) / 4); gap = Math.max(10, gap);
      var named = pitch >= 11 && W > 900, top = named ? 24 : 4;
      SETS.forEach(function (s, k) { var n = 0; labels[k].setAttribute('x', x); labels[k].setAttribute('y', 12); labels[k].style.display = named && ix.lib.by[s[0]] > 60 ? '' : 'none'; dots.forEach(function (d) { if (d.set !== s[0]) return; d.x = x + pitch / 2 + Math.floor(n / rows) * pitch; d.y = top + pitch / 2 + (n % rows) * pitch; n++; }); x += Math.ceil(n / rows) * pitch + gap; });
      H = top + rows * pitch + 2; svg.style.setProperty('--r', pitch * 0.27);
    } else {                               // the whole library, group by group
      var p = Math.max(11.5, Math.min(20, W / 27)), per = Math.floor(W / p);
      SETS.forEach(function (s, k) { var n = 0; labels[k].style.display = ''; labels[k].setAttribute('x', 0); labels[k].setAttribute('y', y + 13); y += 24; dots.forEach(function (d) { if (d.set !== s[0]) return; d.x = p / 2 + (n % per) * p; d.y = y + p / 2 + Math.floor(n / per) * p; n++; }); y += Math.ceil(n / per) * p + 14; });
      H = y; svg.style.setProperty('--r', p * 0.25);
    }
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Math.ceil(H)); svg.style.height = Math.ceil(H) + 'px';
    for (i = 0; i < dots.length; i++) { dots[i].el.style.setProperty('--x', dots[i].x.toFixed(1) + 'px'); dots[i].el.style.setProperty('--y', dots[i].y.toFixed(1) + 'px'); }
  }
  function glow(ids) {                     // ids in rank order; none clears it
    var at = {}; ids.forEach(function (id, i) { at[id] = i; });
    map.classList.toggle('lit', ids.length > 0);
    dots.forEach(function (d) { var k = at[d.p.id]; d.el.classList.toggle('hit', k != null); d.el.style.setProperty('--k', k == null ? 1 : Math.max(1.7, 2.7 - k * 0.2)); });
  }
  function light(t) { if (svg) glow(t && t.ids ? t.ids : []); }

  /* Searching costs nothing and sends nothing, so it runs as the reader types. */
  var typing;
  function live() {
    clearTimeout(typing); var out = $('ask-live'), q = box.value.trim();
    if (page.classList.contains('on')) return;
    if (q.length < 3 || !ix) { out.innerHTML = ''; $('ask-try').hidden = false; if (svg) glow([]); return; }
    typing = setTimeout(function () {
      var r = A.search(ix, q, { market: market(), n: 4 }); $('ask-try').hidden = true;
      glow(r.covered ? r.hits.map(function (h) { return h.p.id; }) : []);
      out.innerHTML = r.covered ? '<p>In the library</p><ul>' + r.hits.map(function (h) { return '<li><button type="button" class="ask-open" data-p="' + esc(h.p.id) + '">' + esc(h.p.title) + '</button></li>'; }).join('') + '</ul>' : '<p>Nothing that answers this yet. Keep typing, or ask anyway.</p>';
    }, 140);
  }
  function grow() { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight, 168) + 'px'; }

  /* ── reading one passage, or the whole library ─────────────────────────── */
  function read(id) {
    var p = ix.byId[id] || (doc && doc.ix.byId[id]); if (!p) { turns.some(function (t) { return (t.doc || []).some(function (d) { if (d.id === id) p = d; return d.id === id; }); }); } if (!p) return;
    var d = $('ask-read'), set = SETS.filter(function (s) { return s[0] === p.c; })[0];
    d.querySelector('.ask-body').innerHTML = '<p class="ask-lab">' + (set ? set[1] : 'Your document') + (p.date ? '. Checked ' + month(p.date) : '') + (p.conf && p.conf !== 'high' ? '. ' + p.conf[0].toUpperCase() + p.conf.slice(1) + ' confidence' : '') + '</p><h2>' + esc(p.title) + '</h2>'
      + p.text.split('\n').map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + (p.sources.length ? '<p class="ask-from"><b>Source</b> ' + links(p) + '</p>' : '')
      + '<div class="ask-acts">' + (p.url ? '<a href="' + esc(p.url) + '">' + (p.url[0] === '#' ? 'Open it in the tools' : 'Read it in the briefing') + '</a>' : '') + (p.c === 'doc' ? '' : '<button type="button" data-do="about" data-p="' + esc(p.id) + '">Ask about this</button>') + '</div>';
    show(d);
  }
  function show(d) { if (!d.open) d.showModal(); d.querySelector('.ask-body').scrollTop = 0; }
  function browse() {
    var d = $('ask-read');
    d.querySelector('.ask-body').innerHTML = '<h2>The library</h2><p>' + ix.N + ' passages from ' + ix.lib.sources + ' sources. The assistant can use these and nothing else.</p><label class="ask-filter">Filter by word <input type="search" id="ask-filter"></label><div id="ask-all"></div>';
    var all = $('ask-all'), f = $('ask-filter');
    function fill() {
      var w = A.norm(f.value).trim();
      all.innerHTML = SETS.map(function (s) {
        var l = ix.lib.passages.filter(function (p) { return p.c === s[0] && (!w || A.norm(p.title + ' ' + p.text).indexOf(w) >= 0); });
        return l.length ? '<details' + (w ? ' open' : '') + '><summary>' + s[1] + ' <span>' + l.length + '</span></summary><ul>' + l.map(function (p) { return '<li><button type="button" class="ask-open" data-p="' + esc(p.id) + '">' + esc(p.title) + '</button></li>'; }).join('') + '</ul></details>' : '';
      }).join('') || '<p>Nothing in the library uses that word.</p>';
    }
    f.addEventListener('input', fill); fill(); show(d);
  }

  /* ── the reader's own report ───────────────────────────────────────────── */
  function note(s) { var n = $('ask-note'); n.textContent = s || ''; n.hidden = !s; }
  function attach(file) {
    if (!file) return;
    var ext = file.name.split('.').pop().toLowerCase();
    if (ext !== 'pdf' && ext !== 'txt') { note('This reads PDF and plain text files. Save a Word document as a PDF first.'); return; }
    if (file.size > 80 * 1048576) { note('That file is over 80 MB, which is more than a browser can read comfortably. Try the sustainability report on its own.'); return; }
    note('Opening ' + file.name); start();
    Promise.all([ready(), ext === 'txt' ? file.text().then(function (s) { return /\f/.test(s) ? s.split('\f') : s.match(/[\s\S]{1,3000}(?:\s|$)/g) || []; }) : pages(file)]).then(function (r) {
      var shelf = A.shelve(file.name.replace(/\.\w+$/, ''), r[1]);
      if (!shelf) { note('There is no text in that file. It may be a scan. Try a version you can select text in.'); return; }
      doc = { name: file.name, ix: shelf, pages: r[1].length, unit: ext === 'pdf' ? 'page' : 'part' }; note(''); chip();
      var t = { key: 't' + (Date.now() % 1e8) + (++serial), q: file.name, at: Date.now(), state: 'doc', ids: [], pages: r[1].length, unit: ext === 'pdf' ? 'page' : 'part', audit: A.audit(shelf) };
      doc.key = t.key; turns.push(t); arrive(draw(t)); light(); save(); track('ask', 'document');
      say('Checked ' + file.name + '.');
    }).catch(function () { note('That file could not be opened. If it has a password, remove it and try again.'); });
  }
  function pages(file) {
    return loadPdfJs().then(function () { return file.arrayBuffer(); }).then(function (b) { return pdfjsLib.getDocument({ data: new Uint8Array(b), isEvalSupported: false }).promise; }).then(function (pdf) {
      var out = [], n = Math.min(pdf.numPages, 500);
      return (function next(i) {
        if (i > n) { pdf.destroy(); return out; }
        if (i % 10 === 1) note('Reading page ' + i + ' of ' + n + '. Nothing is being sent.');
        return pdf.getPage(i).then(function (p) { return p.getTextContent().then(function (c) { out.push(c.items.map(function (x) { return x.str + (x.hasEOL ? '\n' : ''); }).join(' ')); p.cleanup(); return next(i + 1); }); });
      })(1);
    });
  }
  function chip() { var c = $('ask-chip'); c.hidden = !doc; c.innerHTML = doc ? esc(doc.name) + ', ' + many(doc.pages, doc.unit) + ' <button type="button" data-do="undoc" aria-label="Remove ' + esc(doc.name) + '">Remove</button>' : ''; }

  function gaps(t) {
    var miss = t.audit.filter(function (x) { return !x.hit; }).map(function (x) { return x.t.toLowerCase() + ' (paragraph ' + x.p + ')'; });
    ask('What does IFRS S2 ask for in the ' + many(miss.length, 'gap') + ' found in ' + t.q + '?', { draft: false,
      about: 'What does IFRS S2 require a company to disclose about: ' + miss.join('; ') + '? These were not found in the reader\'s report.',
      doc: [{ id: 'doc-check', c: 'doc', title: 'Wording check of ' + t.q, page: 0, date: '', sources: [], tags: [], text: 'Not found in the report: ' + miss.join('; ') + '.\nFound: ' + t.audit.filter(function (x) { return x.hit; }).map(function (x) { return x.t + ' (paragraph ' + x.p + ') on page ' + x.hit.page; }).join('; ') + '.' }] });
  }

  /* ── keeping conversations, on this device ─────────────────────────────── */
  function save() { put(KEY.now, turns.length ? turns.slice(-30).map(function (t) { var c = Object.assign({}, t); if (c.state === 'writing') c.state = 'found'; return c; }) : null); }
  function title(ts) { return (ts[0] || {}).q || 'Conversation'; }
  function file() { if (!turns.length) return; var p = get(KEY.past, []); p.unshift({ at: turns[0].at || Date.now(), turns: turns.slice(-30) }); while (p.length > 20) p.pop(); put(KEY.past, p); }
  function fresh() {
    if (busy) busy.abort(); file(); turns = []; doc = null; chip(); note(''); save(); thread.textContent = ''; page.classList.remove('on');
    $('ask-home').appendChild(form); lift(); place(); live(); light(); if (page.classList.contains('active')) { window.scrollTo(0, 0); box.focus(); }
  }
  function start() {
    if (page.classList.contains('on')) return;
    page.classList.add('on'); $('ask-dock').appendChild(form); $('ask-live').innerHTML = ''; place(); lift(); box.focus({ preventScroll: true });
  }
  function open(ts) { if (busy) busy.abort(); turns = ts.map(function (t) { return Object.assign({}, t, { key: 't' + (++serial) + 'h' }); }); thread.textContent = ''; start(); turns.forEach(function (t) { draw(t); }); light(turns[turns.length - 1]); save(); }
  function past() {
    var d = $('ask-read'), p = get(KEY.past, []);
    d.querySelector('.ask-body').innerHTML = '<h2>Past conversations</h2><p>Kept in this browser only.</p>' + (p.length ? '<ul class="ask-past">' + p.map(function (x, i) { return '<li><button type="button" class="ask-open" data-do="open" data-i="' + i + '">' + esc(title(x.turns)) + '</button><span>' + new Date(x.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + many(x.turns.length, 'question') + '</span></li>'; }).join('') + '</ul><div class="ask-acts"><button type="button" data-do="wipe">Delete all of them</button></div>' : '<p>None yet. Press <b>New</b> to put the current one away and start another.</p>');
    show(d);
  }
  /* Conversations from the earlier assistant come across once, as they were. */
  function inherit() {
    var old = []; try { old = [{ hist: JSON.parse(localStorage.getItem('rg_sage_hist') || '[]') }].concat(JSON.parse(localStorage.getItem('rg_sage_sessions') || '[]')); } catch (e) {}
    if (localStorage.getItem('rg_sage_hist') == null && localStorage.getItem('rg_sage_sessions') == null) return;
    var p = get(KEY.past, []);
    old.forEach(function (s) {
      var ts = []; (s.hist || []).forEach(function (m, i, h) { var a = h[i + 1]; if (m.role === 'user' && a && a.role === 'assistant' && !/^\[UPLOADED/.test(m.content) && !/couldn.t process that|could not generate a response/i.test(a.content)) ts.push({ q: String(m.content), a: String(a.content), ids: [], state: 'old' }); });
      if (ts.length) p.push({ at: Date.now(), turns: ts });
    });
    put(KEY.past, p.slice(0, 20)); localStorage.removeItem('rg_sage_hist'); localStorage.removeItem('rg_sage_sessions');
  }

  /* ── copying and printing ──────────────────────────────────────────────── */
  function plain(t) {
    if (t.state === 'doc') return 'Wording check of ' + t.q + ' against IFRS S2\n\n' + t.audit.map(function (x) { return x.t + ' (paragraph ' + x.p + '): ' + (x.hit ? 'page ' + x.hit.page + ', "' + x.hit.text + '"' : 'not found'); }).join('\n');
    var src = list(t), c = A.check(t.a, src, given(t), t.task === 'draft');
    return t.q + '\n\n' + c.text.replace(/\u0001([^\u0002]*)\u0002/g, '$1 (not in the sources)').replace(/\u0003/g, '').replace(/\u0004/g, ' [confirm]').replace(/\*\*/g, '') + '\n\nSources\n' + src.map(function (p, i) { return c.used[i + 1] ? '[' + (i + 1) + '] ' + p.title + (p.sources[0] ? '. ' + p.sources.map(function (s) { return s.n + ' ' + s.u; }).join('; ') : '') : ''; }).filter(Boolean).join('\n') + '\n\nWritten by an AI model from the ReGenesis Impact library. Check it before you rely on it.';
  }
  window.doExport = function () {
    if (!turns.length) { note('Ask a question first. Then you can save the conversation.'); return; }
    var P = window.RGPaper, date = new Date().toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' });
    var out = turns.map(function (t) {
      var el = $(t.key).cloneNode(true); el.querySelectorAll('.ask-acts,.ask-offer,.ask-dots,.ask-no,.ask-note button').forEach(function (x) { x.remove(); });
      el.querySelectorAll('button').forEach(function (x) { var b = document.createElement('b'); b.textContent = x.textContent; x.replaceWith(b); });
      el.querySelectorAll('.ask-bad').forEach(function (x) { var u = document.createElement('u'); u.textContent = x.textContent; x.replaceWith(u, ' (not in the sources)'); });
      el.querySelectorAll('.ask-claim').forEach(function (x) { x.append(' [confirm]'); });
      el.querySelectorAll('.ask-cite').forEach(function (x) { x.replaceWith(' [' + x.textContent + ']'); });
      el.querySelectorAll('[id]').forEach(function (x) { x.removeAttribute('id'); }); el.querySelectorAll('details').forEach(function (x) { x.remove(); });
      var h = el.querySelector('h2'), q = h.textContent; h.remove();
      return '<div class="turn q"><div class="say">' + esc(q) + '</div></div><div class="turn a"><div class="say">' + el.innerHTML + '</div></div>';
    }).join('');
    P.open(P.head('Ask ReGenesis conversation', 'Ask ReGenesis, ' + date) + P.mast({ status: '', title: 'Ask ReGenesis', sub: many(turns.length, 'question') + ', ' + date, pic: 'advisor' })
      + '<main class="sheet"><p class="foot" style="border:0;margin:0 0 4mm;padding:0">Answers are written by an AI model from the passages listed, and each figure is checked against them by software. They can still be wrong. Have a qualified person verify anything you report.</p>' + out + '</main></body></html>');
  };

  /* ── drafting, for the buttons in the other tools ──────────────────────── */
  /* Writes a draft into el from a prompt the tool built. The first use says
     who receives it and shows the text. opt: about (what to search for),
     done(el) once written, always() when finished either way. */
  window.rgDraft = function (el, prompt, opt) {
    opt = opt || {}; var key = 'd' + (++serial), always = opt.always || function () {};
    if (!aiOn()) {
      el.innerHTML = '<div class="ask-offer"><p><b>Before the first draft.</b> The text below goes to ' + WHO + '. A draft can be wrong, so check it.</p><details><summary>See exactly what is sent</summary><pre></pre></details><button type="button" class="ask-go">Write the draft</button></div>';
      el.querySelector('pre').textContent = prompt; el.querySelector('.ask-go').onclick = function () { put(KEY.ok, 1); settle(); window.rgDraft(el, prompt, opt); }; always(); return;
    }
    el.innerHTML = '<p class="ask-wait"><span class="ask-dots run" aria-hidden="true"><i></i><i></i><i></i></span> Finding the rules that apply</p>';
    var src = [];
    return ready().then(function () {
      src = A.search(ix, opt.about || prompt.slice(0, 900), { market: market(), n: 6 }).hits.map(function (h) { return h.p; });
      return A.request({ task: 'draft', question: prompt, ids: src.map(function (p) { return p.id; }) }, function (s) { el.innerHTML = '<div class="ask-a">' + A.html(A.tidy(s), src, key) + '</div>'; });
    }).then(function (r) {
      var c = A.check(r.text, src, prompt, true), used = src.map(function (p, i) { return c.used[i + 1] ? '<li id="' + key + '-' + (i + 1) + '">[' + (i + 1) + '] ' + esc(p.title) + '. ' + links(p) + '</li>' : ''; }).join('');
      el.innerHTML = '<div class="rg-ai-draft">AI-written draft. Review it before you use it.</div><div class="ask-a">' + A.html(c.text, src, key) + (r.cut ? '<p class="ask-note">The draft was cut short.</p>' : '') + verdict(c, true) + (used ? '<ul class="ask-refs">' + used + '</ul>' : '') + '</div>';
      track('ask', 'draft'); if (opt.done) opt.done(el);
    }).catch(function (e) {
      el.innerHTML = '<p class="ask-note">' + esc(e.message) + ' Nothing was drafted. <button type="button">Try again</button></p>'; el.querySelector('button').onclick = function () { window.rgDraft(el, prompt, opt); };
    }).then(always);
  };

  /* ── wiring ────────────────────────────────────────────────────────────── */
  function ready() { return ix ? Promise.resolve(ix) : A.load().then(function (x) { ix = x; $('ask-n').textContent = x.N; $('ask-s').textContent = x.lib.sources; buildMap(); return x; }); }
  function settle() { var on = aiOn(); $('ask-ai').hidden = !on; $('ask-own-l').hidden = !ledgerText(); $('ask-own').checked = useOwn(); }
  function goto(key, n) { var li = $(key + '-' + n); if (!li) return; var d = li.closest('details'); if (d) d.open = true; li.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); li.focus({ preventScroll: true }); li.classList.remove('ping'); void li.offsetWidth; li.classList.add('ping'); }

  form.addEventListener('submit', function (e) { e.preventDefault(); ask(box.value); });
  form.querySelector('.ask-go').addEventListener('click', function (e) { if (busy) { e.preventDefault(); busy.abort(); } });
  box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(box.value); } });
  box.addEventListener('input', function () { grow(); live(); });
  $('file-in').addEventListener('change', function (e) { attach(e.target.files[0]); e.target.value = ''; });
  $('ask-own').addEventListener('change', function (e) { if (typeof rgLedgerAiToggle === 'function') rgLedgerAiToggle(e.target.checked); });
  page.addEventListener('click', function (e) {
    var c = e.target.closest('.ask-cite'); if (c) { e.preventDefault(); var m = /^#(.+)-(\d+)$/.exec(c.getAttribute('href')); goto(m[1], m[2]); return; }
    var b = e.target.closest('button'); if (!b) { if (e.target.tagName === 'DIALOG') e.target.close(); return; }
    var t = turns.filter(function (x) { return b.closest('#' + x.key); })[0], act = b.dataset.do;
    if (!act) { if (b.dataset.p) read(b.dataset.p); else if (b.dataset.q) ask(b.dataset.q); return; }
    if (act === 'ai') { put(KEY.ok, 1); settle(); write(t); }
    else if (act === 'again') write(t);
    else if (act === 'copy') Promise.resolve(navigator.clipboard && navigator.clipboard.writeText(plain(t))).then(function () { b.textContent = navigator.clipboard ? 'Copied' : 'Copying is blocked here'; }, function () { b.textContent = 'Copying is blocked here'; });
    else if (act === 'up' || act === 'down') { track('ai_feedback', act); b.parentNode.querySelectorAll('[data-do=up],[data-do=down]').forEach(function (x) { x.remove(); }); b.blur(); var s = document.createElement('span'); s.textContent = 'Thank you.'; $(t.key).querySelector('.ask-acts').appendChild(s); }
    else if (act === 'gaps') gaps(t);
    else if (act === 'new') fresh(); else if (act === 'past') past(); else if (act === 'print') window.doExport(); else if (act === 'browse') ready().then(browse);
    else if (act === 'noai') { put(KEY.ok, null); settle(); note('Answers now come as passages only. Nothing you ask is sent.'); }
    else if (act === 'undoc') { doc = null; chip(); }
    else if (act === 'close') b.closest('dialog').close();
    else if (act === 'about') { var p = ix.byId[b.dataset.p]; $('ask-read').close(); box.value = p.title + ': '; grow(); live(); box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
    else if (act === 'open') { var l = get(KEY.past, []), x = l.splice(b.dataset.i, 1)[0]; put(KEY.past, l); file(); $('ask-read').close(); open(x.turns); }
    else if (act === 'wipe') { put(KEY.past, null); past(); }
  });
  var w0 = 0; window.addEventListener('resize', function () { if (map.clientWidth !== w0) { w0 = map.clientWidth; place(); lift(); } });

  var opened = false;
  function enter() {
    settle();
    ready().then(function () { if (!opened) { opened = true; inherit(); var t = get(KEY.now, []); if (t.length && !turns.length) open(t); } place(); lift(); }, function () { note('The library did not load. Check your connection and reload the page.'); });
  }
  window.addEventListener('rg:page', function (e) { lift(); if (e.detail === 'advisor') enter(); });
  if (page.classList.contains('active')) enter();

  window.newChat = fresh; window.askQ = ask;
  window.RGAskPage = { ask: ask, fresh: fresh, sample: function (p) { file(); ready().then(function () { open(p.conversation.map(function (c) { return { q: c.q, a: c.a, ids: [], state: 'sample', at: Date.now() }; })); window.scrollTo(0, 0); }); }, attach: attach };
})();
