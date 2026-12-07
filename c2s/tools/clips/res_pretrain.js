(() => {
// Pre-training with C2S, timed to the narration (assets/audio/pretrain.m4a, 10.4 s). 1920x1080.
// Figure 8 of the paper, redrawn in layers cut from Figures/pretraining_scaling.svg (assets/12_pretrain):
//   base     axes and ticks: shown from the start.
//   cbar     the "Network parameters" colour bar, and
//   pts_k    the points of both methods with the k-th colour of that bar: over POINTS the bar fills in from the
//            smallest network to the largest, and each network's points appear with its colour.
//   fits     the fitted lines, traced from left to right over TRACE, with
//   legend   the two fitted equations ("demonstrating scaling behavior similar to Full-Dense", 4.2 s).
//   arrows   the two compute savings, 15.6x then 13.8x ("with an order of magnitude less compute", 6.9 s).
// On the dark background the *_dark.svg layers are used: black ink and white paper are swapped, the grid is dimmed,
// and the colours of the points and of the colour bar are unchanged.
const DUR = 10.357;
const SHOW = [0.5, 1.0];
const POINTS = [1.2, 3.8];                 // the nine colours of the bar, one after another
const TRACE = [4.2, 6.6];
const LEGEND = [4.2, 4.8];
const ARROWS = [[7.0, 7.5], [7.9, 8.4]];   // 15.6x, 13.8x
const SIZES = [0, 1, 2, 4, 6, 7, 8];       // the colours of the bar that have points (pts_k.svg)
const A = 'assets/12_pretrain/';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
function img(name) { const i = new Image(); i.onload = () => { i.loaded = true; if (PLAYER) PLAYER.redrawIfPaused(); }; i.src = `${A}${name}.svg`; return i; }

function build(LIGHT) {
const W = 1920, H = 1080;
const BG = LIGHT ? '#fff' : '#090d12', INK = LIGHT ? '17,17,17' : '255,255,255';
const ink = a => `rgba(${INK},${a})`;
const FONT = FONT_FAMILY;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const load = name => img(name + (LIGHT ? '' : '_dark'));
const BASE = load('base'), CBAR = load('cbar'), FITS = load('fits'), KEY = load('legend'), ARROW = [load('arrow_a'), load('arrow_b')];
const PTS = SIZES.map(k => load(`pts_${k}`));
const ALL = [BASE, CBAR, FITS, KEY, ...ARROW, ...PTS];

// The figure is 234 x 148.4 units, drawn 6 times as large. Its plot area spans x 39.78 to 222.3; the colour bar spans
// x 45.62 to 178.86 in nine equal parts, with its title above y = 107.5.
const S = 6, FW = 234 * S, FH = 148.4 * S, FX = (W - FW) / 2, FY = 118;
const PLOT = [39.78 * S, 222.3 * S], BAR = [45.62 * S, 178.86 * S], BAR_TOP = 107.5 * S;
function layer(image, a) {
  if (a <= 0) return;
  ctx.globalAlpha = a; ctx.drawImage(image, FX, FY, FW, FH); ctx.globalAlpha = 1;
}
function clipped(image, x0, y0, w, h, a = 1) {   // a layer, shown only inside a rectangle given in figure pixels
  ctx.save(); ctx.beginPath(); ctx.rect(FX + x0, FY + y0, w, h); ctx.clip(); layer(image, a); ctx.restore();
}

return function renderAt(t) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  if (ALL.every(m => m.loaded)) {
    const a = prog(t, SHOW[0], SHOW[1]);
    layer(BASE, a);
    const step = (POINTS[1] - POINTS[0]) / 9, at = k => prog(t, POINTS[0] + k * step, POINTS[0] + k * step + 0.25);
    clipped(CBAR, 0, 0, FW, BAR_TOP, at(0));                                  // the bar's title
    const filled = prog(t, POINTS[0], POINTS[1]) * 9, seg = (BAR[1] - BAR[0]) / 9;
    if (filled > 0) clipped(CBAR, 0, BAR_TOP, BAR[0] + seg * Math.min(9, Math.floor(filled) + 1) + 2, FH - BAR_TOP);
    PTS.forEach((im, i) => layer(im, at(SIZES[i])));                         // each network's points, with its colour
    const u = prog(t, TRACE[0], TRACE[1]);                                    // the fitted lines, traced from the left
    if (u > 0) clipped(FITS, 0, 0, PLOT[0] + (PLOT[1] - PLOT[0]) * u, FH);
    layer(KEY, prog(t, LEGEND[0], LEGEND[1]));
    ARROW.forEach((im, k) => layer(im, prog(t, ARROWS[k][0], ARROWS[k][1])));
    ctx.font = `500 22px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(0.6 * a);
    ctx.fillText('Please see Section 5.3 (Figure 8) and Supplement Section B.7 for more details', W - 60, 1034);
  }
  ctx.font = `600 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = prog(t, 0.1, 0.5); ctx.fillStyle = ink(1);
  ctx.fillText('Compute-efficient pre-training with C2S', W / 2, 76);
  ctx.globalAlpha = 1;
};
}

SCENES.push({ name: 'pretrain', dur: DUR, build, audio: 'assets/audio/pretrain.m4a' });
})();
