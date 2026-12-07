/* Speed comparisons, drawn live (no recorded clip): every row runs a base model next to C2S and collects, in the
   grid on its right, what C2S finishes in the same time. The layout and the labels follow the recorded results
   clip; each denoising picture is drawn as in the recorded clips (blurred, under a gray veil and drifting gray specks
   that fade as it denoises; user, 12-07). Timing follows the
   wall-clock speedups measured in the paper. Videos play once they are finished, in the panels and in the grid.

   The three WAN 2.2 960p results still missing are named in js/slots.js (the fill-in list): an empty name there
   keeps the hatched place. Other rows list their files at the end of this file; change VER after a change. */
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ---- the denoising picture, drawn exactly as in the recorded results clips (scenes/results.js and
  //      results_video.js, drawNoisy; user, 12-07): the picture blurred (34 n^1.6 clip pixels), a gray veil of opacity
  //      0.8 n^1.5 and gray specks, n = 1 - progress. The specks drift on their own (0.16 of the picture a second at most),
  //      2 to 5 clip pixels, grays 40 to 255, and their number is 6400 n on a picture (380 clip pixels square) or
  //      6000 n on a video (460 x 259); sizes and blur scale with the picture's width against those.
  var GR = [];
  (function () { for (var i = 0; i < 6400; i++) GR.push({ x: Math.random(), y: Math.random(), vx: 0.32 * (Math.random() - 0.5), vy: 0.32 * (Math.random() - 0.5), s: 2 + 3 * Math.random(), g: Math.floor(40 + 215 * Math.random()) }); })();
  var VER = '?v=20261209h';   // change this whenever a race picture or video is replaced, so browsers fetch the new file
  // A picture or a video is fetched only when its race comes near the window (go), so the top of the page loads first.
  function Source(src, video) {
    this.url = src + VER; this.video = !!video;
    if (video) { var v = this.el = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; }
    else this.el = new Image();
  }
  Source.prototype.go = function () { if (!this.started) { this.started = true; this.el.src = this.url; if (this.video) this.el.load(); } };
  Source.prototype.ok = function () { return this.video ? this.el.readyState >= 2 : (this.el.complete && this.el.naturalWidth > 0); };
  Source.prototype.onready = function (f) { this.el.addEventListener(this.video ? 'loadeddata' : 'load', f); };
  Source.prototype.play = function () { if (!this.video) return; var p = this.el.play(); if (p && p.catch) p.catch(function () {}); };
  Source.prototype.rest = function () { if (!this.video) return; this.el.pause(); try { if (this.el.currentTime) this.el.currentTime = 0; } catch (e) {} };
  // A source may be one part of its picture or video: box = [x, y, width, height] in the file's own pixels.
  function put(c, source, w, h) { var b = source.box; if (b) c.drawImage(source.el, b[0], b[1], b[2], b[3], 0, 0, w, h); else c.drawImage(source.el, 0, 0, w, h); }
  // q in [0, 1]: 0 = pure noise, 1 = finished
  function paint(cv, source, q, seed) {
    var cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    var ok = !!source && source.ok(), key = q >= 0.999 && ok && !source.video ? source.url + '|' + W + 'x' + H : '';
    if (key && cv._key === key) return;   // a finished picture is drawn once
    cv._key = key;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (q >= 0.999 && ok) { put(ctx, source, W, H); return; }   // a finished video is drawn again every frame, so it plays
    var n = 1 - q, wide = W > 1.3 * H, unit = W / (wide ? 460 : 380), N = wide ? 6000 : 6400;
    var blur = 34 * Math.pow(n, 1.6) * unit, pad = blur * 2;   // drawn past the edges, so the blur does not fade them
    ctx.fillStyle = '#777'; ctx.fillRect(0, 0, W, H);
    if (ok) {
      ctx.save(); ctx.filter = blur > 0.3 ? 'blur(' + blur.toFixed(1) + 'px)' : 'none';
      ctx.translate(-pad, -pad); put(ctx, source, W + 2 * pad, H + 2 * pad);
      ctx.restore(); ctx.filter = 'none';
    }
    ctx.fillStyle = 'rgba(119,119,119,' + (0.8 * Math.pow(n, 1.5)).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);   // the veil
    var cnt = Math.floor(N * n), t = performance.now() / 1000, o = ((seed || 0) * 977) % GR.length;
    for (var i = 0; i < cnt; i++) {   // the specks
      var p = GR[(i + o) % GR.length], px = ((p.x + p.vx * t) % 1 + 1) % 1, py = ((p.y + p.vy * t) % 1 + 1) % 1, z = p.s * unit;
      ctx.fillStyle = 'rgba(' + p.g + ',' + p.g + ',' + p.g + ',0.85)'; ctx.fillRect(px * W, py * H, z, z);
    }
  }

  // ---- one race: several rows on one clock ---------------------------------------------------------------
  // A row's base and each of its items is { pic: still picture, vid: video }, either or both; an item may be null.
  var PRE = 1500;
  function Race(root, rows, opt) {
    var self = this, D = opt.duration, HOLD = opt.hold;
    this.t = 0; this.last = 0; this.visible = false; this.raf = 0; this.away = true;
    rows.forEach(function (R) {
      var row = el('div', 'race-row' + (opt.wall ? ' wall' : ''));
      row.style.setProperty('--ar', R.ar || '1 / 1'); if (R.side) row.style.setProperty('--side', R.side);
      row.appendChild(el('div', 'race-label', '<span>' + R.label + '</span>'));
      var a = el('div', 'race-cell'), b = el('div', 'race-cell'), side = el('div', 'race-side');
      a.innerHTML = '<div class="race-col-title"><span>' + opt.baseName + '</span><b>1.0×</b></div><div class="race-panel"><canvas></canvas><span class="race-tag"></span><span class="race-cue"></span></div><div class="race-bar"><i></i></div>';
      b.innerHTML = '<div class="race-col-title ours"><span>' + opt.oursName + '</span><b>' + R.speed.toFixed(1) + '×</b></div><div class="race-panel ours"><canvas></canvas><span class="race-tag"></span><span class="race-cue"></span></div><div class="race-bar ours"><i></i></div>';
      side.innerHTML = '<div class="race-side-title"><span>' + opt.sideName + '</span><b></b></div><div class="race-gallery"></div>';
      row.appendChild(a); row.appendChild(b); row.appendChild(side); root.appendChild(row);
      R.panA = a.querySelector('.race-panel'); R.panB = b.querySelector('.race-panel');
      R.cvA = a.querySelector('canvas'); R.cvB = b.querySelector('canvas');
      R.tagA = a.querySelector('.race-tag'); R.tagB = b.querySelector('.race-tag');
      R.cues = [a.querySelector('.race-cue'), b.querySelector('.race-cue')];
      R.barA = a.querySelector('.race-bar > i'); R.barB = b.querySelector('.race-bar > i');
      R.count = side.querySelector('.race-side-title b'); R.unit = R.unit || opt.unit;
      var gal = side.querySelector('.race-gallery'); gal.style.setProperty('--gcols', R.cols);
      R.all = [];                                             // every source of the row
      function src(path, video) { var s = new Source(path, video); R.all.push(s); return s; }
      function over(panel, path) { var s = src(path, true); s.el.className = 'race-vid'; panel.insertBefore(s.el, panel.querySelector('.race-tag')); return s; }
      // the base model's result: painted from its picture (or the video's first frame); a video plays once finished
      // A video plays the whole time, also under the noise (user, 12-07); its still is shown only until the video has loaded.
      R.endA = R.base.vid ? over(R.panA, R.base.vid) : null;
      R.base.still = R.base.pic ? src(R.base.pic) : null;
      R.isVid = !!R.base.vid;
      R.n = Math.floor(R.speed);
      R.items = R.items.slice(0, R.n); while (R.items.length < R.n) R.items.push(null);
      R.slots = R.items.map(function (it, k) {
        var s = el('div', 'race-slot', '<i></i>'), i = s.firstChild;
        if (!it) { s.classList.add('todo'); s.title = 'To be added'; gal.appendChild(s); return s; }
        if (it.vid) { it.v = src(it.vid, true); s.appendChild(it.v.el); }
        if (it.pic) {
          it.src = src(it.pic);
          if (R.sprite && !(R.direct && R.direct[k])) {   // tiles listed in `direct` use their own, sharper file
            var sc = R.sprite.cols, sr = Math.ceil(R.n / sc), c = k % sc, r = Math.floor(k / sc);
            s._bg = 'url(' + R.sprite.src + VER + ')';
            i.style.backgroundSize = (sc * 100) + '% ' + (sr * 100) + '%';
            i.style.backgroundPosition = (sc > 1 ? 100 * c / (sc - 1) : 0) + '% ' + (sr > 1 ? 100 * r / (sr - 1) : 0) + '%';
          } else s._bg = 'url(' + it.src.url + ')';
        } else it.src = it.v;                                 // a video with no still is painted from its first frame
        gal.appendChild(s); return s;
      });
      R.endB = R.end ? over(R.panB, R.end) : null;            // a wall of stills: its last result plays in the panel from this file
      // a wall of videos: one video holds every tile, and each place draws its own tile from it, so all of them play
      if (R.mosaic) {
        R.mos = src(R.mosaic.src, true); R.mos.el.className = 'race-src'; root.appendChild(R.mos.el);
        R.tiles = R.slots.map(function (s) { var c = document.createElement('canvas'); s.appendChild(c); return c; });
        // result j as a moving source for the C2S panel: its tile of the wall video (a video is never still: user, 12-07)
        R.tileSrc = function (j) { var M = R.mosaic; return { el: R.mos.el, video: true, url: 'tile' + j, ok: function () { return R.mos.ok(); },
          box: [Math.round(M.px * (j % M.cols)) + M.off, Math.round(M.py * Math.floor(j / M.cols)) + M.off, M.w, M.h] }; };
      }
      R.show = R.show || R.items.map(function (_, i) { return i; });
      R.done = -1; R.playA = false; R.playB = false;
      if (opt.wall) R.tagB.textContent = (R.steps / R.speed).toFixed(2) + ' effective steps';
    });

    function frame(t) {
      var pre = t < PRE, tt = Math.max(0, Math.min(t - PRE, D)), q = tt / D, end = t >= PRE + D;
      var cue = !pre ? (t - PRE < 400 ? 'Go!' : '') : t < PRE / 3 ? 'Ready' : t < 2 * PRE / 3 ? 'Set' : 'Go!';
      rows.forEach(function (R, ri) {
        var each = D / R.speed, k = Math.floor(tt / each), r = (tt - k * each) / each, finished = k >= R.n || end;
        // one set of specks per picture: they drift smoothly over it and thin out while it denoises, as in the recorded
        // clip. A video keeps its set too; picking a new set 16 times a second made the noise jump (user, 12-07).
        var seedA = 101 + 17 * ri, seedB = 7 * ri + 13 * (k + 1), lastIt = R.items[R.n - 1];
        var kc = pre ? 0 : Math.min(k, R.n - 1);              // the C2S result being made now; it and the ones before it play
        paint(R.cvA, R.endA && R.endA.ok() ? R.endA : (R.base.still || R.endA), end ? 1 : pre ? 0 : q, seedA);
        if (finished) paint(R.cvB, lastIt && lastIt.src, 1, 0);
        else if (R.mos && R.mos.ok() && k < R.n - 1) paint(R.cvB, R.tileSrc(k), pre ? 0 : r, seedB);   // the result being made is its own playing tile
        else { var it = k === R.n - 1 ? lastIt : R.items[R.show[k % R.show.length]]; paint(R.cvB, it && it.src, pre ? 0 : r, seedB); }
        R.tagA.textContent = 'Step ' + Math.min(R.steps, Math.floor(q * R.steps)) + ' / ' + R.steps;
        if (opt.wall && end !== R.flash) { R.flash = end; R.tagB.classList.toggle('flash', end); }   // once the race is done the effective steps light up for a moment, as in the recorded clip
        R.barA.style.width = (100 * q) + '%'; R.barB.style.width = (finished ? 100 : pre ? 0 : 100 * r) + '%';
        R.cues.forEach(function (c) { if (c.textContent !== cue) c.textContent = cue; c.style.opacity = cue ? (cue === 'Go!' && !pre ? Math.max(0, 1 - (t - PRE) / 400) : 1) : 0; });
        // finished videos play: the base model's and the last C2S result in their panels, every result in the grid
        if (finished !== R.playB) { R.playB = finished; R.panB.classList.toggle('play', finished && !!R.endB); if (R.endB) { if (finished) R.endB.play(); else R.endB.rest(); } }
        var nd = pre ? 0 : Math.min(R.n, k);
        if (nd !== R.done) {
          R.slots.forEach(function (s, i) {
            var on = i < nd, it = R.items[i]; if (s._on === on) return; s._on = on; s.classList.toggle('in', on);
          });
          R.done = nd;
          R.count.textContent = nd + ' ' + R.unit + (nd === 1 ? '' : 's');
        }
        if (R.mos) {
          if (!R.mosOn) { R.mosOn = true; R.mos.play(); }   // from Ready on: the C2S panel paints from it
          if (nd > 0 && R.mos.ok()) {
            var mv = R.mos.el, mt = mv.currentTime, M = R.mosaic, fresh = mt !== R.mosT || nd !== R.mosN; R.mosT = mt; R.mosN = nd;
            if (fresh) for (var j = 0; j < nd; j++) {
              var c = R.tiles[j], cw = c.clientWidth, ch = c.clientHeight; if (!cw) continue;
              var dp = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(cw * dp), H = Math.round(ch * dp);
              if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
              c.getContext('2d').drawImage(mv, Math.round(M.px * (j % M.cols)) + M.off, Math.round(M.py * Math.floor(j / M.cols)) + M.off, M.w, M.h, 0, 0, W, H);
            }
          }
          if (!self.away && R.mos.el.paused && R.mos.ok()) R.mos.play();
        }
        // a browser may pause a video on its own (a hidden tab, a race scrolled away): whatever should be playing is started again
        if (!self.away) {
          if (R.endA && R.endA.el.paused) R.endA.play();
          if (R.endB && R.playB && R.endB.el.paused) R.endB.play();
          for (var i = 0; i <= kc; i++) { var v = R.items[i] && R.items[i].v; if (v && v.el.paused) v.play(); }
        }
        for (var u = kc + 1; u < R.n; u++) { var w = R.items[u] && R.items[u].v; if (w && !w.el.paused) w.rest(); }   // results not started yet wait at their first frame
      });
    }
    function hush(away) { self.away = away; if (away) rows.forEach(function (R) { R.all.forEach(function (s) { if (s.video) s.el.pause(); }); }); }   // nothing plays off screen
    function tick(ts) {
      self.raf = 0; if (!self.visible || self.frozen) return;
      var dt = self.last ? Math.min(80, ts - self.last) : 16; self.last = ts; self.t += dt;
      if (self.t > PRE + D + HOLD) self.t = 0;
      frame(self.t); self.raf = requestAnimationFrame(tick);
    }
    function kick() { if (!self.raf && self.visible && !reduce) { self.last = 0; self.raf = requestAnimationFrame(tick); } }
    function still() { frame(reduce ? PRE + D : self.t); }
    var awake = false, due = 0;
    function wake() {   // start fetching this race's pictures and videos
      if (awake) return; awake = true;
      rows.forEach(function (R) {
        R.all.forEach(function (s) { s.go(); });
        R.slots.forEach(function (s) { if (s._bg) s.firstChild.style.backgroundImage = s._bg; });
      });
    }
    function soon() { if (!due) due = setTimeout(function () { due = 0; if (!self.raf) still(); }, 80); }   // one redraw for a burst of arrivals
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { self.visible = e.isIntersecting; hush(!self.visible); if (self.visible) { wake(); still(); kick(); } }); }, { threshold: 0.15 }).observe(root);
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) wake(); }); }, { rootMargin: '1200px 0px' }).observe(root);
    } else { this.visible = true; this.away = false; wake(); kick(); }
    window.addEventListener('resize', function () { rows.forEach(function (R) { R.cvA._key = R.cvB._key = ''; }); still(); });
    rows.forEach(function (R) { R.all.forEach(function (s) { s.onready(soon); }); });
    root.addEventListener('click', function () { self.frozen = false; self.t = 0; still(); kick(); });   // a click on any animation plays it again
    root.c2sSeek = function (ms) { self.frozen = true; self.t = ms; wake(); frame(ms); };   // for checking a moment
    still();
  }

  function pics(dir, ids) { return ids.map(function (i) { return { pic: dir + pad(i) + '.jpg' }; }); }
  // the three 960p videos still to come are named in js/slots.js; an empty name keeps the hatched place
  var W960 = ((window.C2S_SLOTS && window.C2S_SLOTS.wan960) || []).concat(['', '', '']).slice(0, 3);
  function vids(dir, names) { return names.map(function (n) { return n ? { vid: dir + n + '.mp4' } : null; }); }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  var V = 'media/video/', D = 'media/race/dist/';

  // ---- training-free: Full-Dense against C2S ---------------------------------------------------------------
  // In every row the last C2S result and the Full-Dense result are the same prompt.
  var r1 = document.getElementById('race-tf');
  if (r1) new Race(r1, [
    { label: 'Ideogram 4', speed: 12.8, steps: 48, cols: 6, side: '3.5fr', base: { pic: 'media/race/ideogram4/full_dense.jpg' },
      items: pics('media/race/ideogram4/c2s_', [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 8]) },
    { label: 'FLUX 3', speed: 8.2, steps: 50, cols: 6, side: '3.5fr', base: { pic: 'media/race/flux3/full_dense.jpg' },
      items: pics('media/race/flux3/c2s_', [0, 1, 2, 3, 4, 8, 9, 7]) },
    { label: 'WAN 2.2 720p', speed: 3.9, steps: 40, unit: 'video', cols: 3, ar: '16 / 9', side: '2.5fr', base: { vid: V + 'a14b_720p/full_dense/p0020.mp4' },
      items: vids(V + 'a14b_720p/c2s/', ['p0015', 'p0019', 'p0020']) },
    // seven results fit; four C2S videos are here, the three `null` places wait for theirs
    { label: 'WAN 2.2 960p', speed: 7.6, steps: 40, unit: 'video', cols: 4, ar: '16 / 9', side: '2.5fr', base: { vid: V + 'a14b_960p/full_dense/p0089.mp4' },
      items: vids(V + 'a14b_960p/c2s/', ['p0054', 'p0058', 'p0068']).concat(W960.map(function (f) { return f ? { vid: f } : null; }), vids(V + 'a14b_960p/c2s/', ['p0089'])) }
  ], { duration: 12000, hold: 5200, baseName: 'Full-Dense', oursName: 'C2S', sideName: 'Finished by C2S in the same time', unit: 'image' });

  // ---- distillation: base model against distilled + C2S ------------------------------------------------------
  // All 57 results of the WAN wall play: media/race/wall_wan22.mp4 is the finished wall cut from the submitted overview
  // video (12 x 5 tiles; 3.3 s played forward only, its end dissolved into its start so the loop has no jump and no
  // backward motion: user, 12-07). The stills under it show until it loads.
  var wan = pics(D + 'wan/', range(57));
  // Sharper walls, once js/slots.js names them: a folder of the original pictures replaces the low-resolution ones
  // (the last position keeps the page's own, sharp file), and one large video of all 57 results replaces the small one.
  var SL = window.C2S_SLOTS || {};
  function wall(dir, own, n) { return dir ? pics(dir.replace(/\/?$/, '/'), range(n - 1)).concat(pics(own, [n - 1])) : pics(own, range(n)); }
  var wanWall = SL.wallWan ? { src: SL.wallWan, cols: 12, px: 320, py: 180, w: 320, h: 180, off: 0 } : { src: 'media/race/wall_wan22.mp4', cols: 12, px: 66.82, py: 39.25, w: 63, h: 35, off: 1 };
  var r2 = document.getElementById('race-dist');
  if (r2) new Race(r2, [
    { label: 'FLUX 3', speed: 86.6, steps: 50, cols: 22, side: '5fr', base: { pic: D + 'f3/base.jpg' }, items: wall(SL.wallFlux3, D + 'f3/', 86), sprite: SL.wallFlux3 ? null : { src: 'media/race/wall_flux3.jpg', cols: 22 }, direct: { 85: true } },
    { label: 'FLUX.2', speed: 83.9, steps: 50, cols: 22, side: '5fr', base: { pic: D + 'f2/base.jpg' }, items: wall(SL.wallFlux2, D + 'f2/', 83), sprite: SL.wallFlux2 ? null : { src: 'media/race/wall_flux2.jpg', cols: 22 }, direct: { 82: true } },
    { label: 'WAN 2.2', speed: 57.5, steps: 40, cols: 12, ar: '16 / 9', side: '2.4fr', base: { pic: D + 'wan/base.jpg', vid: D + 'wan/base.mp4' }, items: wan, sprite: { src: 'media/race/wall_wan22.jpg', cols: 13 }, direct: { 56: true }, end: V + 'lightning_720p/c2s/p0109.mp4',
      mosaic: wanWall,
      show: [1, 3, 4, 5, 6, 7, 12, 13, 16, 21, 22, 25, 26, 32, 33, 34, 43, 45, 46, 47, 55] }
  ], { duration: 9000, hold: 5200, wall: true, baseName: 'Base model', oursName: 'Distilled + C2S', sideName: 'Finished by distilled + C2S in the same time', unit: 'result' });
})();
