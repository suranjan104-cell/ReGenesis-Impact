/* The thirty companies open: press one and its row from the two appendix
   tables appears under it, with the page links. Nothing here is a second copy
   of the data, and without script the tables are still on the page. */
(function () {
  document.documentElement.classList.add('js');
  var grid = document.querySelector('[data-explore]'); if (!grid) return;
  var rows = {};
  [].forEach.call(document.querySelectorAll('.co-t table'), function (t) {
    var heads = [].map.call(t.querySelectorAll('thead th'), function (h) { return h.textContent; });
    [].forEach.call(t.querySelectorAll('tbody tr'), function (r) {
      var c = r.cells, code = (c[0].querySelector('strong') || c[0]).textContent.trim(), x = rows[code] = rows[code] || { name: '', items: [] };
      if (heads[0] === 'Company') x.name = c[0].textContent.replace(code, '').replace(/[†‡]/g, '').trim() || code;
      for (var i = 1; i < c.length; i++) x.items.push([heads[i], c[i].innerHTML]);
    });
  });
  var FULL = { GWP: 'Warming potentials', Edition: 'Factor edition', Pages: 'Measurement pages', Families: 'Scenario families', Target: 'Scope 1 and 2 target', 'Carbon price': 'Internal carbon price' };
  var open = null, panel = null;
  function cols() { return getComputedStyle(grid).gridTemplateColumns.split(' ').length; }
  function show(b) {
    if (panel) panel.remove();
    if (open) open.setAttribute('aria-expanded', 'false');
    if (open === b) { open = panel = null; return; }
    var d = rows[b.dataset.co]; if (!d) return;
    panel = document.createElement('div'); panel.className = 'co-open'; panel.id = 'co-open';
    panel.innerHTML = '<h4></h4><dl>' + d.items.map(function (i) { return '<div><dt>' + (FULL[i[0]] || i[0]) + '</dt><dd>' + (i[1].trim() === '–' ? 'Not found' : i[1]) + '</dd></div>'; }).join('') + '</dl>';
    panel.firstChild.textContent = d.name;
    var all = [].slice.call(grid.querySelectorAll('.co1')), n = cols(), i = all.indexOf(b), last = all[Math.min(all.length - 1, i - i % n + n - 1)];
    last.after(panel); b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-controls', 'co-open'); open = b;
  }
  [].forEach.call(grid.querySelectorAll('.co1'), function (b) { b.setAttribute('aria-expanded', 'false'); b.addEventListener('click', function () { show(b); }); });
})();
