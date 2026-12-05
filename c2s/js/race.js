/* Speed comparisons, rebuilt after the overview video: every row runs a base model next to C2S and collects
   what C2S finishes in the same time. Timing follows the wall-clock speedups measured in the paper;
   the noise-to-image transition is drawn for illustration. */
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ---- the denoising picture: coarse structure first, detail later, under fading noise ----------------------
  var NL = 3 * 220009, noise = new Float32Array(NL);
  (function () { function g() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73; } for (var i = 0; i < NL; i += 3) { var v = g(); noise[i] = v + 0.3 * g(); noise[i + 1] = v + 0.3 * g(); noise[i + 2] = v + 0.3 * g(); } })();
  var VER = '?v=20261205o';   // change this whenever a race picture is replaced, so browsers fetch the new file
  function Source(src) { this.img = new Image(); this.img.src = src + VER; }
  var tiny = document.createElement('canvas'), tctx = tiny.getContext('2d');
  var work = document.createElement('canvas'), wctx = work.getContext('2d', { willReadFrequently: true });
  // q in [0, 1]: 0 = pure noise, 1 = finished
  function paint(cv, source, q, seed) {
    var cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var ctx = cv.getContext('2d'), ok = source && source.img.complete && source.img.naturalWidth;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (q >= 0.999 && ok) { ctx.drawImage(source.img, 0, 0, W, H); return; }
    var k = Math.min(1, 320 / Math.max(W, H)), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k));
    if (work.width !== w || work.height !== h) { work.width = w; work.height = h; }
    wctx.imageSmoothingEnabled = true; wctx.imageSmoothingQuality = 'high';
    if (ok) {
      var long = Math.max(w, h), cells = 3 * Math.pow(long / 3, Math.pow(q, 1.1)), bw = Math.max(2, Math.round(cells * w / long)), bh = Math.max(2, Math.round(cells * h / long));
      if (bw < w) { tiny.width = bw; tiny.height = bh; tctx.imageSmoothingQuality = 'high'; tctx.drawImage(source.img, 0, 0, bw, bh); wctx.drawImage(tiny, 0, 0, bw, bh, 0, 0, w, h); }
      else wctx.drawImage(source.img, 0, 0, w, h);
    } else { wctx.fillStyle = '#808080'; wctx.fillRect(0, 0, w, h); }
    var id = wctx.getImageData(0, 0, w, h), d = id.data, a = ok ? 1 - Math.pow(1 - q, 3) : 0, s = 60 * Math.pow(1 - q, 1.5), k = ((seed || 0) * 7919 * 3) % NL;
    for (var i = 0, L = d.length; i < L; i += 4) {
      d[i] = 128 + a * (d[i] - 128) + s * noise[k]; d[i + 1] = 128 + a * (d[i + 1] - 128) + s * noise[k + 1]; d[i + 2] = 128 + a * (d[i + 2] - 128) + s * noise[k + 2];
      k += 3; if (k >= NL) k = 0;
    }
    wctx.putImageData(id, 0, 0);
    ctx.drawImage(work, 0, 0, w, h, 0, 0, W, H);
    if (ok && q > 0.88) { ctx.globalAlpha = (q - 0.88) / 0.12; ctx.drawImage(source.img, 0, 0, W, H); ctx.globalAlpha = 1; }   // the finest detail arrives last, at full sharpness
  }

  // ---- one race: several rows on one clock ---------------------------------------------------------------
  var PRE = 2100;
  function Race(root, rows, opt) {
    var self = this, D = opt.duration, HOLD = opt.hold;
    this.t = 0; this.last = 0; this.visible = false; this.raf = 0;
    rows.forEach(function (R) {
      var row = el('div', 'race-row' + (opt.wall ? ' wall' : ''));
      row.style.setProperty('--ar', R.ar || '1 / 1');
      row.appendChild(el('div', 'race-label', '<span>' + R.label + '</span>'));
      var a = el('div', 'race-cell'), b = el('div', 'race-cell'), side = el('div', 'race-side');
      a.innerHTML = '<div class="race-col-title"><span>' + opt.baseName + '</span><b>1.0×</b></div><div class="race-panel"><canvas></canvas><span class="race-tag"></span><span class="race-cue"></span></div><div class="race-bar"><i></i></div>';
      b.innerHTML = '<div class="race-col-title ours"><span>' + opt.oursName + '</span><b>' + R.speed.toFixed(1) + '×</b></div><div class="race-panel ours"><canvas></canvas><span class="race-tag"></span><span class="race-cue"></span></div><div class="race-bar ours"><i></i></div>';
      side.innerHTML = '<div class="race-side-title"><span>' + opt.sideName + '</span><b></b></div><div class="race-gallery"></div>';
      row.appendChild(a); row.appendChild(b); row.appendChild(side); root.appendChild(row);
      R.cvA = a.querySelector('canvas'); R.cvB = b.querySelector('canvas');
      R.tagA = a.querySelector('.race-tag'); R.tagB = b.querySelector('.race-tag');
      R.cues = [a.querySelector('.race-cue'), b.querySelector('.race-cue')];
      R.barA = a.querySelector('.race-bar > i'); R.barB = b.querySelector('.race-bar > i');
      R.count = side.querySelector('.race-side-title b');
      var gal = side.querySelector('.race-gallery'); gal.style.setProperty('--gcols', R.cols);
      R.base = new Source(R.baseSrc);
      R.n = Math.floor(R.speed);
      R.items = R.files.slice(0, R.n).map(function (f) { return new Source(f); });
      R.slots = R.items.map(function (it, k) {
        var s = el('div', 'race-slot', '<i></i>'), i = s.firstChild;
        if (R.sprite && !(R.direct && R.direct[k])) {   // tiles listed in `direct` use their own, sharper file
          var sc = R.sprite.cols, sr = Math.ceil(R.n / sc), c = k % sc, r = Math.floor(k / sc);
          i.style.backgroundImage = 'url(' + R.sprite.src + VER + ')';
          i.style.backgroundSize = (sc * 100) + '% ' + (sr * 100) + '%';
          i.style.backgroundPosition = (sc > 1 ? 100 * c / (sc - 1) : 0) + '% ' + (sr > 1 ? 100 * r / (sr - 1) : 0) + '%';
        } else i.style.backgroundImage = 'url(' + it.img.src + ')';
        gal.appendChild(s); return s;
      });
      R.show = R.show || R.items.map(function (_, i) { return i; });
      R.done = -1;
      if (opt.wall) R.tagB.textContent = (R.steps / R.speed).toFixed(2) + ' effective steps';
    });
    root.appendChild(el('p', 'anim-cap', opt.caption));

    function frame(t) {
      var pre = t < PRE, tt = Math.max(0, Math.min(t - PRE, D)), q = tt / D, end = t >= PRE + D;
      var cue = !pre ? (t - PRE < 500 ? 'Go!' : '') : t < 700 ? 'Ready' : t < 1400 ? 'Set' : 'Go!';
      rows.forEach(function (R, ri) {
        var each = D / R.speed, k = Math.floor(tt / each), r = (tt - k * each) / each, finished = k >= R.n;
        // one fixed noise sample per picture: it does not change before the start, and only fades while denoising
        var seedA = 101 + 17 * ri, seedB = 7 * ri + 13 * (k + 1);
        paint(R.cvA, R.base, end ? 1 : pre ? 0 : q, seedA);
        if (finished || end) paint(R.cvB, R.items[R.n - 1], 1, 0);
        else paint(R.cvB, k === R.n - 1 ? R.items[R.n - 1] : R.items[R.show[k % R.show.length]], pre ? 0 : r, seedB);
        R.tagA.textContent = 'Step ' + Math.min(R.steps, Math.floor(q * R.steps)) + ' / ' + R.steps;
        if (!opt.wall) R.tagB.textContent = pre ? '' : opt.unit + ' ' + Math.min(R.n, k + 1) + ' / ' + R.n;
        R.barA.style.width = (100 * q) + '%'; R.barB.style.width = (finished || end ? 100 : pre ? 0 : 100 * r) + '%';
        R.cues.forEach(function (c) { if (c.textContent !== cue) c.textContent = cue; c.style.opacity = cue ? (cue === 'Go!' && !pre ? Math.max(0, 1 - (t - PRE) / 500) : 1) : 0; });
        var nd = pre ? 0 : Math.min(R.n, k);
        if (nd !== R.done) {
          R.slots.forEach(function (s, i) { s.classList.toggle('in', i < nd); }); R.done = nd;
          R.count.textContent = nd + ' ' + opt.unit + (nd === 1 ? '' : 's');
        }
      });
    }
    function tick(ts) {
      self.raf = 0; if (!self.visible) return;
      var dt = self.last ? Math.min(80, ts - self.last) : 16; self.last = ts; self.t += dt;
      if (self.t > PRE + D + HOLD) self.t = 0;
      frame(self.t); self.raf = requestAnimationFrame(tick);
    }
    function kick() { if (!self.raf && self.visible && !reduce) { self.last = 0; self.raf = requestAnimationFrame(tick); } }
    function still() { frame(reduce ? PRE + D : self.t); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (e) { self.visible = e.isIntersecting; if (self.visible) { still(); kick(); } }); }, { threshold: 0.15 }).observe(root);
    else { this.visible = true; kick(); }
    window.addEventListener('resize', still);
    rows.forEach(function (R) { [R.base].concat(R.items).forEach(function (s) { s.img.addEventListener('load', function () { if (!self.raf) still(); }); }); });
    root.addEventListener('click', function (e) { if (e.target.closest('.race-panel')) { self.t = 0; still(); kick(); } });
    still();
  }

  function seq(dir, ids) { return ids.map(function (i) { return dir + pad(i) + '.jpg'; }); }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }

  // ---- base model against C2S ------------------------------------------------------------------------------
  var r1 = document.getElementById('race-base');
  if (r1) new Race(r1, [
    { label: 'Ideogram 4 · 4096²', speed: 12.8, steps: 48, cols: 6, baseSrc: 'media/race/ideogram4/full_dense.jpg',
      files: seq('media/race/ideogram4/c2s_', [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 8]) },
    { label: 'FLUX 3 · 4096²', speed: 8.2, steps: 50, cols: 6, baseSrc: 'media/race/flux3/full_dense.jpg',
      files: seq('media/race/flux3/c2s_', [0, 1, 2, 3, 4, 8, 9, 7]) }
  ], {
    duration: 13500, hold: 4200, baseName: 'Full-Dense', oursName: 'C2S', sideName: 'Finished by C2S in the same time', unit: 'image',
    caption: 'The timing follows the measured wall-clock denoising speedup; the noise-to-image transition is illustrative.'
  });

  // ---- base model against distilled + C2S --------------------------------------------------------------------
  var r2 = document.getElementById('race-distill');
  if (r2) new Race(r2, [
    { label: 'FLUX 3 · 4096²', speed: 86.6, steps: 50, cols: 22, baseSrc: 'media/race/dist/f3/base.jpg', files: seq('media/race/dist/f3/', range(86)), sprite: { src: 'media/race/wall_flux3.jpg', cols: 22 }, direct: { 85: true } },
    { label: 'FLUX.2 · 2048²', speed: 83.9, steps: 50, cols: 22, baseSrc: 'media/race/dist/f2/base.jpg', files: seq('media/race/dist/f2/', range(83)), sprite: { src: 'media/race/wall_flux2.jpg', cols: 22 }, direct: { 82: true } },
    { label: 'WAN 2.2 · 720p', speed: 57.5, steps: 40, cols: 15, ar: '16 / 9', baseSrc: 'media/race/dist/wan/base.jpg', files: seq('media/race/dist/wan/', range(57)), sprite: { src: 'media/race/wall_wan22.jpg', cols: 13 }, direct: { 56: true },
      show: [1, 3, 4, 5, 6, 7, 12, 13, 16, 21, 22, 25, 26, 32, 33, 34, 43, 44, 45, 46, 47, 55] }
  ], {
    duration: 9000, hold: 3500, wall: true, baseName: 'Base model', oursName: 'Distilled + C2S', sideName: 'Finished by distilled + C2S in the same time', unit: 'result',
    caption: 'The timing follows the measured wall-clock denoising speedup; the noise-to-image transition is illustrative.'
  });
})();
