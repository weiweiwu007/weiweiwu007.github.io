/* Method animations.
   - The resolution and the attention window at every step come from the per-step tables in method-data.js,
     produced by running the schedule code of the paper's runs (FLUX 3 Image Klein 4096^2; WAN 2.2 A14B 720p).
   - The spectra, the spectrogram and the two schedule curves follow the paper's method figure.
   - The picture on the stage is an illustration: detail up to the highest active frequency, under fading noise.
   - The numbers shown are those of the current step; shapes move continuously between the steps' values. */
(function () {
  'use strict';
  var DATA = window.C2S_METHOD; if (!DATA) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stageRoot = document.getElementById('anim-stage'), schedRoot = document.getElementById('anim-sched');
  if (!stageRoot && !schedRoot) return;

  // ---------------------------------------------------------------- helpers
  function css(name, fb) { var v = getComputedStyle(document.body).getPropertyValue(name).trim(); return v || fb; }
  function theme() {
    var dark = document.body.classList.contains('dark-mode');
    return { dark: dark, text: css('--color-text', '#111'), sub: css('--color-text-secondary', '#666'), line: css('--anim-line', '#ccc'),
      coarse: css('--k-coarse', '#2563eb'), sparse: css('--k-sparse', '#e0532f'),
      sp: dark ? '#c9a3e6' : '#7b3294', tm: dark ? '#5fd3a6' : '#00845a', plot: dark ? '#0b0f14' : '#ffffff' };
  }
  function fit(cv, h) {
    var w = cv.clientWidth || cv.parentNode.clientWidth || 300, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.style.height !== h + 'px') cv.style.height = h + 'px';
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }
  var FONT = '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Helvetica, Arial, sans-serif';
  function font(ctx, px, weight) { ctx.font = (weight || 400) + ' ' + px + 'px ' + FONT; }
  function ramp(stops) {
    return function (v) {
      v = Math.max(0, Math.min(1, v)); var x = v * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i, a = stops[i], b = stops[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };
  }
  var INFERNO = ramp([[0, 0, 4], [31, 12, 72], [85, 15, 109], [136, 34, 106], [186, 54, 85], [227, 89, 51], [249, 140, 10], [249, 201, 50], [252, 255, 164]]);
  var CIVIDIS = ramp([[0, 34, 78], [18, 53, 112], [59, 73, 108], [87, 93, 109], [112, 113, 115], [138, 134, 120], [165, 156, 116], [195, 179, 105], [225, 204, 85], [254, 232, 56]]);
  function lerpLog(arr, f) { // arr[k] holds the value at frequency k + 1
    var x = Math.max(1, Math.min(arr.length, f)), i = Math.min(arr.length - 1, Math.floor(x)), a = arr[i - 1], b = arr[i];
    if (a <= 0 || b <= 0) return a;
    var u = Math.log(x / i) / Math.log((i + 1) / i); return Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * u);
  }

  // ---------------------------------------------------------------- schedule math
  function master(mode, i) { var m = DATA[mode], u = 1 - i / m.nsteps; return m.shift * u / (1 + (m.shift - 1) * u); }
  function stepOf(mode, t) { var m = DATA[mode]; return m.nsteps * (1 - t / (m.shift - (m.shift - 1) * t)); }
  function tCoarse(P, d) { var q = P * (1 + P - d); return q <= 0 ? 1 : 1 / (1 + Math.sqrt(d / q)); }
  function tSparse(P, e) { return 1 / (1 + Math.sqrt((1 - e) / (e * P))); }
  function pActive(t, d) { if (t >= 1) return Infinity; var s2 = Math.pow(t / (1 - t), 2); return (-(1 - d) + Math.sqrt((1 - d) * (1 - d) + 4 * d * s2)) / 2; }
  function pResolved(t, e) { if (t >= 1) return Infinity; return Math.pow(t / (1 - t), 2) * (1 - e) / e; }
  function wActive(t, d, A, beta) { var p = pActive(t, d); return p === Infinity ? 0 : Math.pow(A / p, 1 / beta); }

  var AXES = {
    image: [{ key: 'sp', name: 'spatial', A: DATA.image.A, beta: DATA.image.beta, fmax: 256, ticks: [1, 16, 256], marks: [[64, '1024²'], [256, '4096²']], heat: DATA.image.heat, vmax: 3 }],
    video: [
      { key: 'sp', name: 'spatial', A: DATA.video.sp.A, beta: DATA.video.sp.beta, fmax: 45, ticks: [1, 8, 45], marks: [[30, '480p'], [45, '720p']], vmax: 3 },
      { key: 'tm', name: 'temporal', A: DATA.video.tm.A, beta: DATA.video.tm.beta, fmax: 10.5, ticks: [1, 3, 10], marks: [[5.5, '11 frames'], [10.5, '21 frames']], vmax: 1 }   // Nyquist of F latent frames is F / 2; vmax = top of the color scale in log10 power (the temporal power never exceeds 10)
    ]
  };
  var mapCache = {};
  function heatCanvas(mode, ax, kind) {
    var id = mode + ax.key + kind; if (mapCache[id]) return mapCache[id];
    var m = DATA[mode], N = m.nsteps, K = 64, c = document.createElement('canvas'); c.width = N; c.height = K;
    var x = c.getContext('2d'), im = x.createImageData(N, K), d = im.data;
    for (var k = 0; k < K; k++) {
      var f = Math.exp(Math.log(ax.fmax) * k / (K - 1)), P = ax.A * Math.pow(f, -ax.beta), row = K - 1 - k;
      for (var i = 0; i < N; i++) {
        var t = master(mode, i), s2 = t >= 1 ? 1e12 : Math.pow(t / (1 - t), 2), col;
        if (kind === 'unc') col = CIVIDIS(s2 / (P + s2));
        else {
          var v;
          if (ax.heat) { var hk = k / (K - 1) * (m.heatK - 1), h0 = Math.floor(hk), h1 = Math.min(m.heatK - 1, h0 + 1); v = ax.heat[i][h0] + (ax.heat[i][h1] - ax.heat[i][h0]) * (hk - h0); }
          else v = Math.log(Math.max(1e-9, P * P / (P + s2))) / Math.LN10;
          col = INFERNO((v + 3) / (ax.vmax + 3));
        }
        var o = 4 * (row * N + i); d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    x.putImageData(im, 0, 0); mapCache[id] = c; return c;
  }

  // ---------------------------------------------------------------- shared clock
  // One clock for both modalities: S.u runs from 0 (pure noise) to 1 (finished), then holds on the result.
  var RUN = 5.5, HOLD = 1.5;                                 // seconds
  var S = { mode: 'image', u: 0, playing: !reduce };
  var bars = [], views = [], visible = {}, raf = 0, last = 0, heldDrawn = false;
  function M() { return DATA[S.mode]; }
  function at(mode) {                                        // where `mode` stands: step i, the fraction fr on the way to step i + 1
    var n = DATA[mode].nsteps, done = S.u >= 1, x = done ? n : S.u * n, i = Math.min(n - 1, Math.floor(x));
    return { mode: mode, n: n, i: i, x: x, fr: done ? 0 : x - i, done: done };
  }
  function cur() { return at(S.mode); }
  function mix(steps, c, key) { var a = steps[c.i][key], b = steps[Math.min(steps.length - 1, c.i + 1)][key]; return a + (b - a) * c.fr; }
  function redraw() { var c = cur(); views.forEach(function (v) { if (visible[v.id] !== false) v.fn(c); }); bars.forEach(function (b) { b(c); }); }
  function anyVisible() { for (var k in visible) if (visible[k]) return true; return false; }
  function tick(ts) {
    raf = 0; if (!S.playing || !anyVisible()) return;
    var dt = last ? Math.min(100, ts - last) : 16; last = ts;
    S.u += dt / 1000 / RUN;
    if (S.u >= 1 + HOLD / RUN) S.u = 0;
    if (S.u < 1) { heldDrawn = false; redraw(); } else if (!heldDrawn) { heldDrawn = true; redraw(); }   // nothing moves during the hold
    raf = requestAnimationFrame(tick);
  }
  function kick() { if (!raf && S.playing && anyVisible()) { last = 0; raf = requestAnimationFrame(tick); } }
  function bindBar(root, stepText) {
    var segs = root.querySelectorAll('.seg-btn'), play = root.querySelector('.play-btn'), scrub = root.querySelector('.scrub'), read = root.querySelector('.step-read');
    segs.forEach(function (b) { b.addEventListener('click', function () { if (S.mode === b.dataset.mode) return; S.mode = b.dataset.mode; S.u = 0; heldDrawn = false; redraw(); kick(); }); });
    play.addEventListener('click', function () { S.playing = !S.playing; if (S.playing && S.u >= 1) S.u = 0; heldDrawn = false; redraw(); kick(); });
    scrub.addEventListener('input', function () { S.playing = false; S.u = scrub.value / 1000; redraw(); });
    var shown = {};
    bars.push(function (c) {
      if (shown.mode !== S.mode) { shown.mode = S.mode; segs.forEach(function (b) { b.classList.toggle('active', b.dataset.mode === S.mode); }); }
      if (shown.playing !== S.playing) { shown.playing = S.playing; play.classList.toggle('paused', !S.playing); play.setAttribute('aria-label', S.playing ? 'Pause' : 'Play'); }
      var sv = Math.round(Math.min(1, S.u) * 1000); if (document.activeElement !== scrub && shown.sv !== sv) { shown.sv = sv; scrub.value = sv; }
      if (read) { var txt = stepText ? stepText(c) : (c.done ? 'finished' : 'step ' + (c.i + 1) + ' / ' + c.n); if (shown.txt !== txt) { shown.txt = txt; read.textContent = txt; } }
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (e) { visible[root.id] = e.isIntersecting; if (e.isIntersecting) { redraw(); kick(); } }); }, { threshold: 0.05 }).observe(root);
    else visible[root.id] = true;
  }

  // ---------------------------------------------------------------- the denoising picture
  // One fixed noise sample per picture: the noise lives on a grid of `nres` cells across the picture, so it stays in
  // place while the picture grows; a second, twice finer layer joins once the picture is wide enough to carry it.
  var NP = 70001, noise = new Float32Array(3 * NP);
  (function () { function g() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73; } for (var i = 0; i < 3 * NP; i += 3) { var v = g(); noise[i] = v + 0.3 * g(); noise[i + 1] = v + 0.3 * g(); noise[i + 2] = v + 0.3 * g(); } })();
  var still = new Image(); still.src = 'media/method/image.jpg?v=20261205s';
  var sprite = new Image(); sprite.src = 'media/method/video_frames.jpg';
  still.addEventListener('load', redraw); sprite.addEventListener('load', redraw);
  var tiny = document.createElement('canvas'), tctx = tiny.getContext('2d'); tiny.width = 512; tiny.height = 512;
  // Working canvases of fixed size (never resized while playing). Reading pixels back is the slow part, so each
  // panel reads once per redraw: the image from its own canvas, all video frames from one sheet.
  function sheet(w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return { cv: cv, ctx: cv.getContext('2d', { willReadFrequently: true }) }; }
  var imgSheet = sheet(512, 512), vidSheet = sheet(812, 642);
  var colA = new Int32Array(1024), colB = new Int32Array(1024);
  // Draw the source into the w x h tile at (ox, oy), with detail up to (cw x ch) cells.
  function paint(g, img, sx, sy, sw, sh, ox, oy, w, h, cw, ch, blend) {
    cw = Math.max(2, Math.min(w, cw)); ch = Math.max(2, Math.min(h, ch));
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.globalAlpha = 1;
    if (!(img.complete && img.naturalWidth)) { g.fillStyle = '#808080'; g.fillRect(ox, oy, w, h); return; }
    if (cw < w - 0.01 || ch < h - 0.01) {                    // blend the two nearest whole sizes, so detail grows without jumps
      var c0 = blend ? Math.floor(cw) : Math.round(cw), f = cw - c0, pass = blend && f > 0.02 && c0 + 1 <= w ? 2 : 1;
      tctx.imageSmoothingQuality = 'high';
      for (var q = 0; q < pass; q++) {
        var tw = Math.min(512, c0 + q), th = Math.max(2, Math.min(512, h, Math.round(ch * tw / cw)));
        tctx.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);
        g.globalAlpha = q ? f : 1; g.drawImage(tiny, 0, 0, tw, th, ox, oy, w, h);
      }
      g.globalAlpha = 1;
    } else g.drawImage(img, sx, sy, sw, sh, ox, oy, w, h);
  }
  // Signal weight a and noise weight n on the tile at (ox, oy) of pixel data `d` with rows of `stride` pixels.
  function grain(d, stride, ox, oy, w, h, a, n, seed, nres) {
    var nh = Math.max(1, Math.round(nres * h / w)), c1 = Math.max(0, Math.min(1, (w - 2 * nres) / (0.5 * nres)));
    var s0 = 66 * n / Math.sqrt(1 + c1 * c1), s1 = s0 * c1, off = (seed * 7919) % NP, off2 = (seed * 7919 + 30011) % NP, x, y, o, k, v0, v1, v2, b0 = 128 * (1 - a);
    for (x = 0; x < w; x++) { colA[x] = Math.floor((x + 0.5) * nres / w); colB[x] = Math.floor((x + 0.5) * 2 * nres / w); }
    for (y = 0; y < h; y++) {
      var rA = (Math.floor((y + 0.5) * nh / h) * nres + off) % NP, rB = (Math.floor((y + 0.5) * 2 * nh / h) * 2 * nres + off2) % NP;
      o = 4 * ((oy + y) * stride + ox);
      if (s1 > 0) for (x = 0; x < w; x++, o += 4) {
        k = rA + colA[x]; if (k >= NP) k -= NP; k *= 3; v0 = s0 * noise[k]; v1 = s0 * noise[k + 1]; v2 = s0 * noise[k + 2];
        k = rB + colB[x]; if (k >= NP) k -= NP; k *= 3;
        d[o] = b0 + a * d[o] + v0 + s1 * noise[k]; d[o + 1] = b0 + a * d[o + 1] + v1 + s1 * noise[k + 1]; d[o + 2] = b0 + a * d[o + 2] + v2 + s1 * noise[k + 2];
      } else for (x = 0; x < w; x++, o += 4) {
        k = rA + colA[x]; if (k >= NP) k -= NP; k *= 3;
        d[o] = b0 + a * d[o] + s0 * noise[k]; d[o + 1] = b0 + a * d[o + 1] + s0 * noise[k + 1]; d[o + 2] = b0 + a * d[o + 2] + s0 * noise[k + 2];
      }
    }
  }
  function noisy(wt) { return wt.n > 0.002 || wt.a < 0.998; }
  function weights(c) { var p = c.done ? 1 : c.x / c.n; return { a: 1 - Math.pow(1 - p, 3), n: Math.pow(1 - p, 1.6) }; }

  function fitText(ctx, txt, x, y, px, weight, maxw) { font(ctx, px, weight); while (maxw && px > 9.5 && ctx.measureText(txt).width > maxw) { px -= 0.5; font(ctx, px, weight); } ctx.fillText(txt, x, y); }
  // The two readings of a panel: side by side when the panel is wide enough, else one under the other.
  function readout(ctx, T, x, y, w, rows, cols) {
    rows.forEach(function (r, k) {
      var rx = cols ? x + k * w / 2 : x, ry = cols ? y : y + k * 62, mw = (cols ? w / 2 : w) - 18;
      font(ctx, 11, 600); ctx.fillStyle = r.color || T.sub; ctx.fillText(r.head, rx, ry);
      ctx.fillStyle = T.text; fitText(ctx, r.main, rx, ry + 19, 15, 600, mw);
      if (r.sub) { ctx.fillStyle = T.sub; fitText(ctx, r.sub, rx, ry + 36, 12, 400, mw); }
    });
  }
  function legend(ctx, T, cx, y) {
    font(ctx, 12, 400); var tw = ctx.measureText('attention window for').width, x = cx - (19 + tw + 14) / 2;
    ctx.strokeStyle = T.sparse; ctx.lineWidth = 1.6; ctx.strokeRect(x + 0.5, y - 10.5, 12, 12);
    ctx.fillStyle = T.sparse; ctx.beginPath(); ctx.arc(x + 6.5, y - 4.5, 2.2, 0, 6.3); ctx.fill();
    ctx.fillStyle = T.sub; ctx.fillText('attention window for', x + 19, y);
    ctx.fillStyle = T.sparse; ctx.beginPath(); ctx.arc(x + 19 + tw + 9, y - 4.5, 3, 0, 6.3); ctx.fill();
  }
  function heading(ctx, T, x, y, name, c) {
    font(ctx, 13.5, 600); ctx.fillStyle = T.text; ctx.fillText(name, x, y); var w = ctx.measureText(name).width;
    font(ctx, 12, 400); ctx.fillStyle = T.sub; ctx.fillText(c.done ? 'finished' : 'step ' + (c.i + 1) + ' / ' + c.n, x + w + 10, y);
  }

  // ---------------------------------------------------------------- animation 1: the stage, image and video side by side
  var scv, scap;
  if (stageRoot) {
    scv = stageRoot.querySelector('[data-role="stage"]'); scap = stageRoot.querySelector('[data-role="cap"]');
    bindBar(stageRoot);
    scap.innerHTML = '<strong>Coarse-to-Sparse (C2S) Diffusion for image generation.</strong> C2S progressively increases resolution from coarse to fine while localizing attention from dense to sparse along the denoising trajectory. '
      + '<strong>Coarse-to-Sparse (C2S) Diffusion for video generation.</strong> For videos, the spatiotemporal schedules of C2S provide further acceleration along the temporal axis.';
    views.push({ id: stageRoot.id, fn: function () {
      var T = theme(), W = scv.clientWidth || scv.parentNode.clientWidth || 600, two = W >= 620, pw = two ? W / 2 : W, pad = Math.max(10, Math.min(26, pw * 0.05));
      var ph = Math.round(Math.min(250, pw - 2 * pad - 8)), wf = Math.min((pw - 2 * pad - 44) / 1.3, ph / 0.8325), pv = two ? ph : Math.round(wf * 0.8325);
      var cols = pw - 2 * pad >= 440, rh = cols ? 46 : 108, top = 34, gapR = 30, panel = function (p) { return top + p + gapR + rh; };
      var H = (two ? panel(ph) : panel(ph) + 22 + panel(pv)) + 34, f = fit(scv, H), ctx = f.ctx;
      var bi = { x: 0, y: 0, w: pw, pad: pad, top: top, ph: ph, ry: top + ph + gapR, cols: cols };
      var bv = { x: two ? pw : 0, y: two ? 0 : panel(ph) + 22, w: pw, pad: pad, top: top, ph: pv, wf: wf, ry: top + pv + gapR, cols: cols };
      if (two) { ctx.strokeStyle = T.line; ctx.lineWidth = 1; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(pw + 0.5, 8); ctx.lineTo(pw + 0.5, H - 40); ctx.stroke(); ctx.globalAlpha = 1; }
      drawImageStage(ctx, at('image'), T, bi); drawVideoStage(ctx, at('video'), T, bv);
      legend(ctx, T, W / 2, H - 10);
    } });
  }
  function drawImageStage(ctx, c, T, B) {
    var D = DATA.image, st = D.steps[c.i], g = st.g, w = st.w, gs = mix(D.steps, c, 'g'), wsm = Math.min(gs, mix(D.steps, c, 'w')), wt = weights(c);
    var R = Math.min(512, Math.round(2 * gs)), cut = c.done ? R : wActive(master('image', c.x), D.delta, D.A, D.beta) * R / gs;
    var Sz = B.ph, bx = B.x + (B.w - Sz) / 2, by = B.y + B.top;
    heading(ctx, T, B.x + B.pad, B.y + 19, 'Image', c);
    ctx.setLineDash([5, 4]); ctx.strokeStyle = T.line; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, Sz, Sz); ctx.setLineDash([]);
    font(ctx, 11, 400); ctx.fillStyle = T.sub; ctx.textAlign = 'right'; ctx.fillText('4096²', bx + Sz, by - 6); ctx.textAlign = 'left';
    var s = Sz * gs / 256, ix = bx + (Sz - s) / 2, iy = by + (Sz - s) / 2;
    paint(imgSheet.ctx, still, 0, 0, still.naturalWidth || 1, still.naturalHeight || 1, 0, 0, R, R, cut, cut, true);
    if (noisy(wt)) { var id = imgSheet.ctx.getImageData(0, 0, R, R); grain(id.data, R, 0, 0, R, R, wt.a, wt.n, 1, 128); imgSheet.ctx.putImageData(id, 0, 0); }   // one fixed noise sample
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(imgSheet.cv, 0, 0, R, R, ix, iy, s, s);
    ctx.setLineDash([6, 4]); ctx.strokeStyle = T.coarse; ctx.lineWidth = 2; ctx.strokeRect(ix, iy, s, s); ctx.setLineDash([]);
    var ws = s * wsm / gs, qx = ix + s * 0.623, qy = iy + s * 0.523;   // the pearl earring
    var wx = Math.max(ix, Math.min(ix + s - ws, qx - ws / 2)), wy = Math.max(iy, Math.min(iy + s - ws, qy - ws / 2));
    ctx.strokeStyle = T.sparse; ctx.lineWidth = 2; ctx.strokeRect(wx, wy, ws, ws);
    ctx.fillStyle = T.sparse; ctx.beginPath(); ctx.arc(qx, qy, 3, 0, 6.3); ctx.fill();
    readout(ctx, T, B.x + B.pad, B.y + B.ry, B.w - 2 * B.pad, [
      { head: 'RESOLUTION', color: T.coarse, main: (g * 16) + ' × ' + (g * 16), sub: g + ' × ' + g + ' tokens' },
      { head: 'ATTENTION WINDOW', color: T.sparse, main: w >= g ? 'dense' : w + ' × ' + w + ' tokens', sub: w >= g ? 'dense: the whole ' + g + ' × ' + g + ' grid' : 'on a grid of ' + g + ' × ' + g }
    ], B.cols);
  }
  function drawVideoStage(ctx, c, T, B) {
    var D = DATA.video, st = D.steps[c.i], F = st.f, wt = weights(c);
    var Ff = mix(D.steps, c, 'f'), den = Math.max(1, Ff - 1), nF = Math.ceil(Ff - 1e-6), hs = mix(D.steps, c, 'h'), wsx = mix(D.steps, c, 'w');
    var om = c.done ? 1e9 : wActive(master('video', c.x), D.delta, D.sp.A, D.sp.beta);
    var Wf = B.wf, Hf = Wf * 9 / 16, dx = Wf * 0.30, dy = Wf * 0.27;
    var x0 = B.x + (B.w - Wf - dx - 34) / 2, yTop = B.y + B.top + (B.ph - Hf - dy) / 2 + dy;
    heading(ctx, T, B.x + B.pad, B.y + 19, 'Video', c);
    function rect(pos, u0, v0, u1, v1, sc) {                               // part of the frame at depth `pos` (0..20)
      var cx = x0 + dx * pos / 20 + Wf / 2, cy = yTop - dy * pos / 20 + Hf / 2;
      return [cx + (u0 - 0.5) * Wf * sc, cy + (v0 - 0.5) * Hf * sc, (u1 - u0) * Wf * sc, (v1 - v0) * Hf * sc];
    }
    function box(r) { ctx.strokeRect(r[0], r[1], r[2], r[3]); }
    function edges(a, b) { [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (k) { ctx.beginPath(); ctx.moveTo(a[0] + k[0] * a[2], a[1] + k[1] * a[3]); ctx.lineTo(b[0] + k[0] * b[2], b[1] + k[1] * b[3]); ctx.stroke(); }); }
    function depth(j) { return Math.min(20, j * 20 / den); }
    var j, full0 = rect(0, 0, 0, 1, 1, 1), full1 = rect(20, 0, 0, 1, 1, 1);
    ctx.strokeStyle = T.line; ctx.lineWidth = 1; ctx.setLineDash([5, 4]); box(full1); edges(full0, full1); ctx.setLineDash([]);
    var sc = hs / 45, fw = (sprite.naturalWidth || 7) / 7, fh = (sprite.naturalHeight || 3) / 3;
    // every frame is a tile of one sheet: the first frame large, the others small, read back once
    var rwF = Math.min(480, Math.round(wsx * 6)), rhF = Math.round(rwF * 9 / 16), rwB = Math.round(wsx * 2), rhB = Math.round(rwB * 9 / 16), tiles = [], tl, g = vidSheet.ctx;
    for (j = 0; j < nF; j++) {
      var pos = depth(j), src = Math.round(pos);
      tl = j === 0 ? { x: 0, y: 0, w: rwF, h: rhF } : { x: ((j - 1) % 5) * (rwB + 2), y: rhF + 2 + Math.floor((j - 1) / 5) * (rhB + 2), w: rwB, h: rhB };
      tl.pos = pos; tiles.push(tl); var cut = Math.min(tl.h, om * tl.h / hs);
      paint(g, sprite, (src % 7) * fw, Math.floor(src / 7) * fh, fw, fh, tl.x, tl.y, tl.w, tl.h, cut * 16 / 9, cut, j === 0);
    }
    if (noisy(wt)) {
      var uw = Math.max(rwF, 5 * (rwB + 2)), uh = rhF + 2 + Math.ceil((nF - 1) / 5) * (rhB + 2), id = g.getImageData(0, 0, uw, uh);
      for (j = 0; j < nF; j++) { tl = tiles[j]; grain(id.data, uw, tl.x, tl.y, tl.w, tl.h, wt.a, wt.n, 11 + j, j === 0 ? 312 : 104); }   // one fixed noise sample per frame
      g.putImageData(id, 0, 0);
    }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    for (j = nF - 1; j >= 0; j--) {                                        // back to front: the first frame is in front
      tl = tiles[j]; var r = rect(tl.pos, 0, 0, 1, 1, sc);
      ctx.globalAlpha = j > Ff - 1 ? Math.max(0, Ff - j) : 1;              // a frame being added fades in at the back
      ctx.drawImage(vidSheet.cv, tl.x, tl.y, tl.w, tl.h, r[0], r[1], r[2], r[3]);
      ctx.setLineDash([5, 3]); ctx.strokeStyle = T.coarse; ctx.lineWidth = j === 0 ? 2 : 1; box(r); ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = T.line; ctx.lineWidth = 1; ctx.setLineDash([5, 4]); box(full0); ctx.setLineDash([]);
    // attention window of a token in the first frame: wt frames deep, wh x ww tokens wide
    var fu = Math.min(1, mix(D.steps, c, 'ww') / wsx), fv = Math.min(1, mix(D.steps, c, 'wh') / hs), qu = 0.44, qv = 0.56;
    var u0 = Math.max(0, Math.min(1 - fu, qu - fu / 2)), v0 = Math.max(0, Math.min(1 - fv, qv - fv / 2)), hi = Math.min(Ff, mix(D.steps, c, 'wt')) - 1;
    var wf = rect(0, u0, v0, u0 + fu, v0 + fv, sc), wb = rect(depth(hi), u0, v0, u0 + fu, v0 + fv, sc);
    ctx.strokeStyle = T.sparse; ctx.globalAlpha = 0.3; ctx.lineWidth = 1;
    for (j = 1; j < hi; j++) box(rect(depth(j), u0, v0, u0 + fu, v0 + fv, sc));
    ctx.globalAlpha = 0.75; ctx.lineWidth = 1.5; box(wb); edges(wf, wb);
    ctx.globalAlpha = 1; ctx.lineWidth = 2.2; box(wf);
    var q0 = rect(0, qu, qv, qu, qv, sc); ctx.fillStyle = T.sparse; ctx.beginPath(); ctx.arc(q0[0], q0[1], 3, 0, 6.3); ctx.fill();
    // time axis along the depth
    var ax = full0[0] + Wf + 10, ay = full0[1] + Hf - 2; ctx.strokeStyle = T.sub; ctx.fillStyle = T.sub; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + dx, ay - dy); ctx.stroke();
    var an = Math.atan2(-dy, dx); ctx.beginPath(); ctx.moveTo(ax + dx, ay - dy); ctx.lineTo(ax + dx - 8 * Math.cos(an - 0.4), ay - dy - 8 * Math.sin(an - 0.4)); ctx.moveTo(ax + dx, ay - dy); ctx.lineTo(ax + dx - 8 * Math.cos(an + 0.4), ay - dy - 8 * Math.sin(an + 0.4)); ctx.stroke();
    font(ctx, 11, 400); ctx.fillText('time', ax + dx - 8, ay - dy - 6);
    var denseT = st.wt >= F, denseS = st.wh >= st.h && st.ww >= st.w;
    readout(ctx, T, B.x + B.pad, B.y + B.ry, B.w - 2 * B.pad, [
      { head: 'RESOLUTION', color: T.coarse, main: (st.w * 16) + ' × ' + (st.h * 16) + ', ' + ((F - 1) * 4 + 1) + ' frames', sub: F + ' × ' + st.h + ' × ' + st.w + ' tokens (time, height, width)' },
      { head: 'ATTENTION WINDOW', color: T.sparse, main: denseT && denseS ? 'dense' : st.wt + ' × ' + st.wh + ' × ' + st.ww + ' tokens', sub: denseT && denseS ? 'the whole ' + F + ' × ' + st.h + ' × ' + st.w + ' grid' : denseT ? 'local in space, all frames in time' : 'local in space and time' }
    ], B.cols);
  }

  // ---------------------------------------------------------------- animation 2: spectrum and schedules
  function axisBox(ctx, T, r) { ctx.strokeStyle = T.line; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); }

  function drawSpectrum(cv, c, T, H) {
    var f = fit(cv, H), ctx = f.ctx, r = { x: 30, y: 8, w: f.w - 38, h: H - 38 };   // room below for the axis title and its descenders
    var video = S.mode === 'video', fmax = video ? 66 : 256, ymin = 1e-2, ymax = video ? 3e3 : 1e4, Md = M();
    function X(v) { return r.x + r.w * Math.log(v) / Math.log(fmax); }
    function Y(v) { return r.y + r.h * (1 - Math.log(Math.max(ymin * 0.5, Math.min(ymax * 2, v)) / ymin) / Math.log(ymax / ymin)); }
    ctx.fillStyle = T.plot; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    var t = master(S.mode, Math.min(c.x, Md.nsteps - 0.02)), pa = pActive(t, Md.delta), pr = pResolved(t, Md.eta);
    function curve(sp, col, dash, fitA, fitB) {
      var n = sp.mean.length, k;
      ctx.beginPath(); for (k = 0; k < n; k++) ctx[k ? 'lineTo' : 'moveTo'](X(k + 1), Y(sp.hi[k])); for (k = n - 1; k >= 0; k--) ctx.lineTo(X(k + 1), Y(sp.lo[k])); ctx.closePath();
      ctx.globalAlpha = 0.22; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1;
      ctx.beginPath(); for (k = 0; k < n; k++) ctx[k ? 'lineTo' : 'moveTo'](X(k + 1), Y(sp.mean[k])); ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(X(1), Y(fitA)); ctx.lineTo(X(n), Y(fitA * Math.pow(n, -fitB))); ctx.strokeStyle = T.text; ctx.lineWidth = 1; ctx.setLineDash([1.5, 3]); ctx.stroke(); ctx.setLineDash([]);
    }
    function dot(fx, py, col) { ctx.fillStyle = col; ctx.strokeStyle = T.plot; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(fx), Y(py), 4, 0, 6.3); ctx.fill(); ctx.stroke(); }
    function cross(sp, thr, col, A, beta) { // highest frequency whose fitted power is above the threshold
      var w = Math.pow(A / thr, 1 / beta); if (!(w >= 1)) return; w = Math.min(w, sp.mean.length); dot(w, A * Math.pow(w, -beta), col);
    }
    var specs = video ? [[DATA.video.sp, T.sp, null, DATA.video.sp.A, DATA.video.sp.beta], [DATA.video.tm, T.tm, [5, 3], DATA.video.tm.A, DATA.video.tm.beta]] : [[DATA.image.spec, T.sp, null, DATA.image.A, DATA.image.beta]];
    specs.forEach(function (s) { curve(s[0], s[1], s[2], s[3], s[4]); });
    [[pr, T.sparse, 'η-resolved above'], [pa, T.coarse, 'active above']].forEach(function (L) {   // both thresholds fall with the noise level
      if (!(L[0] < ymax * 1.5)) return; var y = Y(L[0]);
      ctx.strokeStyle = L[1]; ctx.lineWidth = 1.5; ctx.setLineDash(L[1] === T.coarse ? [6, 4] : []); ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); ctx.stroke(); ctx.setLineDash([]);
      font(ctx, 10.5, 600); ctx.fillStyle = L[1]; ctx.textAlign = 'right'; ctx.fillText(L[2], r.x + r.w - 5, Math.max(r.y + 11, y - 4)); ctx.textAlign = 'left';
    });
    specs.forEach(function (s) { cross(s[0], pr, T.sparse, s[3], s[4]); cross(s[0], pa, T.coarse, s[3], s[4]); });
    ctx.restore(); axisBox(ctx, T, r);
    font(ctx, 10.5, 400); ctx.fillStyle = T.sub; ctx.textAlign = 'center';
    (video ? [1, 8, 66] : [1, 16, 256]).forEach(function (v) { ctx.fillText(v, Math.min(X(v), f.w - ctx.measureText(v).width / 2 - 2), r.y + r.h + 13); });   // keep the last label inside the canvas
    ctx.fillText('frequency ω', r.x + r.w / 2, r.y + r.h + 25);
    ctx.save(); ctx.translate(11, r.y + r.h / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('power Pω', 0, 0); ctx.restore(); ctx.textAlign = 'left';
    var lx = r.x + 8, ly = r.y + r.h - (video ? 47 : 34);
    function key(col, dash, label, band) {
      if (band) { ctx.globalAlpha = 0.25; ctx.fillStyle = col; ctx.fillRect(lx, ly - 8, 16, 9); ctx.globalAlpha = 1; }
      else { ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(lx, ly - 3.5); ctx.lineTo(lx + 16, ly - 3.5); ctx.stroke(); ctx.setLineDash([]); }
      font(ctx, 10.5, 400); ctx.fillStyle = T.sub; ctx.fillText(label, lx + 21, ly); ly += 13;
    }
    key(T.sp, null, 'Spatial (2D)'); if (video) key(T.tm, [5, 3], 'Temporal (1D)'); key(T.text, [1.5, 3], 'Power-law fit'); key(T.sp, null, 'Channel range', true);
  }

  function mapHeights() { var n = AXES[S.mode].length, each = n > 1 ? 104 : 150, gap = 22; return { n: n, each: each, gap: gap, H: n * each + (n - 1) * gap + 33 }; }
  function drawMaps(cv, c, T, kind) {
    var axes = AXES[S.mode], mh = mapHeights(), f = fit(cv, mh.H), ctx = f.ctx, Md = M(), N = Md.nsteps;
    axes.forEach(function (ax, a) {
      var r = { x: 40, y: 4 + a * (mh.each + mh.gap), w: f.w - 40 - 46, h: mh.each };
      function X(s) { return r.x + r.w * s / N; }
      function Y(v) { return r.y + r.h * (1 - Math.log(v) / Math.log(ax.fmax)); }
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(heatCanvas(S.mode, ax, kind), r.x, r.y, r.w, r.h);
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      ctx.beginPath(); var started = false;   // the step at which each frequency becomes active (coarse) or resolved (sparse)
      var ks = []; for (var kk = 1; kk <= ax.fmax; kk++) ks.push(kk); if (ax.fmax % 1) ks.push(ax.fmax);
      ks.forEach(function (k) {
        var P = ax.A * Math.pow(k, -ax.beta), t = kind === 'unc' ? tSparse(P, Md.eta) : tCoarse(P, Md.delta), s = stepOf(S.mode, t);
        if (s < -2 || s > N + 2) return; ctx[started ? 'lineTo' : 'moveTo'](X(s), Y(k)); started = true;
      });
      ctx.strokeStyle = kind === 'unc' ? '#ff4d3d' : '#7db8ff'; ctx.lineWidth = 2.2; ctx.setLineDash(kind === 'unc' ? [] : [6, 4]); ctx.stroke(); ctx.setLineDash([]);
      if (kind !== 'unc') ax.marks.forEach(function (m) {
        var y = Math.max(r.y + 1, Y(m[0])); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); ctx.stroke(); ctx.setLineDash([]);
        font(ctx, 10, 600); ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 3; ctx.fillText(m[1], r.x + 5, y + 11); ctx.shadowBlur = 0;
      });
      var cx = X(c.x); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx, r.y); ctx.lineTo(cx, r.y + r.h); ctx.stroke();
      ctx.restore(); axisBox(ctx, T, r);
      if (a === 0) {
        // the curves are the frequency cutoffs behind the two schedules, named as in Sec. 4.1 and 4.2
        var kl = kind === 'unc' ? ['highest \u03b7-resolved frequency'] : ['frequency cutoff']; font(ctx, 10.5, 500);
        if (kind === 'unc' && ctx.measureText(kl[0]).width + 34 > r.w - 12) kl = ['highest \u03b7-resolved', 'frequency'];   // two lines on a narrow map
        var kw = Math.max.apply(null, kl.map(function (l) { return ctx.measureText(l).width; })) + 34, kh = 4 + 12 * kl.length;
        var kx = kind === 'unc' ? r.x + 6 : r.x + r.w - kw - 6, ky = kind === 'unc' ? r.y + 6 : r.y + r.h - kh - 6;
        ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillRect(kx, ky, kw, kh);
        ctx.strokeStyle = kind === 'unc' ? '#e03a2c' : '#4f9cf5'; ctx.lineWidth = 2.2; ctx.setLineDash(kind === 'unc' ? [] : [5, 3]); ctx.beginPath(); ctx.moveTo(kx + 6, ky + 8); ctx.lineTo(kx + 24, ky + 8); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#1c1c1c'; ctx.textAlign = 'left'; kl.forEach(function (l, q) { ctx.fillText(l, kx + 29, ky + 11.5 + 12 * q); });
      }
      // color scale: log10 of the frequency power from -3 to ax.vmax, uncertainty from 0 to 1 (the ranges of heatCanvas)
      var bx = r.x + r.w + 6, cmap = kind === 'unc' ? CIVIDIS : INFERNO;
      for (var q = 0; q < r.h; q++) { var cc = cmap(1 - q / (r.h - 1)); ctx.fillStyle = 'rgb(' + cc[0] + ',' + cc[1] + ',' + cc[2] + ')'; ctx.fillRect(bx, r.y + q, 7, 1.5); }
      ctx.strokeStyle = T.line; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, r.y + 0.5, 6, r.h - 1);
      font(ctx, 10, 400); ctx.fillStyle = T.sub; ctx.textAlign = 'left';
      ctx.fillText(kind === 'unc' ? '1' : String(ax.vmax), bx + 10, r.y + 8); ctx.fillText(kind === 'unc' ? '0' : '\u22123', bx + 10, r.y + r.h);
      ctx.save(); ctx.translate(bx + 30, r.y + r.h / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; font(ctx, 10.5, 400); ctx.fillText(kind === 'unc' ? 'U\u03c9' : 'log\u2081\u2080 P\u03c9', 0, 0); ctx.restore();
      // frequency axis title, shrunk until it fits the height of the map
      var yt = axes.length > 1 ? ax.name + ' frequency ' + (ax.key === 'tm' ? '\u03bd' : '\u03c9') : 'frequency \u03c9', ys = 10.5; font(ctx, ys, 400);
      while (ctx.measureText(yt).width > r.h && ys > 8) { ys -= 0.5; font(ctx, ys, 400); }
      ctx.save(); ctx.translate(9, r.y + r.h / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillStyle = T.sub; ctx.fillText(yt, 0, 0); ctx.restore();
      font(ctx, 10.5, 400); ctx.fillStyle = T.sub; ctx.textAlign = 'right';
      ax.ticks.forEach(function (v) { ctx.fillText(v, r.x - 4, Math.min(r.y + r.h, Math.max(r.y + 8, Y(v) + 3.5))); });
      ctx.textAlign = 'center';
      [0, N / 2, N].forEach(function (v) { ctx.fillText(v, Math.min(r.x + r.w - 6, Math.max(r.x + 3, X(v))), r.y + r.h + 13); });
      if (a === axes.length - 1) ctx.fillText('denoising steps', r.x + r.w / 2, r.y + r.h + 25);
      ctx.textAlign = 'left';
    });
  }
  function ticksRow(ctx, T, x, y, w, total, on, lo, hi) {
    var step = w / total;
    for (var j = 0; j < total; j++) {
      var filled = j < on, inWin = lo != null && j >= lo && j <= hi;
      ctx.fillStyle = inWin ? T.sparse : filled ? T.coarse : T.line; ctx.globalAlpha = inWin ? 1 : filled ? (lo != null ? 0.35 : 1) : 0.7;
      ctx.fillRect(x + j * step, y, Math.max(1.5, step - 2), 12);
    }
    ctx.globalAlpha = 1;
  }
  function drawRes(cv, c, T) {
    var f = fit(cv, 96), ctx = f.ctx, B = 70, x = 8, y = 13;
    if (S.mode === 'image') {
      var g = DATA.image.steps[c.i].g, s = B * mix(DATA.image.steps, c, 'g') / 256;
      ctx.setLineDash([4, 3]); ctx.strokeStyle = T.line; ctx.strokeRect(x + 0.5, y + 0.5, B, B); ctx.setLineDash([]);
      ctx.fillStyle = T.coarse; ctx.globalAlpha = 0.16; ctx.fillRect(x + (B - s) / 2, y + (B - s) / 2, s, s); ctx.globalAlpha = 1;
      ctx.strokeStyle = T.coarse; ctx.lineWidth = 1.8; ctx.setLineDash([5, 3]); ctx.strokeRect(x + (B - s) / 2, y + (B - s) / 2, s, s); ctx.setLineDash([]);
      font(ctx, 11, 600); ctx.fillStyle = T.coarse; ctx.fillText('RESOLUTION', x + B + 14, y + 16);
      font(ctx, 15, 600); ctx.fillStyle = T.text; ctx.fillText((g * 16) + '²', x + B + 14, y + 36);
      font(ctx, 11.5, 400); ctx.fillStyle = T.sub; ctx.fillText(g + ' × ' + g + ' tokens', x + B + 14, y + 53); ctx.fillText('grows from 1024² to 4096²', x + B + 14, y + 68);
    } else {
      var st = DATA.video.steps[c.i], bw = 96, bh = 54, sc = mix(DATA.video.steps, c, 'h') / 45;
      ctx.setLineDash([4, 3]); ctx.strokeStyle = T.line; ctx.strokeRect(x + 0.5, y + 0.5, bw, bh); ctx.setLineDash([]);
      ctx.fillStyle = T.coarse; ctx.globalAlpha = 0.16; ctx.fillRect(x + bw * (1 - sc) / 2, y + bh * (1 - sc) / 2, bw * sc, bh * sc); ctx.globalAlpha = 1;
      ctx.strokeStyle = T.coarse; ctx.lineWidth = 1.8; ctx.setLineDash([5, 3]); ctx.strokeRect(x + bw * (1 - sc) / 2, y + bh * (1 - sc) / 2, bw * sc, bh * sc); ctx.setLineDash([]);
      ticksRow(ctx, T, x, y + bh + 10, bw, 21, st.f);
      font(ctx, 11, 600); ctx.fillStyle = T.coarse; ctx.fillText('RESOLUTION', x + bw + 14, y + 12);
      font(ctx, 14, 600); ctx.fillStyle = T.text; ctx.fillText((st.w * 16) + ' × ' + (st.h * 16), x + bw + 14, y + 31);
      font(ctx, 11.5, 400); ctx.fillStyle = T.sub; ctx.fillText('space: 480p to 720p', x + bw + 14, y + 47);
      font(ctx, 14, 600); ctx.fillStyle = T.text; ctx.fillText(st.f + ' latent frames', x + bw + 14, y + 67);
      font(ctx, 11.5, 400); ctx.fillStyle = T.sub; ctx.fillText('time: 11 to 21', x + bw + 14, y + 82);
    }
  }
  function drawWin(cv, c, T) {
    var f = fit(cv, 96), ctx = f.ctx, B = 70, x = 8, y = 13;
    if (S.mode === 'image') {
      var st = DATA.image.steps[c.i], s = B * Math.min(1, mix(DATA.image.steps, c, 'w') / mix(DATA.image.steps, c, 'g'));
      ctx.strokeStyle = T.coarse; ctx.lineWidth = 1; ctx.setLineDash([5, 3]); ctx.strokeRect(x + 0.5, y + 0.5, B, B); ctx.setLineDash([]);
      ctx.fillStyle = T.sparse; ctx.globalAlpha = 0.16; ctx.fillRect(x + (B - s) / 2, y + (B - s) / 2, s, s); ctx.globalAlpha = 1;
      ctx.strokeStyle = T.sparse; ctx.lineWidth = 1.8; ctx.strokeRect(x + (B - s) / 2, y + (B - s) / 2, s, s);
      ctx.fillStyle = T.sparse; ctx.beginPath(); ctx.arc(x + B / 2, y + B / 2, 2.4, 0, 6.3); ctx.fill();
      font(ctx, 11, 600); ctx.fillStyle = T.sparse; ctx.fillText('ATTENTION WINDOW', x + B + 14, y + 16);
      font(ctx, 15, 600); ctx.fillStyle = T.text; ctx.fillText(st.w >= st.g ? 'dense' : st.w + ' tokens wide', x + B + 14, y + 36);
      font(ctx, 11.5, 400); ctx.fillStyle = T.sub; ctx.fillText(st.w >= st.g ? 'the whole ' + st.g + ' × ' + st.g + ' grid' : 'on a grid ' + st.g + ' tokens wide', x + B + 14, y + 53);
    } else {
      var v = DATA.video.steps[c.i], bw = 96, bh = 54, fu = Math.min(1, mix(DATA.video.steps, c, 'ww') / mix(DATA.video.steps, c, 'w')), fv = Math.min(1, mix(DATA.video.steps, c, 'wh') / mix(DATA.video.steps, c, 'h')), lo = 0;
      ctx.strokeStyle = T.coarse; ctx.lineWidth = 1; ctx.setLineDash([5, 3]); ctx.strokeRect(x + 0.5, y + 0.5, bw, bh); ctx.setLineDash([]);
      ctx.fillStyle = T.sparse; ctx.globalAlpha = 0.16; ctx.fillRect(x + bw * (1 - fu) / 2, y + bh * (1 - fv) / 2, bw * fu, bh * fv); ctx.globalAlpha = 1;
      ctx.strokeStyle = T.sparse; ctx.lineWidth = 1.8; ctx.strokeRect(x + bw * (1 - fu) / 2, y + bh * (1 - fv) / 2, bw * fu, bh * fv);
      ctx.fillStyle = T.sparse; ctx.beginPath(); ctx.arc(x + bw / 2, y + bh / 2, 2.4, 0, 6.3); ctx.fill();
      ticksRow(ctx, T, x, y + bh + 10, bw * v.f / 21, v.f, v.f, lo, lo + v.wt - 1);
      font(ctx, 11, 600); ctx.fillStyle = T.sparse; ctx.fillText('ATTENTION WINDOW', x + bw + 14, y + 12);
      font(ctx, 14, 600); ctx.fillStyle = T.text; ctx.fillText(v.wh >= v.h && v.ww >= v.w ? 'dense in space' : v.wh + ' × ' + v.ww + ' of ' + v.h + ' × ' + v.w, x + bw + 14, y + 31);
      font(ctx, 14, 600); ctx.fillStyle = T.text; ctx.fillText(v.wt >= v.f ? 'dense in time' : v.wt + ' of ' + v.f + ' frames', x + bw + 14, y + 67);
    }
  }
  if (schedRoot) {
    var pick = function (r) { return schedRoot.querySelector('[data-role="' + r + '"]'); };
    var cvSpec = pick('spectrum'), cvCo = pick('coarse'), cvSp = pick('sparse'), cvRes = pick('res'), cvWin = pick('win'), cap2 = pick('cap');
    bindBar(schedRoot);
    views.push({ id: schedRoot.id, fn: function (c) {
      var T = theme(), mh = mapHeights();
      drawSpectrum(cvSpec, c, T, Math.min(mh.H + 8 + 96, 300));
      drawMaps(cvCo, c, T, 'pow'); drawMaps(cvSp, c, T, 'unc'); drawRes(cvRes, c, T); drawWin(cvWin, c, T);
      var cap = S.mode === 'image'
        ? 'Our spectrally informed coarse and sparse schedules, derived from the model’s power spectrum (<strong>left</strong>), follow the evolution of frequency power (<strong>middle</strong>) and uncertainty (<strong>right</strong>) throughout denoising. Early in denoising, weak high-frequency signal motivates coarse resolution, while later in denoising, uncertainty concentrates around higher frequencies, allowing attention to localize around finer details.'
        : 'Videos exhibit distinct spatial and temporal spectral profiles, each characterized by a power law (<strong>left</strong>). These spectra inform anisotropic spatiotemporal coarse and sparse schedules, extending the image generation framework to video (<strong>middle</strong>, <strong>right</strong>).';
      if (cap2.innerHTML !== cap) cap2.innerHTML = cap;
    } });
  }

  window.addEventListener('resize', redraw);
  window.addEventListener('c2s-theme', function () { setTimeout(redraw, 30); });
  redraw(); kick();
})();
