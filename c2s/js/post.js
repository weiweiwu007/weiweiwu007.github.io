/* Post-training comparison, drawn live (no recorded clip) in the sequence of the recorded post-training clip:
   training-free C2S pictures at eta = 0.1, their post-trained counterparts, the speedup; then eta = 0.7, where the
   training-free pictures repeat objects (arrows), the post-trained ones, and the speedup.
   The pictures are those of the supplement's post-training figure (media/post/rN_eta01_tf.jpg and so on); the arrows
   are where the recorded clip has them. It plays once and rests; a click plays it again. */
(function () {
  'use strict';
  var root = document.getElementById('post-anim'); if (!root) return;
  var grid = root.querySelector('[data-role="grid"]'), eta = root.querySelector('[data-role="eta"]'), spd = root.querySelector('[data-role="spd"]');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var VER = '?v=20261209e';   // change this whenever a picture is replaced
  // the six prompts in the order of the recorded clip: row of the supplement figure, and the arrows on the eta = 0.7
  // training-free picture as [tip x, tip y, tail x, tail y] in fractions of the picture, measured on the clip's last frame
  var CASES = [
    { r: 1, arrows: [[0.846, 0.273, 0.936, 0.118], [0.131, 0.302, 0.039, 0.146]] },
    { r: 2, arrows: [[0.786, 0.302, 0.878, 0.146], [0.761, 0.716, 0.635, 0.840]] },
    { r: 0, arrows: [[0.763, 0.170, 0.599, 0.098]] },
    { r: 3, arrows: [[0.833, 0.131, 0.668, 0.057], [0.362, 0.822, 0.235, 0.695]] },
    { r: 4, arrows: [[0.702, 0.162, 0.575, 0.035], [0.142, 0.722, 0.015, 0.595]] },
    { r: 5, arrows: [[0.681, 0.821, 0.555, 0.696]] }
  ];
  function arrow(a) {   // in a 100 x 100 box
    var x = 100 * a[0], y = 100 * a[1], tx = 100 * a[2], ty = 100 * a[3], L = Math.sqrt((tx - x) * (tx - x) + (ty - y) * (ty - y)) || 1;
    var ux = (tx - x) / L, uy = (ty - y) / L, H = 6.5, hx = x + ux * H, hy = y + uy * H, wx = -uy * 3.4, wy = ux * 3.4;
    var shaft = 'M' + tx.toFixed(1) + ' ' + ty.toFixed(1) + 'L' + hx.toFixed(1) + ' ' + hy.toFixed(1);
    var head = 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'L' + (hx + wx).toFixed(1) + ' ' + (hy + wy).toFixed(1) + 'L' + (hx - wx).toFixed(1) + ' ' + (hy - wy).toFixed(1) + 'Z';
    return '<path d="' + shaft + '" class="edge"/><path d="' + head + '" class="edge head"/><path d="' + shaft + '" class="ink"/><path d="' + head + '" class="ink head"/>';
  }
  CASES.forEach(function (c, i) {
    var p = 'media/post/r' + c.r + '_', pair = document.createElement('div'); pair.className = 'post-pair';
    function cell(kind, extra) {
      return '<div class="post-col">' + (i < 3 ? '<div class="post-lab ' + kind + '">' + (kind === 'tf' ? 'Training-free' : 'Post-trained') + '</div>' : '') +
        '<div class="post-cell ' + kind + '"><img class="a" loading="lazy" alt="" src="' + p + 'eta01_' + kind + '.jpg' + VER + '"><img class="b" loading="lazy" alt="" src="' + p + 'eta07_' + kind + '.jpg' + VER + '">' + (extra || '') + '</div></div>';
    }
    pair.innerHTML = cell('tf', '<svg class="post-arrows" viewBox="0 0 100 100" aria-hidden="true">' + c.arrows.map(arrow).join('') + '</svg>') + cell('pt');
    grid.appendChild(pair);
  });

  // milliseconds at which each stage begins
  var T = { tf1: 300, pt1: 1700, sp1: 3000, two: 5000, dup: 6000, pt2: 7400, sp2: 8700 }, RUN = 9600;
  var t = 0, last = 0, raf = 0, visible = false, frozen = false, ended = false, shown = '';
  function draw() {
    var key = '';
    for (var k in T) { var on = t >= T[k]; root.classList.toggle(k, on); key += on ? '1' : '0'; }
    if (key === shown) return; shown = key;
    var two = t >= T.two;
    eta.textContent = two ? '0.7' : '0.1';
    spd.textContent = t >= T.sp2 ? '13.3× denoising speedup' : '12.8× denoising speedup';   // changed while it is not shown
  }
  function tick(ts) {
    raf = 0; if (!visible || frozen) return;
    t += last ? Math.min(80, ts - last) : 16; last = ts;
    draw();
    if (t >= RUN) { ended = true; return; }   // no automatic replay: it rests on its last state until a click (user, 12-07)
    raf = requestAnimationFrame(tick);
  }
  function kick() { if (!raf && visible && !reduce && !frozen && !ended) { last = 0; raf = requestAnimationFrame(tick); } }
  if (reduce) { t = RUN; draw(); }
  else if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (e) { visible = e.isIntersecting; if (visible) kick(); }); }, { threshold: 0.25 }).observe(root);
  else { visible = true; kick(); }
  root.addEventListener('click', function () { frozen = false; ended = false; t = 0; draw(); kick(); });   // a click on any animation plays it again
  root.c2sSeek = function (ms) { frozen = true; t = ms; draw(); };                           // for checking a moment
  draw();
})();
