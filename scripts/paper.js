/* Paper: the one style behind every document the tools hand over. Six
   builders in index.html call this; none of them carries its own CSS.
   A printed document never sees the site's custom properties, so every
   colour here is a literal. Red means the same as on screen: a figure or
   a field that still needs a source. */
(function () {
  'use strict';
  var INK = '#0B0F14', GREY = '#41454B', LINE = '#C3CDD6', SKY = '#A9D5F7', HEAT = '#EE3F0C', RED = '#B92F08';
  var FACE = '"Special Gothic Display","Arial Narrow",sans-serif', TEXT = '"Geist Variable",system-ui,-apple-system,"Segoe UI",sans-serif';
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(n) { return n.toLocaleString('en-GB', { maximumFractionDigits: n > 0 && n < 10 ? 1 : 0 }); }

  /* What sits on the page. Also laid over the on-screen report, so the
     preview and the printout are the same thing. */
  var BODY =
    'h1,.rpt-title{font:700 30pt/1 ' + FACE + ';color:' + INK + ';margin:0 0 3mm;letter-spacing:0}' +
    'h2,.rpt-sec-hdr{font:700 16pt/1.1 ' + FACE + ';color:' + INK + ';margin:11mm 0 3mm;padding:3mm 0 0;border:0;border-top:1.2pt solid ' + INK + ';break-after:avoid;display:flex;align-items:baseline;gap:3mm;letter-spacing:0}' +
    'h3,h4{font:700 12.5pt/1.2 ' + FACE + ';color:' + INK + ';margin:5mm 0 1.5mm;break-after:avoid}' +
    'h2+p{break-after:avoid}p{margin:0 0 2.6mm}ul,ol{margin:0 0 3mm;padding-left:5mm}li{margin-bottom:1mm}strong,b{font-weight:600;color:' + INK + '}a{color:inherit}' +
    '.sub,.rpt-sub{font-size:12pt;line-height:1.4;color:' + INK + ';margin:0 0 7mm}.muted{color:' + GREY + '}.warn{color:' + RED + ';font-weight:600}.mono{font-variant-numeric:tabular-nums}' +
    'table,.rpt-table{width:100%;border-collapse:collapse;font-size:9pt;line-height:1.45;margin:0 0 4mm}' +
    'th,td,.rpt-table th,.rpt-table td{text-align:left;vertical-align:top;padding:2mm 4mm 2mm 0;border:0;border-bottom:.5pt solid ' + LINE + ';background:none;color:' + INK + ';font-family:' + TEXT + ';font-size:9pt;letter-spacing:0;overflow-wrap:break-word}' +
    'th,.rpt-table th{font-weight:600}td:last-child,th:last-child{padding-right:0}tr{break-inside:avoid}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '.rpt-table th.rpt-q{width:40%;font-weight:600}' +
    '.note,.rpt-note,.rpt-disclaimer,.rpt-complete,.dbox{background:' + SKY + ';color:' + INK + ';border:0;border-radius:0;padding:4mm 5mm;margin:0 0 5mm;font-size:9.5pt;line-height:1.5;break-inside:avoid}.dbox p{font-size:9.5pt;line-height:1.5;color:' + INK + ';margin:0}' +
    '.rpt-disclaimer{margin-top:9mm}' +
    '.figs,.rpt-grid,.rpt-grid3,.rpt-grid4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0 6mm;margin:0 0 6mm;break-inside:avoid}.rpt-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.figs.three,.rpt-grid3{grid-template-columns:repeat(3,minmax(0,1fr))}' +
    '.fig1,.rpt-metric,.rpt-total{background:none;border:0;border-top:1.2pt solid ' + INK + ';border-radius:0;padding:2.4mm 0 4mm;margin:0;text-align:left}' +
    '.fig1 b,.rpt-metric-val,.rpt-total-val{display:block;font:700 21pt/1 ' + FACE + ';color:' + INK + ';font-variant-numeric:tabular-nums}' +
    '.fig1 span,.rpt-metric-label,.rpt-total-label{display:block;font-size:9pt;font-weight:400;line-height:1.35;color:' + INK + ';margin-top:1.4mm}' +
    '.rpt-gap{display:inline;padding:0;border:0;border-radius:0;color:' + RED + ';font:600 9pt/1.4 ' + TEXT + '}.rpt-gap::before{content:"";display:inline-block;width:6pt;height:6pt;border-radius:50%;background:' + HEAT + ';margin-right:4pt}' +
    '.rpt-metric-val .rpt-gap{display:block;font-size:10pt;padding:2mm 0 1mm}' +
    '.rpt-sec{margin:0}.rpt-sec-num{display:none}.rpt-para-ref{margin-left:auto;font:400 9pt/1.2 ' + TEXT + ';color:' + GREY + '}.rpt-ref{display:block;margin-top:.4mm;font:400 8pt/1.3 ' + TEXT + ';color:' + GREY + '}' +
    '.tag{display:inline;background:none;border:0;padding:0;margin:0 3mm 0 0;font-size:9pt;font-weight:400;color:' + INK + '}.tag.red,.tag.amber{color:' + RED + ';font-weight:600}' +
    '.rf label{display:block;font:600 9pt/1.3 ' + TEXT + ';letter-spacing:0;text-transform:none;color:' + INK + ';margin:0 0 .6mm}.rf p{font-size:9.5pt;color:' + INK + '}' +
    '.rpt-header{display:none}' +
    '.turn{border-top:.5pt solid ' + LINE + ';padding:4mm 0 2mm}.turn.q{border-top:1.2pt solid ' + INK + ';break-after:avoid}.turn.q .who{display:none}.turn.q .say{font:700 14pt/1.15 ' + FACE + '}.turn .who{font-weight:600;margin-bottom:1mm}.turn+.turn:not(.q){border-top:0;padding-top:0}' +
    '.foot{font-size:8.5pt;line-height:1.5;color:' + GREY + ';margin-top:9mm;padding-top:3mm;border-top:.5pt solid ' + LINE + '}td.ref{white-space:nowrap}';

  var PAGE =
    '*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}html{background:#ECF1F5}' +
    'body{margin:0;background:none;color:' + INK + ';font:400 10pt/1.55 ' + TEXT + '}' +
    '.sheet,.cover,.mast{width:210mm;margin:0 auto;background:#fff}.sheet{padding:12mm 18mm 18mm}' +
    '.cover,.mast{background:' + SKY + ';padding:16mm 18mm 13mm;position:relative}.cover{height:297mm;display:flex;flex-direction:column;overflow:hidden;break-after:page}' +
    '.who-by{display:flex;align-items:center;gap:2.4mm;font:700 15pt/1 ' + FACE + '}.who-by svg{width:7mm;height:7mm}.who-by i{margin-left:auto;font:600 10pt/1 ' + TEXT + '}' +
    '.cover h1{font-size:50pt;line-height:.94;margin:20mm 0 4mm;overflow-wrap:anywhere;max-height:3.8em;overflow:hidden}.cover h1.long{font-size:34pt}.cover .sub{font-size:15pt;margin:0}' +
    '.mast h1{font-size:36pt;margin:12mm 0 3mm;max-width:125mm;overflow-wrap:anywhere}.mast .sub{margin:0;max-width:118mm}.mast>svg.art{position:absolute;right:18mm;bottom:12mm;width:42mm;height:42mm}' +
    '.cover .art-box{flex:1;min-height:0;display:flex;align-items:center;margin:7mm 0}.cover .art-box svg{width:100%;height:100%;max-height:112mm}.cover .art-box.pic svg{width:92mm}' +
    '.facts{display:grid;grid-template-columns:1fr 1fr;gap:0 10mm;margin:0;border-bottom:.8pt solid ' + INK + '}.facts div{display:flex;justify-content:space-between;gap:4mm;border-top:.8pt solid ' + INK + ';padding:2.1mm 0;font-size:9.5pt}.facts dt{margin:0}.facts dd{margin:0;font-weight:600;text-align:right}' +
    '.cover .small{font-size:8pt;line-height:1.45;margin:4mm 0 0}' +
    '@media print{html{background:#fff}.sheet{padding:0 18mm}.mast+.sheet{padding-top:9mm}}';

  var MARK = '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="' + INK + '" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="2.2" d="M16 3.2C24.8 8.4 27.2 19 16 28.8C4.8 19 7.2 8.4 16 3.2Z"/><path stroke-width="1.8" d="M16 28.8L16 11.5M16 22L22.6 16.6M16 22L9.4 16.6M16 15.5L21.4 10.4M16 15.5L10.6 10.4"/><g stroke="none" fill="' + INK + '"><circle cx="16" cy="22" r="1.9"/><circle cx="16" cy="15.5" r="1.9"/><circle cx="16" cy="8.9" r="3.3" fill="#2A78D6"/></g></svg>';

  function head(title, foot, covered) {
    var f = String(foot || '').replace(/["\\<>\n\r]/g, ' ').slice(0, 90), s = 'font:400 8pt ' + TEXT + ';color:' + GREY + ';';
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>' + esc(title) + '</title>' +
      '<style>@import url("' + new URL('fonts/geist.css', document.baseURI).href + '");' + PAGE + BODY +
      '@page{size:A4 portrait;margin:16mm 0 18mm;@bottom-left{content:"' + f + '";padding-left:18mm;' + s + '}@bottom-right{content:counter(page);padding-right:18mm;' + s + '}}' +
      '@page:first{margin-top:0' + (covered ? ';margin-bottom:0;@bottom-left{content:none}@bottom-right{content:none}' : '') + '}</style></head><body>';
  }

  /* One of the tool pictograms, as an image that prints. */
  function pic(key) {
    var D = window.RGDots; if (!D || !D.icons[key]) return '';
    var n = 25, f = D.icons[key], hot = D.hot[key], out = '', best = 9, hx = 0, hy = 0;
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, v = Math.max(0, Math.min(1, f(x, y))), d = Math.hypot(x - hot[0], y - hot[1]);
      if (d < best) { best = d; hx = i; hy = j; }
      if (v > 0.05) out += '<circle cx="' + (i * 4 + 2) + '" cy="' + (j * 4 + 2) + '" r="' + (v * 1.72).toFixed(2) + '"/>';
    }
    return '<svg class="art" viewBox="0 0 100 100" fill="' + INK + '" aria-hidden="true">' + out + '<circle cx="' + (hx * 4 + 2) + '" cy="' + (hy * 4 + 2) + '" r="1.72" fill="' + HEAT + '"/></svg>';
  }

  /* The inventory itself: one dot is a fixed number of tonnes, red dots rest
     on a data quality score of 4 or 5. Nothing entered draws nothing. */
  function scopes(r) {
    var D = window.RGDots, v = [r.s1, r.s2, r.s3]; if (!D || !(r.total > 0)) return '';
    var units = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7, 1e8], u = 1, i;
    for (i = 0; i < units.length; i++) { u = units[i]; if (r.total / u <= 900) break; }
    var W = 560, H = 300, n = v.map(function (x) { return x > 0 ? Math.max(1, Math.round(x / u)) : 0; }), p = 26, slot;
    var weak = [1, 2, 3].map(function (s, k) { var t = r.lines.reduce(function (a, l) { return a + (l[6] >= 4 && String(l[0]).charAt(1) === String(s) ? l[3] : 0); }, 0); return t > 0 ? Math.min(n[k], Math.max(1, Math.round(t / u))) : 0; });
    for (; p > 2; p -= 0.2) {
      slot = n.map(function (k) { return Math.max(96, 2 * D.discRadius(k, p) + p); });
      if (slot[0] + slot[1] + slot[2] + 28 <= W && 2 * D.discRadius(Math.max.apply(0, n), p) + p <= H - 62) break;
    }
    var x = 0, out = '', red = 0;
    n.forEach(function (k, s) {
      var cx = x + slot[s] / 2, cy = H - 62 - D.discRadius(k, p) - p / 2;
      D.disc(cx, cy, k, p, function (j, a, b) { out += '<circle cx="' + a.toFixed(1) + '" cy="' + b.toFixed(1) + '" r="' + (p * 0.415).toFixed(2) + '"' + (j >= k - weak[s] ? ' fill="' + HEAT + '"' : '') + '/>'; });
      out += '<text x="' + cx + '" y="' + (H - 34) + '" text-anchor="middle" font-family=\'' + FACE + '\' font-weight="700" font-size="21">' + num(v[s]) + ' t</text><text x="' + cx + '" y="' + (H - 15) + '" text-anchor="middle" font-family=\'' + TEXT + '\' font-size="12.5">Scope ' + (s + 1) + '</text>';
      red += weak[s]; x += slot[s] + 14;
    });
    return { svg: '<svg viewBox="0 0 ' + Math.max(W, Math.ceil(x)) + ' ' + H + '" preserveAspectRatio="xMinYMid meet" fill="' + INK + '" role="img" aria-label="Emissions by scope">' + out + '</svg>',
      key: 'One dot is ' + (u === 1 ? 'one tonne' : u.toLocaleString('en-GB') + ' tonnes') + ' of CO₂e.' + (red ? ' Red dots rest on a data quality score of 4 or 5, where 5 is weakest.' : '') };
  }

  function facts(rows) { return '<dl class="facts">' + rows.filter(function (r) { return r[1]; }).map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>'; }
  function by(right) { return '<div class="who-by">' + MARK + 'ReGenesis Impact<i>' + esc(right || '') + '</i></div>'; }

  /* A due diligence workspace as a document: what was entered, what was
     rated, what was drafted. Sections with nothing in them say so once. */
  function clean(e) { return (e ? e.textContent : '').replace(/\s+/g, ' ').trim(); }
  function entry(f) {
    if (f.tagName !== 'SELECT') return String(f.value || '').trim();
    var o = f.options[f.selectedIndex]; return !o || !o.value || /^select\b/i.test(o.text) ? '' : o.text.trim();
  }
  function rows(list) { return '<table>' + list.map(function (r) { return '<tr><th style="width:44%">' + esc(r[0]) + '</th><td>' + (r[1] ? esc(r[1]) : '<span class="rpt-gap">Not entered</span>') + '</td></tr>'; }).join('') + '</table>'; }
  function draft(id, title) {
    var e = document.getElementById(id); if (!e || !e.textContent.trim() || (e.parentNode && e.parentNode.style.display === 'none')) return '';
    return '<h2>' + title + '</h2><p class="muted">Written by an AI assistant from the entries in this document. Check it before you use it.</p><div style="white-space:' + (/pre/.test(e.style.whiteSpace) ? 'pre-line' : 'normal') + '">' + e.innerHTML + '</div>';
  }
  var TOOLS = {
    am: { name: 'am-fund-name', other: 'Investment screening', sub: 'Investment screening', pic: 'share', panels: ['am-report', 'am-fund', 'am-company', 'am-esg', 'am-portfolio'], drafts: [['am-ai-report-text', 'Draft commentary']], note: 'Scores are weighted averages of ratings the preparer chose. They are not an external rating or an investment recommendation.' },
    bank: { name: 'bk-issuer', alt: 'bk-co-name', other: 'Bond check and credit screen', sub: 'Bond pre-check and credit screen', pic: 'pillars', panels: ['bank-report', 'bank-spo', 'bank-company', 'bank-portfolio'], drafts: [['bk-spo-text', 'Draft pre-check against the ICMA principles'], ['bk-ai-report-text', 'Draft screening note']], note: 'This is not a Second Party Opinion, an external review or a credit rating. Scores are weighted averages of ratings the preparer chose.' }
  };
  function panel(id) {
    var out = '', head = '', body = '', p = document.getElementById(id); if (!p) return '';
    var flush = function () { if (body) out += '<h2>' + esc(head) + '</h2>' + body; body = ''; };
    [].forEach.call(p.children, function (el) {
      if (el.classList.contains('t-section-title')) { flush(); head = /-report$/.test(id) ? 'About this report' : el.textContent.replace(/\s+/g, ' ').trim(); return; }
      if (el.classList.contains('tool-actions') || el.classList.contains('ai-commentary')) return;
      var f = [].map.call(el.querySelectorAll('.t-field'), function (x) { var i = x.querySelector('input,select,textarea'); return i ? [clean(x.querySelector('label')), entry(i)] : null; }).filter(Boolean);
      if (f.length) body += f.some(function (r) { return r[1]; }) ? rows(f) : '<p><span class="rpt-gap">Nothing entered in this section</span></p>';
      var s = [].map.call(el.querySelectorAll('.slider-row'), function (x) { return [clean(x.querySelector('.slider-name')), x.querySelector('input').value + ' of 100', x.querySelector('input').value]; });
      if (s.length) body += s.every(function (r) { return r[2] === '50'; }) ? '<p><span class="rpt-gap">Not rated: every factor is still at the starting value of 50</span></p>' : rows(s);
      if (el.classList.contains('score-display')) {
        flush(); var v = function (x) { return clean(document.getElementById(x)); }, k = el.id.split('-')[0];
        head = clean(el.querySelector('.score-label'));
        if ([].every.call(p.querySelectorAll('.slider-row input'), function (i) { return i.value === '50'; })) { body = '<p><span class="rpt-gap">No score, because nothing has been rated yet</span></p>'; return; }
        body = window.RGPaper.figs([[v(k + '-score-num') + ', grade ' + v(k + '-score-grade'), 'Composite, out of 100'], [v(k + '-e-score'), 'Environmental'], [v(k + '-s-score'), 'Social'], [v(k + '-g-score'), 'Governance']]);
      }
      var t = el.querySelector('table'), c = t ? [].slice.call(t.querySelectorAll('tbody tr')).filter(function (r) { return r.cells.length > 1; }) : [];
      if (c.length) {
        var hs = [].map.call(t.querySelectorAll('thead th'), clean), keep = hs.map(function (h, i) { return h && !/commentary/i.test(h) ? i : -1; }).filter(function (i) { return i >= 0; });
        var cut = function (cell) { var d = cell.cloneNode(true); [].forEach.call(d.querySelectorAll('button'), function (b) { b.remove(); }); return d.textContent.trim(); };
        body += '<table><thead><tr>' + keep.map(function (i) { return '<th>' + esc(hs[i]) + '</th>'; }).join('') + '</tr></thead>' + c.map(function (r) { return '<tr>' + keep.map(function (i) { return '<td>' + esc(r.cells[i] ? cut(r.cells[i]) : '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
      } else if (t) body += '<p><span class="rpt-gap">No companies added</span></p>';
    });
    flush(); return out;
  }
  function tool(k) {
    var o = TOOLS[k], P = window.RGPaper, val = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    var name = val(o.name) || (o.alt && val(o.alt)) || o.other, date = new Date().toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' });
    var html = o.panels.map(panel).join('') + o.drafts.map(function (d) { return draft(d[0], d[1]); }).join('');
    return P.open(P.head(name + ', ' + o.sub.toLowerCase(), name + ', ' + o.sub.toLowerCase() + ', draft') + P.mast({ status: 'Draft', title: name, sub: (name === o.other ? '' : o.sub + '. ') + 'Generated ' + date + '.', pic: o.pic }) +
      '<main class="sheet"><p class="note">' + esc(o.note) + '</p>' + html + '<p class="foot">Generated in the browser by ReGenesis Impact from what the preparer entered. regenesisimpact.in</p></main></body></html>', blocked);
  }
  function letter() {
    var e = document.getElementById('s3-engage-sage-out'), P = window.RGPaper;
    if (!e || !e.textContent.trim()) { rgToast('Write the letter first, then export it.', true); return false; }
    return P.open(P.head('Supplier engagement letter', '') + '<main class="sheet" style="padding-top:22mm;font-size:11pt;line-height:1.6"><div style="white-space:pre-line">' + e.innerHTML + '</div></main></body></html>', blocked);
  }
  function blocked() { rgToast('Popup blocked. Allow popups to open the document.', true); }

  window.RGPaper = {
    tool: tool, letter: letter,
    esc: esc, num: num, cap: function (v) { v = String(v || ''); return v.charAt(0).toUpperCase() + v.slice(1); }, t2: function (n) { return n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }, scopes: scopes, pic: pic, head: head, body: BODY,
    /* A first row made only of headings becomes a head that repeats on every page. */
    heads: function (html) { return html.replace(/<table>(<tr>(?:<th[^>]*>[^<]*<\/th>){2,}<\/tr>)/g, '<table><thead>$1</thead>'); },
    cover: function (o) {
      return '<section class="cover">' + by(o.status) + '<h1' + (o.title.length > 34 ? ' class="long"' : '') + '>' + esc(o.title) + '</h1><p class="sub">' + esc(o.sub) + '</p>' +
        '<div class="art-box' + (o.wide ? '' : ' pic') + '">' + (o.wide || pic(o.pic)) + '</div>' + facts(o.facts) + '<p class="small">' + esc(o.note) + '</p></section>';
    },
    mast: function (o) { return '<header class="mast">' + by(o.status) + '<h1>' + esc(o.title) + '</h1><p class="sub">' + esc(o.sub) + '</p>' + pic(o.pic) + '</header>'; },
    figs: function (list, cls) { return '<div class="figs ' + (cls || '') + '">' + list.map(function (f) { return '<div class="fig1"><b>' + esc(f[0]) + '</b><span>' + esc(f[1]) + '</span></div>'; }).join('') + '</div>'; },
    open: function (html, blocked) {
      var url = URL.createObjectURL(new Blob([html], { type: 'text/html' })), w = window.open(url, '_blank');
      if (!w) { URL.revokeObjectURL(url); if (blocked) blocked(); return false; }
      w.onload = function () { var go = function () { w.print(); URL.revokeObjectURL(url); }; (w.document.fonts ? w.document.fonts.ready : Promise.resolve()).then(function () { setTimeout(go, 250); }); };
      return true;
    }
  };

  // The on-screen report is the same sheet.
  if (document.getElementById('rpt')) {
    var st = document.createElement('style'); st.textContent = '#rpt #rpt-content{font:400 10pt/1.55 ' + TEXT + ';color:' + INK + ';' + BODY.replace(/(^|\})([^{}]+)\{/g, function (m, a, sel) { return a + sel.split(',').map(function (x) { return '& ' + x.trim(); }).join(',') + '{'; }) + '}';
    document.head.appendChild(st);
  }
})();
