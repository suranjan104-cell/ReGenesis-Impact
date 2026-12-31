/* Dot fields.

   One dot stands for one unit of something countable: a tonne, a factor, a
   disclosure requirement. This file knows nothing about what they mean. It
   holds a fixed set of dots, a list of layouts (where every dot sits, how big
   it is, whether it is flagged) and draws any point on the way from one
   layout to the next.

   WebGL when the browser has it, a 2D canvas when it does not. Both run the
   same easing, so a layout looks identical either way. No library. */
(function (root) {
  'use strict';

  var STAGGER = 0.42;                       // share of a move spent waiting

  function rng(seed) {                      // mulberry32: same dots every visit
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function ease(t) { return t < 0 ? 0 : t > 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10); }

  function cssColour(el, name) {
    var probe = document.createElement('i');
    probe.style.color = 'var(' + name + ')';
    probe.style.display = 'none';
    el.parentNode.appendChild(probe);
    var m = getComputedStyle(probe).color.match(/[\d.]+/g) || [0, 0, 0];
    probe.remove();
    return [m[0] / 255, m[1] / 255, m[2] / 255];
  }

  var VS = [
    'attribute vec4 a0;', 'attribute vec4 a1;', 'attribute vec3 aP;',
    'uniform vec2 uRes; uniform float uT, uDpr, uHi, uHiAmt, uPr, uPush, uDim;',
    'uniform vec2 uPtr;',
    'varying float vHeat; varying float vA; varying float vR;',
    'void main(){',
    '  float t=clamp((uT-aP.x*' + STAGGER + ')/(1.0-' + STAGGER + '),0.0,1.0);',
    '  t=t*t*t*(t*(t*6.0-15.0)+10.0);',
    '  vec2 p=mix(a0.xy,a1.xy,t); vec2 d=a1.xy-a0.xy;',
    '  p+=vec2(-d.y,d.x)*(aP.y-0.5)*0.42*sin(3.14159265*t);',
    '  vec2 q=p-uPtr; float m=length(q)+0.001; float f=max(0.0,1.0-m/uPr);',
    '  p+=q/m*f*f*uPush;',
    '  float same=uHi<-0.5?0.0:1.0-step(0.5,abs(aP.z-uHi));',
    '  float r=mix(a0.z,a1.z,t)*(1.0+same*uHiAmt*0.22);',
    '  vHeat=max(mix(a0.w,a1.w,t),same*uHiAmt); vA=1.0-uDim*(1.0-same)*uHiAmt; vR=r*uDpr;',
    '  gl_Position=vec4(p.x/uRes.x*2.0-1.0,1.0-p.y/uRes.y*2.0,0.0,1.0);',
    '  gl_PointSize=2.0*r*uDpr+2.0;',
    '}'].join('\n');
  var FS = [
    'precision mediump float;',
    'uniform vec3 uInk, uHeat; varying float vHeat; varying float vA; varying float vR;',
    'void main(){',
    '  float d=length(gl_PointCoord-0.5)*(2.0*vR+2.0);',
    '  float a=clamp(vR+0.5-d,0.0,1.0)*vA;',
    '  if(a<0.01) discard;',
    '  gl_FragColor=vec4(mix(uInk,uHeat,vHeat)*a,a);',
    '}'].join('\n');

  function Field(canvas, group, opt) {
    opt = opt || {};
    this.canvas = canvas;
    this.n = group.length;
    this.group = group;
    this.inkVar = opt.ink || '--dot';
    this.heatVar = opt.heat || '--heat';
    this.layouts = [];
    var r = rng(opt.seed || 7), P = this.props = new Float32Array(this.n * 3);
    for (var i = 0; i < this.n; i++) {
      P[i * 3] = opt.order ? opt.order(i, r) : r();
      P[i * 3 + 1] = r();
      P[i * 3 + 2] = group[i];
    }
    var gl = null;
    if (!opt.flat) try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    } catch (e) { gl = null; }
    if (gl && !this.initGL(gl)) gl = null;
    this.gl = gl;
    if (!gl) this.ctx = canvas.getContext('2d');
    this.colours();
  }

  Field.prototype.colours = function () {
    this.ink = cssColour(this.canvas, this.inkVar);
    this.heat = cssColour(this.canvas, this.heatVar);
  };

  Field.prototype.initGL = function (gl) {
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }
    var v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
    if (!v || !f) return false;
    var p = gl.createProgram();
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
    gl.useProgram(p);
    this.loc = {};
    var self = this;
    ['a0', 'a1', 'aP'].forEach(function (k) { self.loc[k] = gl.getAttribLocation(p, k); });
    ['uRes', 'uT', 'uDpr', 'uHi', 'uHiAmt', 'uPtr', 'uPr', 'uPush', 'uDim', 'uInk', 'uHeat']
      .forEach(function (k) { self.loc[k] = gl.getUniformLocation(p, k); });
    this.pBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.props, gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.bufs = [];
    return true;
  };

  Field.prototype.size = function (w, h) {
    // Two device pixels per CSS pixel is as fine as these dots need.
    var dpr = Math.min(2, Math.max(1, root.devicePixelRatio || 1));
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    if (this.gl) this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  };

  /* Layouts are Float32Arrays of x, y, radius, flag for every dot. */
  Field.prototype.set = function (list) {
    this.layouts = list;
    var gl = this.gl;
    if (!gl) return;
    for (var i = 0; i < list.length; i++) {
      if (!this.bufs[i]) this.bufs[i] = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs[i]);
      gl.bufferData(gl.ARRAY_BUFFER, list[i], gl.STATIC_DRAW);
    }
  };

  Field.prototype.draw = function (s) {
    this.last = s;
    if (this.gl) this.drawGL(s); else this.draw2D(s);
  };

  Field.prototype.drawGL = function (s) {
    var gl = this.gl, L = this.loc;
    function bind(buf, loc, n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
    }
    bind(this.bufs[s.a], L.a0, 4); bind(this.bufs[s.b], L.a1, 4); bind(this.pBuf, L.aP, 3);
    gl.uniform2f(L.uRes, this.w, this.h);
    gl.uniform1f(L.uT, s.t); gl.uniform1f(L.uDpr, this.dpr);
    gl.uniform1f(L.uHi, s.hi == null ? -1 : s.hi); gl.uniform1f(L.uHiAmt, s.hiAmt || 0);
    gl.uniform2f(L.uPtr, s.px == null ? -9999 : s.px, s.py == null ? -9999 : s.py);
    gl.uniform1f(L.uPr, s.pr || 60); gl.uniform1f(L.uPush, s.push || 0); gl.uniform1f(L.uDim, s.dim || 0);
    gl.uniform3fv(L.uInk, this.ink); gl.uniform3fv(L.uHeat, this.heat);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, this.n);
  };

  Field.prototype.at = function (i, s, out) {      // where dot i is right now
    var A = this.layouts[s.a], B = this.layouts[s.b], j = i * 4, P = this.props;
    var t = ease((s.t - P[i * 3] * STAGGER) / (1 - STAGGER));
    var dx = B[j] - A[j], dy = B[j + 1] - A[j + 1], k = (P[i * 3 + 1] - 0.5) * 0.42 * Math.sin(Math.PI * t);
    out[0] = A[j] + dx * t - dy * k;
    out[1] = A[j + 1] + dy * t + dx * k;
    out[2] = A[j + 2] + (B[j + 2] - A[j + 2]) * t;
    out[3] = A[j + 3] + (B[j + 3] - A[j + 3]) * t;
    return out;
  };

  Field.prototype.draw2D = function (s) {
    var c = this.ctx, d = this.dpr, o = [0, 0, 0, 0], self = this;
    function rgb(v) { return 'rgb(' + v.map(function (x) { return Math.round(x * 255); }).join(',') + ')'; }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, this.w, this.h);
    [0, 1].forEach(function (hot) {               // two passes, one path each
      c.fillStyle = rgb(hot ? self.heat : self.ink); c.beginPath();
      for (var i = 0; i < self.n; i++) {
        self.at(i, s, o);
        var same = s.hi != null && self.group[i] === s.hi && s.hiAmt > 0.5;
        if ((o[3] > 0.5 || same ? 1 : 0) !== hot) continue;
        var x = o[0], y = o[1];
        if (s.push && s.px != null) {
          var qx = x - s.px, qy = y - s.py, m = Math.sqrt(qx * qx + qy * qy) + 0.001, f = Math.max(0, 1 - m / s.pr);
          x += qx / m * f * f * s.push; y += qy / m * f * f * s.push;
        }
        c.moveTo(x + o[2], y); c.arc(x, y, o[2], 0, 6.2832);
      }
      c.fill();
    });
  };

  Field.prototype.nearest = function (x, y, max) {
    var s = this.last; if (!s) return -1;
    var o = [0, 0, 0, 0], best = -1, bd = max * max;
    for (var i = 0; i < this.n; i++) {
      this.at(i, s, o);
      var dx = o[0] - x, dy = o[1] - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  /* ── layouts ─────────────────────────────────────────────────────────── */

  /* Fill a piece of text with exactly n dots on a square grid. The grid step
     is searched for, so the count is the count: nothing is rounded to fit. */
  function text(str, font, box, n, order, align) {
    var S = 2, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = Math.max(1, Math.round(box.w * S)); c.height = Math.max(1, Math.round(box.h * S));
    g.font = font.replace('$', '200px');
    var m = g.measureText(str), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent;
    // Size to the figures; the comma's tail may hang below the box.
    var cap = g.measureText('0').actualBoundingBoxAscent;
    var k = Math.min(c.width / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft), c.height / (cap * 1.2)) * 200;
    g.font = font.replace('$', k + 'px');
    m = g.measureText(str); up = g.measureText('0').actualBoundingBoxAscent;
    var tw = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
    var ox = align === 'right' ? c.width - tw : 0;
    g.fillText(str, ox + m.actualBoundingBoxLeft, up);
    var px = g.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
    function pts(p) {
      var out = [], st = p * S;
      for (var y = st / 2; y < H; y += st) for (var x = ox + st / 2; x < W; x += st)
        if (px[((y | 0) * W + (x | 0)) * 4 + 3] > 127) out.push(x / S, y / S);
      return out;
    }
    var lo = 1, hi = 40, best = null, bp = 1;
    for (var i = 0; i < 26; i++) {
      var mid = (lo + hi) / 2, q = pts(mid);
      if (q.length / 2 >= n) { lo = mid; if (!best || q.length <= best.length) { best = q; bp = mid; } }
      else hi = mid;
    }
    if (!best) { best = pts(1); bp = 1; }
    var have = best.length / 2, r = rng(11), idx = [];
    for (i = 0; i < have; i++) idx.push(i);
    for (i = have - 1; i > 0; i--) { var j = (r() * (i + 1)) | 0, tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp; }
    var a = new Float32Array(n * 4), rad = bp * 0.415;
    for (i = 0; i < n; i++) {
      var s = idx[i % have], o = order ? order[i] : i;
      a[o * 4] = box.x + best[s * 2]; a[o * 4 + 1] = box.y + best[s * 2 + 1]; a[o * 4 + 2] = rad;
    }
    a.pitch = bp; a.width = tw / S; a.height = up / S;
    return a;
  }

  /* n points on a sunflower spiral: area is proportional to count. */
  function disc(cx, cy, n, pitch, put) {
    var c = pitch * 0.5642;
    for (var i = 0; i < n; i++) {
      var r = c * Math.sqrt(i + 0.5), t = i * 2.399963;
      put(i, cx + r * Math.cos(t), cy + r * Math.sin(t));
    }
  }
  function discRadius(n, pitch) { return pitch * 0.5642 * Math.sqrt(n); }

  function near(d, w) { return Math.max(0, 1 - Math.abs(d) / w); }
  /* Pictograms, as a radius for every point of a square board, -1 to 1 each
     way. The tools list animates them and brand/covers.mjs draws them still. */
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
    },
    /* The guides' own drawings. */
    phase: function (x, y) {                         // three groups, each starting later
      var b = Math.floor((y + 0.93) / 0.62), f = (y + 0.93) / 0.62 - b;
      if (b < 0 || b > 2 || f > 0.72) return 0;
      return x > -0.86 + b * 0.56 && x < 0.9 ? 1 - b * 0.24 : 0;
    },
    tiers: function (x, y) {                         // the index inside the exchange inside the economy
      var d = Math.hypot(x, y + 0.02), a = Math.hypot(x + 0.18, y - 0.2), b = Math.hypot(x + 0.3, y - 0.36);
      return b < 0.34 ? 1 : a < 0.62 ? 0.62 : d < 0.92 ? 0.32 : 0;
    },
    cats: function (x, y) {                          // fifteen categories
      var c = Math.floor((x + 0.95) / 0.38), r = Math.floor((y + 0.75) / 0.5), fx = (x + 0.95) / 0.38 - c, fy = (y + 0.75) / 0.5 - r;
      if (c < 0 || c > 4 || r < 0 || r > 2 || fx > 0.72 || fy > 0.72) return 0;
      return [1, 0.5, 0.42, 0.7, 0.42, 0.5, 0.42, 0.35, 0.6, 0.42, 0.9, 0.42, 0.35, 0.35, 0.8][r * 5 + c];
    },
    share: function (x, y) {                         // the part of a company a loan answers for
      var d = Math.hypot(x, y), a = Math.atan2(x, -y); if (a < 0) a += 6.2832;
      return d > 0.92 ? 0 : a < 1.9 ? 1 : 0.38;
    },
    pillars: function (x, y) {                       // four pillars and what they hold up
      if (y < -0.62 && y > -0.86) return Math.abs(x) < 0.92 ? 1 : 0;
      if (y > 0.72 && y < 0.9) return Math.abs(x) < 0.92 ? 1 : 0;
      var c = Math.floor((x + 0.9) / 0.48), f = (x + 0.9) / 0.48 - c;
      return c >= 0 && c < 4 && f < 0.56 && y > -0.52 && y < 0.62 ? 0.72 : 0;
    }
  };
  var HOT = { issb: [-0.26, -0.56], ghg: [-0.62, 0.62], esrs: [0, 0], climate: [-0.95, 0.25], tools: [-0.18, -0.18], credits: [0, 0], assurance: [-0.17, 0.5], advisor: [0.42, -0.2], imm: [0.75, -0.8],
    phase: [-0.82, -0.72], tiers: [-0.3, 0.36], cats: [0.75, 0.45], share: [0, 0], pillars: [-0.68, 0.02] };

  /* A square board of dots that draws one pictogram and moves to the next. */
  var calm = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: true };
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
    var dpr = Math.min(2, root.devicePixelRatio || 1);
    if (this.c.width !== Math.round(w * dpr)) { this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr); }
    var g = this.g, s = Math.min(w, h) / this.n, ox = (w - s * this.n) / 2, oy = (h - s * this.n) / 2, self = this;
    var ink = cssColour(this.c, '--dot'), heat = cssColour(this.c, '--heat');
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

  root.RGDots = { icons: ICON, hot: HOT, Board: Board, Field: Field, rng: rng, ease: ease, text: text, disc: disc, discRadius: discRadius, colour: cssColour };
})(window);
