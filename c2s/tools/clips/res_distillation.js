(() => {
// C2S with distillation, timed to the narration (assets/audio/distillation.m4a, 23.5 s). 1920x1080.
// Three rows: FLUX 3 Image Klein, FLUX.2 Klein and WAN 2.2. On the left the base model denoises one picture over its
// 50 (images) or 40 (video) steps; next to it the distilled model with C2S makes picture after picture, `speed` of
// them in that time (main paper Table 4 and supplement: 86.6x, 83.9x, 57.5x).
//   SLOW        denoising starts at once: the base model works on its first step, and C2S finishes its first picture
//               before that step ends.
//   5.4 s       the effective steps (base steps / speedup) are labelled on the C2S picture; no pause.
//   FAST        the remaining base steps run fast; each C2S picture is denoised from noise in a few frames, its
//               progress bar starting again, and then appears in the grid on the right. All is
//               done when the narration says "faster than a single base-model denoising step" (19.9 s).
// The first C2S pictures are the other picks of the supplemental website; the last has the prompt of the base picture
// (website: FLUX 3 prompt 190, FLUX.2 prompt 63). The rest come from one_step_continuous_ours_top100, by rank.
const DUR = 23.5;
const SHOW = [0, 0.4];       // the rows fade in with the title
const SLOW = [0.4, 5.4];     // C2S makes its first picture: 5 s, the length of a clip
const FAST = [5.4, 19.6];    // the rest of the base model's steps
const QUICK_HOLD = 0.3;      // share of a fast picture's time for which it is shown clean
const FLY = 0.25;            // the first finished picture takes this long to reach the grid
const FLASH = [19.9, 22.6];  // "faster than a single base-model denoising step": the effective steps flash three times
const A = 'assets/8_distill/';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const ALL = [];
const redraw = () => { if (PLAYER) PLAYER.redrawIfPaused(); };
function img(name) { const i = new Image(); i.onload = () => { i.loaded = true; redraw(); }; i.src = `${A}${name}.jpg`; ALL.push(i); return i; }
function clip(name) {
  const v = document.createElement('video');
  v.src = `${A}${name}.mp4`; v.muted = true; v.loop = true; v.preload = 'auto'; v.playsInline = true;
  for (const ev of ['seeked', 'loadeddata']) v.addEventListener(ev, () => { v.loaded = true; redraw(); });
  ALL.push(v); return v;
}
// Folder pictures first to last by rank, without those in `skip`: the prompts of the website picks shown first, and
// pictures with visible artifacts (faces, hands, crowds, garbled text). `mid` are borderline ones (small people in a
// street), moved to the middle of the order, where the race is fastest.
function seq(key, first, last, skip, mid = []) {
  const ks = Array.from({ length: last - first + 1 }, (_, k) => first + k).filter(k => !skip.includes(k) && !mid.includes(k));
  ks.splice(Math.floor(ks.length / 2), 0, ...mid);
  return ks.map(k => img(`${key}_${String(k).padStart(2, '0')}`));
}
const web = key => [img(`${key}_web_0`), img(`${key}_web_1`)];
// The WAN 2.2 clips: the supplemental website's picks first (the leopard, p0128, leads) and its p0109 last, with the
// 53 best-ranked clips of wan22_a14b_lightning_c2s_720p (wan_00 ... wan_52, website prompts removed) in between.
// FLUX 3: 26 (glasses with one bent lens) and 72 (an airliner without a tail fin) are skipped; 14 and 94, skipped
// earlier for small faces that show no artifact at this size, take their places.
// The third website pick is the buck of the website's teaser (assets/0_teaser/buck.mp4, scaled down); the ice
// skater (p0142) that stood there had visible problems and was dropped.
// wan_49 is rank 055: rank 050 (a sports car driving backwards) and rank 054 (two Earths in the sky) were dropped.
// wan_18 is rank 056: rank 019 (a train in the snow driving backwards) was dropped.
// wan_21 and wan_24 are ranks 058 and 060: a snow truck and a freight train whose direction of travel looked doubtful were dropped.
const WAN = [...['p0128', 'p0125', 'buck'].map(p => clip(`wan_c2s_${p}`)),
  ...Array.from({ length: 53 }, (_, k) => clip(`wan_${String(k).padStart(2, '0')}`)), clip('wan_c2s_p0109')];
const VIDEOS = [...WAN, clip('wan_dense_p0109')];
// aspect: width / height. steps: base-model steps. speed: total speedup. eff: effective steps, as printed in the table.
// c2s: the pictures in the order they are made; floor(speed) of them, the last with the prompt of the base picture.
const MODELS = [
  { name: 'FLUX 3', aspect: 1, steps: 50, speed: 86.6, eff: '0.58', cols: 22, dense: img('flux3_final_dense'), c2s: [...web('flux3'), ...seq('flux3', 0, 98, [33, 48, 8, 26, 31, 52, 53, 64, 66, 72, 75, 79, 80, 84, 90, 97], [9, 11, 16, 54]), img('flux3_final_c2s')] },
  { name: 'FLUX.2', aspect: 1, steps: 50, speed: 83.9, eff: '0.60', cols: 22, dense: img('flux2_final_dense'), c2s: [...web('flux2'), ...seq('flux2', 0, 93, [13, 34, 17, 22, 39, 49, 62, 66, 71, 72, 84, 87, 88, 89]), img('flux2_final_c2s')] },
  { name: 'WAN 2.2', aspect: 16 / 9, steps: 40, speed: 57.5, eff: '0.70', cols: 12, dense: VIDEOS[57], c2s: WAN },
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
const rnd = mulberry32(11);
const grain = [];   // noise particles over a picture
for (let i = 0; i < 3500; i++) grain.push({ x: rnd(), y: rnd(), vx: lerp(-0.16, 0.16, rnd()), vy: lerp(-0.16, 0.16, rnd()), s: lerp(2, 4, rnd()), g: Math.floor(lerp(40, 255, rnd())) });

// ---------- layout ----------
const S = 236, GAP = 4;                 // height of the two large pictures; space between grid pictures
const X0 = 112, X_END = 1850;           // left edge of the base picture; right edge of the grid
const ROW_Y = [160, 462, 764];          // top of the pictures in each row
const place = m => { const w = Math.round(S * m.aspect); return { w, xC: X0 + w + 50, xG: X0 + 2 * w + 100 }; };
function slot(m, y, j) {                // [x, y, width, height] of a grid place; the grid is centred on the height of the large pictures
  const { xG } = place(m), tw = (X_END - xG - (m.cols - 1) * GAP) / m.cols, th = tw / m.aspect;
  const rows = Math.ceil(m.c2s.length / m.cols), top = y + (S - rows * th - (rows - 1) * GAP) / 2;
  return [xG + (j % m.cols) * (tw + GAP), top + Math.floor(j / m.cols) * (th + GAP), tw, th];
}

// The picture under noise level n (1 = pure noise, 0 = clean): blurred, greyed and covered with moving particles.
function drawNoisy(p, x, y, w, n, t) {
  const blur = 24 * Math.pow(n, 1.6), pad = blur * 2;   // drawn past the edges, so the blur does not fade them
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, S); ctx.clip();
  ctx.fillStyle = '#777'; ctx.fillRect(x, y, w, S);
  ctx.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
  ctx.drawImage(p, x - pad, y - pad, w + 2 * pad, S + 2 * pad);
  ctx.filter = 'none';
  ctx.fillStyle = `rgba(119,119,119,${0.8 * Math.pow(n, 1.5)})`; ctx.fillRect(x, y, w, S);
  const count = Math.floor(grain.length * n);
  for (let i = 0; i < count; i++) {
    const g = grain[i], px = ((g.x + g.vx * t) % 1 + 1) % 1, py = ((g.y + g.vy * t) % 1 + 1) % 1;
    ctx.fillStyle = `rgba(${g.g},${g.g},${g.g},0.85)`; ctx.fillRect(x + px * w, y + py * S, g.s, g.s);
  }
  ctx.restore();
}
function frame(x, y, w, h, colour, width = 2.5) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.strokeRect(x, y, w, h); }
function bar(x, y, w, f, colour) {   // denoising progress under a large picture
  ctx.fillStyle = ink(0.18); ctx.fillRect(x, y + S + 10, w, 8);
  ctx.fillStyle = colour; ctx.fillRect(x, y + S + 10, w * f, 8);
}
// "name  speed" centred on cx: the name in the given colour, the speedup in bold.
function label(name, speed, cx, y, colour) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = colour;
  const f1 = `500 25px ${FONT}`, f2 = `700 31px ${FONT}`;
  ctx.font = f1; const w1 = ctx.measureText(name + '  ').width;
  ctx.font = f2; const w2 = ctx.measureText(speed).width;
  const x = cx - (w1 + w2) / 2;
  ctx.font = f1; ctx.fillText(name + '  ', x, y);
  ctx.font = f2; ctx.fillText(speed, x + w1, y);
}
// Text on the top left corner of a picture, on a dark plate so it reads over any picture.
// flash (0 to 1) turns the plate to the text's colour with dark text, and enlarges it.
function tag(text, x, y, colour, a = 1, flash = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1 + 0.3 * flash, 1 + 0.3 * flash); ctx.translate(-x, -y);
  ctx.globalAlpha = a;
  ctx.font = `700 22px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(x, y, ctx.measureText(text).width + 16, 32);
  ctx.fillStyle = colour;
  if (flash > 0) { ctx.globalAlpha = a * flash; ctx.fillRect(x, y, ctx.measureText(text).width + 16, 32); ctx.globalAlpha = a; }
  ctx.fillText(text, x + 8, y + 23);
  if (flash > 0) { ctx.globalAlpha = a * flash; ctx.fillStyle = '#000'; ctx.fillText(text, x + 8, y + 23); }
  ctx.restore();
}

// A C2S clip starts when C2S starts making it (the first one plays once through the 5 s of SLOW) and then keeps
// looping, so the grid is always in motion. The base clip starts with the last C2S clip, which has its prompt.
const made = (t, speed) => t < FAST[0] ? prog(t, SLOW[0], SLOW[1]) : 1 + (speed - 1) * prog(t, FAST[0], FAST[1]);   // steady pace: the next picture follows the first at once
function startOf(k, speed) {   // the time at which C2S starts on picture k (k pictures are made)
  let a = 0, b = DUR;
  for (let i = 0; i < 40; i++) { const mid = (a + b) / 2; if (made(mid, speed) <= k) a = mid; else b = mid; }
  return b;
}
const START = WAN.map((_, k) => k === 0 ? SLOW[0] : startOf(k, 57.5));
START.push(START[56]);          // VIDEOS[57], the base clip
function once(v, at, playing) {   // before its start a clip waits on its first frame
  if (at > 0) return CLIPS.syncVideo(v, at, playing, 1);
  if (v.readyState < 1) return;
  if (!v.paused) v.pause(); if (v.currentTime > 0.02) v.currentTime = 0;
}

function drawRow(m, y, t) {
  const { w, xC } = place(m), N = m.c2s.length;
  // u: pictures C2S has made so far (with a fraction for the one in work). The base model is u / speed through its steps.
  const u = made(t, m.speed);
  const p = u / m.speed, done = Math.min(N, Math.floor(u + 1e-9));

  ctx.save(); ctx.translate(X0 - 30, y + S / 2); ctx.rotate(-Math.PI / 2);   // the model's name, read upwards at the left
  ctx.font = `600 34px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(1);
  ctx.fillText(m.name, 0, 0); ctx.restore();
  label('Base model', '1.0×', X0 + w / 2, y - 12, ink(1));
  label('Distilled + C2S', `${m.speed.toFixed(1)}×`, xC + w / 2, y - 12, acc(1));

  drawNoisy(m.dense, X0, y, w, 1 - p, t);
  frame(X0, y, w, S, ink(0.9)); bar(X0, y, w, p, ink(0.9));
  tag(`Step ${Math.min(m.steps, Math.floor(p * m.steps + 1e-9))} / ${m.steps}`, X0, y, '#fff');

  // The picture in work is denoised from pure noise, however short its time: the first over SLOW, each later one in
  // a few frames, clean for the last QUICK_HOLD of its time so that it is seen before the next one starts.
  const c = u - done;                                                // how far the picture in work is
  if (done === 0) drawNoisy(m.c2s[0], xC, y, w, 1 - u, t);
  else if (done < N) drawNoisy(m.c2s[done], xC, y, w, 1 - prog(c, 0, 1 - QUICK_HOLD), t);
  else ctx.drawImage(m.c2s[N - 1], xC, y, w, S);                     // all made: the last one stays
  frame(xC, y, w, S, acc(1)); bar(xC, y, w, done < N ? c : 1, acc(1));
  tag(`${m.eff} effective steps`, xC, y, 'rgb(198,240,210)', prog(t, SLOW[1], SLOW[1] + 0.4), 0.5 - 0.5 * Math.cos(2 * Math.PI * 3 * prog(t, FLASH[0], FLASH[1])));

  const g0 = easeInOut(prog(t, SLOW[1], SLOW[1] + FLY));             // the first picture travels to the grid
  for (let k = 0; k < N; k++) {
    const [gx, gy, tw, th] = slot(m, y, k);
    if (k < done && (k > 0 || g0 === 1)) ctx.drawImage(m.c2s[k], gx, gy, tw, th);
    frame(gx, gy, tw, th, ink(k < done ? 0.4 : 0.16), 1);
  }
  if (g0 > 0 && g0 < 1) {
    const [gx, gy, tw, th] = slot(m, y, 0), ww = lerp(w, tw, g0), hh = lerp(S, th, g0), x = lerp(xC, gx, g0), yy = lerp(y, gy, g0);
    ctx.drawImage(m.c2s[0], x, yy, ww, hh); frame(x, yy, ww, hh, ink(0.9), 2);
  }
}

return function renderAt(t, playing) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  VIDEOS.forEach((v, k) => once(v, t - START[k], playing));
  if (ALL.every(m => m.loaded)) {   // "has loaded once": a looping clip's readyState drops for an instant at each loop
    MODELS.forEach((m, i) => drawRow(m, ROW_Y[i], t));
    ctx.font = `500 22px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(0.6);
    ctx.fillText('Please see Section 5 and Supplement Section C for more details', X_END, 1062);
    const a = 1 - prog(t, SHOW[0], SHOW[1]);                              // the rows fade in from the background
    if (a > 0) { ctx.globalAlpha = a; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
  ctx.font = `600 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = prog(t, 0.1, 0.5); ctx.fillStyle = ink(1);
  ctx.fillText('C2S with distillation (training-free)', W / 2, 76);
  ctx.globalAlpha = 1;
};
}

SCENES.push({ name: 'distillation', dur: DUR, build, leave: () => { for (const v of VIDEOS) v.pause(); }, audio: 'assets/audio/distillation.m4a' });
})();
