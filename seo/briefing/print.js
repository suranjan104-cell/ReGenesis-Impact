/* Runs in the page before it is printed: lays the briefing out on A4 sheets.

   Blocks go on a sheet until one does not fit. A heading never ends a sheet,
   a figure never splits, and a long table or list splits between rows with
   its head repeated. Then the contents and every "see" reference are given
   the page numbers that came out. Reports what it could not place in
   document.title so the build can fail on it. */
(async function () {
  await document.fonts.ready;
  const main = document.querySelector('main'), bf = document.querySelector('article.bf'), P = window.BRIEFING;
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  document.querySelectorAll('details').forEach(d => { d.open = true; });
  const out = el('div'); main.append(out);
  const warn = [], sheets = []; let b;
  const sheet = () => { const s = el('section', 'pg'); b = el('div', 'pgb bf' + (step ? ' t t' + step : '')); s.append(b, el('div', 'pgf')); out.append(s); sheets.push(s); };
  const bottom = () => b.getBoundingClientRect().bottom;
  const used = () => { let m = 0; for (const c of b.children) m = Math.max(m, c.getBoundingClientRect().bottom); return m; };
  const fits = () => used() <= bottom() + .5;
  const sticks = e => e && (e.matches('h2,h3,h4,.gap,.part') || (e.matches('p') && /:\s*$/.test(e.textContent)));
  const partsOf = e => e.matches('.tbl') ? e.querySelector('tbody') : e.matches('ul,ol,dl') && !e.matches('.chain') ? e : e.matches('.takeaways') ? null : null;
  function split(e) {
    const from = partsOf(e); if (!from) return null;
    const items = [...from.children], min = e.matches('.tbl') ? 3 : 2; if (items.length < min * 2) return null;
    const rest = e.cloneNode(true), to = partsOf(rest); [...to.children].forEach(c => c.remove());
    let k = items.length;
    while (k > 0 && !fits()) { k--; to.prepend(items[k]); }
    if (k < min || items.length - k < (e.matches('.tbl') ? 2 : 1)) { items.forEach(i => from.append(i)); return null; }
    if (e.matches('.steps')) rest.style.counterReset = 's ' + k; else if (e.matches('ol')) rest.start = (e.start || 1) + k;
    rest.removeAttribute('id'); rest.style.marginTop = 0; return rest;
  }
  function lay(nodes) {
    const queue = [...nodes]; let guard = 0;
    if (!queue[0].matches('.flow') || !b) sheet();
    while (queue.length && guard++ < 4000) {
      const e = queue.shift();
      if (e.matches('.gap') && !b.children.length) continue;
      if (b.children.length && e.matches('h2') && bottom() - used() < 265) sheet();
      const before = b.children.length ? used() : 0; b.append(e);
      if (fits()) continue;
      // a table that would start near the foot of a sheet moves whole if it can
      const box = b.getBoundingClientRect(), late = e.matches('.tbl') && before && e.offsetHeight < box.height * .8 && (e.matches('.co-t') || before - box.top > box.height * .74);
      const rest = late ? null : split(e);
      if (rest) { queue.unshift(rest); sheet(); continue; }
      e.remove(); const carry = [e];
      while (sticks(b.lastElementChild)) { carry.unshift(b.lastElementChild); b.lastElementChild.remove(); }
      if (!b.children.length) { b.append(...carry); warn.push('too tall: ' + (e.id || e.className || e.tagName)); if (queue.length) sheet(); continue; }
      queue.unshift(...carry); sheet();
    }
  }
  // Chapters start on a new sheet. One that spills a little onto an extra
  // sheet is laid out again closer together, up to three steps.
  const chapters = []; for (const e of [...bf.children]) { if (!chapters.length || e.matches('.part,.case,[data-page]') || (e.matches('h2') && /^Appendix/.test(e.textContent))) { const prev = chapters[chapters.length - 1]; if (prev && e.matches('.case') && prev.length < 2) prev.push(e); else chapters.push([e]); } else chapters[chapters.length - 1].push(e); }
  const fill = s => { const g = s.querySelector('.pgb'), r = g.getBoundingClientRect(); let m = r.top; for (const c of g.children) m = Math.max(m, c.getBoundingClientRect().bottom); return (m - r.top) / r.height; };
  bf.querySelectorAll('a.x').forEach(a => a.append(el('span', 'pp', ', page 00')));   // hold the space
  let step = 0;
  for (const nodes of chapters) {
    const from = sheets.length, w0 = warn.length, attempt = k => { step = k; sheets.splice(from).forEach(s => s.remove()); warn.length = w0; lay(nodes.map(n => n.cloneNode(true))); return sheets.length - from; };
    const n = attempt(0); if (n > 1 && fill(sheets[sheets.length - 1]) < .34) { let done = false; for (const k of [1, 2, 3]) if (attempt(k) < n) { done = true; break; } if (!done) attempt(0); }
  }
  for (const s of sheets) { const g = s.querySelector('.pgb'); while (g.lastElementChild && g.lastElementChild.matches('.gap')) g.lastElementChild.remove(); }
  bf.remove();

  const extra = P.contents ? 2 : 1, num = {};      // the cover, then the contents
  sheets.forEach((s, i) => { s.querySelector('.pgf').innerHTML = `<span>${P.title}</span><b>${i + 1 + extra}</b>`; s.querySelectorAll('[id]').forEach(x => { num[x.id] = i + 1 + extra; }); });
  document.querySelectorAll('a.x').forEach(a => { const n = num[a.getAttribute('href').slice(1)]; if (n) a.querySelector('.pp').textContent = ', page ' + n; else warn.push('dead reference ' + a.href); });

  const brand = document.querySelector('.top .brand').cloneNode(true);
  const cov = el('section', 'pg cov' + (P.title.length > 40 ? ' long' : ''), `<div class="in2"><div class="cov-t"><span></span><span>Research briefing</span></div><h1>${P.h1}</h1><p class="cd1">${P.dek}</p><div class="art2"></div>${P.key ? `<p class="ck">${P.key}</p>` : ''}<div class="cf"><span>${P.date}</span><span>${P.meta}</span><span>regenesisimpact.in</span></div></div>`);
  cov.querySelector('.cov-t span').replaceWith(brand); cov.querySelector('.art2').append(document.querySelector('.mast-art > svg').cloneNode(true));
  if (P.contents) {
    const heads = [...out.querySelectorAll('h2[id],h3[id]')], g = [];
    for (const h of heads) { const t = h.innerHTML; if (h.tagName === 'H2') g.push([h, t, []]); else if (g.length) g[g.length - 1][2].push([h, t]); }
    const con = el('section', 'pg con' + (g.length > 11 ? ' lots' : ''), `<div class="in2"><h2>Contents</h2><ol>${g.map(([h, t, k]) => `<li><b>${num[h.id]}</b><a href="#${h.id}">${t}</a><ul>${k.map(([x, y]) => `<li><a href="#${x.id}">${y}</a><b>${num[x.id]}</b></li>`).join('')}</ul></li>`).join('')}</ol></div>`);
    out.prepend(con); if (con.querySelector('ol').getBoundingClientRect().bottom > con.getBoundingClientRect().bottom - 50) warn.push('contents overflow');
  }
  out.prepend(cov);
  if (cov.querySelector('.cf').getBoundingClientRect().bottom > cov.getBoundingClientRect().bottom - 30) warn.push('cover overflow');
  const SITE = 'https://regenesisimpact.in';
  const bak = el('section', 'pg bak', `<div class="in2"><div></div><div><h2>Every number opens.</h2><p>Read this briefing online, with every source linked:<br><b><a href="${SITE}/research/${P.slug}.html">regenesisimpact.in/research/${P.slug}.html</a></b></p><p>Build your own inventory and evidence pack, free and in your browser: <b><a href="${SITE}/">regenesisimpact.in</a></b></p></div><p class="sm">Educational analysis, not investment, legal or assurance advice. Figures are as published by each source on the date given. Corrections: <a href="mailto:info@regenesisimpact.in">info@regenesisimpact.in</a></p></div>`);
  bak.querySelector('.in2 > div').append(brand.cloneNode(true)); out.append(bak);
  document.title = `${P.title} | ReGenesis Impact`;
  // A relative link would keep the address of the machine that printed it.
  document.querySelectorAll('a[href]').forEach(a => {
    if (a.getAttribute('href').startsWith('#')) return;
    if (a.origin === location.origin) a.href = SITE + a.pathname + a.search + a.hash;
    if (!/^(https:|mailto:)/.test(a.href)) warn.push('not a public link: ' + a.href);
  });
  document.documentElement.dataset.report = JSON.stringify({ pages: out.children.length, warn, fill: sheets.map(s => { const g = s.querySelector('.pgb'), r = g.getBoundingClientRect(); let m = r.top; for (const c of g.children) m = Math.max(m, c.getBoundingClientRect().bottom); return Math.round((m - r.top) / r.height * 100); }) });
})();
