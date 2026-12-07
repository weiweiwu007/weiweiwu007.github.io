(() => {
// Video results, timed to the narration (assets/audio/results_video.m4a, 20.8 s). 1920x1080.
// The same race as the image results (scenes/results.js), on WAN 2.2 at 720p (above) and 960p (below). Full-Dense
// denoises one video over RACE while C2S denoises video after video, each taking 1 / speedup of that time (Table 2 of the
// paper: 3.9x and 7.6x). A finished C2S video moves into the grid on the right: 3 videos at 720p and 7 at 960p by the
// time Full-Dense has made one. The last C2S video has the prompt of the Full-Dense one and also stays beside it, so
// the two can be compared while the narration says "preserving the generation quality of Full-Dense" (17.2 s).
// All clips play (looped, 5 s) on one clock. Clips come from the supplemental website (assets/media/video/a14b_*).
const DUR = 20.768;
const SHOW = [0.9, 1.4];    // the videos fade in after the title
const RACE = [1.4, 17.0];   // Full-Dense goes from pure noise to clean
const FLY = 0.45;           // a finished video takes this long to reach its place in the grid
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const ALL = [];
function clip(name) {
  const v = document.createElement('video');
  v.src = `assets/7_results_video/${name}.mp4`; v.muted = true; v.loop = true; v.preload = 'auto'; v.playsInline = true;
  for (const ev of ['seeked', 'loadeddata']) v.addEventListener(ev, () => { v.loaded = true; if (PLAYER) PLAYER.redrawIfPaused(); });
  ALL.push(v); return v;
}
// cols: columns of the grid. dense: the Full-Dense clip. c2s: the C2S clips in the order they are generated; the last
// one has the prompt of the Full-Dense clip.
const model = (name, speed, cols, dense, c2s) => ({ name, speed, cols, dense: clip(dense), c2s: c2s.map(clip) });
const MODELS = [
  model('WAN 2.2 720p', 3.9, 3, '720p_dense_p0020', ['720p_c2s_p0015', '720p_c2s_p0019', '720p_c2s_p0020']),
  // The four picks of the supplemental website, with three of c2s_960p_new_picks between them (dolphins, spider, F1 in the rain).
  model('WAN 2.2 960p', 7.6, 4, '960p_dense_p0089', ['960p_c2s_p0054', '960p_c2s_p0129', '960p_c2s_p0058', '960p_c2s_p0124', '960p_c2s_p0068', '960p_c2s_p0165', '960p_c2s_p0089']),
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
const rnd = mulberry32(7);
const grain = [];   // noise particles over a video
for (let i = 0; i < 6000; i++) grain.push({ x: rnd(), y: rnd(), vx: lerp(-0.16, 0.16, rnd()), vy: lerp(-0.16, 0.16, rnd()), s: lerp(2, 5, rnd()), g: Math.floor(lerp(40, 255, rnd())) });

// ---------- layout ----------
const BW = 460, BH = BW * 9 / 16, GAP = 8;         // the two large videos; the space between grid videos
const X_DENSE = 112, X_C2S = 602, X_GRID = 1100, GRID_W = 750;   // left edges; width of the grid
const BAND_Y = [235, 665];                         // top of the videos in each band
function slot(m, y, j) {                           // [x, y, width] of a grid place; the grid is centred on the height of the large videos
  const tw = (GRID_W - (m.cols - 1) * GAP) / m.cols, th = tw * 9 / 16;
  const rows = Math.ceil(m.c2s.length / m.cols), top = y + (BH - rows * th - (rows - 1) * GAP) / 2;
  return [X_GRID + (j % m.cols) * (tw + GAP), top + Math.floor(j / m.cols) * (th + GAP), tw];
}

// The video under noise level n (1 = pure noise, 0 = clean): blurred, greyed and covered with moving particles.
function drawNoisy(v, x, y, n, t) {
  const blur = 34 * Math.pow(n, 1.6), pad = blur * 2;   // drawn past the edges, so the blur does not fade them
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, BW, BH); ctx.clip();
  ctx.fillStyle = '#777'; ctx.fillRect(x, y, BW, BH);
  ctx.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
  ctx.drawImage(v, x - pad, y - pad, BW + 2 * pad, BH + 2 * pad);
  ctx.filter = 'none';
  ctx.fillStyle = `rgba(119,119,119,${0.8 * Math.pow(n, 1.5)})`; ctx.fillRect(x, y, BW, BH);
  const count = Math.floor(grain.length * n);
  for (let i = 0; i < count; i++) {
    const p = grain[i], px = ((p.x + p.vx * t) % 1 + 1) % 1, py = ((p.y + p.vy * t) % 1 + 1) % 1;
    ctx.fillStyle = `rgba(${p.g},${p.g},${p.g},0.85)`; ctx.fillRect(x + px * BW, y + py * BH, p.s, p.s);
  }
  ctx.restore();
}
function frame(x, y, w, colour, width = 2.5) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.strokeRect(x, y, w, w * 9 / 16); }
function bar(x, y, f, colour) {   // denoising progress under a large video
  ctx.fillStyle = ink(0.18); ctx.fillRect(x, y + BH + 12, BW, 8);
  ctx.fillStyle = colour; ctx.fillRect(x, y + BH + 12, BW * f, 8);
}
// "name  speed" centred on cx: the name in the given colour, the speedup in bold.
function label(name, speed, cx, y, colour) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = colour;
  const f1 = `500 34px ${FONT}`, f2 = `700 40px ${FONT}`;
  ctx.font = f1; const w1 = ctx.measureText(name + '  ').width;
  ctx.font = f2; const w2 = ctx.measureText(speed).width;
  const x = cx - (w1 + w2) / 2;
  ctx.font = f1; ctx.fillText(name + '  ', x, y);
  ctx.font = f2; ctx.fillText(speed, x + w1, y);
}

