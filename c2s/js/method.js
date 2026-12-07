/* Method animations, in the structure of the two recorded clips they replace (media/clips/method, media/clips/sched).
   1. #anim-stage, an SVG: one denoising pass. The painting grows inside its full-resolution frame and the frames of
      the video, drawn as slabs stacked along time, grow in size and number, while the attention window of a marked
      token closes in on it. Vector shapes, so it stays sharp when zoomed; no numbers are shown.
   2. #anim-sched: SVG plots beside the equations in HTML. The power spectra of images and videos, the spectrogram
      and the uncertainty map of the image model, each heat map one gradient column per denoising step. As in the
      recorded clip, the noise floor sinks through the spectra while the spectrogram fills in under the coarse
      schedule, its equations appear, then the same for the uncertainty map and the sparse schedule.
   - The resolution and the attention window at every step come from the per-step tables in method-data.js,
     produced by running the schedule code of the paper's runs (FLUX 3 Image Klein 4096^2; WAN 2.2 A14B 720p).
   - The spectra, the spectrogram and the two schedule curves follow the paper's method figure.
   - The pictures on the stage are illustrations: blurred to the highest active frequency, under fading noise. */
(function () {
  'use strict';
  var DATA = window.C2S_METHOD; if (!DATA) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stageEl = document.getElementById('anim-stage'), schedRoot = document.getElementById('anim-sched');
  if (!stageEl && !schedRoot) return;
  var VER = '?v=20261210c';

  // ---------------------------------------------------------------- helpers
  function css(name, fb) { var v = getComputedStyle(document.body).getPropertyValue(name).trim(); return v || fb; }
  function theme() {
    var dark = document.body.classList.contains('dark-mode');
    return { dark: dark, text: css('--color-text', '#111'), sub: css('--color-text-secondary', '#666'), line: css('--anim-line', '#ccc'),
      coarse: css('--k-coarse', '#2563eb'), sparse: css('--k-sparse', '#e0532f'), win: css('--k-window', '#e0532f'),
      sp: dark ? '#c9a3e6' : '#7b3294', tm: dark ? '#5fd3a6' : '#00845a', plot: dark ? '#0b0f14' : '#ffffff' };
  }
  function ramp(stops) {
    return function (v) {
      v = Math.max(0, Math.min(1, v)); var x = v * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i, a = stops[i], b = stops[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };
  }
  var INFERNO = ramp([[0, 0, 4], [31, 12, 72], [85, 15, 109], [136, 34, 106], [186, 54, 85], [227, 89, 51], [249, 140, 10], [249, 201, 50], [252, 255, 164]]);
  var CIVIDIS = ramp([[0, 34, 78], [18, 53, 112], [59, 73, 108], [87, 93, 109], [112, 113, 115], [138, 134, 120], [165, 156, 116], [195, 179, 105], [225, 204, 85], [254, 232, 56]]);
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ---------------------------------------------------------------- schedule math
  function master(mode, i) { var m = DATA[mode], u = 1 - i / m.nsteps; return m.shift * u / (1 + (m.shift - 1) * u); }
  function stepOf(mode, t) { var m = DATA[mode]; return m.nsteps * (1 - t / (m.shift - (m.shift - 1) * t)); }
  function tCoarse(P, d) { var q = P * (1 + P - d); return q <= 0 ? 1 : 1 / (1 + Math.sqrt(d / q)); }
  function tSparse(P, e) { return 1 / (1 + Math.sqrt((1 - e) / (e * P))); }
  function pActive(t, d) { if (t >= 1) return Infinity; var s2 = Math.pow(t / (1 - t), 2); return (-(1 - d) + Math.sqrt((1 - d) * (1 - d) + 4 * d * s2)) / 2; }
  function pResolved(t, e) { if (t >= 1) return Infinity; return Math.pow(t / (1 - t), 2) * (1 - e) / e; }
  function wActive(t, d, A, beta) { var p = pActive(t, d); return p === Infinity ? 0 : Math.pow(A / p, 1 / beta); }
  // where `mode` stands after the fraction fr of its denoising steps: step i, and x - i on the way to step i + 1
  function at(mode, fr, done) { var n = DATA[mode].nsteps, x = done ? n : fr * n, i = Math.min(n - 1, Math.floor(x)); return { mode: mode, n: n, i: i, x: x, fr: done ? 0 : x - i, done: done }; }
  function mix(steps, c, key) { var a = steps[c.i][key], b = steps[Math.min(steps.length - 1, c.i + 1)][key]; return a + (b - a) * c.fr; }

  // ---------------------------------------------------------------- a clock per animation
  // u runs from 0 (pure noise) to 1 (finished) in `run` seconds, holds for `hold` seconds, and starts again.
  function makeClock(run, hold, draw, once) {   // once: play one time, then rest on the last frame until a click
    var K = { u: reduce ? 1 : 0, playing: !reduce, visible: false, raf: 0, last: 0, held: false };
    function tick(ts) {
      K.raf = 0; if (!K.playing || !K.visible) return;
      var dt = K.last ? Math.min(100, ts - K.last) : 16; K.last = ts;
      K.u += dt / 1000 / run;
      if (once && K.u >= 1) { K.u = 1; K.held = true; K.playing = false; draw(); return; }
      if (K.u >= 1 + hold / run) K.u = 0;
      if (K.u < 1) { K.held = false; draw(); } else if (!K.held) { K.held = true; draw(); }   // nothing moves during the hold
      K.raf = requestAnimationFrame(tick);
    }
    K.kick = function () { if (!K.raf && K.playing && K.visible) { K.last = 0; K.raf = requestAnimationFrame(tick); } };
    K.watch = function (node) {
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (e) { K.visible = e.isIntersecting; if (K.visible) { draw(); K.kick(); } }); }, { threshold: 0.05 }).observe(node);
      else { K.visible = true; draw(); K.kick(); }
    };
    return K;
  }
  var redraws = [];

  // ================================================================ 1. the stage (SVG)
  if (stageEl) (function () {
    var NS = 'http://www.w3.org/2000/svg', XL = 'http://www.w3.org/1999/xlink', svg = stageEl;
    function el(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; }
    function set(e, k, v) { v = String(v); if (e['_' + k] !== v) { e['_' + k] = v; e.setAttribute(k, v); } }
    function href(e, url) { if (e._href !== url) { e._href = url; e.setAttribute('href', url); e.setAttributeNS(XL, 'xlink:href', url); } }
    function show(e, on) { set(e, 'display', on ? 'inline' : 'none'); }
    function f1(v) { return Math.round(v * 10) / 10; }
    // The pictures and their noise are drawn exactly like the speed races (js/race.js), which follow the recorded
    // results clips (user, 12-07): on a canvas under the SVG, each picture blurred (34 n^1.6 clip pixels), a gray veil
    // of opacity 0.8 n^1.5 and gray specks, n = 1 - progress. The specks drift on their own (0.16 of the picture a
    // second at most), 2 to 5 clip pixels, grays 40 to 255; the image counts as the races' square picture (380 clip
    // pixels, 6400 n specks) and each video frame as their video (460 x 259 clip pixels, 6000 n specks), so a thin frame
    // gets the same number of specks per area. The SVG above keeps the outlines, the shading, the windows and the labels.
    var GR = [];
    (function () { for (var i = 0; i < 6400; i++) GR.push({ x: Math.random(), y: Math.random(), vx: 0.32 * (Math.random() - 0.5), vy: 0.32 * (Math.random() - 0.5), s: 2 + 3 * Math.random(), g: Math.floor(40 + 215 * Math.random()) }); })();
    var REF_I = { w: 380, h: 380, n: 6400 }, REF_V = { w: 460, h: 259, n: 6000 };
    // one picture into the w x h box of the current transform (local units); dw x dh: its size in figure units;
    // m: figure units per local unit; U: canvas pixels per figure unit
    function stageTile(c, img, w, h, dw, dh, q, tt, m, U, ref) {
      var n = 1 - q, unit = dw / ref.w, blur = 34 * Math.pow(n, 1.6) * unit * U, pad = 34 * Math.pow(n, 1.6) * unit / m * 2;
      c.fillStyle = '#777'; c.fillRect(0, 0, w, h);
      if (img && img.complete && img.naturalWidth) {
        c.save(); c.filter = blur > 0.3 ? 'blur(' + blur.toFixed(1) + 'px)' : 'none';
        c.drawImage(img, -pad, -pad, w + 2 * pad, h + 2 * pad); c.restore(); c.filter = 'none';
      }
      if (n <= 0) return;
      c.fillStyle = 'rgba(119,119,119,' + (0.8 * Math.pow(n, 1.5)).toFixed(3) + ')'; c.fillRect(0, 0, w, h);
      var cnt = Math.min(GR.length, Math.floor(ref.n * n * (dh / dw) / (ref.h / ref.w))), z0 = unit / m;
      for (var i = 0; i < cnt; i++) {
        var g = GR[i], px = ((g.x + g.vx * tt) % 1 + 1) % 1, py = ((g.y + g.vy * tt) % 1 + 1) % 1, z = g.s * z0;
        c.fillStyle = 'rgba(' + g.g + ',' + g.g + ',' + g.g + ',0.85)'; c.fillRect(px * w, py * h, z, z);
      }
    }

    // ---- geometry (viewBox 0 -34 1040 474): the image and the video take the width, the legend sits under them
    var IMG = { x: 110, y: 30, s: 340, px: 512, qu: 0.623, qv: 0.523 };                // full-resolution frame of the image; the marked token is the pearl
    var STK = { cx: 700, yb: 350, yt: 50, W: 300, SH: 60, HS: 40, pw: 1200, ph: 160, qu: 0.63, qv: 0.48 };   // slabs: width, shear, height; the marked token is the fox's eye
    var NF = 13, KM = 4;                                                               // pictures cut from the video; slabs -KM..KM around the middle one

    var defs = el('defs', {});

    // ---- the image
    var frame = el('rect', { x: IMG.x, y: IMG.y, width: IMG.s, height: IMG.s, fill: 'none', 'stroke-width': 1.4, 'stroke-dasharray': '6 6' });
    var imgI = new Image(); imgI.src = 'media/method/image.jpg?v=20261206m';
    var cvs = document.createElement('canvas'); cvs.className = 'stage-canvas'; cvs.setAttribute('aria-hidden', 'true'); svg.parentNode.insertBefore(cvs, svg);
    imgI.addEventListener('load', function () { draw(); });
    var shI = el('path', { fill: 'rgba(0,0,0,.5)', 'fill-rule': 'evenodd' });
    var edgeI = el('rect', { fill: 'none', 'stroke-width': 2.4, 'stroke-dasharray': '9 6' });
    var winI = el('rect', { fill: 'none', 'stroke-width': 2.4 });
    var dotI = el('circle', { r: 4.2 });

    // ---- the video: slabs from the first frame (bottom) to the last (top)
    var gPrism = el('g', { fill: 'none', 'stroke-width': 1.4, 'stroke-dasharray': '6 5' }), prism = [0, 1, 2, 3].map(function () { return el('line', {}, gPrism); });
    var slabs = [];
    for (var k = -KM; k <= KM; k++) {
      var g = el('g', {});
      slabs.push({ k: k, g: g, shade: el('path', { fill: 'rgba(0,0,0,.5)', 'fill-rule': 'evenodd' }, g), edge: el('path', { fill: 'none', 'stroke-width': 1.6, 'stroke-dasharray': '7 5' }, g), win: el('path', { fill: 'none', 'stroke-width': 1.5 }, g) });
    }
    var gBox = el('g', { fill: 'none', 'stroke-width': 2.2 }), boxV = [0, 1, 2, 3].map(function () { return el('line', {}, gBox); }), faces = [el('path', {}, gBox), el('path', {}, gBox)];
    var dotV = el('circle', { r: 4.2 });

    // ---- the time axis and the legend
    var axis = el('g', { fill: 'none', 'stroke-width': 1.6 });
    el('line', { x1: 914, y1: 366, x2: 914, y2: 78 }, axis); el('path', { d: 'M907 90 L914 76 L921 90' }, axis);
    var tTime = el('text', { x: 914, y: 60, 'text-anchor': 'middle', 'font-size': 21 }); tTime.textContent = 'time';
    var legBox = el('rect', { x: 392, y: 398, width: 22, height: 22, fill: 'none', 'stroke-width': 2 }), legDot = el('circle', { cx: 403, cy: 409, r: 3.4 });
    var legTxt = el('text', { x: 425, y: 415, 'font-size': 17 }); legTxt.appendChild(document.createTextNode('attention window for token '));   // "token" named (user, 12-07)
    var legEnd = el('tspan', { 'font-size': 14, dy: -1 }, legTxt); legEnd.textContent = '●';
    var tImg = el('text', { x: IMG.x + IMG.s / 2, y: -8, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 600 }); tImg.textContent = 'Image';
    var tVid = el('text', { x: STK.cx, y: -8, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 600 }); tVid.textContent = 'Video';
    var sepIV = el('line', { x1: 485, y1: -28, x2: 485, y2: 384, 'stroke-width': 1.2 });   // a bar between the image and the video (user, 12-07)
    var wrap = svg.parentNode, play = wrap.querySelector('.play-btn'), scrub = wrap.querySelector('.scrub'), shown = {};

    var pics = []; for (var q = 0; q < NF; q++) pics.push('media/method/fox/s' + (q < 10 ? '0' : '') + q + '.jpg' + VER);   // already squashed to the slab's shape, so the browser only shears them
    var picIm = pics.map(function (u) { var im = new Image(); im.src = u; im.addEventListener('load', function () { draw(); }); return im; });   // fetched ahead

    // a point of the frame at height hg (0 bottom .. 1 top) of the stack, the frame drawn at scale sc
    function P(hg, u, v, sc) { return [STK.cx + ((u - 0.5) * STK.W + (0.5 - v) * STK.SH) * sc, STK.yb + (STK.yt - STK.yb) * hg + (v - 0.5) * STK.HS * sc]; }
    function quad(hg, u0, v0, u1, v1, sc) { var a = P(hg, u0, v0, sc), b = P(hg, u1, v0, sc), c = P(hg, u1, v1, sc), d = P(hg, u0, v1, sc); return 'M' + f1(a[0]) + ' ' + f1(a[1]) + 'L' + f1(b[0]) + ' ' + f1(b[1]) + 'L' + f1(c[0]) + ' ' + f1(c[1]) + 'L' + f1(d[0]) + ' ' + f1(d[1]) + 'Z'; }
    function line(l, a, b) { set(l, 'x1', f1(a[0])); set(l, 'y1', f1(a[1])); set(l, 'x2', f1(b[0])); set(l, 'y2', f1(b[1])); }

    var K = makeClock(4.5, 1.5, draw);   // one pass in 4.5 s (was 5.5 s; user, 12-07: a little faster)
    function draw() {
      var T = theme(), done = K.u >= 1, ci = at('image', K.u, done), cv = at('video', K.u, done);
      set(frame, 'stroke', T.line); set(gPrism, 'stroke', T.coarse); set(axis, 'stroke', T.text); set(tTime, 'fill', T.text); set(tImg, 'fill', T.text); set(tVid, 'fill', T.text); set(sepIV, 'stroke', T.line);
      set(legBox, 'stroke', T.win); set(legDot, 'fill', T.win); set(legTxt, 'fill', T.text); set(legEnd, 'fill', T.win);
      set(edgeI, 'stroke', T.coarse); set(winI, 'stroke', T.win); set(dotI, 'fill', T.win); set(gBox, 'stroke', T.win); set(dotV, 'fill', T.win);

      // The stage is a schematic in space since 12-07 (user): the spatial resolution grows and the spatial window shrinks
      // evenly over the whole pass, from the real schedule's first values to its last ones (in time the video follows the real schedule). The real schedules hold the first resolution
      // for about a third of the steps and localize late; they are what the second figure shows, step by step.
      var q = done ? 1 : clamp(K.u, 0, 1), tn = performance.now() / 1000;
      // the canvas lies exactly under the SVG and maps the same viewBox (0 -34 1040 474)
      var cw = svg.clientWidth, ch = svg.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (!cw || !ch) return;
      cvs.style.left = svg.offsetLeft + 'px'; cvs.style.top = svg.offsetTop + 'px'; cvs.style.width = cw + 'px'; cvs.style.height = ch + 'px';
      if (cvs.width !== Math.round(cw * dpr) || cvs.height !== Math.round(ch * dpr)) { cvs.width = Math.round(cw * dpr); cvs.height = Math.round(ch * dpr); }
      var C = cvs.getContext('2d'), U = cw * dpr / 1040;
      C.setTransform(1, 0, 0, 1, 0, 0); C.clearRect(0, 0, cvs.width, cvs.height);
      function span(steps, key) { var a = steps[0][key], b = steps[steps.length - 1][key]; return a + (b - a) * q; }
      // ---- image
      var DI = DATA.image, gs = span(DI.steps, 'g'), wI = Math.min(gs, span(DI.steps, 'w'));
      var s = IMG.s * gs / 256, ix = IMG.x + (IMG.s - s) / 2, iy = IMG.y + (IMG.s - s) / 2;
      C.save(); C.setTransform(U, 0, 0, U, ix * U, (iy + 34) * U);
      C.beginPath(); C.rect(0, 0, s, s); C.clip();
      stageTile(C, imgI, s, s, s, s, q, tn, 1, U, REF_I);
      C.restore();
      var ws = s * wI / gs, qx = ix + s * IMG.qu, qy = iy + s * IMG.qv, wx = clamp(qx - ws / 2, ix, ix + s - ws), wy = clamp(qy - ws / 2, iy, iy + s - ws);
      set(shI, 'd', ws < s - 0.5 ? 'M' + f1(ix) + ' ' + f1(iy) + 'h' + f1(s) + 'v' + f1(s) + 'h' + f1(-s) + 'Z M' + f1(wx) + ' ' + f1(wy) + 'h' + f1(ws) + 'v' + f1(ws) + 'h' + f1(-ws) + 'Z' : '');
      set(edgeI, 'x', f1(ix)); set(edgeI, 'y', f1(iy)); set(edgeI, 'width', f1(s)); set(edgeI, 'height', f1(s));
      set(winI, 'x', f1(wx)); set(winI, 'y', f1(wy)); set(winI, 'width', f1(ws)); set(winI, 'height', f1(ws));
      set(dotI, 'cx', f1(qx)); set(dotI, 'cy', f1(qy));

      // ---- video: 3 slabs at 11 latent frames, 7 at 21, evenly spaced over the same duration; new ones come in at both ends
      var DV = DATA.video, Ff = mix(DV.steps, cv, 'f'), hs = span(DV.steps, 'h'), wsx = span(DV.steps, 'w'), sc = hs / 45;
      var nS = 3 + 4 * clamp((Ff - 11) / 10, 0, 1), d = 1 / (nS - 1);
      var fu = Math.min(1, span(DV.steps, 'ww') / wsx), fv = Math.min(1, span(DV.steps, 'wh') / hs), local = fu < 0.999 || fv < 0.999;
      var u0 = clamp(STK.qu - fu / 2, 0, 1 - fu), v0 = clamp(STK.qv - fv / 2, 0, 1 - fv);
      // in time the video follows the real schedule (user, 12-07): frames are added at the real steps and the window in
      // time stays whole until the real last steps, where it drops to a whole number of slabs on each side of the marked
      // one; only the spatial sizes above move evenly
      var tw = Math.min(1, mix(DV.steps, cv, 'wt') / Ff), kw = tw >= 0.999 ? 99 : Math.max(1, Math.floor(tw / 2 / d + 1e-6)), h0 = Math.max(0, 0.5 - kw * d), h1 = Math.min(1, 0.5 + kw * d);
      slabs.forEach(function (S) {
        var off = Math.abs(S.k) * d, alpha = off <= 0.5 + 1e-6 ? 1 : clamp(1 - (off - 0.5) / d, 0, 1), hg = clamp(0.5 + S.k * d, 0, 1);
        show(S.g, alpha > 0.01); if (alpha <= 0.01) return;
        set(S.g, 'opacity', alpha.toFixed(3));
        var e0 = P(hg, 0, 0, sc), a = STK.W * sc / STK.pw, c2 = -STK.SH * sc / STK.ph, dd = STK.HS * sc / STK.ph;
        // the frame's picture, sheared like the SVG frame: local units are pw x ph, a figure units each across
        C.save(); C.globalAlpha = alpha; C.setTransform(a * U, 0, c2 * U, dd * U, e0[0] * U, (e0[1] + 34) * U);
        C.beginPath(); C.rect(0, 0, STK.pw, STK.ph); C.clip();
        stageTile(C, picIm[Math.round(hg * (NF - 1))], STK.pw, STK.ph, STK.W * sc, STK.HS * sc, q, tn + S.k, a, U, REF_V);
        C.restore();
        var inside = hg >= h0 - 1e-6 && hg <= h1 + 1e-6, full = quad(hg, 0, 0, 1, 1, sc), win = quad(hg, u0, v0, u0 + fu, v0 + fv, sc);
        // outside the attention window the video is shaded like the image: a frame outside the window in time is shaded
        // whole, a frame inside it is shaded around the window (user, 12-07)
        set(S.shade, 'd', !inside ? full : local ? full + ' ' + win : '');
        set(S.edge, 'd', full); set(S.edge, 'stroke', T.coarse);
        set(S.win, 'd', inside ? win : ''); set(S.win, 'stroke', T.win); set(S.win, 'opacity', 0.7);
      });
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (cn, j) {
        line(prism[j], P(0, cn[0], cn[1], sc), P(1, cn[0], cn[1], sc));
        line(boxV[j], P(h0, u0 + cn[0] * fu, v0 + cn[1] * fv, sc), P(h1, u0 + cn[0] * fu, v0 + cn[1] * fv, sc));
      });
      set(faces[0], 'd', quad(h0, u0, v0, u0 + fu, v0 + fv, sc)); set(faces[1], 'd', quad(h1, u0, v0, u0 + fu, v0 + fv, sc));
      var qd = P(0.5, STK.qu, STK.qv, sc); set(dotV, 'cx', f1(qd[0])); set(dotV, 'cy', f1(qd[1]));
      if (play && shown.playing !== K.playing) { shown.playing = K.playing; play.classList.toggle('paused', !K.playing); play.setAttribute('aria-label', K.playing ? 'Pause' : 'Play'); }
      var sv = Math.round(Math.min(1, K.u) * 1000); if (scrub && document.activeElement !== scrub && shown.sv !== sv) { shown.sv = sv; scrub.value = sv; }
    }
    if (play) play.addEventListener('click', function () { K.playing = !K.playing; if (K.playing && K.u >= 1) K.u = 0; K.held = false; draw(); K.kick(); });
    if (scrub) scrub.addEventListener('input', function () { K.playing = false; K.u = scrub.value / 1000; draw(); });
    svg.addEventListener('click', function () { K.u = 0; K.playing = true; K.held = false; draw(); K.kick(); });   // a click on any animation plays it again (user, 12-07)
    svg.c2sSeek = function (u) { K.playing = false; K.u = u; draw(); };   // for checking a moment of the pass
    redraws.push(draw); draw(); K.watch(svg);
  })();

  // ================================================================ 2. spectra, spectrogram, uncertainty (SVG) and the equations (HTML)
  // The sequence of the recorded clip: the noise floor sinks through the spectra while the spectrogram fills in under
  // the coarse schedule; its equations appear; then the same for the uncertainty map and the sparse schedule.
  if (schedRoot) (function () {
    var svg = schedRoot.querySelector('[data-role="plots"]'), eqC = schedRoot.querySelector('[data-eq="coarse"]'), eqS = schedRoot.querySelector('[data-eq="sparse"]');
    var NS = 'http://www.w3.org/2000/svg';
    function el(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; }
    function set(e, k, v) { v = String(v); if (e['_' + k] !== v) { e['_' + k] = v; e.setAttribute(k, v); } }
    function cls(e, name, on) { if (e && e['_c' + name] !== on) { e['_c' + name] = on; e.classList.toggle(name, on); } }
    function f1(v) { return Math.round(v * 10) / 10; }
    function rgb(c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; }
    function text(parent, str, x, y, o) {
      o = o || {}; var a = { x: x, y: y, 'font-size': o.size || 17, 'text-anchor': o.anchor || 'start', style: 'fill: ' + (o.fill || 'var(--color-text)') + (o.italic ? '; font-style: italic' : '') + (o.bold ? '; font-weight: 700' : '') + (o.halo ? '; paint-order: stroke; stroke: var(--sched-plot); stroke-width: 4px; stroke-linejoin: round' : '') };
      if (o.rot) a.transform = 'rotate(-90 ' + x + ' ' + y + ')';
      var t = el('text', a, parent); if (str != null) t.textContent = str; return t;
    }
    function tspan(t, str, o) { var a = {}; if (o.dy) a.dy = o.dy; if (o.dx) a.dx = o.dx; if (o.size) a['font-size'] = o.size; if (o.italic) a.style = 'font-style: italic'; var s = el('tspan', a, t); s.textContent = str; return s; }

    var defs = el('defs', {});
    // The noise under the floor, as in the recorded clip (the video's drawPlot, user 12-07): 1300 gray specks per plot,
    // spread between the floor and the bottom (more of them near the floor), each drifting sideways at its own speed
    // and bobbing a little; they sink with the floor.
    var dusts = [];
    function dust(parent, B, seed) {
      var sd = seed >>> 0; function r() { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }
      var D = { vf: 1, p: [] }, k = B.w / 600;
      for (var i = 0; i < 1300; i++) {
        var z = (2 + 2.5 * r()) * k;
        D.p.push({ u: r(), w: Math.pow(r(), 1.3), v: 0.1 * (r() - 0.5), ph: 6.28 * r(), z: z,
                   e: el('rect', { width: f1(z), height: f1(z), opacity: 0.5, style: 'fill: var(--color-text)' }, parent) });
      }
      D.update = function (t) {
        for (var i = 0; i < D.p.length; i++) {
          var d = D.p[i], u = ((d.u + d.v * t) % 1 + 1) % 1, v = D.vf + (1 - D.vf) * d.w + 0.012 * Math.sin(t * 3 + d.ph);
          set(d.e, 'x', f1(B.x + u * B.w - d.z / 2)); set(d.e, 'y', f1(B.y + v * B.h - d.z / 2));
        }
      };
      dusts.push(D); return D;
    }
    function shimmer() { var t = performance.now() / 1000; dusts.forEach(function (D) { D.update(t); }); }

    // ---- a power spectrum with its sinking noise floor
    function spectrum(mode, B, name) {
      var video = mode === 'video', fmax = video ? 66 : 256, ymin = 1e-2, ymax = video ? 3e3 : 1e4, Md = DATA[mode];
      function X(v) { return B.x + B.w * Math.log(v) / Math.log(fmax); }
      function Y(v) { return B.y + B.h * (1 - Math.log(clamp(v, ymin * 0.5, ymax * 2) / ymin) / Math.log(ymax / ymin)); }
      var g = el('g', {}), id = 'ss-' + mode;
      text(g, name, B.x + B.w / 2, B.y - 13, { anchor: 'middle', size: 21, bold: true });
      el('rect', { x: B.x, y: B.y, width: B.w, height: B.h, style: 'fill: var(--sched-plot)' }, g);
      el('rect', { x: B.x, y: B.y, width: B.w, height: B.h }, el('clipPath', { id: id + '-clip' }, defs));
      var gc = el('g', { 'clip-path': 'url(#' + id + '-clip)' }, g);
      var specs = video ? [{ sp: DATA.video.sp, col: 'var(--sp)', dash: '', A: DATA.video.sp.A, beta: DATA.video.sp.beta }, { sp: DATA.video.tm, col: 'var(--tm)', dash: '8 5', A: DATA.video.tm.A, beta: DATA.video.tm.beta }]
        : [{ sp: DATA.image.spec, col: 'var(--sp)', dash: '', A: DATA.image.A, beta: DATA.image.beta }];
      specs.forEach(function (s) {
        var n = s.sp.mean.length, k, band = '', mean = '';
        for (k = 0; k < n; k++) band += (k ? 'L' : 'M') + f1(X(k + 1)) + ' ' + f1(Y(s.sp.hi[k]));
        for (k = n - 1; k >= 0; k--) band += 'L' + f1(X(k + 1)) + ' ' + f1(Y(s.sp.lo[k]));
        for (k = 0; k < n; k++) mean += (k ? 'L' : 'M') + f1(X(k + 1)) + ' ' + f1(Y(s.sp.mean[k]));
        el('path', { d: band + 'Z', opacity: 0.22, style: 'fill: ' + s.col }, gc);
        el('path', { d: mean, fill: 'none', 'stroke-width': 2.6, 'stroke-dasharray': s.dash, style: 'stroke: ' + s.col }, gc);
        el('line', { x1: f1(X(1)), y1: f1(Y(s.A)), x2: f1(X(n)), y2: f1(Y(s.A * Math.pow(n, -s.beta))), 'stroke-width': 1.4, 'stroke-dasharray': '2 4', style: 'stroke: var(--color-text)' }, gc);
      });
      var floor = el('g', { style: 'transition: opacity .35s ease' }, gc);   // the floor fades in and out, it never pops
      var du = dust(floor, B, video ? 29 : 17);
      var nfL = el('line', { x1: B.x, x2: B.x + B.w, 'stroke-width': 1.5, 'stroke-dasharray': '7 4', style: 'stroke: var(--color-text)' }, floor);
      var nfT = text(floor, 'noise floor', B.x + 104, 0, { size: 16, italic: true, halo: true });
      var gd = el('g', { style: 'transition: opacity .35s ease' }, gc), dots = specs.map(function (s) { return el('circle', { r: 6, 'stroke-width': 1.5, style: 'fill: ' + s.col + '; stroke: var(--sched-plot)' }, gd); });
      el('rect', { x: B.x, y: B.y, width: B.w, height: B.h, fill: 'none', 'stroke-width': 1.5, style: 'stroke: var(--sched-frame)' }, g);
      // the fitted exponents, bottom left
      specs.forEach(function (s, j) {
        var t = text(g, null, B.x + 20, B.y + B.h - 22 - (specs.length - 1 - j) * 30, { size: 19, fill: s.col, italic: true, halo: true });
        tspan(t, 'P', {}); tspan(t, j ? 'ν' : 'ω', { dy: 5, size: 13 }); tspan(t, j ? 'tm' : 'sp', { dy: -13, dx: -1, size: 12 });
        tspan(t, ' ∝ |' + (j ? 'ν' : 'ω') + '|', { dy: 8 }); tspan(t, '−' + s.beta.toFixed(2), { dy: -9, size: 13 });
      });
      // the key, top right
      var keys = [['line', 'var(--sp)', '', 'Spatial (2D)']]; if (video) keys.push(['line', 'var(--tm)', '8 5', 'Temporal (1D)']);
      keys.push(['line', 'var(--color-text)', '2 4', 'Power-law fit'], ['band', 'var(--sched-key)', '', 'Channel range']);
      el('rect', { x: B.x + B.w - 158, y: B.y + 5, width: 153, height: keys.length * 19 + 6, opacity: 0.82, style: 'fill: var(--sched-plot)' }, g);   // keeps the key readable over the noise
      keys.forEach(function (k, j) {
        var kx = B.x + B.w - 150, ky = B.y + 17 + j * 19;
        if (k[0] === 'band') el('rect', { x: kx, y: ky - 5, width: 28, height: 10, style: 'fill: ' + k[1] }, g);
        else el('line', { x1: kx, y1: ky, x2: kx + 28, y2: ky, 'stroke-width': k[2] === '2 4' ? 1.4 : 2.4, 'stroke-dasharray': k[2], style: 'stroke: ' + k[1] }, g);
        text(g, k[3], kx + 36, ky + 5, { size: 14.5 });
      });
      (video ? [1, 16, 66] : [1, 16, 256]).forEach(function (v) { text(g, v, X(v), B.y + B.h + 24, { anchor: 'middle' }); });
      text(g, 'frequency ω', B.x + B.w / 2, B.y + B.h + 48, { anchor: 'middle', size: 18 });
      text(g, 'power Pω', B.x - 14, B.y + B.h / 2, { anchor: 'middle', size: 17, rot: true });
      return function (x) {   // x: the denoising step the floor stands at, or null for no floor
        if (x == null) { set(floor, 'opacity', 0); set(gd, 'opacity', 0); return; }
        var t = master(mode, Math.min(x, Md.nsteps - 0.02)), s2 = t >= 1 ? 1e12 : Math.pow(t / (1 - t), 2), y = Y(s2), bottom = B.y + B.h;
        set(floor, 'opacity', y < bottom - 1 ? 1 : 0); set(gd, 'opacity', 1);
        du.vf = (y - B.y) / B.h; set(nfL, 'y1', f1(y)); set(nfL, 'y2', f1(y));
        set(nfT, 'y', f1(y + 19)); set(nfT, 'display', y > B.y - 2 && y < bottom - 24 ? 'inline' : 'none');
        specs.forEach(function (s, j) {   // where the fitted spectrum meets the floor
          var w = Math.pow(s.A / s2, 1 / s.beta), on = w >= 1 && w <= s.sp.mean.length;
          set(dots[j], 'display', on ? 'inline' : 'none'); if (on) { set(dots[j], 'cx', f1(X(w))); set(dots[j], 'cy', f1(Y(s.A * Math.pow(w, -s.beta)))); }
        });
      };
    }

    // ---- a heat map of the image model with its schedule curve: one column per denoising step, each a vertical
    //      gradient over frequency, so it is vector and stays sharp at any zoom
    function heat(kind, B, name) {
      var Md = DATA.image, N = Md.nsteps, FM = 256, KS = 28, unc = kind === 'unc', id = 'sh-' + kind, cmap = unc ? CIVIDIS : INFERNO;
      function X(s) { return B.x + B.w * s / N; }
      function Y(v) { return B.y + B.h * (1 - Math.log(v) / Math.log(FM)); }
      var g = el('g', { style: 'transition: opacity .5s ease' }), i, k;
      var ttl = text(g, name, B.x + B.w / 2, B.y - 13, { anchor: 'middle', size: 21, bold: true });
      el('rect', { x: B.x, y: B.y, width: B.w, height: B.h, style: 'fill: var(--sched-plot)' }, g);
      var clip = el('rect', { x: B.x, y: B.y, width: 0, height: B.h }, el('clipPath', { id: id + '-clip' }, defs));
      var gc = el('g', { 'clip-path': 'url(#' + id + '-clip)' }, g), cols = el('g', { 'shape-rendering': 'crispEdges' }, gc);
      for (i = 0; i < N; i++) {
        var t = master('image', i), s2 = t >= 1 ? 1e12 : Math.pow(t / (1 - t), 2), lg = el('linearGradient', { id: id + '-' + i, x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
        for (k = 0; k < KS; k++) {
          var q = k / (KS - 1), v;
          if (unc) { var P = Md.A * Math.pow(Math.exp(Math.log(FM) * q), -Md.beta); v = s2 / (P + s2); }
          else { var hk = q * (Md.heatK - 1), h0 = Math.floor(hk), h1 = Math.min(Md.heatK - 1, h0 + 1); v = (Md.heat[i][h0] + (Md.heat[i][h1] - Md.heat[i][h0]) * (hk - h0) + 3) / 6; }
          el('stop', { offset: q.toFixed(4), 'stop-color': rgb(cmap(v)) }, lg);
        }
        el('rect', { x: f1(X(i)), y: B.y, width: f1(B.w / N + 0.6), height: B.h, fill: 'url(#' + id + '-' + i + ')' }, cols);
      }
      var d = '', started = false;   // the step at which each frequency becomes active (coarse) or resolved (sparse)
      for (k = 1; k <= FM; k++) {
        var Pk = Md.A * Math.pow(k, -Md.beta), s = stepOf('image', unc ? tSparse(Pk, Md.eta) : tCoarse(Pk, Md.delta));
        if (s < -2 || s > N + 2) continue; d += (started ? 'L' : 'M') + f1(X(s)) + ' ' + f1(clamp(Y(k), B.y + 2, B.y + B.h - 2)); started = true;
      }
      el('path', { d: d, fill: 'none', 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-dasharray': unc ? '' : '9 7', stroke: unc ? '#f0243c' : '#6fb1ff' }, gc);
      el('rect', { x: B.x, y: B.y, width: B.w, height: B.h, fill: 'none', 'stroke-width': 1.5, style: 'stroke: var(--sched-frame)' }, g);
      // the curve's name
      var kw = 172, kh = 26, kx = unc ? B.x + 9 : B.x + B.w - kw - 9, ky = unc ? B.y + 9 : B.y + B.h - kh - 9;
      el('rect', { x: kx, y: ky, width: kw, height: kh, fill: 'rgba(70,70,70,.86)' }, g);
      el('line', { x1: kx + 9, y1: ky + kh / 2, x2: kx + 39, y2: ky + kh / 2, 'stroke-width': 3.2, 'stroke-dasharray': unc ? '' : '8 6', stroke: unc ? '#f0243c' : '#6fb1ff' }, g);
      text(g, unc ? 'sparse schedule' : 'coarse schedule', kx + 47, ky + 18.5, { size: 16.5, fill: '#fff' });
      // the color scale
      var bar = el('linearGradient', { id: id + '-bar', x1: 0, y1: 1, x2: 0, y2: 0 }, defs); for (k = 0; k <= 16; k++) el('stop', { offset: (k / 16).toFixed(4), 'stop-color': rgb(cmap(k / 16)) }, bar);
      el('rect', { x: B.x + B.w + 12, y: B.y, width: 12, height: B.h, fill: 'url(#' + id + '-bar)', 'stroke-width': 1, style: 'stroke: var(--sched-frame)' }, g);
      text(g, unc ? '1' : '3', B.x + B.w + 30, B.y + 12, { size: 16 }); text(g, unc ? '0' : '−3', B.x + B.w + 30, B.y + B.h, { size: 16 });
      var bl = text(g, null, B.x + B.w + 60, B.y + B.h / 2, { anchor: 'middle', size: 18, rot: true });
      if (unc) { tspan(bl, 'U', { italic: true }); tspan(bl, 'ω', { dy: 5, size: 13, italic: true }); }
      else { tspan(bl, 'log', {}); tspan(bl, '10', { dy: 5, size: 12 }); tspan(bl, ' P', { dy: -5, italic: true }); tspan(bl, 'ω', { dy: 5, size: 13, italic: true }); }
      [256, 16, 1].forEach(function (v) { text(g, v, B.x - 8, clamp(Y(v) + 6, B.y + 12, B.y + B.h), { anchor: 'end' }); });
      text(g, 'frequency ω', B.x - 46, B.y + B.h / 2, { anchor: 'middle', size: 18, rot: true });
      [0, N / 2, N].forEach(function (v) { text(g, v, X(v), B.y + B.h + 24, { anchor: 'middle' }); });
      text(g, 'denoising steps', B.x + B.w / 2, B.y + B.h + 50, { anchor: 'middle', size: 18 });
      return { g: g, show: function (fr) { set(clip, 'width', f1(B.w * fr)); } };
    }

    var specI = spectrum('image', { x: 46, y: 62, w: 320, h: 172 }, 'Power spectrum (images)');
    var specV = spectrum('video', { x: 46, y: 350, w: 320, h: 172 }, 'Power spectrum (videos)');
    var pow = heat('pow', { x: 482, y: 62, w: 380, h: 172 }, 'Spectrogram'), unc = heat('unc', { x: 482, y: 350, w: 380, h: 172 }, 'Uncertainty');

    // seconds: the coarse pass, its equations, the sparse pass, its equations
    // (12-07, user: 20% faster than the first timing; each pass eases in and out; the uncertainty part stays hidden until its own pass)
    var RUN = 11.0, P1 = 3.8, E1 = 4.05, S2 = 5.35, P2 = 5.8, P2E = 9.3, E2 = 9.55, K = makeClock(RUN, 3.5, draw, true);   // no automatic replay: the equations stay (user, 12-07)
    function ease(x) { return 0.6 * x + 0.4 * x * x * (3 - 2 * x); }
    function draw() {
      var done = K.u >= 1, tau = done ? RUN : K.u * RUN, a = ease(clamp(tau / P1, 0, 1)), b = ease(clamp((tau - P2) / (P2E - P2), 0, 1));
      pow.show(a); unc.show(b);
      set(unc.g, 'opacity', tau < S2 ? 0 : 1);                    // nothing of the uncertainty part shows before its pass
      var fr = tau < P1 ? a : tau >= P2 && tau < P2E ? b : null;
      specI(fr == null ? null : fr * DATA.image.nsteps); specV(fr == null ? null : fr * DATA.video.nsteps);
      if (fr != null) shimmer();
      cls(eqC, 'on', true); cls(eqC, 'open', tau >= E1);
      cls(eqS, 'on', tau >= S2); cls(eqS, 'open', tau >= E2);
    }
    schedRoot.addEventListener('click', function () { K.u = 0; K.playing = true; K.held = false; draw(); K.kick(); });
    schedRoot.c2sSeek = function (u) { K.playing = false; K.u = u; draw(); };   // for checking a moment
    redraws.push(draw); draw(); K.watch(schedRoot);
  })();

  function all() { redraws.forEach(function (f) { f(); }); }
  window.addEventListener('resize', all);
  window.addEventListener('c2s-theme', function () { setTimeout(all, 30); });
})();
