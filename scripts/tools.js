/* The tool pages' dots: one pictogram per masthead, small ones beside each
   tool on the lists, and the GHG inventory's running total. In that last one
   a dot is a fixed number of tonnes, and it turns red when the line it belongs
   to rests on a weak factor. Nothing here moves unless a number did. */
(function () {
  'use strict';
  var D = window.RGDots; if (!D) return;
  var $ = function (id) { return document.getElementById(id); };
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var boards = new Map(), page = 'home';

  function pics(name) {
    var host = $('page-' + name); if (!host) return;
    host.querySelectorAll('canvas[data-pic]').forEach(function (c) {
      var big = c.classList.contains('tm-pic'), b = boards.get(c);
      if (!c.clientWidth) return;
      if (b) { b.paint(); return; }
      boards.set(c, b = new D.Board(c, big ? 25 : 15));
      b.show(c.dataset.pic, !big);
    });
  }

  /* The header is sky while the masthead is under it. */
  function sky() {
    if (page === 'home') return;
    var m = document.querySelector('#page-' + page + ' .tm, #page-' + page + ' .ask-hero');
    document.body.classList.toggle('on-sky', !!m && m.offsetParent !== null && m.getBoundingClientRect().bottom > 40);
  }

  /* ── the running total ────────────────────────────────────────────────── */
  var UNITS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7];
  var MAX = 420, dots = [], raf = 0, last = null;
  var fmt = function (n) { return (n > 0 && n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).toLocaleString('en-GB'); };

  function weak(lines, scope) {
    return lines.reduce(function (t, l) { return t + (l[6] >= 4 && String(l[0]).charAt(1) === String(scope) ? l[3] : 0); }, 0);
  }

  function draw() {
    var c = $('gd-canvas'), g = c.getContext('2d'), w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    function css(v) { return 'rgb(' + v.map(function (x) { return Math.round(x * 255); }).join(',') + ')'; }
    [['--dot', 0], ['--heat', 1]].forEach(function (p) {
      g.fillStyle = g.strokeStyle = css(D.colour(c, p[0])); g.lineWidth = 1.25;
      g.beginPath();
      dots.forEach(function (d) { if (d.hot === p[1] && !d.ring && d.r > 0.1) { g.moveTo(d.x + d.r, d.y); g.arc(d.x, d.y, d.r, 0, 6.2832); } });
      g.fill();
      if (!p[1]) { g.beginPath(); dots.forEach(function (d) { if (d.ring && d.r > 0.4) { g.moveTo(d.x + d.r, d.y); g.arc(d.x, d.y, d.r, 0, 6.2832); } }); g.stroke(); }
    });
  }

  function lay(r) {
    var c = $('gd-canvas'), w = c.clientWidth, h = c.clientHeight; if (!w) return;
    var v = [r.s1, r.s2, r.s3], empty = !(r.total > 0), unit = 1, i;
    for (i = 0; i < UNITS.length; i++) { unit = UNITS[i]; if (r.total / unit <= MAX) break; }
    var n = empty ? [7, 13, 31] : v.map(function (x) { return x > 0 ? Math.max(1, Math.round(x / unit)) : 0; });
    var hot = empty ? [0, 0, 0] : v.map(function (x, k) { var t = weak(r.lines, k + 1); return t > 0 ? Math.min(n[k], Math.max(1, Math.round(t / unit))) : 0; });
    var min = Math.min(104, w / 3 - 4), gap = 10, p = 24, slot;
    for (; p > 2; p -= 0.25) {
      slot = n.map(function (k) { return Math.max(min, 2 * D.discRadius(k, p) + p * 0.4); });
      if (slot[0] + slot[1] + slot[2] + gap * 2 <= w && 2 * D.discRadius(Math.max.apply(0, n), p) + p * 0.92 <= h) break;
    }
    var x = 0, want = [];
    n.forEach(function (k, s) {
      var cx = x + slot[s] / 2, cy = h - D.discRadius(k, p) - p * 0.46;
      // The weak tonnes sit on the outside, where they can be counted.
      D.disc(cx, cy, k, p, function (j, a, b) { want.push({ k: s + ':' + j, x: a, y: b, r: p * 0.415, hot: !empty && j >= k - hot[s] ? 1 : 0, ring: empty }); });
      var lab = $('gd-l' + (s + 1)); lab.style.left = cx + 'px'; lab.lastElementChild.textContent = fmt(v[s]);
      x += slot[s] + gap;
    });
    var had = {}; dots.forEach(function (d) { had[d.k] = d; });
    dots = want.map(function (t) {
      var d = had[t.k] || { x: t.x, y: t.y, r: 0 };
      delete had[t.k];
      return { k: t.k, x: d.x, y: d.y, r: d.r, hot: t.hot, ring: t.ring, tx: t.x, ty: t.y, tr: t.r };
    });
    Object.keys(had).forEach(function (k) { var d = had[k]; d.tx = d.x; d.ty = d.y; d.tr = 0; dots.push(d); });

    var red = empty ? 0 : weak(r.lines, 1) + weak(r.lines, 2) + weak(r.lines, 3);
    $('gd-tot').textContent = fmt(r.total);
    $('gd-key').innerHTML = empty ? 'Nothing entered yet. Each tonne you add becomes a dot.'
      : 'One dot is ' + (unit === 1 ? 'a tonne' : unit.toLocaleString('en-GB') + ' tonnes') + '.' +
        (red > 0 ? ' <i></i>' + fmt(red) + ' tonnes rest on a weak factor. Open the audit trail to fix them.' : ' Every line has a factor you can stand behind.');
    if (calm.matches) { dots.forEach(function (d) { d.x = d.tx; d.y = d.ty; d.r = d.tr; }); settle(); draw(); return; }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function settle() { dots = dots.filter(function (d) { return d.tr > 0; }); }
  function tick() {
    var on = false;
    dots.forEach(function (d) {
      ['x', 'y', 'r'].forEach(function (a) {
        var to = d['t' + a], e = to - d[a];
        if (Math.abs(e) > 0.05) { d[a] += e * 0.16; on = true; } else d[a] = to;
      });
    });
    if (!on) settle();
    draw(); raf = on ? requestAnimationFrame(tick) : 0;
  }
  var EMPTY = { s1: 0, s2: 0, s3: 0, total: 0, lines: [] };
  window.rgGhgDots = function (r) { last = r; if (page === 'ghg') lay(r); };

  /* ── when to draw ─────────────────────────────────────────────────────── */
  function show(name) {
    page = name; if (name === 'home') return;
    requestAnimationFrame(function () { pics(name); sky(); if (name === 'ghg') lay(last || EMPTY); });
  }
  function again() { if (page !== 'home') { boards.forEach(function (b) { b.paint(); }); if (page === 'ghg') { lay(last || EMPTY); draw(); } sky(); } }
  window.addEventListener('rg:page', function (e) { show(e.detail); });
  window.addEventListener('scroll', sky, { passive: true });
  window.addEventListener('resize', again);
  new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again);
  // The report wizard replaces its chooser without changing page.
  var chooser = $('sr-landing');
  if (chooser) new MutationObserver(function () { if (page === 'issb') { pics('issb'); sky(); } }).observe(chooser, { attributes: true, attributeFilter: ['style'] });
  var at = document.querySelector('.page.active');
  if (at) show(at.id.replace('page-', ''));
})();
