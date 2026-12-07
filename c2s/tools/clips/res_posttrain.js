(() => {
// Post-training with C2S on Ideogram 4, timed to the narration (assets/audio/posttrain.m4a, 26.4 s). 1920x1080.
// Six prompts (the starred ones of ideogram4k_posttrain_continuous/selected_pairs), each as a pair
// "training-free | post-trained", three pairs per row and two rows. Nothing is denoised.
//   eta = 0.1: the training-free pictures are there from the start; the post-trained ones join at PT1
//              ("Post-training C2S on Ideogram 4 improves quality", 5.9 s); 12.8x is shown when it is said (11.9 s).
//   eta = 0.7: at SWAP ("At eta equals 0.7", 16.7 s) the same prompts change to their eta = 0.7 runs, training-free
//              first ("loses quality", 18.8 s); the post-trained ones join at PT7 ("post-training restores it", 20.7 s);
//              13.3x is shown when it is said (24.1 s).
// Above the pictures: the header "C2S, eta = ..." on the left, with its speedup under it once narrated, and on the
// right, from the start, Eq. 13 of the paper (training input and velocity target) with a pointer to the paper.
// Speedups: main paper Sec. 5.3 and Table 4.
const DUR = 26.378;
const SHOW = [0.5, 1.0];      // the eta = 0.1 training-free pictures fade in after the title
const PT1 = [5.9, 6.5];       // eta = 0.1 post-trained pictures
const X1 = [11.7, 12.2];      // "12.8x"
const SWAP = [16.6, 17.2];    // eta = 0.1 leaves, eta = 0.7 training-free comes
const PT7 = [20.7, 21.3];     // eta = 0.7 post-trained pictures
const X7 = [23.9, 24.4];      // "13.3x"
const ARROW = [18.6, 19.1];   // "where training-free C2S loses quality": arrows point at the duplicated objects
const A = 'assets/10_posttrain/';
const ALL = [];
const redraw = () => { if (PLAYER) PLAYER.redrawIfPaused(); };
function img(name) { const i = new Image(); i.onload = () => { i.loaded = true; redraw(); }; i.src = `${A}${name}.jpg`; ALL.push(i); return i; }
// arrows: the duplicated objects in the eta = 0.7 training-free picture, each as [x, y, dx, dy]: the arrow's tip in
// fractions of the picture and the direction it points in.
const PROMPTS = [
  ['00289', [[0.13, 0.30, 0.5, 0.85], [0.85, 0.27, -0.5, 0.85]]],   // two extra officers
  ['00316', [[0.79, 0.30, -0.5, 0.85], [0.76, 0.72, 0.7, -0.7]]],   // extra cups
  ['00102', [[0.76, 0.17, 0.9, 0.4]]],                              // a second jug and guitar on the wall
  ['00363', [[0.83, 0.13, 0.9, 0.4], [0.36, 0.82, 0.7, 0.7]]],      // a second pagoda, a gate in the water
  ['00396', [[0.70, 0.16, 0.7, 0.7], [0.14, 0.72, 0.7, 0.7]]],      // extra birds
  ['00484', [[0.68, 0.82, 0.7, 0.7]]],                              // the mountains again, below the road
].map(([p, arrows]) => ({
  arrows,
  free1: img(`p${p}_eta0.1_training_free`), post1: img(`p${p}_eta0.1_post_trained`),
  free7: img(`p${p}_eta0.7_training_free`), post7: img(`p${p}_eta0.7_post_trained`),
}));
const cv = document.getElementById('c'), ctx = cv.getContext('2d');

function build(LIGHT) {
const W = 1920, H = 1080;
const BG = LIGHT ? '#fff' : '#090d12', INK = LIGHT ? '17,17,17' : '255,255,255', ACC = LIGHT ? '66,115,91' : '198,240,210';
const ink = a => `rgba(${INK},${a})`, acc = a => `rgba(${ACC},${a})`;
const FONT = FONT_FAMILY;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));

// ---------- layout: 3 pairs per row, 2 rows ----------
const X0 = 60, IN = 6, PAIR = 30;                    // left edge; space inside a pair and between pairs
const T = (W - 2 * X0 - 2 * PAIR - 3 * IN) / 6;      // side of a picture
const ROW_Y = [400, 400 + T + 24];                 // the pictures sit lower, to leave room for the header and Eq. 13
const HEAD_X = 580, EQ_X = 1330, EQ_K = 0.5;         // centres of the header and of Eq. 13, side by side above the pictures
const EQ = new Image(); EQ.onload = () => { EQ.loaded = true; redraw(); }; EQ.src = `assets/5_method/eq_training_${LIGHT ? 'light' : 'dark'}.png`;   // typeset by tools/build_method.py
const pairX = c => X0 + c * (2 * T + IN + PAIR);

function picture(p, x, y, a, post) {
  if (a < 1) { ctx.strokeStyle = ink(0.16); ctx.lineWidth = 1.5; ctx.strokeRect(x, y, T, T); }   // the empty place
  if (a <= 0) return;
  ctx.globalAlpha = a; ctx.drawImage(p, x, y, T, T);
  if (post) { ctx.strokeStyle = acc(1); ctx.lineWidth = 3; ctx.strokeRect(x, y, T, T); }
  ctx.globalAlpha = 1;
}
function arrow(x, y, [fx, fy, dx, dy], a) {   // a red arrow with a dark outline, its tip at (fx, fy) of the picture at (x, y)
  const n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n, L = 0.17 * T, hx = x + fx * T, hy = y + fy * T;
  ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [colour, w] of [['rgba(0,0,0,0.8)', 9], ['rgb(255,70,50)', 5]]) {
    ctx.strokeStyle = colour; ctx.lineWidth = w; ctx.beginPath();
    ctx.moveTo(hx - ux * L, hy - uy * L); ctx.lineTo(hx, hy);
    ctx.moveTo(hx - ux * 16 - uy * 10, hy - uy * 16 + ux * 10); ctx.lineTo(hx, hy); ctx.lineTo(hx - ux * 16 + uy * 10, hy - uy * 16 - ux * 10);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
// Right of the header: Eq. 13 of the paper (its two lines, typeset as one picture) and the pointer to the paper.
function drawTraining(a) {
  if (a <= 0) return;
  ctx.globalAlpha = a;
  const w = EQ.naturalWidth * EQ_K, h = EQ.naturalHeight * EQ_K;
  ctx.drawImage(EQ, EQ_X - w / 2, 196 - h / 2, w, h);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.font = `500 26px ${FONT}`; ctx.fillStyle = ink(0.85); ctx.fillText('(Eq. 13)', EQ_X + w / 2 + 50, 205);
  ctx.textAlign = 'center'; ctx.font = `500 22px ${FONT}`; ctx.fillStyle = ink(0.6);   // the grey of the other reference notes
  ctx.fillText('Please see the paper for more details', EQ_X + 30, 322);
  ctx.globalAlpha = 1;
}
// Left: "C2S, eta = 0.1" and, once narrated, its speedup on the line below.
function header(eta, speed, a, aSpeed) {
  if (a <= 0) return;
  ctx.globalAlpha = a; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';
  ctx.font = `600 44px ${FONT}`; ctx.fillStyle = ink(1); ctx.fillText(`C2S,  η = ${eta}`, HEAD_X, 196);
  ctx.globalAlpha = a * aSpeed; ctx.font = `700 50px ${FONT}`; ctx.fillStyle = acc(1); ctx.fillText(`${speed} denoising speedup`, HEAD_X, 270);
  ctx.globalAlpha = 1;
}

return function renderAt(t) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  if (ALL.every(m => m.loaded) && EQ.loaded) {
    const swap = prog(t, SWAP[0], SWAP[1]), in1 = prog(t, SHOW[0], SHOW[1]);
    drawTraining(in1);
    header('0.1', '12.8×', in1 * (1 - swap), prog(t, X1[0], X1[1]));
    header('0.7', '13.3×', swap, prog(t, X7[0], X7[1]));
    ctx.globalAlpha = in1;
    for (let c = 0; c < 3; c++) {                    // the two column names over each pair
      ctx.font = `500 28px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = ink(0.85); ctx.fillText('Training-free', pairX(c) + T / 2, ROW_Y[0] - 16);
      ctx.fillStyle = acc(1); ctx.fillText('Post-trained', pairX(c) + T + IN + T / 2, ROW_Y[0] - 16);
    }
    ctx.globalAlpha = 1;
    const a1 = in1 * (1 - swap), p1 = prog(t, PT1[0], PT1[1]) * (1 - swap), p7 = prog(t, PT7[0], PT7[1]);
    PROMPTS.forEach((p, k) => {
      const x = pairX(k % 3), y = ROW_Y[Math.floor(k / 3)];
      if (swap < 1) { picture(p.free1, x, y, a1, false); picture(p.post1, x + T + IN, y, p1, true); }
      if (swap > 0) {
        picture(p.free7, x, y, swap, false); picture(p.post7, x + T + IN, y, p7, true);
        for (const ar of p.arrows) arrow(x, y, ar, prog(t, ARROW[0], ARROW[1]));
      }
    });
    const dup = prog(t, ARROW[0], ARROW[1]);         // under the pictures, with the arrows: what they point at
    if (dup > 0) {
      arrow(X0 - 0.83 * T + 50, 1044 - T, [0.83, 1, 1, 0], dup);   // a short arrow of the same kind, pointing at the label
      ctx.globalAlpha = dup; ctx.font = `600 30px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgb(255,70,50)';
      ctx.fillText('Duplicated objects', X0 + 64, 1054); ctx.globalAlpha = 1;
    }
    ctx.font = `500 22px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(0.6 * in1);
    ctx.fillText('Please see Section 5.3 and Supplement Sections B.6 and C.9 for more details', W - X0, 1054);
  }
  ctx.font = `600 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = prog(t, 0.1, 0.5); ctx.fillStyle = ink(1);
  ctx.fillText('Post-training with C2S (Ideogram 4)', W / 2, 76);
  ctx.globalAlpha = 1;
};
}

SCENES.push({ name: 'posttrain', dur: DUR, build, audio: 'assets/audio/posttrain.m4a' });
})();
