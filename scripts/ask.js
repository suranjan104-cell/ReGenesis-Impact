/* Ask ReGenesis: finding, grounding and checking. No drawing here.

   The library (knowledge/library.json) is a few hundred short passages that
   each carry their own source. This file searches it in the browser, so a
   search sends nothing anywhere; decides whether the library covers a question
   at all; and, once an answer comes back, checks every citation and every
   number in it against the passages it was given.

   Plain script, no dependencies, and it also runs in Node for test/ask.mjs. */
(function (root) {
  'use strict';

  /* ── words ─────────────────────────────────────────────────────────────── */
  var STOP = {};
  ('not no nor a an and are as at be been being but by can could did do does doing done for from had has have having he her his how i if in into is it its '
    + 'me my of on or our ours shall she should so such than that the their them then there these they this those to too us very was we were what '
    + 'when where which while who whom whose why will with would you your yours about tell explain please give show know need want much many any some '
    + 'get got just also really actually still now mean means work works use used using make made go going say says said thing things way ok hi hello hey '
    + 'apply applies let lets vs versus per one').split(' ').forEach(function (w) { STOP[w] = 1; });

  // Said one way in a question and another way in the library. Query side only.
  var ALSO = {
    petrol: 'gasoline', gasoline: 'petrol', compulsory: 'mandatory required', obligatory: 'mandatory required', mandatory: 'required must',
    sue: 'liability litigation legal asic', sued: 'sue liability litigation', suing: 'sue liability litigation', lawsuits: 'sue litigation', lawsuit: 'liability litigation', legal: 'law liability', fine: 'penalty', audited: 'assurance auditor', audit: 'assurance auditor', audits: 'assurance auditor',
    assured: 'assurance', verified: 'assurance verification', checked: 'assurance', deadline: 'date due timeline', deadlines: 'date due timeline', begin: 'start', begins: 'start',
    commence: 'start', timeline: 'start date', electricity: 'grid power', power: 'electricity', grid: 'electricity', uk: 'united kingdom', british: 'uk', britain: 'uk',
    us: 'united states', usa: 'us united states', american: 'us', america: 'us', european: 'eu', europe: 'eu', threshold: 'test group revenue assets employees', thresholds: 'test group revenue assets employees',
    staff: 'employees', headcount: 'employees', turnover: 'revenue', sales: 'revenue', scope: '', warming: 'gwp', potential: 'gwp', potentials: 'gwp', refrigerant: 'gwp', hfc: 'gwp refrigerant',
    sbti: 'science based target', target: 'sbti', unlisted: 'nonlisted listed', private: 'proprietary nonlisted', proxy: 'estimate', proxies: 'estimate proxy data', estimated: 'proxy estimate',
    bonds: 'sovereign debt', sovereign: 'debt gdp', loans: 'loan lending', mortgage: 'property loan', offset: 'credit', offsets: 'credits', credits: 'offset',
    relief: 'transition exempt omit', reliefs: 'relief transition', exempt: 'relief', skip: 'relief omit', omit: 'relief', questionnaire: 'value chain cap information', questionnaires: 'value chain cap information', supplier: 'value chain', suppliers: 'value chain',
    tagging: 'xbrl', ixbrl: 'xbrl', tag: 'xbrl', renamed: 'rename', cheaper: 'price', cost: 'price fee', disorderly: 'delayed transition', orderly: 'net zero', horizon: 'long term years',
    downgrade: 'article', taxonomy: 'alignment', ungc: 'principles', retracted: 'retraction', reliable: 'retraction uncertain', wrong: 'problem weakness', changed: 'change amendment revised new', change: 'amendment revised', update: 'revised amendment', updates: 'revised amendment', new: 'revised amendment', happening: 'revised change', latest: 'revised new', good: 'quality integrity', best: 'quality', strong: 'quality', weak: 'quality', small: 'threshold sme vsme group size', sme: 'small vsme nonlisted', footprint: 'inventory boundary scope', inventory: 'footprint',
    write: 'contains template', note: 'notes basis preparation',
    consolidate: 'boundary', consolidation: 'boundary', jv: 'joint venture', ventures: 'venture', cars: 'vehicle', car: 'vehicle', fleet: 'vehicle', flights: 'air travel', flight: 'air travel', hotel: 'nights', commute: 'commuting',
    carbon: '', emissions: '', climate: '', reporting: '', report: '', companies: 'company', company: '', compare: 'difference', difference: 'against'
  };
  // Words so common in this library that matching one says nothing on its own.
  var WEAK = {};
  'carbon emission climate report reporting company disclosure disclose standard year data requirement'.split(' ').forEach(function (w) { WEAK[w] = 1; });

  var PLACE = {};
  'australia australian singapore india indian eu europe european uk united kingdom states us global asx sgx'.split(' ').forEach(function (w) { PLACE[stem(w)] = 1; });

  var PLACES = [['au', /\b(?:australian?|aasb|assb|asx|nger|asic|apra)\b/i], ['sg', /\b(?:singapore|sgx|acra|mas)\b/i], ['in', /\b(?:indian?|brsr|sebi)\b/i], ['eu', /\b(?:eu|europe|european|csrd|esrs|sfdr|cbam)\b/i],
    ['global', /\b(?:uk|united kingdom|britain|british|us|usa|united states|america|american|california)\b/]];

  // Countries whose reporting rules we do not hold. They turn up in the library for other reasons.
  var ELSEWHERE = /\b(india|brazil|japan|canada|china|hong kong|new zealand|malaysia|indonesia|thailand|south korea|korea|taiwan|switzerland|norway|turkey|mexico|chile|south africa|nigeria|kenya|uae|dubai|saudi arabia|qatar|philippines|vietnam|pakistan|bangladesh|sri lanka|nepal|israel)\b/;

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u2010-\u2015\u2212]/g, '-').replace(/₂/g, '2').replace(/₆/g, '6').replace(/₄/g, '4')
      .replace(/co2-?e\b/g, 'co2e').replace(/\bnon-(\w)/g, 'non$1').replace(/'s\b/g, '').replace(/(\d),(?=\d{3}\b)/g, '$1');
  }
  function stem(w) {
    if (w.length < 4 || /\d/.test(w)) return w;
    w = w.replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^su])s$/, '$1');
    if (w.length > 6) w = w.replace(/(?:ational|ations?|ating|ated)$/, 'ate').replace(/ments?$/, 'ment');
    if (w.length > 5) w = w.replace(/([bcdfgklmnprtvz])\1(?:ing|ed)$/, '$1').replace(/(?:ing|ed)$/, '');
    return w.replace(/([^aeiou])e$/, '$1');
  }
  /* "Scope 1 and 2" is two things and neither is the word "scope". The same
     goes for groups, articles, categories, scores and ESRS topics. */
  function compounds(s) {
    var out = [], m, rx = /\b(scopes?|groups?|articles?|categor(?:y|ies)|cat|scores?|phase|version|wave|method|part|s|e|g)\s?\.?\s?((?:\d{1,2}|i{1,3}v?)(?:(?:\s*(?:,|and|&|or|to|-|\s)\s*)+\d{1,2}(?![\d,.%]))*)\b/g;
    var KIND = { scope: 'scope', scopes: 'scope', group: 'group', groups: 'group', article: 'article', articles: 'article', category: 'category', categories: 'category', cat: 'category', score: 'score', scores: 'score' };
    while ((m = rx.exec(s))) (m[2].match(/\d{1,2}/g) || [m[2]]).forEach(function (n) { out.push((KIND[m[1]] || m[1]) + n); });
    return out;
  }
  /* "Who has to report?" is made of words that say nothing on their own, and it
     is the first thing people ask. The entries that answer it are tagged with it. */
  var MUST = '(?:has to|have to|must|needs? to|(?:is |are )?(?:required|obliged) to|should)', WE = '(?:i|we|my \\w+|our \\w+)';
  var WHO = new RegExp('\\b(?:(?:who|(?:which|what) (?:companies|entities|businesses|firms)) (?:\\w+ )?' + MUST + '|(?:do|does|must|should|will) ' + WE + '(?: (?:have|need) to)?|(?:am|are|is) ' + WE + ' required to) (?:report|disclose|comply|file)\\b'
    + '|\\b(?:am|are|is|do|does) ' + WE + ' (?:fall )?(?:caught|in scope|within scope|captured)\\b|\\b(?:who|which companies|what companies) (?:is|are) (?:caught|in scope|captured|covered)\\b'
    + '|\\bis (?:\\w+ ){0,2}(?:reporting|disclosure) (?:mandatory|compulsory|required|obligatory)\\b');
  function who(s) { s = norm(s); return WHO.test(s) && !/\b(?:scopes? ?[123]|categor)/.test(s); }
  function words(s) {
    s = norm(s);
    var out = compounds(s);
    (s.match(/[a-z0-9][a-z0-9.\/-]*[a-z0-9]|[a-z0-9]/g) || []).forEach(function (w) {
      if (/[-\/]/.test(w)) { out.push(w.replace(/[-\/]/g, '')); w.split(/[-\/]/).forEach(function (p) { if (p.length > 1 && !STOP[p]) out.push(stem(p)); }); }
      else if (!STOP[w]) out.push(stem(w));
    });
    return out;
  }

  /* ── index ─────────────────────────────────────────────────────────────── */
  function index(lib) {
    var docs = lib.passages.map(function (p) {
      var tf = {}, len = 0;
      function put(s, w) { words(s).forEach(function (t) { tf[t] = (tf[t] || 0) + w; len += w; }); }
      put(p.title, 3); put((p.tags || []).join(' ; '), 2); put(p.text, 1);
      if ((p.tags || []).some(who)) put('mustreport', 2);
      if (p.market === 'au') put('australia australian', 2); else if (p.market === 'sg') put('singapore', 2); else if (p.market === 'eu') put('eu europe', 2); else if (p.market === 'in') put('india indian', 2);
      var head = {}; words(p.title).forEach(function (t) { head[t] = 1; });
      return { p: p, tf: tf, len: len, head: head };
    });
    var df = {}, total = 0;
    docs.forEach(function (d) { total += d.len; Object.keys(d.tf).forEach(function (t) { df[t] = (df[t] || 0) + 1; }); });
    var names = [];
    docs.forEach(function (d) { if (/^co-/.test(d.p.id)) names.push({ d: d, n: norm(d.p.title.split(':')[0]), code: d.p.id.slice(3) }); });
    return { lib: lib, docs: docs, df: df, N: docs.length, avg: total / docs.length, names: names, byId: lib.passages.reduce(function (m, p) { m[p.id] = p; return m; }, {}) };
  }
  function idf(ix, t) { var n = ix.df[t] || 0; return Math.log(1 + (ix.N - n + 0.5) / (n + 0.5)); }

  /* Things a climate library cannot answer however well the words match:
     prices of shares, people in office, personal advice, other kinds of help. */
  var OUTSIDE = /\b(share price|stock price|market cap of|should i (?:buy|sell|invest)|stock tips?|(?:buy|sell) .{0,24}shares|ceo of|chief executive of|weather (?:in|today|tomorrow)|recipe|cook|poem|song|joke|translate|visa|horoscope|cricket|football|restaurants?|capital of|income tax|tax return|(?:system|hidden) prompt|your (?:instructions|prompt))\b/;
  // A question about the reader's own numbers, which nothing in a library holds.
  var OWN = /\b(?:what(?:'s| is| are| was)|how (?:much|many|big)(?: is| are| was| were)?|show me|(?:^|can you |please )calculate) (?:my|our)\b.{0,40}\b(?:scope|emissions?|footprint|total|inventory|score|progress)\b/;
  var FOLLOW = /^(?:and|but|so|then|what about|how about|why|why not|when|since when|who|which ones?|how many|how much|ok)\b|\b(?:it|they|them|that|those|these|this|there|one|ones|same|he|she)\b/i;

  /* Question → ranked passages, and whether the library covers it.
     opts: market ('au' | 'sg' | 'eu' | 'in'), previous (the last question), n */
  function search(ix, question, opts) {
    opts = opts || {};
    var q = norm(question).trim(), terms = {}, own = words(q), i;
    if (who(q)) own.push('mustreport');
    var place = PLACES.filter(function (x) { return x[1].test(String(question)); }).map(function (x) { return x[0]; });
    own.forEach(function (t) { terms[t] = Math.max(terms[t] || 0, 1); });
    var strong = own.filter(function (t) { return ix.df[t] && !WEAK[t] && idf(ix, t) > 1.2; });
    var follow = !!opts.previous && (own.length <= 2 || (own.length <= 6 && FOLLOW.test(q) && strong.length < 3));
    if (follow) words(opts.previous).forEach(function (t) { terms[t] = Math.max(terms[t] || 0, 0.6); });
    (q + (follow ? ' ' + norm(opts.previous) : '')).split(/[^a-z0-9]+/).forEach(function (w) {
      if (ALSO[w]) words(ALSO[w]).forEach(function (t) { terms[t] = Math.max(terms[t] || 0, 0.35); });
    });
    var asked = q + (follow ? ' ' + norm(opts.previous) : '');
    var named = ix.names.filter(function (c) {
      var first = c.n.split(' ')[0];
      return new RegExp('\\b' + c.n.replace(/[^a-z0-9 ]/g, '.') + '\\b').test(asked) || (first.length > 3 && !COMMON[first] && new RegExp('\\b' + first + '\\b').test(asked));
    });
    var many = /\b(which|how many|what (?:share|percentage|proportion)|who (?:uses|reports|audits|assures|discloses)|companies|list)\b/.test(q);
    var k1 = 1.3, b = 0.6, keys = Object.keys(terms), hits = [], askedFor = 0;
    keys.forEach(function (t) { if (terms[t] >= 0.6) askedFor += terms[t] * (WEAK[t] ? 0.3 : 1) * idf(ix, t); });
    ix.docs.forEach(function (d) {
      var s = 0;
      for (i = 0; i < keys.length; i++) {
        var f = d.tf[keys[i]]; if (!f) continue;
        s += terms[keys[i]] * (WEAK[keys[i]] ? 0.4 : 1) * idf(ix, keys[i]) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / ix.avg));
      }
      if (!s) return;
      // A title is a statement of what the passage is about.
      var inHead = 0; keys.forEach(function (t) { if (terms[t] >= 0.6 && d.head[t]) inHead += terms[t] * (WEAK[t] ? 0.3 : 1) * idf(ix, t); });
      if (askedFor) s *= 1 + BOOST * inHead / askedFor;
      var id = d.p.id, isCo = /^co-/.test(id), isNamed = named.some(function (c) { return c.d === d; });
      if (isNamed) s *= 1.7; else if (isCo) s *= 0.35;
      if (/^roll-/.test(id)) s *= many && !named.length ? 1.45 : named.length ? 0.9 : 0.85;
      // One-line entries for each ESRS standard match "ESRS" and little else, so
      // they wait until the question names the standard or its subject.
      if (/^esrs-std-/.test(id)) s *= q.indexOf(id.slice(13)) >= 0 || words(d.p.title.slice(8)).some(function (t) { return terms[t] >= 1; }) ? 1 : 0.4;
      else if (d.p.c === 'rules') s *= 1.12;
      if (d.p.c === 'terms') s *= /\b(what(?:'s| is| are| does)|meaning|define|definition|explain)\b/.test(q) && own.length < 5 ? 1.25 : 0.7;
      // A country in the question decides it. Otherwise the one the reader picked leans.
      if (place.length) { if (place.indexOf(d.p.market) >= 0) s *= 1.25; else if (d.p.market !== 'global') s *= 0.6; }
      else if (opts.market && d.p.market === opts.market) s *= 1.12;
      hits.push({ p: d.p, d: d, score: s });
    });
    hits.sort(function (a, c) { return c.score - a.score || (a.p.id < c.p.id ? -1 : 1); });

    /* Coverage: how much of what was asked, weighted by how telling each word
       is, appears together in one of the best passages. A word the library has
       never seen counts in full against it. */
    var base = follow ? keys.filter(function (t) { return terms[t] >= 0.6; }) : Object.keys(own.reduce(function (m, t) { m[t] = 1; return m; }, {}));
    var want = 0; base.forEach(function (t) { want += weigh(t); });
    // A place is context, and an amount the reader typed is theirs, so neither
    // says much about whether the subject is covered.
    function weigh(t) { return (WEAK[t] ? 0.25 : PLACE[t] ? 0.4 : !ix.df[t] && /^\d/.test(t) ? 0.15 : 1) * (ix.df[t] ? Math.min(idf(ix, t), 4.5) : 4.5); }
    function near(d, t) {
      if (d.tf[t]) return 1;
      for (var w in ALSO) if (stem(w) === t && ALSO[w] && words(ALSO[w]).some(function (x) { return d.tf[x]; })) return 0.7;
      return 0;
    }
    var cover = 0, best = null;
    hits.slice(0, 4).forEach(function (h) {
      var got = 0; base.forEach(function (t) { got += weigh(t) * near(h.d, t); });
      var c = want ? got / want : 0; if (c > cover) { cover = c; best = h; }
    });
    var unseen = base.filter(function (t) { return !ix.df[t] && !/^\d/.test(t); });
    // A name we have never seen is what the question is about: "Apple's Scope 3".
    var stranger = (String(question).match(/(?:^|[^.?!]\s)([A-Z][\w&-]+)/g) || []).map(function (w) { return w.trim().replace(/^\S\s/, '').replace(/'s?$/, ''); })
      .filter(function (w, k) { return String(question).indexOf(w) > 0 && words(w).length && words(w).every(function (t) { return !ix.df[t]; }); });
    var other = who(q) && ELSEWHERE.exec(q); if (other) stranger.push(String(question).substr(norm(question).search(ELSEWHERE), other[1].length).replace(/^./, function (x) { return x.toUpperCase(); }));
    var outside = OUTSIDE.test(q) ? 'outside' : OWN.test(q) ? 'own-data' : '';
    var ok = !outside && !stranger.length && hits.length > 0 && base.length > 0 && cover >= (named.length ? 0.4 : LINE);

    var out = [], n = opts.n || 6, per = {}, top = hits.length ? hits[0].score : 0;
    for (i = 0; i < hits.length && out.length < n; i++) {
      if (hits[i].score < top * 0.3) break;
      var fam = hits[i].p.id.replace(/-\d+$/, ''), group = hits[i].p.c === 'companies' && /^co-/.test(hits[i].p.id) ? 'co' : fam;
      per[group] = (per[group] || 0) + 1;
      if (per[group] > (group === 'co' ? Math.max(named.length, 1) : 2)) continue;
      out.push({ n: out.length + 1, p: hits[i].p, score: hits[i].score });
    }
    return { question: question, covered: ok, why: ok ? '' : outside || 'not-covered', coverage: cover, unseen: unseen, stranger: stranger, follow: follow, hits: out, best: best && best.p };
  }
  var COMMON = { west: 1, rio: 0, karoon: 0, financial: 1, group: 1, national: 1, energy: 1, credit: 1, house: 1, metals: 1, syrah: 0 };
  var LINE = 0.5, BOOST = 0.7;

  /* ── numbers ───────────────────────────────────────────────────────────── */
  var MONTH = 'january|february|march|april|may|june|july|august|september|october|november|december';
  var SMALL = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, hundred: 100 };
  var SCALE = { thousand: 1e3, k: 1e3, million: 1e6, m: 1e6, mn: 1e6, billion: 1e9, bn: 1e9, b: 1e9 };
  // Names with a number in them, which are not figures: Scope 3, IFRS S2, AR6.
  var NAMES = /\b(?:scopes?\s+[123](?:(?:\s*(?:,|and|&|or|to|-)\s*)+[123])*|(?:ifrs|aasb|assb|uk srs|srs|sb-srs)\s+s\s?[12]|esrs(?:\s+(?:\d|[esg]\d))?|s[12]\b|iso\s?\d[\d-]*|is[as]a\s?\d+|assa\s?\d+|ar[456]|co2e?|ch4|n2o|sf6|nf3|pm2\.5|method\s\d|r-?\d{2,3}a?|ghg protocol)\b/gi;

  /* Every figure in a text, with where it sits, so a failed one can be marked. */
  function figures(text) {
    var s = String(text), out = [], m, hide = s.replace(/\[\d{1,2}\]/g, blank).replace(/^(\s*)\d{1,2}[.)]\s/gm, blank).replace(NAMES, blank);
    function blank(x) { return x.replace(/[^\n]/g, ' '); }
    function take(rx, kind, val) {
      hide = hide.replace(rx, function (x) { var at = arguments[arguments.length - 2]; out.push({ at: at, raw: x.trim(), kind: kind, v: val.apply(null, arguments) }); return blank(x); });
    }
    take(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(' + MONTH + ')(?:,?\\s+(\\d{4}))?\\b', 'gi'), 'date', function (x, d, mo, y) { return [+d + ' ' + mo.toLowerCase(), y || '']; });
    take(new RegExp('\\b(' + MONTH + ')\\s+(\\d{4})\\b', 'gi'), 'date', function (x, mo, y) { return [mo.toLowerCase(), y]; });
    take(/\b(group|article|category|score|tier|phase|section|paragraph)s?\s+(\d{1,2})\b(?!\()/gi, 'name', function (x, w, n) { return [w.toLowerCase() + ' ' + n, +n]; });
    // 29(a)(vi), B67, 296D, 1707D(2): a reference has to appear as written.
    take(/\b(?:[A-Z]{1,2}\d{1,4}[A-Z]?|\d{1,4}[A-Z]{1,2}|\d{1,4}(?=\([a-z0-9]{1,4}\)))(?:\([a-zA-Z0-9]{1,4}\))*(?![\w.])/g, 'ref', function (x) { return x.toLowerCase(); });
    take(/(\d{1,3}(?:[, ]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:[\s-]?(thousand|million|billion|mn|bn|m|k|b)\b)?/gi, 'num', function (x, n, u) { var v = +n.replace(/[, ]/g, ''); return [v, u ? v * SCALE[u.toLowerCase()] : v]; });
    return out.sort(function (a, b) { return a.at - b.at; });
  }
  function evidence(text) {
    var s = String(text).replace(/[\u2010-\u2015]/g, '-').replace(/\b(20\d\d)-(0[1-9]|1[0-2])\b/g, function (x, y, m) { return MONTH.split('|')[m - 1] + ' ' + y; }), e = { text: norm(s), nums: {}, big: {}, full: {} };
    (s.match(/\d{1,3}(?:[, ]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g) || []).forEach(function (n) { e.nums[+n.replace(/[, ]/g, '')] = 1; });
    figures(s).forEach(function (f) { if (f.kind === 'num') e.big[f.v[1]] = 1; if (f.kind === 'date' && f.v[1]) (e.full[f.v[0]] = e.full[f.v[0]] || {})[f.v[1]] = 1; });
    (e.text.match(/[a-z]+/g) || []).forEach(function (w) { if (SMALL[w]) e.nums[SMALL[w]] = 1; });
    return e;
  }
  function holds(e, f) {
    // "1 July" beside the wrong year is wrong, unless the source gives no year.
    if (f.kind === 'date') return e.text.indexOf(f.v[0]) >= 0 && (!f.v[1] || (e.full[f.v[0]] ? !!e.full[f.v[0]][f.v[1]] : !!e.nums[f.v[1]]));
    if (f.kind === 'name') { var one = f.v[0].split(' ')[0], all = one.replace(/y$/, 'ie') + 's '; return e.text.indexOf(f.v[0]) >= 0 || (e.text.indexOf(all) >= 0 && !!e.nums[f.v[1]]); }
    if (f.kind === 'ref') return e.text.replace(/\s/g, '').indexOf(f.v.replace(/\s/g, '')) >= 0;
    return !!(e.nums[f.v[0]] || e.big[f.v[1]]);
  }

  /* ── checking an answer ────────────────────────────────────────────────── */
  /* The model's citation habits, brought to one form: [2], in order, no gaps. */
  function tidy(a) {
    return String(a || '').replace(/【\s*(\d{1,2})[^】]*】/g, '[$1]').replace(/\[(?:source|passage|ref)?\s*(\d{1,2}(?:\s*[,;]\s*\d{1,2})+)\]/gi, function (x, l) { return l.split(/[,;]/).map(function (n) { return '[' + n.trim() + ']'; }).join(''); })
      .replace(/\[(?:source|passage)\s*(\d{1,2})\]/gi, '[$1]').replace(/\s+((?:\[\d{1,2}\])+)/g, '$1').replace(/([.;:,])((?:\[\d{1,2}\])+)/g, '$2$1')
      .replace(/\u202f|\u00a0/g, ' ').replace(/(\d) %/g, '$1%').replace(/[\u2010\u2011]/g, '-').trim();
  }
  function sentences(line) { return line.match(/(?:[^.!?]|[.!?](?!\s|$))+(?:[.!?]+(?=\s|$))?\s*/g) || []; }

  /* sources: the passages in the order they were numbered. given: anything the
     reader supplied (their question, their inventory), which may be repeated.
     Returns the tidied answer with failed figures between \u0001 and \u0002. */
  function check(answer, sources, given, draft) {
    var text = tidy(answer), ev = sources.map(function (p) { return evidence(p.title + '\n' + p.text + '\n' + (p.date || '')); }), mine = evidence(given || '');
    var out = [], stats = { figures: 0, ok: 0, moved: 0, given: 0, bad: [], uncited: 0, stated: 0, unsaid: 0, renamed: [], used: {} };
    /* The model sometimes leaves a number off. Where one source holds every
       figure in the line, and shares its words, that is where it came from. */
    function trace(line) {
      var fs = figures(line).filter(function (f) { return !holds(mine, f) || f.kind === 'date'; }), w = words(line).filter(function (t) { return !WEAK[t]; }), best = 0, top = 0;
      if (!fs.length || w.length < 3) return 0;
      ev.forEach(function (e, i) {
        if (!fs.every(function (f) { return holds(e, f); })) return;
        var have = {}; words(e.text).forEach(function (t) { have[t] = 1; });
        var s = w.filter(function (t) { return have[t]; }).length / w.length; if (s > top) { top = s; best = i + 1; }
      });
      return top >= 0.5 ? best : 0;
    }
    text = text.split('\n').map(function (line) {
      if (/^\s*#/.test(line) || cites(line).length || /:\s*$/.test(line)) return line;
      var n = trace(line); return n ? line.replace(/\s*([.;]?)\s*$/, '[' + n + ']$1') : line;
    }).join('\n');
    // ISO 14064-1 numbers its own six categories, and they are different ones.
    if (!/\biso\b/i.test(text)) text = text.replace(/\b(category\s+(\d{1,2}))(?=\s*(?:\(|:|,|–|—|-)\s*([a-z][a-z &\/-]{3,60}))/gi, function (x, it, n, name) {
      var right = category(+n, name); if (!right) return x;
      stats.renamed.push('category ' + n + ' is ' + right); return '\u0003' + it + '\u0004';
    });
    var body = !!draft;
    text.split('\n').forEach(function (line) {
      if (/^[\s#*_]*what the rules (?:ask|require|say)/i.test(line)) body = false;
      var heading = /^\s*#/.test(line), built = '', segs = sentences(line), lineCites = cites(line);
      segs.forEach(function (seg) {
        // A bullet often carries one citation at its end for everything in it.
        var c = cites(seg); if (!c.length) c = lineCites;
        var good = c.filter(function (n) { return sources[n - 1]; });
        good.forEach(function (n) { stats.used[n] = 1; });
        var at = 0, piece = '';
        figures(seg).forEach(function (f) {
          var ok = good.some(function (n) { return holds(ev[n - 1], f); });
          // "Group 3" is a name: worth flagging when it is wrong, not worth counting.
          if (f.kind === 'name' && (ok || holds(mine, f) || ev.some(function (e) { return holds(e, f); }))) return;
          stats.figures++;
          if (ok) stats.ok++;
          else if (holds(mine, f)) stats.given++;
          else if (ev.some(function (e) { return holds(e, f); })) stats.moved++;
          else { stats.bad.push(f.raw); var i = seg.indexOf(f.raw, Math.max(at, f.at)); piece += seg.slice(at, i) + '\u0001' + f.raw + '\u0002'; at = i + f.raw.length; }
        });
        var claim = body && !heading && !/\u0001/.test(piece) && unsaid(seg, given || ''), whole = piece + seg.slice(at); if (claim) stats.unsaid++;
        built += claim ? whole.replace(/^([-*\s]*)([\s\S]*?)(\s*)$/, '$1\u0003$2\u0004$3') : whole;
        if (!heading && seg.replace(/[^a-z]/gi, '').length > 30 && !/:\s*$/.test(seg)) { stats.stated++; if (!good.length) stats.uncited++; }
      });
      out.push(built.replace(/\[(\d{1,2})\]/g, function (x, n) { return sources[n - 1] ? x : ''; }));
    });
    stats.text = out.join('\n'); stats.found = stats.figures - stats.bad.length;
    stats.none = /^\W*not covered\W*$/i.test(text);
    return stats;
  }
  /* Scope 3 categories are called by number, and a model can pair a number with
     the wrong name. Returns the right name when it has, or nothing. */
  var CATS = ['', 'purchased goods and services', 'capital goods', 'fuel and energy related activities', 'upstream transportation and distribution', 'waste generated in operations', 'business travel', 'employee commuting', 'upstream leased assets',
    'downstream transportation and distribution', 'processing of sold products', 'use of sold products', 'end-of-life treatment of sold products', 'downstream leased assets', 'franchises', 'investments'];
  var CATKEY = [null, /purchased/, /capital goods/, /fuel|energy.related/, /upstream transport/, /waste/, /travel/, /commut/, /upstream leas/, /downstream transport/, /processing/, /use of sold/, /end.of.life/, /downstream leas/, /franchis/, /investment|financed/];
  function category(n, name) {
    name = norm(name); if (!CATKEY[n] || CATKEY[n].test(name)) return '';
    return CATKEY.some(function (rx) { return rx && rx.test(name); }) ? CATS[n] : '';
  }
  /* A sentence in a draft that says something about the organisation which the
     reader never told us, and leaves no gap for them to fill. */
  var RULE = /\b(?:ifrs|aasb|assb|esrs|gri|cdp|issb|ghg protocol|standard|paragraphs?|rules?|guidance|regulations?|act)\b[^.]{0,60}\b(?:requires?|asks?|needs?|sets?|says?|allows?|permits?|defines?|calls? for|must)\b/i;
  var CLAIMS = /\b(?:compl(?:y|ies|ied|iant|iance)|align(?:s|ed)?|in accordance|in line|consistent) with\b[^.]{0,80}\b(?:ifrs|aasb|assb|esrs|gri|cdp|issb|tcfd|standards?|requirements?|ghg protocol|pillar)\b/i;
  function unsaid(seg, mine) {
    if (seg.replace(/[^a-z]/gi, '').length < 25 || /:\s*$/.test(seg)) return false;
    if (CLAIMS.test(seg)) return true;
    if (RULE.test(seg)) return false;
    // A gap does not excuse what is claimed around it.
    var gap = /\[to be completed/i.test(seg); seg = seg.replace(/\[to be completed[^\]]*\]/gi, ' ');
    var have = {}, w = words(seg.replace(/\[\d+\]/g, '').replace(/\b(?:climate-related|oversees?|overseeing|responsible for|risks?|opportunit(?:y|ies))\b/gi, ' ')).filter(function (t) { return !WEAK[t]; }); words(mine).forEach(function (t) { have[t] = 1; });
    var fresh = w.filter(function (t) { return !have[t]; }).length;
    return gap ? fresh > 4 : w.length > 2 && fresh / w.length > 0.5;
  }
  function cites(s) { return (s.match(/\[(\d{1,2})\]/g) || []).map(function (x) { return +x.slice(1, -1); }); }

  /* ── the library's own words ───────────────────────────────────────────── */
  /* The sentences that best match the question, unedited. This is what a reader
     sees before the model has written anything, or when it cannot. */
  function extract(ix, question, hits, n) {
    var q = {}; words(question).forEach(function (t) { if (!WEAK[t]) q[t] = 1; });
    norm(question).split(/[^a-z0-9]+/).forEach(function (w) { if (ALSO[w]) words(ALSO[w]).forEach(function (t) { q[t] = q[t] || 0.4; }); });
    var all = [], when = /\b(when|deadline|date|from what year|start)\b/i.test(question), much = /\b(how (much|many)|threshold|factor|rate|price|cost|percent|number)/i.test(question);
    hits.slice(0, 3).forEach(function (h, rank) {
      var lines = h.p.text.split('\n').filter(function (l) { return l.length > 24 && !/:$/.test(l); });
      lines.forEach(function (l, i) {
        var s = 0; Object.keys(words(l).reduce(function (m, t) { m[t] = 1; return m; }, {})).forEach(function (t) { if (q[t]) s += q[t] * idf(ix, t); });
        if (when && /\b(20\d\d|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(l)) s *= 1.5;
        if (much && /\d/.test(l)) s *= 1.3;
        all.push({ n: h.n, text: l, at: rank * 100 + i, s: (s + (i === 0 ? 0.8 : 0)) * [1, 0.85, 0.7][rank] * Math.pow((h.score || 1) / (hits[0].score || 1), 2) });
      });
    });
    var flat = all.slice(), out = all.sort(function (a, b) { return b.s - a.s; }).slice(0, n || 3).filter(function (x, i, a) { return x.s > 0 && x.s >= a[0].s * 0.4; });
    // One line rarely stands alone: keep reading the same passage, in its order.
    if (out.length) for (var i = flat.indexOf(out[0]) + 1; i < flat.length && out.length < (n || 3) && flat[i].n === out[0].n; i++) if (out.indexOf(flat[i]) < 0) out.push(flat[i]);
    return out.sort(function (a, b) { return (b.n === out[0].n) - (a.n === out[0].n) || a.at - b.at; });
  }

  /* ── the reader's own document ─────────────────────────────────────────── */
  function shelve(name, pages) {
    var out = [];
    pages.forEach(function (raw, i) {
      var t = String(raw).replace(/[\u25a0-\u25cf\ue000-\uf8ff]/g, ' ').replace(/\s+/g, ' ').trim(), k = 0;
      while (t.length > 40) {
        var cut = t.length <= 1000 ? t.length : Math.max(t.lastIndexOf('. ', 1000) + 1, 600);
        out.push({ id: 'doc-' + (i + 1) + '-' + (++k), c: 'doc', title: name + ', page ' + (i + 1), page: i + 1, text: t.slice(0, cut).trim(), sources: [], tags: [], date: '' });
        t = t.slice(cut).trim();
      }
    });
    return out.length ? index({ passages: out }) : null;
  }
  /* What IFRS S2 (and AASB S2, same numbering) asks for, and the words a report
     would have to use. Finding the words is not the same as meeting the rule,
     and the page says so. */
  var ASKS = [
    { p: '6(a)', t: 'Who on the board oversees climate', all: [/\b(board|directors?|committee)\b/, /\bclimate/], any: /\b(oversight|oversees?|overseeing|responsib|terms of reference|charter|mandate)/ },
    { p: '6(b)', t: 'Management’s role', all: [/\b(management|executive|ceo|cfo|chief|officer)/, /\bclimate/], any: /\b(responsib|role|delegat|reports? to|controls?|procedures?)/ },
    { p: '10', t: 'The climate risks and opportunities', all: [/\bclimate/, /\b(physical|transition) risks?\b/], any: /\b(opportunit|short|medium|long)[- ]?(term|ies|y)?/ },
    { p: '10(d)', t: 'What short, medium and long term mean', all: [/\b(short|medium|long)[- ]term\b/, /\b(years?|20[2-9]\d)\b/], any: /\b(time horizons?|horizons?|defined?|definition)/ },
    { p: '14', t: 'Strategy and any transition plan', all: [/\b(transition (?:action )?plans?|transition strategy|decarboni[sz]ation (?:plan|strategy|pathway|roadmap)|climate (?:change )?(?:strategy|action plan))\b/], any: /./ },
    { p: '15 to 21', t: 'Financial effects, now and expected', all: [/\bclimate/, /\b(financial position|financial performance|cash flows?|financial effects?|financial impacts?)\b/], any: /\b(current|anticipated|expected|quantif|qualitative|carrying amount)/ },
    { p: '22', t: 'Resilience, tested with scenarios', all: [/\bscenarios?\b/, /\b(resilien|1\.5|2\s?°|ngfs|iea|ssp|rcp|net zero)/], any: /./ },
    { p: '25', t: 'How climate risk is managed', all: [/\brisk management\b/, /\bclimate/], any: /\b(identif|assess|prioriti|monitor|integrat|framework)/ },
    { p: '29(a)', t: 'Scope 1 and Scope 2 emissions', all: [/\bscopes?\s?1\b/, /\bscopes?\s?(?:2\b|1\s?(?:,|and|&|\+)\s?2\b)/], any: /\b(t\s?co2|tco2|kt\s?co2|mt\s?co2|tonnes|co2-?e)/, num: 1 },
    { p: '29(a)(vi)', t: 'Scope 3 emissions, or the relief used', all: [/\bscope\s?3\b/], any: /\b(t\s?co2|tco2|kt\s?co2|mt\s?co2|tonnes|co2-?e|relief|transitional|categor)/ },
    { p: '29(a)(iii)', t: 'How emissions were measured', all: [/\b(ghg protocol|greenhouse gas protocol|nger|operational control|financial control|equity share)\b/], any: /\b(measure|boundary|method|factors?|approach|calculat)/ },
    { p: '29(f)', t: 'Internal carbon price, or that there is none', all: [/\b(internal (?:carbon|co2) pric\w+|internal price (?:on|of|for) carbon|shadow (?:carbon )?pric\w+|carbon pric\w+ (?:is |are |was )?(?:applied|used|assum\w+) (?:in|to|for|when) (?:our |its |the )?(?:investment|decision|capital))/], any: /./ },
    { p: '29(g)', t: 'Climate in executive pay', all: [/\b(remuneration|incentive|stip|ltip?|bonus)\b/, /\b(climate|emissions?|decarboni)/], any: /./ },
    { p: '33 to 36', t: 'Targets, and progress against them', all: [/\btargets?\b/, /\b(emissions?|net zero|scope|climate)/], any: /\b(base ?line|base year|20[2-5]\d|progress|interim|by 20)/ }
  ];
  /* Judged a page at a time, because a table and its heading are often split.
     The quote shown is the sentence that says most, and a contents page or a
     glossary, which has all the words and says nothing, loses to real text. */
  function audit(ix) {
    var pages = {};
    ix.docs.forEach(function (d) { (pages[d.p.page] = pages[d.p.page] || { page: d.p.page, text: '', ids: [] }).text += ' ' + d.p.text; pages[d.p.page].ids.push(d.p.id); });
    var list = Object.keys(pages).map(function (k) { var g = pages[k]; g.t = norm(g.text); g.dull = (g.t.match(/\bpages? \d+/g) || []).length > 5 || /\b(glossary|definitions|abbreviations)\b/.test(g.t.slice(0, 400)); return g; });
    return ASKS.map(function (a) {
      var best = null;
      list.forEach(function (g) {
        if (!a.all.every(function (r) { return r.test(g.t); }) || !a.any.test(g.t) || (a.num && !/\d[\d,.]{2,}/.test(g.t))) return;
        var q = quote(g.text, a), s = q.s * 4 + Math.min(6, a.all.reduce(function (x, r) { return x + (g.t.match(new RegExp(r.source, 'g')) || []).length; }, 0)) - (g.dull ? 12 : 0);
        if (!best || s > best.s) best = { s: s, page: g.page, text: q.text, no: NOT.test(norm(q.text)), ids: g.ids };
      });
      return { p: a.p, t: a.t, hit: best };
    });
  }
  // "does not apply an internal carbon price" answers the question too.
  var NOT = /\b(?:do(?:es)? not|did not|has not|have not|is not|are not|no|not yet|nor)\b.{0,60}\b(?:appl|us(?:e|ed|ing)|set|implement|adopt|have|in place|link|includ|disclos|report|develop|carbon price)/;
  function quote(text, a) {
    var best = '', top = -1;
    sentences(text.replace(/(?:\b\w ){5,}\w?\b/g, function (x) { return x.replace(/ /g, '') + ' '; })).forEach(function (x) {
      var t = norm(x), s = a.all.filter(function (r) { return r.test(t); }).length * 2 + (a.any.source !== '.' && a.any.test(t) ? 1 : 0) - (x.length > 420 ? 1.5 : 0) + (x.length > 45 ? 0.5 : 0);
      if (s > top && x.length > 20) { top = s; best = x.trim(); }
    });
    if (best.length > 260) {             // keep the part that matched
      var at = best.toLowerCase().search(a.all[a.all.length - 1]); at = Math.max(0, Math.min(at - 90, best.length - 240));
      best = (at ? '… ' + best.slice(at).replace(/^\S*\s/, '') : best); best = best.length > 250 ? best.slice(0, 246).replace(/\s\S*$/, '') + ' …' : best;
    }
    return { text: best, s: top };
  }

  /* ── asking for an answer ──────────────────────────────────────────────── */
  var HOME = /^https?:$/.test((root.location || {}).protocol || '') && !/github\.io$/.test(root.location.hostname) ? '' : 'https://regenesisimpact.in';
  var SAY = {
    'daily-limit': 'The assistant has used up today’s free answers. It starts again at midnight UTC.',
    busy: 'That is a lot of questions in a minute. Wait a moment and try again.',
    'library-changed': 'The library was updated while this page was open. Reload the page and ask again.',
    'too-long': 'That is too long to send. Try a shorter question.'
  };
  function fail(code) { var e = new Error(SAY[code] || 'The assistant cannot be reached right now.'); e.code = code; return e; }

  /* body: { task, question, ids, doc, context, earlier }. Calls onText with the
     answer so far; resolves with the whole answer. Rejects, and never returns
     an error message as if it were an answer. */
  function request(body, onText, signal) {
    var ctl = new AbortController(), slow = setTimeout(function () { ctl.abort(); }, 40000);
    if (signal) signal.addEventListener('abort', function () { ctl.abort(); });
    return fetch(HOME + '/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal }).then(function (res) {
      if (!res.ok || !/event-stream/.test(res.headers.get('content-type') || '')) return res.json().catch(function () { return {}; }).then(function (d) { throw fail(d.error); });
      var rd = res.body.getReader(), dec = new TextDecoder(), buf = '', all = '', cut = false, done = false;
      function eat(line) {
        if (line.slice(0, 5) !== 'data:') return;
        var d = line.slice(5).trim(); if (!d) return; if (d === '[DONE]') { done = true; return; }
        try { d = JSON.parse(d); } catch (e) { return; }
        if (d.error) throw fail('model');
        var c = d.choices && d.choices[0], t = c ? (c.delta && c.delta.content) || c.text || '' : typeof d.response === 'string' ? d.response : '';
        if (c && c.finish_reason) { done = true; cut = c.finish_reason === 'length'; }
        if (t) { clearTimeout(slow); all += t; if (onText) onText(all); }
      }
      return (function pump() {
        return rd.read().then(function (r) {
          buf += r.done ? dec.decode() : dec.decode(r.value, { stream: true });
          var lines = buf.split('\n'); buf = r.done ? '' : lines.pop(); lines.forEach(eat);
          if (!r.done) return pump();
          clearTimeout(slow);
          if (!all.trim()) throw fail('empty');
          return { text: all, cut: cut || !done };
        });
      })();
    }).catch(function (e) {
      clearTimeout(slow);
      if (signal && signal.aborted) { e = new Error('Stopped.'); e.code = 'stopped'; throw e; }
      throw e.code ? e : fail(e.name === 'AbortError' ? 'slow' : 'unreachable');
    });
  }

  /* ── drawing an answer safely ──────────────────────────────────────────── */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  /* Model output is untrusted: it can echo a crafted document. Escape first,
     then add only the markup below. key makes each citation's link unique. */
  function html(text, sources, key) {
    function inline(s) {
      return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*\*/g, '').replace(/`([^`]+)`/g, '$1')
        .replace(/\[to be completed:?\s*([^\]]*)\]/gi, '<span class="ask-todo">To be completed: $1</span>')
        .replace(/\[(\d{1,2})\]/g, function (x, n) { var p = sources[n - 1]; return p ? '<a class="ask-cite" href="#' + key + '-' + n + '" data-n="' + n + '" aria-label="Source ' + n + ': ' + esc(p.title) + '">' + n + '</a>' : ''; })
        .replace(/\u0001/g, '<mark class="ask-bad" title="This figure is not in any of the sources">').replace(/\u0002/g, '</mark>')
        .replace(/\u0003/g, '<span class="ask-claim">').replace(/\u0004/g, '</span>');
    }
    var out = '', list = '';
    String(text).split('\n').forEach(function (l) {
      var m, t = l.trim();
      if ((m = t.match(/^(?:[-*•]|(\d{1,2})[.)])\s+(.*)/))) { var tag = m[1] ? 'ol' : 'ul'; if (list !== tag) { out += (list ? '</' + list + '>' : '') + '<' + tag + '>'; list = tag; } out += '<li>' + inline(m[2]) + '</li>'; return; }
      if (!t) return;
      if (list) { out += '</' + list + '>'; list = ''; }
      if ((m = t.match(/^#{1,4}\s+(.*)/)) || (m = t.match(/^\*\*([^*]+)\*\*:?$/))) out += '<h4>' + inline(m[1]) + '</h4>';
      else if (!/^[-_*]{3,}$/.test(t)) out += '<p>' + inline(t) + '</p>';
    });
    return out + (list ? '</' + list + '>' : '');
  }

  /* ── loading ───────────────────────────────────────────────────────────── */
  var loading;
  function load() {
    return loading || (loading = fetch('knowledge/library.json').then(function (r) { if (!r.ok) throw fail('library'); return r.json(); }).then(index).catch(function (e) { loading = null; throw e; }));
  }

  root.RGAsk = { index: index, search: search, words: words, norm: norm, stem: stem, figures: figures, tidy: tidy, check: check, extract: extract, shelve: shelve, audit: audit, request: request, html: html, esc: esc, load: load };
})(typeof window !== 'undefined' ? window : globalThis);
