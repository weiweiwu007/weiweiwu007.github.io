(() => {
// Image results, timed to the narration (assets/audio/results_image.m4a, 23.0 s). 1920x1080.
// The title comes first; "(image generation)" joins it when the narration reaches the image results (SUB_T).
// Two races run at once, Ideogram 4 above and FLUX 3 below. In each, Full-Dense denoises one image over the whole
// narration (RACE), while C2S denoises image after image, each taking 1 / speedup of that time (Table 1 of the paper:
// 12.8x and 8.2x at 4096 x 4096). "Ready", "Set", "Go" (COUNT) announces the start of the races. A finished C2S image moves into the grid on the right, filling it from the top left:
// 12 images on Ideogram 4 and 8 on FLUX 3 by the time Full-Dense has made one. The last C2S image has the prompt of the
// Full-Dense one and also stays beside it. Under each large picture a bar shows its denoising progress: the Full-Dense
// bar fills once, the C2S bar starts again with every image.
// "and outperforming other acceleration baselines" (18.6 s): the two final pairs shrink into the first two columns of a
// table (MOVE) while the rest fades, then the baselines of the supplement's qualitative figures flip in one row at a time
// (FLIP): two prompts per model, Full-Dense and C2S first, then RALU, JiT, SPEED, DiTFastAttn and AReA with their Table 1
// speedups.
const DUR = 22.997;
const SHOW = [0.9, 1.4];     // the pictures fade in after the title
const SUB_T = 8.0;          // "For image generation"
const COUNT = [1.5, 2.7, 3.9], WORD = 1.2;   // "Ready", "Set", "Go" over the noisy pictures; each word shown for WORD seconds; the race starts on "Go"
const RACE = [COUNT[2], 17.6];   // Full-Dense goes from pure noise to clean, done before "and outperforming" (18.2)
const MOVE = [18.1, 18.7];  // the final pairs shrink into the comparison table
const FLIP = [18.7, 19.4, 20.1, 20.8], FLIP_DUR = 0.5, FLIP_LAG = 0.04;   // when each table row flips in; the lag is per column
const FIRST = RACE[0] + (RACE[1] - RACE[0]) / 12.8;   // the first C2S image (Ideogram 4) is done
const FLY = 0.45;           // a finished image takes this long to reach its place in the grid
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const pic = name => { const m = new Image(); m.src = `assets/6_results/${name}.jpg`; m.addEventListener('load', () => { if (PLAYER) PLAYER.redrawIfPaused(); }); return m; };
const BASELINES = ['RALU', 'JiT', 'SPEED', 'DiTFastAttn', 'AReA'];
// cols, th: columns of the grid and the size of its pictures. dense: the prompt of the Full-Dense image, also the first
// row of the comparison. second: the prompt of its second row. speeds: the baselines' speedups (Table 1).
const model = (name, key, speed, cols, th, dense, second, speeds, ids) => ({
  name, speed, cols, th, speeds, dense: pic(`${key}_dense_${dense}`), c2s: [...ids, dense].map(id => pic(`${key}_c2s_${id}`)),
  rows: [dense, second].map(id => ['dense', 'c2s', ...BASELINES.map(b => b.toLowerCase())].map(mth => pic(`${key}_${mth}_${id}`))),
});
const MODELS = [
  model('Ideogram 4', 'ideogram4', 12.8, 6, 141, '00269', '00366', [11.5, 11.9, 10.4, 9.8, 11.6], ['00100', '00062', '00304', '00206', '00335', '00310', '00031', '00366', '00069', '00459', '00475']),
  model('FLUX 3', 'flux3', 8.2, 4, 186, '00488', '00008', [7.5, 8.0, 7.7, 7.0, 7.9], ['00008', '00046', '00065', '00396', '00443', '00291', '00002']),
];

function build(LIGHT) {
const W = 1920, H = 1080;
const BG = LIGHT ? '#fff' : '#090d12', INK = LIGHT ? '17,17,17' : '255,255,255', ACC = LIGHT ? '66,115,91' : '198,240,210';
const ink = a => `rgba(${INK},${a})`, acc = a => `rgba(${ACC},${a})`;
const FONT = FONT_FAMILY;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;
const easeInOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(5);
const grain = [];   // noise particles over a picture
for (let i = 0; i < 6400; i++) grain.push({ x: rnd(), y: rnd(), vx: lerp(-0.16, 0.16, rnd()), vy: lerp(-0.16, 0.16, rnd()), s: lerp(2, 5, rnd()), g: Math.floor(lerp(40, 255, rnd())) });

// ---------- layout ----------
const S = 380, GAP = 8;                           // the two large pictures; the space between grid pictures
const X_DENSE = 112, X_C2S = 532, X_GRID = 962;   // left edges
const BAND_Y = [156, 644];                        // top of the pictures in each band
function slot(m, y, j) {                          // the grid is centred on the height of the large pictures
  const rows = Math.ceil(m.c2s.length / m.cols), top = y + (S - rows * m.th - (rows - 1) * GAP) / 2;
  return [X_GRID + (j % m.cols) * (m.th + GAP), top + Math.floor(j / m.cols) * (m.th + GAP)];
}

// The picture under noise level n (1 = pure noise, 0 = clean): blurred, greyed and covered with moving particles.
function drawNoisy(img, x, y, s, n, t) {
  const blur = 34 * Math.pow(n, 1.6) * s / S, pad = blur * 2;   // drawn past the edges, so the blur does not fade them
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
  ctx.fillStyle = '#777'; ctx.fillRect(x, y, s, s);
  ctx.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
  ctx.drawImage(img, x - pad, y - pad, s + 2 * pad, s + 2 * pad);
  ctx.filter = 'none';
  ctx.fillStyle = `rgba(119,119,119,${0.8 * Math.pow(n, 1.5)})`; ctx.fillRect(x, y, s, s);
  const count = Math.floor(grain.length * n);
  for (let i = 0; i < count; i++) {
    const p = grain[i], px = ((p.x + p.vx * t) % 1 + 1) % 1, py = ((p.y + p.vy * t) % 1 + 1) % 1;
    ctx.fillStyle = `rgba(${p.g},${p.g},${p.g},0.85)`; ctx.fillRect(x + px * s, y + py * s, p.s, p.s);
  }
  ctx.restore();
}
function frame(x, y, s, a, width = 2.5) { ctx.strokeStyle = ink(a); ctx.lineWidth = width; ctx.strokeRect(x, y, s, s); }

// "name  speed" centred on cx: the name in the given colour, the speedup in bold.
function label(name, speed, cx, y, colour, size = 34) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = colour;
  const f1 = `500 ${size}px ${FONT}`, f2 = `700 ${Math.round(size * 1.18)}px ${FONT}`;
  ctx.font = f1; const w1 = ctx.measureText(name + '  ').width;
  ctx.font = f2; const w2 = ctx.measureText(speed).width;
  const x = cx - (w1 + w2) / 2;
  ctx.font = f1; ctx.fillText(name + '  ', x, y);
  ctx.font = f2; ctx.fillText(speed, x + w1, y);
}

function bar(x, y, f, colour) {   // denoising progress under a large picture
  ctx.fillStyle = ink(0.18); ctx.fillRect(x, y + S + 12, S, 8);
  ctx.fillStyle = colour; ctx.fillRect(x, y + S + 12, S * f, 8);
}

// The comparison table: 7 columns of pictures of side T, two rows per model.
const T = 200, CG = 10, CX0 = 250, ROW_Y = [150, 360, 622, 832];
const colX = c => CX0 + c * (T + CG);

// One model's race. i: 0 or 1, the band. f: how far the scene has moved on to the comparison (0 to 1): everything
// fades but the model's name and the two large pictures, which travel to their places in the table.
function drawBand(m, i, t, f) {
  const y = BAND_Y[i], total = RACE[1] - RACE[0], each = total / m.speed, N = m.c2s.length, TH = m.th;
  ctx.save();                                                           // the model's name, read upwards at the left
  ctx.translate(lerp(X_DENSE - 30, CX0 - 30, f), lerp(y + S / 2, (ROW_Y[2 * i] + ROW_Y[2 * i + 1] + T) / 2, f)); ctx.rotate(-Math.PI / 2);
  ctx.font = `600 40px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(1);
  ctx.fillText(m.name, 0, 0); ctx.restore();

  const d = prog(t, RACE[0], RACE[1]);
  const u = (t - RACE[0]) / each, j = clamp(Math.floor(u), 0, N - 1), c = clamp(u - j);   // the image C2S is working on
  if (f > 0) {                                                          // the final pair on its way into the table
    const s = lerp(S, T, f), yy = lerp(y, ROW_Y[2 * i], f);
    [[m.dense, X_DENSE, ink(0.9)], [m.c2s[N - 1], X_C2S, acc(1)]].forEach(([img, x0, colour], k) => {
      const x = lerp(x0, colX(k), f);
      ctx.drawImage(img, x, yy, s, s); ctx.strokeStyle = colour; ctx.lineWidth = 2.5; ctx.strokeRect(x, yy, s, s);
    });
  } else {
    drawNoisy(m.dense, X_DENSE, y, S, 1 - d, t); frame(X_DENSE, y, S, 0.9);
    drawNoisy(m.c2s[j], X_C2S, y, S, 1 - c, t); ctx.strokeStyle = acc(1); ctx.lineWidth = 2.5; ctx.strokeRect(X_C2S, y, S, S);
  }
  if (f === 1) return;
  ctx.globalAlpha = 1 - f;
  label('Full-Dense', '1.0×', X_DENSE + S / 2, y - 18, ink(1));
  label('C2S', `${m.speed.toFixed(1)}×`, X_C2S + S / 2, y - 18, acc(1));
  bar(X_DENSE, y, d, ink(0.9)); bar(X_C2S, y, c, acc(1));

  const arrive = k => easeInOut(prog(t, RACE[0] + (k + 1) * each, RACE[0] + (k + 1) * each + FLY));
  const places = 0.16 * arrive(0);                                      // the empty places appear with the first image
  for (let k = 0; k < N; k++) {
    const [gx, gy] = slot(m, y, k), g = arrive(k);
    if (g === 0) frame(gx, gy, TH, places, 1.5);                       // an empty place
    if (g === 1) { ctx.drawImage(m.c2s[k], gx, gy, TH, TH); frame(gx, gy, TH, 0.5, 1.5); }
  }
  for (let k = 0; k < N; k++) {                                         // images on their way, above the rest
    const [gx, gy] = slot(m, y, k), g = arrive(k);
    if (g === 0 || g === 1) continue;
    const s = lerp(S, TH, g), x = lerp(X_C2S, gx, g), yy = lerp(y, gy, g);
    ctx.drawImage(m.c2s[k], x, yy, s, s); frame(x, yy, s, 0.9, 2);
  }
  ctx.globalAlpha = 1;
}

// One model's part of the comparison table: the column labels fade in with f; each picture flips in about its
// vertical axis, a row at a time. The first two pictures of the first row are the travelling pair of drawBand.
function drawCompare(m, i, t, f) {
  ctx.globalAlpha = f;
  const names = ['Full-Dense', 'C2S', ...BASELINES], speeds = [1, m.speed, ...m.speeds];
  names.forEach((n, c) => label(n, `${speeds[c].toFixed(1)}×`, colX(c) + T / 2, ROW_Y[2 * i] - 14, c === 1 ? acc(1) : ink(c === 0 ? 1 : 0.85), 22));
  ctx.globalAlpha = 1;
  for (let r = 0; r < 2; r++) for (let c = r === 0 ? 2 : 0; c < 7; c++) {
    const start = FLIP[2 * i + r] + c * FLIP_LAG, w = Math.sin(easeInOut(prog(t, start, start + FLIP_DUR)) * Math.PI / 2) * T;
    if (w <= 0) continue;
    const x = colX(c) + (T - w) / 2, y = ROW_Y[2 * i + r];
    ctx.drawImage(m.rows[r][c], x, y, w, T);
    ctx.strokeStyle = c === 1 ? acc(1) : ink(0.5); ctx.lineWidth = c === 1 ? 2.5 : 1.5; ctx.strokeRect(x, y, w, T);
  }
}

// The title, centred; "(image generation)" joins it at SUB_T and the line stays centred.
function drawTitle(t) {
  const main = 'Training-free acceleration with C2S', sub = ' (image generation)', f = easeInOut(prog(t, SUB_T, SUB_T + 0.5));
  ctx.font = `600 46px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const w1 = ctx.measureText(main).width, w2 = ctx.measureText(sub).width, x = W / 2 - (w1 + f * w2) / 2;
  ctx.globalAlpha = prog(t, 0.1, 0.5); ctx.fillStyle = ink(1); ctx.fillText(main, x, 76);
  ctx.globalAlpha = f; ctx.fillText(sub, x + w1, 76);
  ctx.globalAlpha = 1;
}

// "Ready", "Set", "Go" written on each of the four large pictures while they are still pure noise; each word pops in and
// the last fades as the race runs.
function drawCount(t) {
  const k = COUNT.filter(c => t >= c).length - 1, u = t - COUNT[k];
  if (k < 0 || u > WORD) return;
  const z = lerp(1.25, 1, easeInOut(prog(u, 0, 0.25)));
  ctx.font = `700 76px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 18;
  ctx.globalAlpha = prog(u, 0, 0.12) * (k === 2 ? 1 - prog(u, WORD - 0.35, WORD) : 1);
  for (const y of BAND_Y) for (const x of [X_DENSE, X_C2S]) {
    ctx.save(); ctx.translate(x + S / 2, y + S / 2); ctx.scale(z, z);
    ctx.fillStyle = k === 2 ? 'rgb(198,240,210)' : '#fff'; ctx.fillText(['Ready', 'Set', 'Go!'][k], 0, 0);
    ctx.restore();
  }
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
}

return function renderAt(t) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  if (!MODELS.every(m => [m.dense, ...m.c2s, ...m.rows.flat()].every(i => i.naturalWidth))) return;   // the load events redraw
  const f = easeInOut(prog(t, MOVE[0], MOVE[1])), note = 'Please see Section 5 and Supplement Section C for more details';
  MODELS.forEach((m, i) => { drawBand(m, i, t, f); if (f > 0) drawCompare(m, i, t, f); });
  ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(0.6);
  ctx.globalAlpha = (1 - f) * prog(t, FIRST, FIRST + FLY); ctx.font = `500 26px ${FONT}`; ctx.textAlign = 'center';   // the right side appears with the first image placed in a grid
  ctx.fillText(note, X_GRID + (6 * 141 + 5 * GAP) / 2, 602);            // between the two grids
  ctx.fillStyle = ink(1);                                               // above it, the term is explained before it is used
  ctx.fillText('Full-Dense: full resolution, dense attention (default setting)', X_GRID + (6 * 141 + 5 * GAP) / 2, 562);
  ctx.fillStyle = ink(0.6);
  ctx.globalAlpha = f; ctx.font = `500 22px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText(note, colX(6) + T, 1066);                                // under the table
  ctx.globalAlpha = 1;
  const a = 1 - prog(t, SHOW[0], SHOW[1]);                              // the pictures fade in from the background
  if (a > 0) { ctx.globalAlpha = a; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  drawCount(t);
  drawTitle(t);
};
}

SCENES.push({ name: 'results_image', dur: DUR, build, audio: 'assets/audio/results_image.m4a' });
})();
