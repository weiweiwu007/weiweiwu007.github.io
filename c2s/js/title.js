// Title animation, ported from the supplementary video's title scene (video/scenes/title.js in the paper repository):
//   Coarse    : denoised from animated noise, going from blurry to sharp.
//   Sparse    : noisy shards of the word drift into place while they are denoised, and are welded together with sparks;
//               "-to-" appears with the sparks.
//   Diffusion : denoised from noise.
//   Subtitle  : revealed by a bullet that shoots across the line.
// The words keep the page's colours (Coarse blue, Sparse red); sparks, weld glow and bullet are the video's.
// The animation is drawn on a canvas laid over the title, with every character drawn where the browser lays it out,
// so the canvas can be removed at the end and the real text is shown in its place. It replays every 25 s.
// A click on the title replays it at once.
// Lengths and speeds in the video are pixels of a 1920x1080 frame; U scales them to the title's font size here.
(function () {
'use strict';
var h1 = document.getElementById('hero-title');
if (!h1) return;

// ---------- timeline (seconds), as in the video ----------
var COARSE_T    = [0.15, 1.6];   // noisy and blurry -> clean and sharp
var SHARD_T     = [0.6, 1.95];   // shards are denoised while Coarse is still clearing
var SPARK_END   = 3.5;           // last stray spark starts just after the bullet
var SHARD_DIST  = [130, 270];    // video px from home
var WELD_DEPART = [0.6, 1.0];    // shards drift into place while still noisy, left to right
var WELD_FLY    = 0.85;          // so the word is whole by the time it is clean
var TO_T        = [1.5, 1.9];
var DIFF_T      = [1.7, 2.55];
var BULLET_T    = [2.6, 3.3];

var clamp = function (x, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return Math.min(b, Math.max(a, x)); };
var prog = function (t, a, b) { return clamp((t - a) / (b - a)); };
var lerp = function (a, b, u) { return a + (b - a) * u; };
var easeInOut = function (x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var rgbOf = function (css) { return css.match(/[\d.]+/g).slice(0, 3).map(Number); };

// Gaussian-like blur of an alpha array (three box passes), standing in for the video's canvas blur(sigma) filter.
function blurAlpha(src, w, h, sigma) {
  var r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  var a = Float32Array.from(src), b = new Float32Array(w * h), n = 2 * r + 1;
  for (var pass = 0; pass < 3; pass++) {
    for (var y = 0; y < h; y++) {                       // horizontal, a -> b
      var s = 0, row = y * w;
      for (var x = -r; x <= r; x++) if (x >= 0 && x < w) s += a[row + x];
      for (x = 0; x < w; x++) {
        b[row + x] = s / n;
        if (x + r + 1 < w) s += a[row + x + r + 1];
        if (x - r >= 0) s -= a[row + x - r];
      }
    }
    for (x = 0; x < w; x++) {                           // vertical, b -> a
      s = 0;
      for (y = -r; y <= r; y++) if (y >= 0 && y < h) s += b[y * w + x];
      for (y = 0; y < h; y++) {
        a[y * w + x] = s / n;
        if (y + r + 1 < h) s += b[(y + r + 1) * w + x];
        if (y - r >= 0) s -= b[(y - r) * w + x];
      }
    }
  }
  return a;
}

var LOOP = 25000;  // ms from one start to the next
var run = null;   // the animation that is playing: { raf, canvas }
var loopTimer = 0;

// Words whose effect is over are shown as the page's real text at once (crisp at any zoom), not as a drawing of it:
// reveal() makes one visible while the rest of the title is still hidden behind the canvas.
var shown = [];
function reveal(el) { if (el.style.visibility !== 'visible') { el.style.visibility = 'visible'; shown.push(el); } }

function finish() {
  shown.forEach(function (el) { el.style.visibility = ''; }); shown = [];
  if (!run) return;
  cancelAnimationFrame(run.raf);
  run.canvas.remove();
  run = null;
  h1.classList.remove('anim');
}

function start() {
  finish();
  clearTimeout(loopTimer);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  loopTimer = setTimeout(start, LOOP);   // replays every 25 s
  h1.classList.add('anim');

  var LIGHT = !document.body.classList.contains('dark-mode');
  var FIRE = LIGHT ? 'source-over' : 'lighter';   // additive light only shows on a dark background
  var fire = LIGHT   // [hot, mid, cool] as r,g,b
    ? ['250,200,50', '222,165,22', '176,126,10']   // gold
    : ['255,245,215', '255,170,60', '255,90,0'];
  var rnd = mulberry32(11);
  var dpr = window.devicePixelRatio || 1;

  // U: this title's font size over the video's (the video sizes its Times title line to 1560 px).
  var probe = document.createElement('canvas').getContext('2d');
  probe.font = '700 100px "Times New Roman", Times, serif';
  var SIZE_V = Math.floor(100 * 1560 / probe.measureText('Coarse-to-Sparse Diffusion').width);
  var fs = parseFloat(getComputedStyle(h1.querySelector('.tw-coarse')).fontSize);
  var U = fs / SIZE_V;

  // ---------- overlay canvas: the viewport's width, the title's height plus room for shards and sparks ----------
  var M = Math.ceil(2.5 * fs);
  var hr = h1.getBoundingClientRect();
  var CW = document.documentElement.clientWidth, CH = Math.ceil(hr.height + 2 * M);
  var ox0 = 0, oy0 = hr.top - M;   // the canvas's top left, in viewport coordinates at measuring time
  var cv = document.createElement('canvas');
  cv.className = 'title-canvas';
  cv.setAttribute('aria-hidden', 'true');
  cv.width = Math.round(CW * dpr); cv.height = Math.round(CH * dpr);
  cv.style.cssText = 'left:' + (-hr.left) + 'px;top:' + (-M) + 'px;width:' + CW + 'px;height:' + CH + 'px';
  var ctx = cv.getContext('2d');

  // ---------- each character where the browser laid it out, in canvas css px ----------
  function glyphs(el) {
    var out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(), node;
    while ((node = walk.nextNode())) {
      var cs = getComputedStyle(node.parentElement);
      var font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      probe.font = font;
      for (var i = 0; i < node.length; i++) {
        var ch = node.data[i];
        if (/\s/.test(ch)) continue;
        range.setStart(node, i); range.setEnd(node, i + 1);
        var b = range.getBoundingClientRect(), m = probe.measureText(ch);
        var asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
        out.push({ ch: ch, font: font, x: b.left - ox0, w: m.width, asc: asc, desc: desc,
                   y: b.top - oy0 + (b.height - asc - desc) / 2 + asc });
      }
    }
    return out;
  }
  function drawGlyphs(g, gl, x, y) {
    for (var i = 0; i < gl.length; i++) { g.font = gl[i].font; g.fillText(gl[i].ch, gl[i].x - x, gl[i].y - y); }
  }

  // A word drawn on its own canvas (device px) with PAD css px around it; ox, oy is its top left in canvas css px.
  var PAD = 48 * U;
  function wordCanvas(el) {
    var gl = glyphs(el), rgb = rgbOf(getComputedStyle(el).color);
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    gl.forEach(function (q) {
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x + q.w); y0 = Math.min(y0, q.y - q.asc); y1 = Math.max(y1, q.y + q.desc);
    });
    var ox = x0 - PAD, oy = y0 - PAD;
    var c = document.createElement('canvas');
    c.width = Math.ceil((x1 - x0 + 2 * PAD) * dpr); c.height = Math.ceil((y1 - y0 + 2 * PAD) * dpr);
    var g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = 'rgb(' + rgb + ')'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    drawGlyphs(g, gl, ox, oy);
    return { c: c, ox: ox, oy: oy, rgb: rgb, gl: gl };
  }
  var alphaOf = function (c) {
    var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, a = new Float32Array(c.width * c.height);
    for (var i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
    return a;
  };
  var drawWord = function (wd) { ctx.drawImage(wd.c, wd.ox, wd.oy, wd.c.width / dpr, wd.c.height / dpr); };

  // ---------- noisy rendering of a word at a given cell size (device px) ----------
  // Each cell shows clean*text + (1-clean)*noise, where the noise flickers at 24 fps and is confined to a soft
  // envelope around the word. With soft > 0 the word itself also starts blurred and sharpens as it cleans.
  var CELL = Math.max(1, Math.round(2 * U * dpr));
  var fieldCount = 0;
  function noiseField(word, soft) {
    var w = word.c.width, h = word.c.height, d = alphaOf(word.c);
    var e = blurAlpha(d, w, h, 16 * U * dpr);
    var bl = soft ? blurAlpha(d, w, h, soft * U * dpr) : d;
    var sw = Math.ceil(w / CELL), sh = Math.ceil(h / CELL);
    var txt = new Float32Array(sw * sh), blur = new Float32Array(sw * sh), mask = new Float32Array(sw * sh);
    for (var y = 0; y < sh; y++) for (var x = 0; x < sw; x++) {
      var s = 0, m = 0, q = 0, n = 0;
      for (var yy = y * CELL; yy < Math.min(h, (y + 1) * CELL); yy++)
        for (var xx = x * CELL; xx < Math.min(w, (x + 1) * CELL); xx++) { s += d[yy * w + xx]; m += e[yy * w + xx]; q += bl[yy * w + xx]; n++; }
      txt[y * sw + x] = s / n; blur[y * sw + x] = Math.min(1, q / n * 1.5); mask[y * sw + x] = Math.min(1, m / n * 2.6);
    }
    var c = document.createElement('canvas'); c.width = sw; c.height = sh;
    var g = c.getContext('2d'), img = g.createImageData(sw, sh);
    for (var i = 0; i < sw * sh; i++) { img.data[i * 4] = word.rgb[0]; img.data[i * 4 + 1] = word.rgb[1]; img.data[i * 4 + 2] = word.rgb[2]; }
    var salt = ++fieldCount * 7919;
    return {
      fill: function (t, clean, amp) {
        var f = Math.floor(t * 24) + salt;
        for (var i = 0; i < sw * sh; i++) {
          var hsh = Math.imul(i, 374761393) + Math.imul(f, 668265263) | 0;
          hsh = Math.imul(hsh ^ hsh >>> 13, 1274126177);
          var nz = ((hsh ^ hsh >>> 16) >>> 0) / 4294967296;
          img.data[i * 4 + 3] = 255 * amp * clamp(clean * lerp(blur[i], txt[i], clean) + (1 - clean) * nz * mask[i]);
        }
        g.putImageData(img, 0, 0);
      },
      blit: function (x, y) {   // css px
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(c, x, y, sw * CELL / dpr, sh * CELL / dpr);
        ctx.imageSmoothingEnabled = true;
      },
    };
  }

  // ---------- words denoised from noise ----------
  function denoiser(el, T, soft) {
    var word = wordCanvas(el), field = noiseField(word, soft);
    return function (t) {
      var p = prog(t, T[0], T[1]);
      if (p <= 0) return;
      var q = prog(p, 0.8, 1);
      if (q >= 1) { reveal(el); return; }   // clean: the real text takes over
      if (q < 1) {
        field.fill(t, Math.pow(p, 0.8), prog(t, T[0], T[0] + 0.3));
        field.blit(word.ox, word.oy);
      }
      if (q > 0) { ctx.globalAlpha = q; drawWord(word); }
      ctx.globalAlpha = 1;
    };
  }
  var drawCoarse = denoiser(h1.querySelector('.tw-coarse'), COARSE_T, 12);
  var drawDiffusion = denoiser(h1.querySelector('.tw-diff'), DIFF_T, 0);
  var toEl = h1.querySelector('.tw-to'), toWord = wordCanvas(toEl);

  // ---------- Sparse: shards from nearby, welded together ----------
  var sparseEl = h1.querySelector('.tw-sparse'), sparse = wordCanvas(sparseEl);
  var shards = [], sparks = [], SHARD_PAD = Math.round(28 * U * dpr);   // device px
  (function () {
    var w = sparse.c.width, h = sparse.c.height, d = alphaOf(sparse.c);
    var x0 = w, x1 = 0, y0 = h, y1 = 0, x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (d[y * w + x] > 8 / 255) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    var NX = 10, NY = 3, seeds = [];
    for (var j = 0; j < NY; j++) for (var i = 0; i < NX; i++)
      seeds.push({ x: x0 + (i + .5 + (rnd() - .5) * .8) * (x1 - x0) / NX,
                   y: y0 + (j + .5 + (rnd() - .5) * .8) * (y1 - y0) / NY });
    var owner = new Int16Array(w * h).fill(-1);
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      if (d[y * w + x] <= 8 / 255) continue;
      var best = 0, bd = Infinity;
      for (var s = 0; s < seeds.length; s++) {
        var dd = (seeds[s].x - x) * (seeds[s].x - x) + (seeds[s].y - y) * (seeds[s].y - y);
        if (dd < bd) { bd = dd; best = s; }
      }
      owner[y * w + x] = best;
    }
    var box = seeds.map(function () { return { x0: w, x1: 0, y0: h, y1: 0, n: 0, seams: [] }; });
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      var o = owner[y * w + x]; if (o < 0) continue;
      var bx = box[o]; bx.n++;
      bx.x0 = Math.min(bx.x0, x); bx.x1 = Math.max(bx.x1, x); bx.y0 = Math.min(bx.y0, y); bx.y1 = Math.max(bx.y1, y);
      var r = owner[y * w + x + 1], dn = owner[(y + 1) * w + x];
      if ((r >= 0 && r !== o) || (dn >= 0 && dn !== o)) bx.seams.push([x, y]);   // ink touching another shard
    }
    var minPx = 30 * (U * dpr) * (U * dpr);
    box.forEach(function (b, s) {
      if (b.n < minPx) return;
      var pw = b.x1 - b.x0 + 1, ph = b.y1 - b.y0 + 1;
      var c = document.createElement('canvas'); c.width = pw + 2 * SHARD_PAD; c.height = ph + 2 * SHARD_PAD;   // room for the noise halo
      var g = c.getContext('2d'), img = g.createImageData(c.width, c.height);
      for (var yy = b.y0; yy <= b.y1; yy++) for (var xx = b.x0; xx <= b.x1; xx++) if (owner[yy * w + xx] === s) {
        var k = ((yy - b.y0 + SHARD_PAD) * c.width + (xx - b.x0 + SHARD_PAD)) * 4;
        img.data[k] = sparse.rgb[0]; img.data[k + 1] = sparse.rgb[1]; img.data[k + 2] = sparse.rgb[2];
        img.data[k + 3] = Math.round(d[yy * w + xx] * 255);
      }
      g.putImageData(img, 0, 0);
      var field = noiseField({ c: c, rgb: sparse.rgb }, 0);
      var order = clamp((b.x0 - x0) / (x1 - x0) * 0.75 + rnd() * 0.25);
      var td = lerp(WELD_DEPART[0], WELD_DEPART[1], order);
      var seams = [];
      for (var q = 0; q < Math.min(5, b.seams.length); q++) {
        var p = b.seams[Math.floor(rnd() * b.seams.length)];
        seams.push([sparse.ox + p[0] / dpr, sparse.oy + p[1] / dpr]);
      }
      var hx = sparse.ox + (b.x0 + pw / 2) / dpr, hy = sparse.oy + (b.y0 + ph / 2) / dpr;
      var ang = rnd() * Math.PI * 2, dist = lerp(SHARD_DIST[0], SHARD_DIST[1], rnd()) * U;
      shards.push({ c: c, field: field, cw: c.width / dpr, chh: c.height / dpr, hx: hx, hy: hy,
                    sx: hx + Math.cos(ang) * dist, sy: hy + Math.sin(ang) * dist * 0.8,
                    r0: (rnd() - .5) * Math.PI * 2.4, ph0: rnd() * 6.28, td: td, ta: td + WELD_FLY, seams: seams });
    });
    var spark = function (x, y, t0, vmax, life, wd) {
      var a = -Math.PI / 2 + (rnd() - .5) * Math.PI * 1.7, sp = lerp(140, vmax, rnd() * rnd()) * U;
      sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t0: t0, life: life, w: wd });
    };
    shards.forEach(function (sh) {
      sh.seams.forEach(function (pt) {
        if (rnd() < 0.5) spark(pt[0], pt[1], sh.ta - 0.06 + rnd() * 0.34, 520, lerp(0.22, 0.6, rnd()), 1);   // landing
        for (var k = 0; k < 2; k++) if (rnd() < 0.75) spark(pt[0], pt[1], lerp(sh.ta + 0.3, SPARK_END, rnd()), 340, lerp(0.18, 0.45, rnd()), 2);   // strays
      });
    });
  })();

  var sparseHome = SHARD_T[1];   // when every shard is clean and back in place
  shards.forEach(function (s) { sparseHome = Math.max(sparseHome, s.ta); });
  function drawSparse(t) {
    var p = prog(t, SHARD_T[0], SHARD_T[1]);
    if (p <= 0) return;
    if (t >= sparseHome + 0.05) { reveal(sparseEl); return; }   // whole and clean: the real text takes over
    var amp = prog(t, SHARD_T[0], SHARD_T[0] + 0.4);
    shards.forEach(function (s) {
      var away = 1 - easeInOut(prog(t, s.td, s.ta));
      var x = lerp(s.hx, s.sx, away) + Math.sin(t * 0.9 + s.ph0) * 10 * U * away;
      var y = lerp(s.hy, s.sy, away) + Math.cos(t * 0.7 + s.ph0) * 10 * U * away;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(s.r0 * away);
      if (p < 1) {                                   // still noisy
        s.field.fill(t, Math.pow(p, 0.8), amp);
        s.field.blit(-s.cw / 2, -s.chh / 2);
      } else ctx.drawImage(s.c, -s.cw / 2, -s.chh / 2, s.cw, s.chh);
      ctx.restore();
    });
  }

  var G = 1100 * U;   // gravity on sparks
  function drawWeld(t) {
    ctx.save();
    ctx.globalCompositeOperation = FIRE;
    shards.forEach(function (s) {                    // hot seams that cool down
      var tau = t - s.ta + 0.08;
      if (tau < 0 || tau > 0.8) return;
      var heat = Math.pow(1 - tau / 0.8, 2) * (LIGHT ? 0.3 : 0.35);
      s.seams.forEach(function (pt) {
        var x = pt[0], y = pt[1], r = 22 * U, g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(' + fire[0] + ',' + 0.95 * heat + ')');
        g.addColorStop(0.25, 'rgba(' + fire[1] + ',' + 0.6 * heat + ')');
        g.addColorStop(1, 'rgba(' + fire[2] + ',0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      });
    });
    ctx.lineCap = 'round';
    sparks.forEach(function (k) {
      var tau = t - k.t0;
      if (tau < 0 || tau > k.life) return;
      var u = tau / k.life, tb = Math.max(0, tau - 0.035);
      var x = k.x + k.vx * tau, y = k.y + k.vy * tau + 0.5 * G * tau * tau;
      var xb = k.x + k.vx * tb, yb = k.y + k.vy * tb + 0.5 * G * tb * tb;
      var rC = LIGHT ? Math.round(lerp(245, 170, u)) : 255, gC = Math.round(LIGHT ? lerp(190, 115, u) : lerp(245, 90, u));
      var bC = LIGHT ? 0 : Math.round(lerp(210, 0, Math.min(1, u * 1.6)));
      ctx.strokeStyle = 'rgba(' + rC + ',' + gC + ',' + bC + ',' + (1 - u * u) + ')';
      ctx.lineWidth = lerp(2.6, 0.9, u) * k.w * U;
      ctx.beginPath(); ctx.moveTo(xb, yb); ctx.lineTo(x, y); ctx.stroke();
    });
    ctx.restore();
  }

  // ---------- Subtitle: revealed by a bullet, one line after another if it wraps ----------
  var sub = h1.querySelector('.title-p2'), subCss = getComputedStyle(sub).color;
  var fs2 = parseFloat(getComputedStyle(sub).fontSize);
  var lines = [];
  glyphs(sub).forEach(function (q) {
    var ln = lines[lines.length - 1];
    if (!ln || Math.abs(ln.base - q.y) > fs2 * 0.5) lines.push(ln = { gl: [], base: q.y });
    ln.gl.push(q);
  });
  function drawSubLine(ln, u) {
    var bx = lerp(-150 * U, CW + 500 * U, u), cy = ln.base - fs2 * 0.32;
    var text = function (x0, x1, color) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, ln.base - fs2 * 1.2, x1 - x0, fs2 * 1.7); ctx.clip();
      ctx.fillStyle = color; ctx.textAlign = 'left';
      drawGlyphs(ctx, ln.gl, 0, 0);
      ctx.restore();
    };
    text(0, bx, subCss);
    if (u >= 1) return;
    var hot = ctx.createLinearGradient(bx - 260 * U, 0, bx, 0);   // letters glow just behind the bullet
    hot.addColorStop(0, 'rgba(' + fire[1] + ',0)'); hot.addColorStop(1, 'rgba(' + fire[0] + ',1)');
    text(bx - 260 * U, bx, hot);
    ctx.save();
    ctx.globalCompositeOperation = FIRE;
    var trail = function (len, hh, a) {
      len *= U; hh *= U;
      var g = ctx.createLinearGradient(bx - len, 0, bx, 0);
      g.addColorStop(0, 'rgba(' + fire[2] + ',0)'); g.addColorStop(1, 'rgba(' + fire[LIGHT ? 1 : 0] + ',' + a + ')');
      ctx.fillStyle = g; ctx.fillRect(bx - len, cy - hh / 2, len, hh);
    };
    trail(620, 3, 0.9); trail(380, 12, 0.35); trail(220, 34, 0.12);
    var R = 46 * U, glow = ctx.createRadialGradient(bx, cy, 0, bx, cy, R);
    glow.addColorStop(0, 'rgba(' + fire[0] + ',1)'); glow.addColorStop(0.3, 'rgba(' + fire[1] + ',0.55)');
    glow.addColorStop(1, 'rgba(' + fire[2] + ',0)');
    ctx.fillStyle = glow; ctx.fillRect(bx - R, cy - R, 2 * R, 2 * R);
    ctx.fillStyle = LIGHT ? '#8a6200' : '#fff';
    ctx.beginPath(); ctx.ellipse(bx - 6 * U, cy, 20 * U, 5 * U, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawSubtitle(t) {
    var u = prog(t, BULLET_T[0], BULLET_T[1]) * lines.length;
    if (u >= lines.length) { reveal(sub); return; }   // the bullet has passed: the real text takes over
    lines.forEach(function (ln, i) { if (u > i) drawSubLine(ln, Math.min(1, u - i)); });
  }

  // ---------- frame ----------
  var END = BULLET_T[1];
  sparks.forEach(function (k) { END = Math.max(END, k.t0 + k.life); });
  function renderAt(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, CW, CH);
    drawCoarse(t);
    var ta = prog(t, TO_T[0], TO_T[1]);
    if (ta >= 1) reveal(toEl);
    else if (ta > 0) { ctx.globalAlpha = ta; drawWord(toWord); ctx.globalAlpha = 1; }
    drawDiffusion(t);
    drawSparse(t);
    drawWeld(t);
    drawSubtitle(t);
  }

  h1.appendChild(cv);
  var t0 = performance.now();
  run = { canvas: cv, raf: 0, width: CW };
  (function frame(now) {
    var t = (now - t0) / 1000;
    if (t >= END) { finish(); return; }
    renderAt(Math.max(0, t));
    run.raf = requestAnimationFrame(frame);
  })(t0);
}

window.addEventListener('resize', function () {   // the layout the canvas was drawn for is gone
  if (run && document.documentElement.clientWidth !== run.width) finish();
});
var themeBtn = document.getElementById('theme-toggle');
if (themeBtn) themeBtn.addEventListener('click', finish);   // the colours were read at the start
h1.addEventListener('click', start);   // a click on the title plays the animation again (user, 12-06)
document.fonts.ready.then(start);
})();