function drawBand(m, y, t) {
  const each = (RACE[1] - RACE[0]) / m.speed, N = m.c2s.length;
  ctx.save(); ctx.translate(X_DENSE - 30, y + BH / 2); ctx.rotate(-Math.PI / 2);   // the model's name, read upwards at the left
  ctx.font = `600 36px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(1);
  ctx.fillText(m.name, 0, 0); ctx.restore();
  label('Full-Dense', '1.0×', X_DENSE + BW / 2, y - 18, ink(1));
  label('C2S', `${m.speed.toFixed(1)}×`, X_C2S + BW / 2, y - 18, acc(1));

  const d = prog(t, RACE[0], RACE[1]);
  drawNoisy(m.dense, X_DENSE, y, 1 - d, t);
  frame(X_DENSE, y, BW, ink(0.9)); bar(X_DENSE, y, d, ink(0.9));

  const u = (t - RACE[0]) / each, j = clamp(Math.floor(u), 0, N - 1), c = clamp(u - j);   // the video C2S is working on
  drawNoisy(m.c2s[j], X_C2S, y, 1 - c, t);
  frame(X_C2S, y, BW, acc(1)); bar(X_C2S, y, c, acc(1));

  const arrive = k => easeInOut(prog(t, RACE[0] + (k + 1) * each, RACE[0] + (k + 1) * each + FLY));
  for (let k = 0; k < N; k++) {
    const [gx, gy, tw] = slot(m, y, k), g = arrive(k);
    if (g === 0) frame(gx, gy, tw, ink(0.16), 1.5);                    // an empty place
    if (g === 1) { ctx.drawImage(m.c2s[k], gx, gy, tw, tw * 9 / 16); frame(gx, gy, tw, ink(0.5), 1.5); }
  }
  for (let k = 0; k < N; k++) {                                         // videos on their way, above the rest
    const [gx, gy, tw] = slot(m, y, k), g = arrive(k);
    if (g === 0 || g === 1) continue;
    const w = lerp(BW, tw, g), x = lerp(X_C2S, gx, g), yy = lerp(y, gy, g);
    ctx.drawImage(m.c2s[k], x, yy, w, w * 9 / 16); frame(x, yy, w, ink(0.9), 2);
  }
}

return function renderAt(t, playing) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  for (const v of ALL) CLIPS.syncVideo(v, Math.max(0, t), playing, 1);   // every clip on the scene's clock
  // Drawn once every clip has loaded. Not tested with readyState: it drops for an instant each time a clip loops
  // (the clip still holds its last frame), and skipping the drawing then makes the whole picture flicker.
  if (ALL.every(v => v.loaded)) {
    MODELS.forEach((m, i) => drawBand(m, BAND_Y[i], t));
    ctx.font = `500 26px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(0.6);
    ctx.fillText('Please see Section 5 and Supplement Section C for more details', X_GRID + GRID_W / 2, 592);   // between the two grids
    const a = 1 - prog(t, SHOW[0], SHOW[1]);                            // the videos fade in from the background
    if (a > 0) { ctx.globalAlpha = a; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
  ctx.font = `600 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = prog(t, 0.1, 0.5); ctx.fillStyle = ink(1);
  ctx.fillText('Training-free acceleration with C2S (video generation)', W / 2, 76);
  ctx.globalAlpha = 1;
};
}

SCENES.push({ name: 'results_video', dur: DUR, build, leave: () => { for (const v of ALL) v.pause(); }, audio: 'assets/audio/results_video.m4a' });
})();
