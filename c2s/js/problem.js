// The Abstract's first animation (it replaces the clip media/clips/problem_*.mp4), drawn as vector shapes in an
// SVG, not on a canvas, so that text, tokens, grids and lines stay sharp at any zoom (user, 12-06). Only the nine
// sample pictures are bitmaps.
// The pictures (above) and the attention between the tokens (below) are on screen together (user, 12-06).
// Below, a row of queries and a row of keys start with a few tokens and all their pairs drawn faintly. Higher
// resolution refines the token grid inside every picture and adds tokens to both rows; longer duration piles frames
// up behind every video (never behind a still image) and adds tokens again; more capable is the third goal and only
// lights up (four tries at a picture for it were rejected). Then one query attends to every key, the highlight runs
// over every query, and the cost is O(N^2): more tokens with global attention is a large cost.
// Lengths are units of the 1920 x 762 view box. The shapes are built once; each frame only changes their attributes.
(function () {
  var svg = document.getElementById('problem-anim');
  if (!svg || !svg.createSVGRect) return;
  var NS = 'http://www.w3.org/2000/svg', XL = 'http://www.w3.org/1999/xlink';
  var VER = '?v=20261209g';
  var SLOTS = (window.C2S_SLOTS && window.C2S_SLOTS.problem) || {};   // moving tiles, listed in js/slots.js
  var W = 1920, H = 762, END = 12.2, HOLD = 15;
  var SERIF = "font-family:'Times New Roman',Times,serif;";

  // The block of each field: BW x GH.
  var BW = 460, GH = 258, GY = 142, TW = 230, TH = 129, RH = 178, GAP = 22, SW = (BW - GAP) / 2, SH = (GH - GAP) / 2;
  var CX = [330, 960, 1590];
  // video: true marks a tile that is a video (it gets frames behind it); the others in the first field are still images.
  var COLS = [
    { title: 'Image and video generation', tiles: [
      { im: 'gecko', label: 'MiniMax H3', x: 0, y: 0, w: SW, h: SH, video: true }, { im: 'ideogram', label: 'Ideogram 4', x: SW + GAP, y: 0, w: SW, h: SH },
      { im: 'flux3', label: 'FLUX 3', x: 0, y: SH + GAP, w: SW, h: SH }, { im: 'wan3', label: 'Wan 3', x: SW + GAP, y: SH + GAP, w: SW, h: SH, video: true }] },
    { title: 'World modeling', tiles: [
      { im: 'lingbot_space', label: 'LingBot-World', x: 0, y: 0, w: BW, h: TH },
      { im: 'cosmos', label: 'Cosmos-Predict2.5', x: 0, y: TH, w: TW, h: TH }, { im: 'lingbot_cat', label: 'LingBot-World', x: TW, y: TH, w: TW, h: TH }] },
    { title: 'Robotics', tiles: [
      { im: 'pi07', label: 'π 0.7', x: 0, y: 0, w: TW, h: RH }, { im: 'lingbot_va', label: 'LingBot-VA 2.0', x: TW, y: 0, w: TW, h: RH }] }
  ];
  // What is asked for; one bracket under the three phrases spans all three fields.
  var NEEDS = [{ text: 'Higher Resolution', x: 590 }, { text: 'Longer Duration', x: 960 }, { text: 'More Capable', x: 1320 }];
  var BX0 = 100, BX1 = 1820;

  // ---- timing (seconds) -----------------------------------------------------------------------------------------
  var T = {
    col: [0.0, 0.5, 1.0], grid: 1.7,
    batch: [[1.9, 2.9], [3.5, 4.7], [5.5, 6.9]],   // tokens arrive in the two rows: at first, with resolution, with duration
    need: [3.0, 5.0, 7.1],
    fine1: 3.3, fine2: 4.0,              // higher resolution: the grid is refined twice on every tile
    stack: 5.2, stackEnd: 6.3,           // longer duration: frames pile up behind every video
    one: 8.1, sweep: 9.2, sweepEnd: 11.0, cost: 11.1   // more capable lights up and rests; then the attention cost
  };
  var NTOK = 32, RX0 = 190, RX1 = 1830, TS = 30, QY = 492, KY = 632, PITCH = (RX1 - RX0 - TS) / (NTOK - 1);
  var FIRST = [12, 8, 0];   // the leftmost slot in use after each batch: the rows grow outwards from the middle

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ramp(t, a, d) { return clamp((t - a) / d); }
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function r2(v) { return Math.round(v * 100) / 100; }
  function tokenX(i) { return RX0 + i * PITCH; }

  // ---- building blocks ------------------------------------------------------------------------------------------
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(e);
    return e;
  }
  function set(e, k, v) { if (e['_' + k] === v) return; e['_' + k] = v; e.setAttribute(k, v); }   // touch the page only on change
  function op(e, v) { set(e, 'opacity', Math.round(clamp(v) * 1000) / 1000); }
  function text(str, x, y, style, parent, anchor) {
    var e = el('text', { x: x, y: y, style: SERIF + style, 'text-anchor': anchor || 'middle' }, parent);
    e.textContent = str;
    return e;
  }
  function gridD(x, y, w, h, nx) {
    var cell = w / nx, ny = Math.max(1, Math.round(h / cell)), d = '', k;
    for (k = 0; k <= nx; k++) d += 'M' + r2(x + k * cell) + ' ' + r2(y) + 'V' + r2(y + h);
    for (k = 0; k <= ny; k++) d += 'M' + r2(x) + ' ' + r2(y + k * h / ny) + 'H' + r2(x + w);
    return d;
  }
  // Three grids over one area (n, 2n and 4n cells across); the animation cross-fades between them.
  function grids(x, y, w, h, n, parent) {
    var out = [];
    for (var m = 1; m <= 4; m *= 2) {
      out.push(el('path', { d: gridD(x, y, w, h, n * m), fill: 'none', stroke: 'rgb(170,170,170)', 'stroke-width': w / (n * m) < 16 ? 1 : 1.5,
        opacity: 0, style: 'mix-blend-mode:difference' }, parent));
    }
    return out;
  }
  function slabs(x, y, w, h, count, dx, dy, parent) {   // frames behind a video, the farthest first
    var out = [];
    for (var k = count; k >= 1; k--) {
      out[k] = el('rect', { x: r2(x + k * dx + 0.5), y: r2(y - k * dy + 0.5), width: w - 1, height: h - 1, opacity: 0,
        style: 'fill:var(--p-slab);stroke:var(--p-slab-edge);stroke-width:1' }, parent);
    }
    return out;
  }

  while (svg.firstChild) svg.removeChild(svg.firstChild);
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

  // ---- header ---------------------------------------------------------------------------------------------------
  var bracket = el('path', { d: 'M' + BX0 + ' 62V52H' + BX1 + 'V62', fill: 'none', opacity: 0, style: 'stroke:var(--p-frame);stroke-width:1.5' });
  NEEDS.forEach(function (nd) {
    nd.gold = text(nd.text, nd.x, 34, 'font-weight:700;font-size:31px;fill:var(--p-gold)');
    nd.plain = text(nd.text, nd.x, 34, 'font-weight:700;font-size:31px;fill:var(--p-text)');
    op(nd.gold, 0); op(nd.plain, 0);
  });

  // ---- the three fields -----------------------------------------------------------------------------------------
  var chips = [];
  COLS.forEach(function (col, ci) {
    var x0 = CX[ci] - BW / 2, ph = ci === 2 ? RH : GH, py = GY + (GH - ph) / 2;
    col.g = el('g', { opacity: 0 });
    text(col.title, CX[ci], 98, 'font-weight:700;font-size:29px;fill:var(--p-text)', col.g);
    col.block = el('g', {}, col.g);
    col.slabs = []; col.grids = [];
    if (ci > 0) col.slabs.push({ list: slabs(x0, py, BW, ph, 7, 8, 4, col.block), n: 7 });   // world models and robot rollouts are videos
    col.tiles.forEach(function (tl) {
      var tx = x0 + tl.x, ty = py + tl.y;
      if (ci === 0 && tl.video) col.slabs.push({ list: slabs(tx, ty, tl.w, tl.h, 5, 4.2, 4, col.block), n: 5 });
      var im = el('image', { x: r2(tx), y: r2(ty), width: r2(tl.w), height: r2(tl.h), preserveAspectRatio: 'xMidYMid slice' }, col.block);
      // A tile that stands for a video moves: if js/slots.js names an animated picture for it, that plays in the tile;
      // until then, or if the file does not load, the still picture is shown (user, 12-07).
      var still = 'media/problem/' + tl.im + '.jpg' + VER, moving = SLOTS[tl.im] ? SLOTS[tl.im] + '?v=' + (window.C2S_SLOTS_VER || '') : '';
      function put(url) { im.setAttribute('href', url); im.setAttributeNS(XL, 'xlink:href', url); }
      if (moving) im.addEventListener('error', function () { if (moving) { moving = ''; put(still); } });
      put(moving || still);
      var bg = el('rect', { x: r2(tx), y: r2(ty), width: 72, height: 27, fill: 'rgba(0,0,0,0.62)' }, col.block);
      var tt = text(tl.label, r2(tx + 8), r2(ty + 19.5), 'font-weight:700;font-size:17px;fill:#fff', col.block, 'start');
      chips.push([bg, tt]);
      if (ci === 0) {   // separate tiles: each has its own grid and frame
        col.grids.push(grids(tx, ty, tl.w, tl.h, 4, col.block));
        el('rect', { x: r2(tx + 0.5), y: r2(ty + 0.5), width: r2(tl.w - 1), height: r2(tl.h - 1), fill: 'none', style: 'stroke:var(--p-frame);stroke-width:1' }, col.block);
      }
    });
    if (ci > 0) {
      col.grids.push(grids(x0, py, BW, ph, 8, col.block));
      el('rect', { x: x0 + 0.5, y: py + 0.5, width: BW - 1, height: ph - 1, fill: 'none', style: 'stroke:var(--p-frame);stroke-width:1' }, col.block);
    }
  });
  function fitChips() {
    chips.forEach(function (c) { var w = 72; try { w = Math.max(c[1].getComputedTextLength() + 16, 72); } catch (e) {} c[0].setAttribute('width', r2(w)); });
  }

  // ---- the two rows ---------------------------------------------------------------------------------------------
  // The 32 tokens by slot (left to right in the final rows). batch: when it arrives; (x, y): the picture cell it
  // leaves from (the third batch leaves from the frames behind a video); s, d: start and length of its flight.
  var TOK = [], VID = [[0, 0, SW, SH], [SW + GAP, SH + GAP, SW, SH]];   // the first field's two video tiles
  (function () {
    // in each batch the slots next to the tokens already there fill first, so the rows grow outwards
    var slots = [[15, 16, 14, 17, 13, 18, 12, 19], [11, 20, 10, 21, 9, 22, 8, 23], [7, 24, 6, 25, 5, 26, 4, 27, 3, 28, 2, 29, 1, 30, 0, 31]];
    for (var b = 0; b < 3; b++) for (var j = 0; j < slots[b].length; j++) {
      var slot = slots[b][j], c = j % 3, gx = CX[c] - BW / 2, gh = c === 2 ? RH : GH, gy = GY + (GH - gh) / 2, x, y;
      if (b === 2) {   // from the frames behind
        var k = 2 + Math.floor(rnd(slot + 3) * 4);
        if (c === 0) { var v = VID[j % 2]; x = gx + v[0] + rnd(slot) * (v[2] - TS) + k * 4.2; y = gy + v[1] - k * 4 + rnd(slot + 7) * 30; }
        else { x = gx + rnd(slot) * (BW - TS) + k * 8; y = gy - k * 4 + rnd(slot + 7) * 40; }
      } else { x = gx + Math.floor(rnd(slot) * 8) * (BW / 8) + (BW / 8 - TS) / 2; y = gy + Math.floor(rnd(slot + 50) * 4) * (gh / 4.6) + 6; }
      var span = T.batch[b][1] - T.batch[b][0], d = span * 0.6;
      TOK[slot] = { batch: b, x: x, y: y, s: T.batch[b][0] + (j / slots[b].length) * (span - d) + rnd(slot + 9) * 0.06, d: d };
    }
  })();

  var rowsG = el('g', {});
  var webFull = el('path', { fill: 'none', d: '', style: 'stroke:var(--p-line);stroke-width:1' }, rowsG), webKey = '';
  var webPart = [], qR = [], kR = [], i;
  for (i = 0; i < NTOK; i++) webPart.push(el('path', { fill: 'none', d: '', opacity: 0, style: 'stroke:var(--p-line);stroke-width:1' }, rowsG));
  var fanP = el('path', { fill: 'none', d: '', opacity: 0, style: 'stroke:var(--p-gold);stroke-width:1.4' }, rowsG);
  for (i = 0; i < NTOK; i++) {
    qR.push(el('rect', { width: TS, height: TS, opacity: 0, style: 'fill:var(--p-tok)' }, rowsG));
    kR.push(el('rect', { width: TS, height: TS, opacity: 0, style: 'fill:var(--p-tok)' }, rowsG));
  }
  var goldR = el('rect', { y: QY, width: TS, height: TS, opacity: 0, style: 'fill:var(--p-gold)' }, rowsG);
  var ROWLAB = 'font-weight:700;font-style:italic;font-size:27px;fill:var(--p-text)';
  var labQ = text('queries', 0, QY + TS / 2 + 9, ROWLAB, rowsG, 'end'), labK = text('keys', 0, KY + TS / 2 + 9, ROWLAB, rowsG, 'end');
  op(labQ, 0); op(labK, 0);

  // caption: "self-attention" from the moment the rows are there, "cost O(N^2)" at the end
  var CY = 720, BIG = 'font-weight:700;font-size:46px;fill:var(--p-gold);white-space:pre';
  var cA = text('self-attention', 0, CY, 'font-weight:700;font-size:34px;fill:var(--p-text)', svg, 'start');
  var cB = text(' cost', 0, CY, 'font-weight:700;font-size:34px;fill:var(--p-text);white-space:pre', svg, 'start');
  var cO = text('O(', 0, CY + 3, BIG, svg, 'start'), cN = text('N²', 0, CY + 3, BIG + ';font-style:italic', svg, 'start'), cE = text(')', 0, CY + 3, BIG, svg, 'start');
  var nI = text('N', W / 2 - 78, 752, 'font-style:italic;font-size:21px;fill:var(--p-dim)', svg, 'middle');
  var nT = text(': number of tokens', W / 2 - 70, 752, 'font-size:21px;fill:var(--p-dim)', svg, 'start');
  cB.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
  var CAP = [cA, cB, cO, cN, cE, nI, nT], cw = { a: 215, b: 70, o: 46, n: 52, e: 15 };
  CAP.forEach(function (e) { op(e, 0); });
  function measure() {
    try {
      cw = { a: cA.getComputedTextLength() || cw.a, b: cB.getComputedTextLength() || cw.b, o: cO.getComputedTextLength() || cw.o,
             n: cN.getComputedTextLength() || cw.n, e: cE.getComputedTextLength() || cw.e };
    } catch (e) {}
    fitChips();
  }

  function fanD(q) {
    var x = r2(tokenX(q) + TS / 2), d = '';
    for (var k = 0; k < NTOK; k++) d += 'M' + x + ' ' + (QY + TS + 2) + 'L' + r2(tokenX(k) + TS / 2) + ' ' + (KY - 2);
    return d;
  }

  function applyTheme() {
    var dark = document.body.classList.contains('dark-mode');
    var C = dark ? { text: '#f2f2f2', dim: 'rgba(242,242,242,0.6)', gold: '#f0a53a', tok: '#d0d0d0', line: 'rgba(255,255,255,0.13)', slab: '#3a3a3a', 'slab-edge': 'rgba(255,255,255,0.45)', frame: 'rgba(255,255,255,0.35)' }
                 : { text: '#111111', dim: 'rgba(17,17,17,0.6)', gold: '#b8860b', tok: '#444444', line: 'rgba(0,0,0,0.10)', slab: '#d9d9d9', 'slab-edge': 'rgba(0,0,0,0.4)', frame: 'rgba(0,0,0,0.3)' };
    for (var k in C) svg.style.setProperty('--p-' + k, C[k]);
  }

  // ---- one moment of the animation --------------------------------------------------------------------------------
  function draw(t) {
    var i, k, c;
    // header
    for (i = 0; i < NEEDS.length; i++) {
      var na = ramp(t, T.need[i], 0.35), later = i < 2 ? ramp(t, T.need[i + 1], 0.4) : ramp(t, T.one, 0.4);
      op(NEEDS[i].gold, na * (1 - later)); op(NEEDS[i].plain, na * later);
      if (i === 0) op(bracket, na * 0.75);
    }
    // fields
    var ga = ramp(t, T.grid, 0.6) * 0.9;
    var f1 = ease(ramp(t, T.fine1, 0.5)), f2 = ease(ramp(t, T.fine2, 0.5));   // higher resolution
    var grow = ease(ramp(t, T.stack, T.stackEnd - T.stack));                  // longer duration
    for (c = 0; c < 3; c++) {
      var col = COLS[c], a = ease(ramp(t, T.col[c], 0.6));
      op(col.g, a);
      set(col.block, 'transform', 'translate(0 ' + r2((1 - a) * 14) + ')');
      for (i = 0; i < col.grids.length; i++) {
        op(col.grids[i][0], ga * (1 - f1)); op(col.grids[i][1], ga * f1 * (1 - f2)); op(col.grids[i][2], ga * f2 * 0.8);
      }
      for (i = 0; i < col.slabs.length; i++) {
        var sl = col.slabs[i], depth = grow * sl.n;
        for (k = 1; k <= sl.n; k++) op(sl.list[k], clamp(depth - (k - 1)));
      }
    }
    // rows: every token leaves a picture as a pair, one square for the queries and its twin for the keys
    var w = [], full = [], key = '';
    for (i = 0; i < NTOK; i++) {
      var tk = TOK[i], p = ramp(t, tk.s, tk.d), e = ease(p);
      w[i] = ramp(t, tk.s + tk.d, 0.3);
      if (w[i] >= 1) { full.push(i); key += i + ','; }
      var x = r2(tk.x + (tokenX(i) - tk.x) * e), lift = Math.sin(Math.PI * e) * 22, al = Math.min(1, p * 5);
      set(qR[i], 'x', x); set(kR[i], 'x', x);
      set(qR[i], 'y', r2(tk.y + (QY - tk.y) * e - lift)); set(kR[i], 'y', r2(tk.y + (KY - tk.y) * e - lift));
      op(qR[i], al); op(kR[i], al);
    }
    if (key !== webKey) {   // all pairs between the tokens that have landed
      webKey = key;
      var d = '';
      for (i = 0; i < full.length; i++) for (k = 0; k < full.length; k++) {
        d += 'M' + r2(tokenX(full[i]) + TS / 2) + ' ' + (QY + TS + 2) + 'L' + r2(tokenX(full[k]) + TS / 2) + ' ' + (KY - 2);
      }
      set(webFull, 'd', d);
    }
    for (i = 0; i < NTOK; i++) {   // the lines of a token that has just landed fade in
      if (w[i] <= 0 || w[i] >= 1) { if (webPart[i]._opacity !== 0) { op(webPart[i], 0); set(webPart[i], 'd', ''); } continue; }
      var pd = '', xi = r2(tokenX(i) + TS / 2);
      for (k = 0; k < NTOK; k++) {
        if (w[k] <= 0) continue;
        var xk = r2(tokenX(k) + TS / 2);
        pd += 'M' + xi + ' ' + (QY + TS + 2) + 'L' + xk + ' ' + (KY - 2);
        if (w[k] >= 1) pd += 'M' + xk + ' ' + (QY + TS + 2) + 'L' + xi + ' ' + (KY - 2);
      }
      set(webPart[i], 'd', pd); op(webPart[i], w[i]);
    }
    // the names of the two rows, at the left end of the rows; they move out ahead of the tokens about to land
    var la = ramp(t, T.batch[0][1] - 0.3, 0.4);
    var g1 = ease(ramp(t, T.batch[1][0], (T.batch[1][1] - T.batch[1][0]) * 0.45)), g2 = ease(ramp(t, T.batch[2][0], (T.batch[2][1] - T.batch[2][0]) * 0.45));
    var left = r2(tokenX(FIRST[0]) + (tokenX(FIRST[1]) - tokenX(FIRST[0])) * g1 + (tokenX(FIRST[2]) - tokenX(FIRST[1])) * g2 - 22);
    set(labQ, 'x', left); set(labK, 'x', left); op(labQ, la); op(labK, la);
    // the cost: one query attends to every key; then the highlight runs over every query
    var REST = 14, cur = REST, curA = 0;
    if (t >= T.one) {
      if (t < T.sweep) curA = ramp(t, T.one, 0.35) * (1 - ramp(t, T.sweep - 0.25, 0.25));
      else if (t < T.sweepEnd) { cur = Math.min(NTOK - 1, Math.floor(ramp(t, T.sweep, T.sweepEnd - T.sweep) * NTOK)); curA = 1; }
      else curA = ramp(t, T.cost, 0.5);
    }
    if (fanP._q !== cur) { fanP._q = cur; fanP.setAttribute('d', fanD(cur)); goldR.setAttribute('x', r2(tokenX(cur))); }
    op(fanP, 0.85 * curA); op(goldR, curA);
    // caption
    var ca = ramp(t, T.batch[0][1], 0.4), cost = ramp(t, T.cost, 0.5);
    var total = cw.a + cost * (cw.b + 26 + cw.o + cw.n + cw.e), cx = W / 2 - total / 2, ox = cx + cw.a + cw.b + 26;
    set(cA, 'x', r2(cx)); set(cB, 'x', r2(cx + cw.a)); set(cO, 'x', r2(ox)); set(cN, 'x', r2(ox + cw.o)); set(cE, 'x', r2(ox + cw.o + cw.n));
    op(cA, ca); op(cB, cost); op(cO, cost); op(cN, cost); op(cE, cost); op(nI, cost); op(nT, cost);
  }

  // ---- playing: only while on screen, from the start each time it comes into view; rests on the last frame --------
  var t0 = 0, raf = 0, hold = 0, inView = false, tNow = END, still = false;
  try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  function frame(now) {
    raf = 0;
    if (!t0) t0 = now;
    tNow = (now - t0) / 1000;
    if (tNow >= END) { tNow = END; draw(END); hold = setTimeout(function () { if (inView) play(); }, HOLD * 1000); return; }
    draw(tNow);
    raf = requestAnimationFrame(frame);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(hold); }
  function play() { stop(); if (still) { tNow = END; draw(END); return; } t0 = 0; raf = requestAnimationFrame(frame); }
  function redraw() { applyTheme(); measure(); if (!raf) draw(tNow); }

  new IntersectionObserver(function (en) {
    inView = en[0].isIntersecting;
    if (inView) play(); else stop();
  }, { threshold: 0.4 }).observe(svg);
  svg.addEventListener('click', play);
  window.addEventListener('c2s-theme', redraw);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);
  svg.c2sSeek = function (s) { stop(); tNow = s; draw(s); };   // for checking a single moment by hand
  redraw();
})();
