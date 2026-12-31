/* The homepage's figure, its nine tool pictograms and its last field of dots.
   Needs scripts/dots.js.

   The example below is an invented Australian business. Its activity amounts
   are made up; every factor is the one in knowledge/factors.json, and
   test/home-figure.mjs fails if a factor, a publisher, a confidence grade or
   a total here drifts from the register. */
(function () {
  'use strict';

  var LINES = [
    { id: 's1-natural-gas',  scope: 1, name: 'Natural gas',      act: '8,200 GJ of gas',             amount: 8200,   k: 0.001, fx: '56.1 kg per GJ',       src: 'DEFRA, UK Government GHG Conversion Factors, 2024', conf: 'medium' },
    { id: 's1-diesel-fleet', scope: 1, name: 'Diesel fleet',     act: '310,000 litres of diesel',    amount: 310000, k: 0.001, fx: '2.68 kg per litre',    src: 'DEFRA, UK Government GHG Conversion Factors, 2024', conf: 'medium' },
    { id: 'gwp-r410a',       scope: 1, name: 'Refrigerant leak', act: '60 kg of R-410A',             amount: 0.06,   k: 1,     fx: '2,256 t per tonne',    src: 'IPCC, Sixth Assessment Report, 2021', conf: 'medium' },
    { id: 's2-grid-au',      scope: 2, name: 'Grid electricity', act: '4,900 MWh',                   amount: 4900,   k: 1,     fx: '0.51 t per MWh',       src: 'DCCEEW, National Greenhouse Accounts Factors, 2024', conf: 'medium' },
    { id: 's3-cat1-spend',   scope: 3, name: 'Purchased goods',  act: 'US$14m spent',         amount: 14,     k: 1,     fx: '350 t per US$m', src: 'No source established', conf: 'low' },
    { id: 's3-cat5-waste',   scope: 3, name: 'Waste',            act: '900 tonnes of waste',         amount: 900,    k: 1,     fx: '0.467 t per tonne',    src: 'DEFRA, UK Government GHG Conversion Factors, 2024', conf: 'low' },
    { id: 's3-cat6-air',     scope: 3, name: 'Flights',          act: '3.6m passenger-km',    amount: 3600000, k: 1,    fx: '0.0001 t per km',      src: 'DEFRA, UK Government GHG Conversion Factors, 2024', conf: 'low' },
    { id: 's3-cat6-hotel',   scope: 3, name: 'Hotel nights',     act: '1,380 nights',                amount: 1380,   k: 1,     fx: '0.031 t per night',    src: 'No source established', conf: 'low' },
    { id: 's3-cat7-commute', scope: 3, name: 'Commuting',        act: '2.6m km',              amount: 2600000, k: 0.001, fx: '0.17 kg per km',      src: 'DEFRA, UK Government GHG Conversion Factors, 2024', conf: 'medium' }
  ];
  var TONNES = [460, 831, 135, 2499, 4900, 420, 360, 43, 442];
  var TOTAL = 10090;
  var FACE = '700 $ "Special Gothic Display"';
  LINES.forEach(function (l, i) { l.t = TONNES[i]; l.weak = l.src === 'No source established'; });
  window.RG_FIGURE = { lines: LINES, total: TOTAL };

  var D = window.RGDots, $ = function (id) { return document.getElementById(id); };
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  function fmt(n) { return n.toLocaleString('en-AU'); }
  function homeOn() { var h = $('page-home'); return h && h.classList.contains('active'); }

  /* ── the figure ───────────────────────────────────────────────────────── */
  var fig = $('fig'), pin, field, unit = 0, group, counts;
  var st = { p: 0, to: 0, intro: 0, hi: 3, hiAmt: 0, want: 3, px: null, py: null, tx: null, ty: null, over: false };
  var L = {}, pinned = 3, dotAt = -1, raf = 0, stepOn = -1, tip;

  function box(el) {                    // place inside the pinned stage, ignoring transforms
    var x = 0, y = 0, e = el;
    while (e && e !== pin) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight };
  }

  function populate(u) {
    unit = u;
    counts = TONNES.map(function (t) { return Math.round(t / u); });
    var n = counts.reduce(function (a, b) { return a + b; }, 0);
    group = new Uint8Array(n);
    var k = 0;
    counts.forEach(function (c, g) { for (var i = 0; i < c; i++) group[k++] = g; });
    field = new D.Field($('fig-canvas'), group, { seed: 5 });
    $('fig-unit').textContent = u === 1 ? 'One dot is one tonne.' : 'One dot is ten tonnes.';
  }

  /* Rows of sunflower discs, each with its label underneath. */
  function discRows(area, rows, minW, labH, gap) {
    var lo = 1, hi = 30, best;
    function fit(p) {
      var h = 0, ok = true, out = [];
      rows.forEach(function (row, ri) {
        var w = 0, mr = 0;
        row.forEach(function (it) { var r = D.discRadius(it.n, p); w += Math.max(2 * r, minW); mr = Math.max(mr, r); });
        w += gap * (row.length - 1);
        if (w > area.w) ok = false;
        out.push({ w: w, r: mr, y: h }); h += 2 * mr + labH + (ri < rows.length - 1 ? gap : 0);
      });
      if (h > area.h) ok = false;
      return { ok: ok, rows: out, h: h, p: p };
    }
    for (var i = 0; i < 24; i++) { var m = (lo + hi) / 2, f = fit(m); if (f.ok) { best = f; lo = m; } else hi = m; }
    best = best || fit(lo);
    var y0 = area.y + (area.h - best.h) / 2, placed = [];
    rows.forEach(function (row, ri) {
      var R = best.rows[ri], free = (area.w - R.w) / row.length, x = area.x + free / 2;
      row.forEach(function (it) {
        var r = D.discRadius(it.n, best.p), w = Math.max(2 * r, minW);
        placed.push({ it: it, x: x + w / 2, y: y0 + R.y + R.r, r: r, base: y0 + R.y + 2 * R.r });
        x += w + gap + free;
      });
    });
    placed.p = best.p;
    return placed;
  }

  function label(cls, x, y, html, stage) {
    var d = document.createElement('div');
    d.className = 'fig-lab ' + cls; d.dataset.stage = stage;
    d.style.left = x + 'px'; d.style.top = y + 'px'; d.innerHTML = html;
    $('fig-labels').appendChild(d);
  }

  function layout() {
    var w = pin.clientWidth, h = pin.clientHeight, small = w < 700;
    var u = small ? 10 : 1;
    if (u !== unit) populate(u); else field.colours();
    field.size(w, h);
    var n = group.length, slot = box($('fig-slot')), stage = box($('fig-stage')), i;
    var r = D.rng(3), perm = [];
    for (i = 0; i < n; i++) perm.push(i);
    for (i = n - 1; i > 0; i--) { var j = (r() * (i + 1)) | 0, q = perm[i]; perm[i] = perm[j]; perm[j] = q; }

    var num = D.text(fmt(TOTAL), FACE, slot, n, perm);
    L.num = num; L.slot = slot;

    // Where the tonnes start: level, along the foot of the slot.
    var ground = new Float32Array(n * 4);
    for (i = 0; i < n; i++) {
      ground[i * 4] = num[i * 4]; ground[i * 4 + 2] = num[i * 4 + 2];
      ground[i * 4 + 1] = slot.y + num.height + (h - slot.y - num.height) * (0.35 + 0.9 * r());
    }

    $('fig-labels').textContent = '';

    // Three scopes.
    var sc = [1, 2, 3].map(function (s) {
      var ids = [];
      for (var i = 0; i < n; i++) if (LINES[group[i]].scope === s) ids.push(i);
      for (i = ids.length - 1; i > 0; i--) { var j = (r() * (i + 1)) | 0, q = ids[i]; ids[i] = ids[j]; ids[j] = q; }
      return { n: ids.length, ids: ids, s: s, t: LINES.reduce(function (a, l) { return a + (l.scope === s ? l.t : 0); }, 0) };
    });
    var scopes = new Float32Array(n * 4);
    var pS = discRows(stage, small ? [[sc[0], sc[1]], [sc[2]]] : [[sc[0], sc[1], sc[2]]], small ? 96 : 150, small ? 50 : 104, small ? 14 : 30);
    var rad = function (p) { return p * 0.415; };
    pS.forEach(function (o) {
      D.disc(o.x, o.y, o.it.n, pS.p, function (i, x, y) { var k = o.it.ids[i] * 4; scopes[k] = x; scopes[k + 1] = y; scopes[k + 2] = rad(pS.p); });
      label('big', o.x, o.base + (small ? 4 : 14), '<b>' + fmt(o.it.t) + ' t</b>Scope ' + o.it.s, 1);
    });

    // Nine sources, then the same nine with the weak ones flagged.
    var first = [], k0 = 0;
    counts.forEach(function (c) { first.push(k0); k0 += c; });
    var it = LINES.map(function (l, g) { return { n: counts[g], g: g }; });
    var rows = small ? [[it[3], it[4]], [it[0], it[1], it[2], it[8]], [it[5], it[6], it[7]]]
                     : [[it[3], it[4]], [it[1], it[0], it[2], it[8], it[5], it[6], it[7]]];
    var src = new Float32Array(n * 4), pN = discRows(stage, rows, small ? 74 : 92, small ? 38 : 70, small ? 8 : 14);
    pN.forEach(function (o) {
      var l = LINES[o.it.g], f = first[o.it.g];
      D.disc(o.x, o.y, o.it.n, pN.p, function (i, x, y) { var k = (f + i) * 4; src[k] = x; src[k + 1] = y; src[k + 2] = rad(pN.p); });
      var top = '<b>' + fmt(l.t) + ' t</b>' + l.name;
      label('', o.x, o.base + (small ? 2 : 8), top + '<em>' + l.fx + '</em>', 2);
      label(l.weak ? 'weak' : '', o.x, o.base + (small ? 2 : 8), top + '<em>' + (l.weak ? 'No source' : l.conf.charAt(0).toUpperCase() + l.conf.slice(1)) + '</em>', 3);
    });
    var flag = new Float32Array(src);
    for (i = 0; i < n; i++) flag[i * 4 + 3] = LINES[group[i]].weak ? 1 : 0;

    // The report: every tonne becomes part of a line of text, one activity
    // after another, set in paragraphs. The measure that comes out closest to
    // an A4 page is the one used.
    var sheets = small ? 1 : 2, thick = small ? 1 : 2, lead = small ? 1.62 : 3.05, RAG = [1, 0.95, 0.99, 0.92, 0.97, 0.58];
    function compose(cols) {
      var y = 0, lines = [], g, left, k, len;
      for (g = 0; g < 9; g++) {
        for (left = counts[g], k = 0; left > 0; k++) {
          len = Math.min(left, Math.round(cols * RAG[k % 6]) * thick);
          lines.push({ g: g, n: len, y: y, w: Math.ceil(len / thick) }); left -= len;
          y += lead * (k % 6 === 5 && left > 0 ? 1.7 : 1);
        }
        y += lead * 0.9;
      }
      return { lines: lines, h: y / sheets, cols: cols };
    }
    var padX = small ? 4 : 7, padY = small ? 5 : 9, C = null, off = 9;
    for (var cc = 18; cc < 140; cc++) {
      var T = compose(cc), ratio = Math.abs((T.h + 2 * padY) / (cc + 2 * padX) - (small ? 1.25 : 1.36));
      if (ratio < off) { off = ratio; C = T; }
    }
    var gapX = 5, sw = C.cols + 2 * padX, uw = sheets * sw + (sheets - 1) * gapX, uh = C.h + lead * 1.2 + 2 * padY;
    var p = Math.min(stage.w / uw, stage.h / uh), x0 = stage.x + (stage.w - uw * p) / 2, y0 = stage.y + (stage.h - uh * p) / 2;
    var page = new Float32Array(n * 4), host = $('fig-sheets'); host.textContent = '';
    for (var s = 0; s < sheets; s++) {
      var d = document.createElement('div');
      d.style.cssText = 'left:' + (x0 + s * (sw + gapX) * p) + 'px;top:' + y0 + 'px;width:' + sw * p + 'px;height:' + uh * p + 'px';
      host.appendChild(d);
    }
    var at = 0, turn = sheets === 1 ? 1e9 : C.h, topOf2 = -1;
    C.lines.forEach(function (l) {
      var second = l.y >= turn - 0.01; if (second && topOf2 < 0) topOf2 = l.y;
      var bx = x0 + ((second ? sw + gapX : 0) + padX) * p, by = y0 + (padY + (second ? l.y - topOf2 : l.y)) * p;
      for (var i = 0; i < l.n; i++, at++) {
        page[at * 4] = bx + ((i % l.w) + 0.5) * p; page[at * 4 + 1] = by + (((i / l.w) | 0) + 0.5) * p;
        page[at * 4 + 2] = p * 0.43; page[at * 4 + 3] = LINES[l.g].weak ? 1 : 0;
      }
    });

    field.set([ground, num, scopes, src, flag, page]);
    choose(pinned, true);
  }

  /* The opened card, and the line that ties it to its dot. */
  function choose(g, repin) {
    var l = LINES[g];
    pinned = g; st.want = g;
    $('fc-t').textContent = l.name;
    $('fc-v').textContent = fmt(l.t) + ' t';
    $('fc-m').textContent = l.act + ' × ' + l.fx;
    $('fc-s').textContent = l.src;
    $('fc-s').className = 'fig-card-s' + (l.weak ? ' weak' : '');
    if (!repin) return;
    // Rest on a dot of this line that sits near the card.
    var c = box($('fig-card')), small = c.y > L.slot.y, N = L.num;
    var tx = small ? c.x + 46 : c.x + 30, ty = small ? L.slot.y + N.height : L.slot.y + 14, bd = 1e9;
    for (var i = 0; i < group.length; i++) if (group[i] === g) {
      var dx = N[i * 4] - tx, dy = N[i * 4 + 1] - ty, dd = dx * dx + dy * dy;
      if (dd < bd) { bd = dd; dotAt = i; }
    }
  }

  function leader() {
    var path = $('fig-lead').firstElementChild, on = st.p < 0.12 && st.intro >= 1 && dotAt >= 0;
    $('fig-lead').style.opacity = on ? 1 : 0;
    if (!on) return;
    var c = box($('fig-card')), x = L.num[dotAt * 4], y = L.num[dotAt * 4 + 1], small = c.y > L.slot.y;
    var sx = Math.max(c.x, Math.min(c.x + c.w, x)), sy = small ? c.y : c.y + c.h;
    path.setAttribute('d', 'M' + sx + ' ' + sy + 'L' + x + ' ' + y);
  }

  function frame() {
    raf = 0;
    if (!homeOn() || document.hidden) return;
    var again = false, quiet = calm.matches;
    if (st.intro < 1) { st.intro = quiet ? 1 : Math.min(1, st.intro + 1 / 95); again = true; }
    var d = st.to - st.p;
    if (Math.abs(d) > 0.0008 && !quiet) { st.p += d * 0.13; again = true; } else st.p = st.to;
    if (st.want !== st.hi) { st.hiAmt -= quiet ? 1 : 0.16; if (st.hiAmt <= 0) { st.hiAmt = 0; st.hi = st.want; } again = true; }
    else {
      var goal = st.hi == null || st.intro < 1 ? 0 : 1;
      if (Math.abs(goal - st.hiAmt) > 0.01) { st.hiAmt += quiet ? goal - st.hiAmt : Math.max(-0.09, Math.min(0.09, goal - st.hiAmt)); again = true; } else st.hiAmt = goal;
    }
    var push = 0;
    if (st.over && !quiet && st.tx != null) {
      st.px = st.px == null ? st.tx : st.px + (st.tx - st.px) * 0.25;
      st.py = st.py == null ? st.ty : st.py + (st.ty - st.py) * 0.25;
      push = 7;
      if (Math.abs(st.tx - st.px) + Math.abs(st.ty - st.py) > 0.3) again = true;
    }

    var a, b, t;
    if (st.p <= 0.0001) { a = 0; b = 1; t = quiet ? 1 : st.intro; }
    else {
      var k = Math.min(3, Math.floor(st.p)), f = st.p - k;
      a = 1 + k; b = 2 + k; t = Math.max(0, Math.min(1, (f - 0.18) / 0.64));
      if (quiet) t = t < 0.5 ? 0 : 1;
      if (st.p >= 4) t = 1;
    }
    var still = t === 0 || t === 1 || a === 3;
    field.draw({ a: a, b: b, t: t, hi: still ? st.hi : null, hiAmt: still ? st.hiAmt : 0, px: st.px, py: st.py, pr: 52, push: push });

    var hero = $('fig-hero'), fade = Math.max(0, 1 - st.p / 0.3);
    hero.style.opacity = fade; hero.style.visibility = fade ? 'visible' : 'hidden';
    hero.style.transform = quiet ? '' : 'translateY(' + (-st.p * 130) + 'px)';
    var on = 0;
    for (k = 1; k <= 4; k++) if (st.p >= k - 0.34 && (st.p <= k + 0.2 || k === 4)) on = k;
    if (on !== stepOn) {
      stepOn = on;
      fig.querySelectorAll('.fig-step').forEach(function (e) { e.classList.toggle('on', +e.dataset.step === on); });
      $('fig-sheets').classList.toggle('on', on === 4);
    }
    var near = Math.round(st.p), rest = Math.abs(st.p - near) < 0.2 ? near : -1;
    if (rest !== st.rest) {
      st.rest = rest;
      fig.querySelectorAll('.fig-lab').forEach(function (e) { e.classList.toggle('on', +e.dataset.stage === rest); });
      fig.querySelectorAll('.fig-dots i').forEach(function (e, i) { e.classList.toggle('on', i === near); });
      if (rest > 0 && !st.over) st.want = null;
      if (rest === 0 && !st.over) st.want = pinned;
      tip.classList.remove('on');
    }
    leader();
    if (again) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function onScroll() {
    var r = fig.getBoundingClientRect(), vh = pin.clientHeight;
    st.to = Math.max(0, Math.min(4, -r.top / (vh * 1.22)));
    document.body.classList.toggle('fig-on', r.bottom > vh * 0.6);
    document.body.classList.toggle('fig-moved', r.top < -12);
    sky();
    if (r.bottom > -50) kick();
  }

  /* The header is sky over a sky section and white over a white one. */
  function sky() {
    var on = false;
    ['fig', 'analytics', 'waitlist'].forEach(function (id) { var r = $(id).getBoundingClientRect(); if (r.top <= 40 && r.bottom > 40) on = true; });
    document.body.classList.toggle('on-sky', on);
  }

  function onMove(e) {
    var r = pin.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    var inHero = st.p < 0.1, touch = e.pointerType === 'touch';
    st.tx = x; st.ty = y;
    var i = field.nearest(x, y, touch ? 34 : 15);
    st.over = i >= 0;
    if (i < 0) { if (!inHero) { st.want = null; tip.classList.remove('on'); } kick(); return; }
    var g = group[i];
    if (inHero) { choose(g); dotAt = i; }
    else if (st.rest > 0) {
      st.want = g; var l = LINES[g];
      tip.innerHTML = '<div class="fig-card-k"><i></i>' + l.name + '</div><div class="fig-card-v">' + fmt(l.t) + ' t</div><div class="fig-card-m">' +
        l.act + ' × ' + l.fx + '</div><div class="fig-card-s' + (l.weak ? ' weak' : '') + '">' + l.src + '</div>';
      var w = pin.clientWidth;
      tip.style.left = Math.max(8, Math.min(w - 278, x + (x > w - 300 ? -286 : 18))) + 'px';
      tip.style.top = Math.max(72, Math.min(pin.clientHeight - 170, y - 60)) + 'px';
      tip.classList.add('on');
    }
    kick();
  }

  function startFigure() {
    if (!fig || !D) return;
    pin = fig.querySelector('.fig-pin');
    if (window.innerHeight < 480) return;             // a phone on its side reads the plain version
    fig.classList.add('is-live');
    tip = document.createElement('div'); tip.className = 'fig-card fig-tip'; pin.appendChild(tip);
    try { layout(); } catch (e) { fig.classList.remove('is-live'); throw e; }
    window.addEventListener('scroll', onScroll, { passive: true });
    pin.addEventListener('pointermove', onMove);
    pin.addEventListener('pointerdown', onMove);
    pin.addEventListener('pointerleave', function () {
      st.over = false; st.tx = st.ty = st.px = st.py = null; tip.classList.remove('on');
      if (st.p < 0.1) choose(pinned, true); else st.want = null;
      kick();
    });
    var w0 = pin.clientWidth, h0 = pin.clientHeight, timer;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        // A phone's address bar sliding away changes the height a little on
        // every scroll; that is not worth laying ten thousand dots out again.
        if (pin.clientWidth === w0 && Math.abs(pin.clientHeight - h0) < 120) return;
        w0 = pin.clientWidth; h0 = pin.clientHeight; relayout();
      }, 140);
    });
    onScroll(); kick();
  }
  function relayout() { st.rest = null; stepOn = -1; layout(); onScroll(); kick(); }

  /* ── nine pictograms on a board of dots ───────────────────────────────── */
  function near(d, w) { return Math.max(0, 1 - Math.abs(d) / w); }
  var ICON = {
    issb: function (x, y) {                          // a page of text
      if (Math.abs(x) > 0.62 || Math.abs(y) > 0.88) return 0;
      var edge = Math.abs(x) > 0.55 || Math.abs(y) > 0.8;
      if (edge) return 0.9;
      if (y < -0.45) return x < 0.12 && y > -0.68 ? 1 : 0;
      return Math.round((y + 1) * 11.5) % 3 === 0 && x > -0.44 && x < (Math.round((y + 1) * 11.5) % 6 === 0 ? 0.42 : 0.2) ? 0.9 : 0;
    },
    ghg: function (x, y) {                           // three scopes, to scale
      var a = Math.hypot(x + 0.62, y - 0.62) / 0.29, b = Math.hypot(x + 0.38, y + 0.38) / 0.385, c = Math.hypot(x - 0.32, y - 0.24) / 0.605;
      return Math.min(a, b, c) < 1 ? 1 : 0;
    },
    esrs: function (x, y) {                          // two materialities, and where they meet
      var a = Math.hypot(x + 0.33, y) < 0.62, b = Math.hypot(x - 0.33, y) < 0.62;
      return a && b ? 1 : a || b ? 0.5 : 0;
    },
    climate: function (x, y) {                       // one present, four futures
      var t = (x + 0.95) / 1.9, best = 0;
      [-0.78, -0.22, 0.34, 0.86].forEach(function (e) { best = Math.max(best, near(y - (0.25 + (e - 0.25) * Math.pow(Math.max(0, t), 1.7)), 0.13)); });
      return best > 0.25 ? 0.45 + best * 0.55 : 0;
    },
    tools: function (x, y) {                         // looking closely at one of many
      var d = Math.hypot(x + 0.18, y + 0.18);
      if (Math.abs(d - 0.6) < 0.09) return 1;
      if (d < 0.5) return 0.55;
      if (x > 0.2 && y > 0.2 && Math.abs(x - y) < 0.12) return 1;
      return 0;
    },
    credits: function (x, y) {                       // growth rings
      var a = Math.atan2(y, x), d = Math.hypot(x, y) * (1 + 0.05 * Math.sin(3 * a + 1));
      return d > 0.93 ? 0 : 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.cos(d * 21), 1.5);
    },
    assurance: function (x, y) {                     // checked
      var u = x, v = y - 0.1;
      var short = Math.abs(u - v + 0.62) < 0.2 && u > -0.84 && u < -0.1, long = Math.abs(u + v - 0.32) < 0.2 && u >= -0.24 && u < 0.88;
      return short || long ? 1 : 0;
    },
    advisor: function (x, y) {                       // a question, answered
      var inB = Math.abs(x) < 0.86 && y > -0.78 && y < 0.4, tail = x > -0.6 && x < -0.12 && y >= 0.4 && y < 0.4 + (x + 0.66) * 0.95 && y < 0.84;
      if (!inB && !tail) return 0;
      if (Math.abs(y + 0.2) < 0.1 && (Math.abs(x) < 0.09 || Math.abs(Math.abs(x) - 0.42) < 0.09)) return 0.14;
      return 0.92;
    },
    imm: function (x, y) {                           // progress, measured
      var c = Math.floor((x + 0.95) / 0.38), f = (x + 0.95) / 0.38 - c;
      if (c < 0 || c > 4 || f > 0.74) return 0;
      return y > 0.7 - (c + 1) * 0.31 && y < 0.9 ? 0.55 + c * 0.11 : 0;
    }
  };
  var HOT = { issb: [-0.26, -0.56], ghg: [-0.62, 0.62], esrs: [0, 0], climate: [-0.95, 0.25], tools: [-0.18, -0.18], credits: [0, 0], assurance: [-0.17, 0.5], advisor: [0.42, -0.2], imm: [0.75, -0.8] };

  function Board(canvas, cells) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.n = cells;
    this.r = new Float32Array(cells * cells); this.t = new Float32Array(cells * cells); this.h = -1; this.raf = 0;
  }
  Board.prototype.show = function (key, instant) {
    var n = this.n, f = ICON[key], hot = HOT[key], best = 9, self = this;
    this.key = key; this.start = performance.now();
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, k = j * n + i, v = f(x, y);
      this.t[k] = 0.13 + 0.87 * Math.max(0, Math.min(1, v));
      var d = Math.hypot(x - hot[0], y - hot[1]);
      if (d < best) { best = d; this.h = k; }
    }
    this.t[this.h] = 1;
    if (instant || calm.matches) { this.r.set(this.t); this.paint(); return; }
    if (!this.raf) (function tick() { self.raf = self.step() ? requestAnimationFrame(tick) : 0; })();
  };
  Board.prototype.step = function () {                // a sweep from the lower left
    var el = performance.now() - this.start, moving = false, n = this.n;
    for (var k = 0; k < this.r.length; k++) {
      var i = k % n, j = (k / n) | 0, wait = (i + (n - 1 - j)) / (2 * n) * 300;
      if (el < wait) { moving = true; continue; }
      var d = this.t[k] - this.r[k];
      if (Math.abs(d) > 0.004) { this.r[k] += d * 0.2; moving = true; } else this.r[k] = this.t[k];
    }
    this.paint(); return moving;
  };
  Board.prototype.paint = function () {
    var w = this.c.clientWidth, h = this.c.clientHeight; if (!w) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.c.width !== Math.round(w * dpr)) { this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr); }
    var g = this.g, s = Math.min(w, h) / this.n, ox = (w - s * this.n) / 2, oy = (h - s * this.n) / 2, self = this;
    var ink = D.colour(this.c, '--dot'), heat = D.colour(this.c, '--heat');
    function css(v) { return 'rgb(' + v.map(function (x) { return Math.round(x * 255); }).join(',') + ')'; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    [0, 1].forEach(function (hot) {
      g.fillStyle = css(hot ? heat : ink); g.beginPath();
      for (var k = 0; k < self.r.length; k++) {
        if ((k === self.h) !== !!hot) continue;
        var x = ox + (k % self.n + 0.5) * s, y = oy + (((k / self.n) | 0) + 0.5) * s, r = self.r[k] * s * 0.47;
        g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832);
      }
      g.fill();
    });
  };

  var board, minis = [];
  function startTools() {
    var list = $('tl-list'); if (!list) return;
    var rows = [].slice.call(list.querySelectorAll('.tl-row'));
    rows.forEach(function (a) { var b = new Board(a.querySelector('canvas'), 15); b.show(a.dataset.k, true); minis.push(b); });
    board = new Board($('tl-canvas'), 27);
    var cur = null, held = false;
    function pick(a) {
      if (cur === a) return;
      cur = a; rows.forEach(function (r) { r.classList.toggle('on', r === a); });
      board.show(a.dataset.k);
    }
    rows.forEach(function (a) {
      a.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') { held = true; pick(a); } });
      a.addEventListener('focus', function () { pick(a); });
    });
    list.addEventListener('pointerleave', function () { held = false; });
    // Without a pointer on the list, the row at eye level is the one shown.
    var queued = false;
    window.addEventListener('scroll', function () {
      if (held || queued || !homeOn()) return;
      queued = true;
      requestAnimationFrame(function () {
        queued = false;
        var mid = window.innerHeight * 0.46, best = null, bd = 1e9;
        rows.forEach(function (a) { var r = a.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - mid); if (d < bd) { bd = d; best = a; } });
        if (bd < window.innerHeight * 0.6) pick(best);
      });
    }, { passive: true });
    board.show(rows[0].dataset.k, true); cur = rows[0]; rows[0].classList.add('on');
  }

  /* ── the same tonnes, settled ─────────────────────────────────────────── */
  var end = { t: 0, run: false, px: null, py: null, raf: 0 };
  function layEnd() {
    var c = $('end-canvas'), w = c.clientWidth, h = c.clientHeight, small = w < 700, n = small ? 1009 : TOTAL;
    if (!w) return;
    if (!end.f || end.f.n !== n) end.f = new D.Field(c, new Uint8Array(n), { seed: 9, ink: '--foot', order: function (i, r) { return r(); } });
    else end.f.colours();
    end.f.size(w, h);
    var p = Math.sqrt(w * h * 0.94 / n), cols = Math.ceil(w / p), sx = w / cols, rows = Math.ceil(n / cols), sy = h / rows;
    var A = new Float32Array(n * 4), B = new Float32Array(n * 4), r = D.rng(21);
    for (var i = 0; i < n; i++) {
      var row = (i / cols) | 0, col = i % cols, up = row / rows;            // row 0 is the bottom
      var x = (col + 0.5) * sx, y = h - (row + 0.5) * sy;
      var swell = 0.075 * Math.sin(x / w * 5.2 + 0.6) + 0.045 * Math.sin(x / w * 13 + 2);
      var v = Math.max(0.09, Math.min(1, 1.06 - up * 1.02 + swell * (0.4 + up)));
      B[i * 4] = x; B[i * 4 + 1] = y; B[i * 4 + 2] = Math.pow(v, 1.12) * sx * 0.73;
      A[i * 4] = x + (r() - 0.5) * 60; A[i * 4 + 1] = -20 - r() * h * 0.7; A[i * 4 + 2] = sx * 0.3;
    }
    end.f.set([A, B]);
  }
  function endFrame() {
    end.raf = 0;
    if (!homeOn()) return;
    var again = false;
    if (end.run && end.t < 1) { end.t = calm.matches ? 1 : Math.min(1, end.t + 1 / 110); again = true; }
    if (end.tx != null) {
      end.px = end.px == null ? end.tx : end.px + (end.tx - end.px) * 0.2; end.py = end.py == null ? end.ty : end.py + (end.ty - end.py) * 0.2;
      if (Math.abs(end.tx - end.px) + Math.abs(end.ty - end.py) > 0.3) again = true;
    }
    end.f.draw({ a: 0, b: 1, t: end.t, px: end.px, py: end.py, pr: 120, push: end.tx == null || calm.matches ? 0 : 26 });
    if (again) end.raf = requestAnimationFrame(endFrame);
  }
  function endKick() { if (!end.raf && end.f) end.raf = requestAnimationFrame(endFrame); }
  function startEnd() {
    var c = $('end-canvas'); if (!c) return;
    layEnd();
    new IntersectionObserver(function (es) { if (es[0].isIntersecting) { end.run = true; endKick(); } }, { threshold: 0.25 }).observe(c);
    var band = $('waitlist');
    band.addEventListener('pointermove', function (e) { var r = c.getBoundingClientRect(); end.tx = e.clientX - r.left; end.ty = e.clientY - r.top; endKick(); });
    band.addEventListener('pointerleave', function () { end.tx = end.ty = end.px = end.py = null; endKick(); });
    var w0 = c.clientWidth, timer;
    window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(function () { if (c.clientWidth && c.clientWidth !== w0) { w0 = c.clientWidth; layEnd(); endKick(); } }, 160); });
  }

  /* ── start, and follow the theme and the route ────────────────────────── */
  var started = false;
  function start() {
    if (started || !D || !homeOn()) return;
    started = true;
    var go = function () { startFigure(); startTools(); startEnd(); };
    // The figure is set in the display face, so wait for it, but not forever.
    var face = document.fonts && document.fonts.load ? document.fonts.load('700 100px "Special Gothic Display"', '0123456789,') : Promise.resolve();
    Promise.race([face, new Promise(function (r) { setTimeout(r, 2500); })]).then(go, go);
  }
  function retheme() {
    if (!started) return;
    if (field) { field.colours(); kick(); }
    if (board) board.paint(); minis.forEach(function (b) { b.paint(); });
    if (end.f) { end.f.colours(); endKick(); }
  }
  new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);
  window.addEventListener('rg:page', function (e) {
    if (e.detail !== 'home') { document.body.classList.remove('on-sky', 'fig-on', 'fig-moved'); return; }
    if (!started) start(); else { if (field) relayout(); retheme(); if (!end.f || !end.f.w) layEnd(); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
