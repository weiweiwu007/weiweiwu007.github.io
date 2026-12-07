(() => {
// The closing part of the motivation scene ("Together, these phenomena ..."), laid out for a 1920x540 frame for the
// project page. A copy of scenes/motivation.js with a new layout for this part and its own renderer at the end; the rest
// of the copy is unused. The two spectra sit side by side on the left; on the right, two columns (Coarse, Sparse), each
// an image above a video. Coarse and Sparse take the page's blue and red; the background is the Abstract section's.
// Motivation and key insight, timed to the narration (assets/audio/insight.m4a, 58.9 s). 1920x1080.
// Built so far: the first 28 s. The rest (attention localization, the key insight) holds on the last picture.
//   0.0         the three panels of example data (no grids) sit along the top for the whole scene
//   6.8 - 13.6  "exhibit power-law frequency spectra": two plots side by side, the image spectrum of Fig. 3 and the
//               spatial and temporal video spectra of Fig. 4, with their power-law fits; no noise yet
//  13.6 - 22.3  "spectral autoregression": the video plot gives way to the image, buried in noise (moving particles);
//               the noise floor sinks through the image spectrum, low frequencies clear first and the image goes
//               coarse to fine; then the plot becomes the video spectra and the same pass runs on a playing video
//               (a stand-in clip until the real one arrives)
//  22.6 - 28.0  "progressive resolution generation": two panes. Left: the image and video spectra, one above the
//               other. Right: the image starts small and coarse at the centre and grows in size and resolution as
//               the noise floor sinks
const DUR = 58.901;
// The method scene continues on the same timeline (the two spectra stay where they are), so it is drawn here too:
// it is this scene's renderer started at DUR.
const METHOD_DUR = 12.576;   // first version of the method scene (kept, hidden): length of assets/audio/method.m4a
const M2_T = DUR + METHOD_DUR + 10, M2_DUR = 41.387;   // the method scene: where it sits on this timeline, and the length of assets/audio/method_new.m4a
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const { PW, PH, PANELS, composePanel } = CLIPS;
const pearl = new Image(), saClip = CLIPS.M.sa;   // saClip: the video of the spectral-autoregression pass
pearl.src = 'assets/4_motivation/pearl_earring_1024.png';   // full brightness, not the dimmed copy inside Fig. 3
for (const m of [pearl]) m.addEventListener('load', () => { if (PLAYER) PLAYER.redrawIfPaused(); });
// Attention samples (built by tools/build_attention.py): a picture, a sheet of heat maps with one tile per denoising step,
// and the marked token q as a fraction of the picture. Images: 10 x 5 tiles of 256 px. Videos: a strip of 3 frames
// (latent frames 2, 10 and 20, the last; the token sits in the middle one) and a sheet 3 frames across, 40 steps down, 80 x 45 tiles.
const pic = (name, dir = '4_motivation') => { const m = new Image(); m.src = `assets/${dir}/${name}`; m.addEventListener('load', () => { if (PLAYER) PLAYER.redrawIfPaused(); }); return m; };
const sample = (name, q) => ({ name, pic: pic(`${name}.jpg`), heat: pic(`${name}_attention.png`), q });
const APPLE = sample('apple', [100 / 256, 126 / 256]);                                 // FLUX 3, token on the green apple
const ATT_IMAGES = ['woman', 'lake', 'bird'].map(n => sample(n, [0.5, 0.5]));          // FLUX 3, centre token
const ATT_VIDEOS = [['train', 20, 45], ['polar', 22, 40], ['waterfall', 22, 40]]        // WAN 2.2, token (row, column) in latent frame 10
  .map(([n, r, c]) => sample(n, [(c + 0.5) / 80, (r + 0.5) / 45]));

function build(LIGHT) {
const W = 1920, H = 580;
const BG = LIGHT ? '#fff' : '#090d12', INK = LIGHT ? '17,17,17' : '255,255,255', ACC = LIGHT ? '196,138,8' : '255,170,60';
const PURPLE = LIGHT ? '123,50,148' : '205,150,238', GREEN = LIGHT ? '0,132,90' : '70,215,160';   // spatial, temporal (the paper's colours, lightened on black)
const ink = a => `rgba(${INK},${a})`, acc = a => `rgba(${ACC},${a})`;
const rgba = (c, a) => `rgba(${c},${a})`;
const FONT = FONT_FAMILY;

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(3);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;
const easeInOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

// ---------- timeline (seconds into the narration) ----------
const PANEL_T   = 0.1;            // panels appear
const PLOT_T    = 6.8;            // "exhibit power-law frequency spectra": both plots appear
const CURVE_T   = [6.9, 8.0];     // the measured curves are drawn left to right
const FIT_T     = 9.3;            // "in which higher frequencies carry substantially less power": fits and exponents
const SWAP_T    = [13.6, 14.2];   // "These statistics help explain spectral autoregression": video plot -> image
const BURY_I    = [13.6, 14.3];   // image: the noise floor rises
const DENOISE_I = [14.3, 17.6];   // image: the noise floor sinks
const MORPH_T   = [17.95, 18.65]; // "On average, ...": image spectrum -> video spectra, image -> video
const BURY_V    = [17.95, 18.65];
const DENOISE_V = [18.65, 21.95]; // "... coarse low-frequency structure before fine detail"
// the image and the video get the same time: 0.7 s to bury, 3.3 s to denoise, 0.35 s held clean
const SA_NAME   = 15.54;          // 'spectral autoregression' is named
const ROW_T     = [22.6, 28.0];   // "This motivates progressive resolution generation ...": the two-pane layout
const GROW_T    = [23.3, 27.9];   // the image denoises and grows
const ATT_SWAP  = [28.3, 28.9];   // the portrait gives way to the still life, noisy again
const ATT_T     = [29.9, 35.4];   // it denoises while one token's attention map plays through the 50 steps
const ATT_NAME  = 34.58;          // 'attention localization' is named
const ATT_GRID  = [35.9, 36.5];   // "As low frequencies are resolved early ...": three images and three videos replace the still life
const ATT_ALL   = [36.6, 47.7];   // they denoise together and finish as the sentence ends
const FIN_T     = [48.4, 49.0];   // "Together, these phenomena ...": both phenomena side by side, an image above a video for each
const FIN_DEN   = [49.2, 54.8];   // all four denoise once more, and are clean before the titles change
const RES_NAME  = 55.02, SPARSE_NAME = 56.0;   // 'resolution' and 'attention sparsity' are said: the two titles become what C2S does
const METHOD_T  = DUR;                           // "We propose Coarse-to-Sparse Diffusion ...": title, and Figs. 3 and 4 animated
const METHOD_TITLE = METHOD_T + 0.3;             // the title animation: Coarse is clear at 1.9 s, Sparse at 2.25, Diffusion at 2.85, as each is said
const METHOD_SHOW = [METHOD_T + 3.0, METHOD_T + 3.6];   // "a principled framework ...": the noisy image and video appear, the noise floor rises
const METHOD_DEN = [METHOD_T + 4.4, METHOD_T + 11.6];   // "progressively increases resolution ... along the denoising trajectory": one pass
const METHOD_WIN = 0.42;                         // share of the pass at "while localizing attention" (7.46 s): the windows start to close
const SA_PLAY_FIN = 51.3, SA_RATE_FIN = 0.65, SA_LEN = 4.9;   // the clip starts here in the closing part, slowed so it ends with the scene; seconds of it used

// ---------- layout ----------
const SY = 0;                                        // shifts the two-pane layout, to centre it vertically
const OY = 6;                                        // shifts everything, to centre the scene vertically
const PS = 0.72, PY = 144 + OY;                      // top panels: scale and top edge
const FX0 = 300, FX1 = 900, FY0 = 478 + OY, FY1 = 878 + OY;   // frame of the left plot
const FW = FX1 - FX0, FH = FY1 - FY0;
const RX = 1380, RCY = (FY0 + FY1) / 2;              // centre of the right-hand plot or picture
const IMG_S = 400, VID_W = 560, VID_H = 315;
const fy = v => FY0 + v * FH;

// ---------- spectra, resampled so the image and video curves can be blended ----------
const K = 96;
function resample(pts) {
  const out = [], u0 = pts[0][0], u1 = pts[pts.length - 1][0];
  let j = 0;
  for (let k = 0; k < K; k++) {
    const u = u0 + (u1 - u0) * k / (K - 1);
    while (j < pts.length - 2 && pts[j + 1][0] < u) j++;
    const a = pts[j], b = pts[j + 1];
    out.push([u, a[1] + (b[1] - a[1]) * clamp((u - a[0]) / ((b[0] - a[0]) || 1))]);
  }
  return out;
}
function bandEdges(poly) {   // a closed band outline -> its two edges, both left to right
  let imax = 0; poly.forEach((p, i) => { if (p[0] > poly[imax][0]) imax = i; });
  return [resample(poly.slice(0, imax + 1)), resample(poly.slice(imax).reverse())];
}
const blend = (a, b, m) => a.map((p, i) => [lerp(p[0], b[i][0], m), lerp(p[1], b[i][1], m)]);
const S = SPECTRA, IMG = S.image, VID = S.video;
const imgCurve = resample(IMG.curve), imgFit = resample(IMG.fit), imgBand = bandEdges(IMG.band);
const vidCurveS = resample(VID.curveS), vidFitS = resample(VID.fitS), vidBandS = bandEdges(VID.bandS);
const vidCurveT = resample(VID.curveT), vidFitT = resample(VID.fitT), vidBandT = bandEdges(VID.bandT);

function crossing(curve, vf) {   // u where the curve meets the noise floor; power falls left to right
  if (vf <= curve[0][1]) return curve[0][0];
  for (let k = 1; k < K; k++) if (curve[k][1] >= vf) {
    const a = curve[k - 1], b = curve[k];
    return lerp(a[0], b[0], (vf - a[1]) / ((b[1] - a[1]) || 1));
  }
  return curve[K - 1][0];
}
const resolved = (curve, vf) => (crossing(curve, vf) - curve[0][0]) / (curve[K - 1][0] - curve[0][0]);   // 0: nothing, 1: all frequencies

// text with italic, subscript and superscript runs: parts are [text, 'n' | 'i', 0 | 'sub' | 'sup']
function rich(parts, x, y, size, style, weight = 500) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = style;
  for (const [text, kind, shift] of parts) {
    const s = shift ? size * 0.68 : size;
    ctx.font = `${kind === 'i' ? 'italic ' : ''}${weight} ${s}px ${FONT}`;
    ctx.fillText(text, x, y + (shift === 'sub' ? size * 0.22 : shift === 'sup' ? -size * 0.42 : 0));
    x += ctx.measureText(text).width;
  }
  return x;
}
const eqn = (sym, tag, exp) => [['P', 'i', 0], [sym, 'i', 'sub'], [tag, 'n', 'sup'], [' ∝ |', 'n', 0], [sym, 'i', 0], ['|', 'n', 0], [exp, 'n', 'sup']];

// ---------- noise level: 0 clean, 1 pure noise ----------
const bump = (t, up, down) => t < up[1] ? easeInOut(prog(t, up[0], up[1])) : 1 - easeInOut(prog(t, down[0], down[1]));
const noiseAt = t => t < MORPH_T[0] ? bump(t, BURY_I, DENOISE_I) : bump(t, BURY_V, DENOISE_V);
const leaving = t => 1 - prog(t, ROW_T[0], ROW_T[0] + 0.5);   // the panels, plot and picture make way for the two-pane layout
const floorV = n => lerp(1.02, 0.03, n);   // the floor's height in the plot, from below the frame to its top

// ---------- top: the three panels ----------
function drawPanels(t) {
  const a = prog(t, PANEL_T, PANEL_T + 0.4) * leaving(t), w = PW * PS, h = PH * PS;
  if (a <= 0) return;
  PANELS.forEach((p, i) => {
    const cx = W / 2 + (i - 1) * 520, x = cx - w / 2;
    ctx.globalAlpha = a; ctx.drawImage(p.off, x, PY, w, h);
    ctx.strokeStyle = ink(0.5); ctx.lineWidth = 1.5; ctx.strokeRect(x, PY, w, h);
    ctx.font = `600 32px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(1);
    ctx.fillText(p.label, cx, PY - 16);
  });
  ctx.globalAlpha = 1;
}

// ---------- bottom left: power spectrum ----------
const dust = [];   // noise particles in the plot: position along the frame, depth below the floor, drift
for (let i = 0; i < 1300; i++) dust.push({ u: rnd(), w: Math.pow(rnd(), 1.3), v: lerp(-0.05, 0.05, rnd()), ph: rnd() * 6.28, s: lerp(2, 4.5, rnd()) });

// One plot. x0, FY0: top-left corner of its frame; FW, FH: frame size; m: 0 image spectrum, 1 video spectra;
// n: noise level; a: opacity.
function drawPlot(x0, FY0, FW, FH, m, n, a, t) {
  if (a <= 0) return;
  const FY1 = FY0 + FH, fy = v => FY0 + v * FH;
  const x1 = x0 + FW, fx = u => x0 + u * FW, vf = floorV(n);
  const trace = pts => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(fx(p[0]), fy(p[1])) : ctx.moveTo(fx(p[0]), fy(p[1]))); };
  const curve = blend(imgCurve, vidCurveS, m), fit = blend(imgFit, vidFitS, m);
  const band = [blend(imgBand[0], vidBandS[0], m), blend(imgBand[1], vidBandS[1], m)];
  ctx.globalAlpha = a;

  // title, axis labels, ticks
  ctx.font = `600 36px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(1);
  ctx.globalAlpha = a * (1 - m); ctx.fillText('Power spectrum (images)', (x0 + x1) / 2, FY0 - 20);
  ctx.globalAlpha = a * m;       ctx.fillText('Power spectrum (videos)', (x0 + x1) / 2, FY0 - 20);
  ctx.globalAlpha = a;
  ctx.font = `500 30px ${FONT}`; ctx.fillText('frequency ω', (x0 + x1) / 2, FY1 + 78);
  ctx.save(); ctx.translate(x0 - 26, (FY0 + FY1) / 2); ctx.rotate(-Math.PI / 2);
  const yl = [['power ', 'n', 0], ['P', 'i', 0], ['ω', 'n', 'sub']];
  ctx.globalAlpha = 0; const wl = rich(yl, 0, 0, 30, ink(1)); ctx.globalAlpha = a; rich(yl, -wl / 2, 0, 30, ink(1));
  ctx.restore();
  for (const [ticks, ta] of [[IMG.ticks, 1 - m], [VID.ticks, m]]) {
    ctx.globalAlpha = a * ta; ctx.font = `500 28px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = ink(1); ctx.strokeStyle = ink(1); ctx.lineWidth = 2;
    for (const [u, label] of ticks) { ctx.beginPath(); ctx.moveTo(fx(u), FY1); ctx.lineTo(fx(u), FY1 + 9); ctx.stroke(); ctx.fillText(label, fx(u), FY1 + 40); }
  }
  ctx.globalAlpha = a;

  ctx.save(); ctx.beginPath(); ctx.rect(x0, FY0, FW, FH); ctx.clip();
  // noise: particles drifting below the floor
  if (n > 0) {
    ctx.fillStyle = ink(0.5);
    for (const d of dust) {
      const u = ((d.u + d.v * t) % 1 + 1) % 1, v = lerp(vf, 1, d.w) + 0.012 * Math.sin(t * 3 + d.ph);
      ctx.fillRect(fx(u) - d.s / 2, fy(v) - d.s / 2, d.s, d.s);
    }
  }
  // measured curves with their channel range, drawn left to right the first time
  const reveal = x0 + FW * prog(t, CURVE_T[0], CURVE_T[1]);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, FY0, reveal - x0, FH); ctx.clip();
  const drawSeries = (c, b, colour, alpha, dash) => {
    if (alpha <= 0) return;
    ctx.fillStyle = rgba(colour, 0.2 * alpha); trace(b[0]); for (let k = K - 1; k >= 0; k--) ctx.lineTo(fx(b[1][k][0]), fy(b[1][k][1])); ctx.closePath(); ctx.fill();
    ctx.setLineDash(dash); ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(colour, 0.5 * alpha); ctx.lineWidth = 4; trace(c); ctx.stroke();          // under the noise floor: dim
    ctx.save(); ctx.beginPath(); ctx.rect(x0, FY0, FW, fy(vf) - FY0); ctx.clip();                     // above it: resolved
    ctx.strokeStyle = rgba(colour, alpha); ctx.lineWidth = 4.5; trace(c); ctx.stroke(); ctx.restore();
    ctx.setLineDash([]);
  };
  drawSeries(curve, band, PURPLE, 1, []);
  drawSeries(vidCurveT, vidBandT, GREEN, m, [16, 7]);
  ctx.restore();
  // power-law fits
  const fa = prog(t, FIT_T, FIT_T + 0.5);
  ctx.setLineDash([2, 7]); ctx.lineCap = 'round'; ctx.lineWidth = 2.5; ctx.strokeStyle = ink(0.9 * fa);
  trace(fit); ctx.stroke();
  ctx.strokeStyle = ink(0.9 * fa * m); trace(vidFitT); ctx.stroke();
  ctx.setLineDash([]); ctx.lineCap = 'butt';
  // the noise floor itself, and the frequency it has reached
  if (n > 0) {
    const na = Math.min(1, n * 8);
    ctx.strokeStyle = ink(0.9 * na); ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(x0, fy(vf)); ctx.lineTo(x1, fy(vf)); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, FY0, FW, FH); ctx.clip();      // the label always hangs just under the line, on a dark patch, and sinks out of the frame with it
    ctx.font = `italic 500 28px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const lx = x0 + FW * 0.42, ly = fy(vf) + 32, lw = ctx.measureText('noise floor').width;
    ctx.fillStyle = LIGHT ? `rgba(255,255,255,${0.75 * na})` : `rgba(0,0,0,${0.75 * na})`; ctx.fillRect(lx - lw / 2 - 8, ly - 25, lw + 16, 34);
    ctx.fillStyle = ink(na); ctx.fillText('noise floor', lx, ly);
    ctx.restore();
    for (const [c, colour, on] of [[curve, PURPLE, 1], [vidCurveT, GREEN, m]]) {
      const u = crossing(c, vf);
      if (on <= 0 || vf <= c[0][1] || vf >= c[K - 1][1]) continue;
      ctx.fillStyle = rgba(colour, on * na); ctx.beginPath(); ctx.arc(fx(u), fy(vf), 8, 0, 6.2832); ctx.fill();
    }
  }
  ctx.restore();

  // exponents of the fits, in the paper's notation
  const ex = x0 + 34;
  ctx.globalAlpha = a * fa * (1 - m); rich(eqn('ω', 'sp', '−1.48'), ex, FY1 - 44, 34, rgba(PURPLE, 1));
  ctx.globalAlpha = a * fa * m;       rich(eqn('ω', 'sp', '−2.50'), ex, FY1 - 84, 34, rgba(PURPLE, 1));
                                      rich(eqn('ν', 'tm', '−1.13'), ex, FY1 - 36, 34, rgba(GREEN, 1));
  // legend
  const lx = x1 - 250, ly = FY0 + 34, row = 32;
  const key = (k, label, alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = a * alpha; draw(lx, ly + k * row - 8);
    ctx.font = `500 24px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = ink(1); ctx.fillText(label, lx + 58, ly + k * row);
  };
  const stroke = (colour, dash, lw) => (x, y) => { ctx.strokeStyle = colour; ctx.lineWidth = lw; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 46, y); ctx.stroke(); ctx.setLineDash([]); };
  ctx.lineCap = 'butt';
  key(0, 'Spatial (2D)', 1, stroke(rgba(PURPLE, 1), [], 4));
  key(1, 'Temporal (1D)', m, stroke(rgba(GREEN, 1), [12, 5], 4));
  key(1 + m, 'Power-law fit', fa, (x, y) => { ctx.lineCap = 'round'; stroke(ink(0.9), [2, 7], 2.5)(x, y); ctx.lineCap = 'butt'; });
  key(2 + m, 'Channel range', 1, (x, y) => { ctx.fillStyle = ink(0.3); ctx.fillRect(x, y - 9, 46, 18); });

  ctx.globalAlpha = a; ctx.strokeStyle = ink(1); ctx.lineWidth = 2.5; ctx.strokeRect(x0, FY0, FW, FH);
  ctx.globalAlpha = 1;
}

function drawPlots(t) {
  const a = prog(t, PLOT_T, PLOT_T + 0.5), m = easeInOut(prog(t, MORPH_T[0], MORPH_T[1]));
  drawPlot(FX0, FY0, FW, FH, m, noiseAt(t), a * leaving(t), t);                                  // left: images, later videos
  drawPlot(RX - FW / 2, FY0, FW, FH, 1, 0, a * (1 - prog(t, SWAP_T[0], SWAP_T[1])), t);          // right: videos, until the picture takes its place
}

// ---------- bottom right: the picture being denoised ----------
const grain = [];   // noise particles over the picture
for (let i = 0; i < 10000; i++) grain.push({ x: rnd(), y: rnd(), vx: lerp(-0.16, 0.16, rnd()), vy: lerp(-0.16, 0.16, rnd()), s: lerp(2, 5, rnd()), g: Math.floor(lerp(40, 255, rnd())) });

// A picture or playing clip centred on (cx, cy) under noise n; clear is the share of its frequencies resolved, 0..1.
function drawNoisy(img, cx, cy, w, h, alpha, n, clear, t) {
  if (alpha <= 0 || !CLIPS.ready(img)) return;
  const x = cx - w / 2, y = cy - h / 2, blur = n > 0 ? 42 * Math.pow(1 - clear, 1.6) * Math.min(w, h) / IMG_S : 0;
  const iw = img.videoWidth || img.naturalWidth, ih = img.videoHeight || img.naturalHeight;
  const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#777'; ctx.fillRect(x, y, w, h);
  ctx.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
  const pad = blur * 2;   // drawn past the edges, so the blur does not fade them
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x - pad, y - pad, w + 2 * pad, h + 2 * pad);
  ctx.filter = 'none';
  ctx.fillStyle = `rgba(119,119,119,${0.8 * Math.pow(n, 1.5)})`; ctx.fillRect(x, y, w, h);
  const count = Math.floor(grain.length * n * Math.min(1, w * h / (IMG_S * IMG_S)));
  for (let i = 0; i < count; i++) {
    const p = grain[i], px = ((p.x + p.vx * t) % 1 + 1) % 1, py = ((p.y + p.vy * t) % 1 + 1) % 1;
    ctx.fillStyle = `rgba(${p.g},${p.g},${p.g},0.85)`; ctx.fillRect(x + px * w, y + py * h, p.s, p.s);
  }
  ctx.restore();
  ctx.globalAlpha = alpha; ctx.strokeStyle = ink(0.9); ctx.lineWidth = 2.5; ctx.strokeRect(x, y, w, h);
  ctx.globalAlpha = 1;
}
function drawPicture(t) {
  const m = easeInOut(prog(t, MORPH_T[0], MORPH_T[1])), n = noiseAt(t), vf = floorV(n);
  const a = prog(t, SWAP_T[0] + 0.2, SWAP_T[1] + 0.3), out = leaving(t);
  drawNoisy(pearl, RX, RCY, IMG_S, IMG_S, a * (1 - m), n, resolved(imgCurve, vf), t);
  drawNoisy(saClip, RX, RCY, VID_W, VID_H, m * out, n, resolved(vidCurveS, vf), t);
  const ta = a * (1 - m) + m * out, gold = prog(t, SA_NAME, SA_NAME + 0.4);   // one title over both passes, gold once it is named
  ctx.font = `600 36px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = ta * (1 - gold); ctx.fillStyle = ink(1); ctx.fillText('Spectral autoregression', RX, FY0 - 20);
  ctx.globalAlpha = ta * gold; ctx.fillStyle = acc(1); ctx.fillText('Spectral autoregression', RX, FY0 - 20);
  ctx.globalAlpha = 1;
}

// ---------- progressive resolution: spectra stacked on the left, the image growing on the right ----------
const ST_X = 250, ST_W = 560, ST_H = 285, ST_Y = [150 + SY, 608 + SY];   // the two stacked plots
const GX = 1330, GY = 540, G_MAX = 760;                                  // centre and final size of the growing image
const COARSE = '#66aaff';                                                // the paper's colour for resolution
const low = document.createElement('canvas');                            // the image at the current resolution
function drawGrow(t) {
  if (t >= M2_T) return;   // the method scene draws the spectra itself
  const a = prog(t, ROW_T[0] + 0.1, ROW_T[0] + 0.6);
  if (a <= 0) return;
  const n = 1 - easeInOut(prog(t, GROW_T[0], GROW_T[1]));
  const sw = prog(t, ATT_SWAP[0], ATT_SWAP[1]);                          // 1 once the still life has replaced the portrait
  const nf = t < ATT_SWAP[0] ? n : t < ATT_GRID[0] ? sw * attNoise(t)    // the floor returns to the top and sinks again, once per part
           : t < FIN_T[0] ? prog(t, ATT_GRID[0], ATT_GRID[1]) * (1 - easeInOut(prog(t, ATT_ALL[0], ATT_ALL[1])))
           : t < METHOD_T ? prog(t, FIN_T[0], FIN_T[1]) * finNoise(t)
           : prog(t, METHOD_SHOW[0], METHOD_SHOW[1]) * (1 - methodP(t));
  const sx = ST_X + M_SHIFT * easeInOut(prog(t, METHOD_T + 0.1, METHOD_T + 0.9));   // in the method scene the plots slide right, so plots and animations sit centred together
  drawPlot(sx, ST_Y[0], ST_W, ST_H, 0, nf, a, t);
  drawPlot(sx, ST_Y[1], ST_W, ST_H, 1, nf, a, t);
  if (sw >= 1 || !pearl.complete || !pearl.naturalWidth) return;
  const clear = resolved(imgCurve, floorV(n));                           // share of the frequencies above the noise floor
  const side = G_MAX * lerp(0.16, 1, Math.pow(clear, 1.2)), x = GX - side / 2, y = GY - side / 2;
  ctx.globalAlpha = a * (1 - sw);
  ctx.strokeStyle = ink(0.28); ctx.lineWidth = 2; ctx.setLineDash([6, 10]);   // the full resolution it grows towards
  ctx.strokeRect(GX - G_MAX / 2, GY - G_MAX / 2, G_MAX, G_MAX); ctx.setLineDash([]);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, side, side); ctx.clip();
  if (n > 0) {   // few pixels early on, more as it grows
    const g = Math.max(12, 12 * Math.round(side * 0.4 / 12));
    low.width = low.height = g;
    const lc = low.getContext('2d'); lc.imageSmoothingQuality = 'high'; lc.drawImage(pearl, 0, 0, g, g);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(low, x, y, side, side); ctx.imageSmoothingEnabled = true;
  } else ctx.drawImage(pearl, x, y, side, side);
  ctx.fillStyle = `rgba(119,119,119,${0.8 * Math.pow(n, 1.5)})`; ctx.fillRect(x, y, side, side);
  const count = Math.floor(grain.length * n * Math.min(1, 0.25 + Math.pow(side / G_MAX, 2)));   // keeps the density even as it grows
  for (let i = 0; i < count; i++) {
    const p = grain[i], px = ((p.x + p.vx * t) % 1 + 1) % 1, py = ((p.y + p.vy * t) % 1 + 1) % 1;
    ctx.fillStyle = `rgba(${p.g},${p.g},${p.g},0.85)`; ctx.fillRect(x + px * side, y + py * side, p.s, p.s);
  }
  ctx.restore();
  ctx.strokeStyle = COARSE; ctx.lineWidth = 3.5; ctx.setLineDash([14, 9]); ctx.strokeRect(x, y, side, side); ctx.setLineDash([]);
  ctx.font = `600 36px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(1);
  ctx.fillText('Progressive resolution', GX, GY - G_MAX / 2 - 20);
  ctx.globalAlpha = 1;
}

// ---------- attention localization: the same two plots, token attention maps over the denoising pictures ----------
// The colours of Fig. 2's heat map, from weak to strong attention, and where 1e-4, 1e-3 and 1e-2 fall on its logarithmic
// scale, which runs from 4e-5 to 7.2e-2 for every sample (LO and HI in tools/build_attention.py).
const HEAT_STOPS = [[0, '#ffffff'], [0.08, '#ffedbe'], [0.17, '#ffdc82'], [0.33, '#ffb814'], [0.47, '#ff8b08'], [0.6, '#ff5200'],
                    [0.68, '#ff2b00'], [0.76, '#f00500'], [0.84, '#d40000'], [0.93, '#940000'], [1, '#171110']];
const HEAT_TICKS = [[0.122, '−4'], [0.429, '−3'], [0.737, '−2']];
const attNoise = t => 1 - easeInOut(prog(t, ATT_T[0], ATT_T[1]));
const stepAt = (p, steps) => (steps - 1) * Math.pow(p, 1.7);   // early steps, where the maps shrink fastest, get more time

// One picture (the part src = [sx, sy, sw, sh] of it) under noise n, with the heat-map tile of the current step on top.
function drawCell(smp, src, tile, step, x, y, w, h, n, t, a, dot) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.globalAlpha = a;
  ctx.drawImage(smp.pic, src[0], src[1], src[2], src[3], x, y, w, h);
  ctx.fillStyle = `rgba(119,119,119,${0.8 * Math.pow(n, 1.5)})`; ctx.fillRect(x, y, w, h);
  const count = Math.floor(grain.length * n * w * h / (G_MAX * G_MAX));   // the same density in every cell
  for (let i = 0; i < count; i++) {
    const p = grain[i], px = ((p.x + p.vx * t) % 1 + 1) % 1, py = ((p.y + p.vy * t) % 1 + 1) % 1;
    ctx.fillStyle = `rgba(${p.g},${p.g},${p.g},0.85)`; ctx.fillRect(x + px * w, y + py * h, p.s, p.s);
  }
  const s0 = Math.floor(step);
  ctx.imageSmoothingEnabled = false;
  for (const [k, wgt] of [[s0, 1], [s0 + 1, step - s0]]) {
    if (wgt <= 0) continue;
    const r = tile(k); ctx.globalAlpha = a * wgt;
    ctx.drawImage(smp.heat, r[0], r[1], r[2], r[3], x, y, w, h);
  }
  ctx.imageSmoothingEnabled = true; ctx.globalAlpha = a;
  if (dot > 0) {   // the marked token, drawn as in Fig. 2
    const qx = x + smp.q[0] * w, qy = y + smp.q[1] * h;
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(qx, qy, dot, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#ff2020'; ctx.beginPath(); ctx.arc(qx, qy, dot * 0.6, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.restore();
}
const imageTile = k => [(k % 10) * 256, Math.floor(k / 10) * 256, 256, 256];

// Colour bar of the heat map, weak attention at the bottom.
function drawBar(x, y, len, thick, a) {
  ctx.globalAlpha = a;
  const grad = ctx.createLinearGradient(0, y + len, 0, y);
  for (const [v, c] of HEAT_STOPS) grad.addColorStop(v, c);
  ctx.fillStyle = grad; ctx.fillRect(x, y, thick, len);
  ctx.strokeStyle = ink(0.6); ctx.lineWidth = 1.5; ctx.strokeRect(x, y, thick, len);
  ctx.fillStyle = ink(0.9); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (const [v, e] of HEAT_TICKS) {
    const ty = y + len * (1 - v);
    ctx.beginPath(); ctx.moveTo(x + thick, ty); ctx.lineTo(x + thick + 6, ty); ctx.stroke();
    ctx.font = `24px ${FONT}`; ctx.fillText('10', x + thick + 10, ty + 3);
    ctx.font = `16px ${FONT}`; ctx.fillText(e, x + thick + 34, ty - 8);
  }
  ctx.font = `26px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('attention', x + 30, y - 16);
  ctx.globalAlpha = 1;
}
function credit(text, cx, y, a) {
  ctx.globalAlpha = a; ctx.font = `22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(0.7);
  ctx.fillText(text, cx, y); ctx.globalAlpha = 1;
}

// The right side holds three images and, close beside them, three videos, each video as three frames cascading down and
// to the right (earlier frames on top; the corner they hide holds no marked token). The colour bar stays where the still life had it.
const AG_Y = 160, AG_S = 236, AG_PITCH = 262;                        // three rows
const AI_X = 974;                                                    // image column
const AV_X = AI_X + AG_S + 30, AV_W = 210, AV_H = AV_W * 9 / 16, AV_DX = 130, AV_DY = (AG_S - AV_H) / 2, AV_N = 3;   // video half
// ---------- "Together ...": the two phenomena side by side, each as an image above a video ----------
const F_X1 = 960, F_X2 = 1400, F_W = 400, F_IS = 225, F_Y = 64, F_VY = 306, F_VH = 225;   // two columns; image squares (F_IS), then videos
const FV_W = 190, FV_H = FV_W * 9 / 16, FV_DX = (F_W - FV_W) / 2, FV_DY = (F_VH - FV_H) / 2;   // the train as three cascading frames
const finNoise = t => 1 - easeInOut(prog(t, FIN_DEN[0], FIN_DEN[1]));
const TRAIN = ATT_VIDEOS.find(s => s.name === 'train');
const saFrames = pic('sa_frames.jpg');   // seven stills of the fox clip, evenly spaced in time, 320 x 184 each
// A centred title whose first word is gold and the rest white.
const WORD = { Coarse: LIGHT ? '#2563eb' : '#6aa8ff', Sparse: LIGHT ? '#e0532f' : '#ff8a5c' };   // the page's colours
function twoTone(first, rest, cx, y, a) {
  if (a <= 0) return;
  ctx.font = `600 34px ${FONT}`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.globalAlpha = a;
  const w1 = ctx.measureText(first).width, x = cx - (w1 + ctx.measureText(rest).width) / 2;
  ctx.fillStyle = WORD[first]; ctx.fillText(first, x, y);
  ctx.fillStyle = ink(1); ctx.fillText(rest, x + w1, y);
  ctx.globalAlpha = 1;
}
// A picture or clip that grows from the centre of its w x h box, in size and in pixels, as the noise n sinks; the
// faint dashed box is the full resolution, the blue dashed frame the tokens in use (as in the method scene).
function growTile(src, cx, cy, w, h, a, n, t) {
  if (a <= 0 || !CLIPS.ready(src)) return;
  const q = 1 - n, gw = w * grown(q), gh = h * grown(q);
  const iw = src.videoWidth || src.naturalWidth, ih = src.videoHeight || src.naturalHeight, s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  ctx.globalAlpha = a;
  ctx.strokeStyle = ink(0.28); ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.strokeRect(cx - w / 2, cy - h / 2, w, h); ctx.setLineDash([]);
  ctx.save(); ctx.translate(cx - gw / 2, cy - gh / 2);
  stageTile(src, (iw - sw) / 2, (ih - sh) / 2, sw, sh, gw, gh, coarseRes(q, gw), n, t, [0, 0, gw, gh]);   // the window is the whole tile: nothing dimmed
  ctx.strokeStyle = COARSE; ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.strokeRect(0, 0, gw, gh); ctx.setLineDash([]);
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawFinal(t, a) {
  const p = prog(t, FIN_DEN[0], FIN_DEN[1]), n = finNoise(t);
  growTile(pearl, F_X1 + F_W / 2, F_Y + F_IS / 2, F_IS, F_IS, a, n, t);     // resolution rises as the noise sinks
  growTile(saClip, F_X1 + F_W / 2, F_VY + F_VH / 2, F_W, F_VH, a, n, t);
  const res = prog(t, RES_NAME, RES_NAME + 0.4);
  ctx.globalAlpha = a * (1 - res); ctx.font = `600 36px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = acc(1);
  ctx.fillText('Spectral autoregression', F_X1 + F_W / 2, F_Y - 25); ctx.globalAlpha = 1;
  twoTone('Coarse', ' (reduced) resolution', F_X1 + F_W / 2, F_Y - 25, a * res);
  twoTone('Sparse', ' (localized) attention', F_X2 + F_W / 2, F_Y - 25, a * prog(t, SPARSE_NAME, SPARSE_NAME + 0.4));
  drawCell(APPLE, [0, 0, 1024, 1024], imageTile, stepAt(p, 50), F_X2 + (F_W - F_IS) / 2, F_Y, F_IS, F_IS, n, t, a, 4);   // attention localization
  for (let f = 2; f >= 0; f--) {
    const x = F_X2 + f * FV_DX, y = F_VY + f * FV_DY;
    drawCell(TRAIN, [f * 320, 0, 320, 180], k => [f * 80, k * 45, 80, 45], stepAt(p, 40), x, y, FV_W, FV_H, n, t + f, a, f === 1 ? 3.5 : 0);
    ctx.globalAlpha = a; ctx.strokeStyle = BG; ctx.lineWidth = 3; ctx.strokeRect(x, y, FV_W, FV_H); ctx.globalAlpha = 1;
  }
  drawBar(F_X2 + F_W + 20, F_Y + (F_VY + F_VH - F_Y - 420) / 2, 420, 22, a);
}

function drawAttend(t) {
  const gone = prog(t, METHOD_T, METHOD_T + 0.5), a = prog(t, ATT_SWAP[0], ATT_SWAP[1]) * (1 - gone);   // gone: the method scene has taken over
  if (a <= 0) return;
  const fin = prog(t, FIN_T[0], FIN_T[1]), grid = prog(t, ATT_GRID[0], ATT_GRID[1]) * (1 - fin), one = a * (1 - prog(t, ATT_GRID[0], ATT_GRID[1]));
  if (one > 0) {   // a single image: the still life
    const x = GX - G_MAX / 2, y = GY - G_MAX / 2;
    drawCell(APPLE, [0, 0, 1024, 1024], imageTile, stepAt(prog(t, ATT_T[0], ATT_T[1]), 50), x, y, G_MAX, G_MAX, attNoise(t), t, one, 6);
    credit('Generated by FLUX 3', GX, y + G_MAX + 30, one);
  }
  if (grid > 0) {  // three images and three videos
    const p = prog(t, ATT_ALL[0], ATT_ALL[1]), n = 1 - easeInOut(p), vx1 = AV_X + AV_W + (AV_N - 1) * AV_DX;
    ATT_IMAGES.forEach((smp, i) => drawCell(smp, [0, 0, 512, 512], imageTile, stepAt(p, 50), AI_X, AG_Y + i * AG_PITCH, AG_S, AG_S, n, t, grid, 4));
    ATT_VIDEOS.forEach((smp, i) => {
      for (let f = AV_N - 1; f >= 0; f--) {
        const x = AV_X + f * AV_DX, y = AG_Y + i * AG_PITCH + f * AV_DY;
        drawCell(smp, [f * 320, 0, 320, 180], k => [f * 80, k * 45, 80, 45], stepAt(p, 40), x, y, AV_W, AV_H, n, t + f, grid, f === 1 ? 3.5 : 0);
        ctx.globalAlpha = grid; ctx.strokeStyle = BG; ctx.lineWidth = 3; ctx.strokeRect(x, y, AV_W, AV_H); ctx.globalAlpha = 1;   // a gap between overlapping frames
      }
    });
    {   // a small time arrow along the first cascade, as in Fig. 2
      const len = Math.hypot(AV_DX, AV_DY), ux = AV_DX / len, uy = AV_DY / len, nx = -uy, ny = ux;   // along the cascade, and away from it
      const cx = AV_X + nx * 12, cy = AG_Y + AV_H + ny * 12, at = d => [cx + ux * d, cy + uy * d];
      const [x0, y0] = at(len * 0.1), [x1, y1] = at(len * 1.9), [mx, my] = at(len);
      ctx.globalAlpha = grid; ctx.strokeStyle = ink(0.85); ctx.fillStyle = ink(0.85); ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.moveTo(x1 - ux * 11 + nx * 6, y1 - uy * 11 + ny * 6); ctx.lineTo(x1, y1); ctx.lineTo(x1 - ux * 11 - nx * 6, y1 - uy * 11 - ny * 6); ctx.stroke();
      ctx.save(); ctx.translate(mx + nx * 18, my + ny * 18); ctx.rotate(Math.atan2(uy, ux));
      ctx.font = `24px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('time', 0, 0); ctx.restore();
      ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.globalAlpha = 1;
    }
    const by = AG_Y + 2 * AG_PITCH + AG_S + 30;
    credit('Generated by FLUX 3', AI_X + AG_S / 2, by, grid);
    credit('Generated by WAN 2.2', (AV_X + vx1) / 2, by, grid);
  }
  drawBar(GX + G_MAX / 2 + 22, GY - 210, 420, 22, a * (1 - fin));          // the same colour bar for the still life and the six samples
  if (fin > 0) drawFinal(t, fin * (1 - gone));
  const gold = prog(t, ATT_NAME, ATT_NAME + 0.4);                          // the title turns gold when it is named
  ctx.font = `600 36px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const name = 'Attention localization', more = ' (space & time)', ty = lerp(GY - G_MAX / 2 - 20, F_Y - 25, easeInOut(fin));
  const tx = lerp(GX - easeInOut(grid) * ctx.measureText(more).width / 2, F_X2 + F_W / 2, easeInOut(fin));   // the pair stays centred as the white part joins; at the end the name moves over its column
  const kept = a * (1 - prog(t, SPARSE_NAME, SPARSE_NAME + 0.4));          // gives way to 'Sparse (localized) attention' at the end
  ctx.globalAlpha = kept * (1 - gold); ctx.fillStyle = ink(1); ctx.fillText(name, tx, ty);
  ctx.globalAlpha = kept * gold; ctx.fillStyle = acc(1); ctx.fillText(name, tx, ty);
  ctx.globalAlpha = grid; ctx.fillStyle = ink(1); ctx.textAlign = 'left'; ctx.fillText(more, tx + ctx.measureText(name).width / 2, ty);
  ctx.globalAlpha = 1;
}

// ---------- method: "Coarse-to-Sparse Diffusion (C2S)" over the two spectra, with Figs. 3 and 4 animated beside them ----------
// Beside the image spectrum one image grows from the centre, in size and in pixels, while it denoises (Fig. 3); beside
// the video spectrum one video does the same in space and in time: its frames, stacked upwards in time, grow, and
// more of them appear (Fig. 4). Blue dashed lines mark the tokens in use. The attention window of the marked token
// (red) covers everything early on and then closes in on it, in space and in time; what lies outside it is dimmed.
const methodP = t => prog(t, METHOD_DEN[0], METHOD_DEN[1]);
const RED = '#ff3030', M_SHIFT = 200, M_CX = ST_X + ST_W + M_SHIFT + 70 + 180;   // the animations start 70 px right of the plots; M_CX is their centre line
const MI_CY = ST_Y[0] + ST_H / 2, MI_MAX = 360, MI_Q = [0.61, 0.535];            // image: centre, final side, marked token
const MV_Y = [560, 930], MV_WMAX = 300, MV_F = [3, 5, 7, 9];                      // video: top and bottom of the stack, final frame width, frames per stage
const MV_PH = 0.13, MV_SK = 0.2;   // with the slant the stack is 360 px wide, the same as the image
const grown = p => lerp(0.22, 1, Math.pow(p, 1.1));                            // size reached, as a share of the final one
const coarseRes = (p, w) => p > 0.96 ? 0 : Math.max(8, 4 * Math.round(w * 0.36 / 4));   // pixels across: few early on, all at the end
const winClosed = p => 1 - Math.pow(1 - prog(p, METHOD_WIN, 1), 1.8);        // how far the windows have closed: quick at first, then slower
const winImage = p => lerp(0.62, 0.035, winClosed(p));  // half-size of the attention window, as a share of the picture; as tight at the end as in Fig. 3
const winSpace = p => lerp(0.6, 0.2, winClosed(p));
// Frames inside the attention window at progress p, for stage k of MV_F: an odd number centred on the marked frame.
// Their share of all frames only ever falls: it follows winFrames, and is also held at or below the share each
// earlier stage ended on, so that going to a denser stack never widens the window.
const winFrames = p => lerp(1, 0.45, prog(p, 0.62, 0.95));   // closes later and more slowly than the spatial window (which starts at METHOD_WIN)
const oddWithin = x => { const c = Math.floor(x + 1e-6); return Math.max(1, c % 2 ? c : c - 1); };
function framesInWindow(p, k, g) {   // g.frames: frames per stage; g.stages: the progress at which each stage starts
  let share = 1;
  for (let j = 0; j < k; j++) share = Math.min(share, oddWithin(Math.min(share, winFrames(g.stages[j + 1])) * g.frames[j]) / g.frames[j]);
  return oddWithin(Math.min(share, winFrames(p)) * g.frames[k]);
}
let titleAnim = null, titleCv = null;   // the title animation, replayed small at the top with Coarse and Sparse in gold

// A picture at the origin, w x h, shown with `res` pixels across (0: full detail), under noise n, dimmed outside the window win = [x, y, w, h].
function stageTile(src, sx, sy, sw, sh, w, h, res, n, tt, win) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  if (res) {
    low.width = res; low.height = Math.max(2, Math.round(res * sh / sw));
    const lc = low.getContext('2d'); lc.imageSmoothingQuality = 'high'; lc.drawImage(src, sx, sy, sw, sh, 0, 0, low.width, low.height);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, w, h); ctx.imageSmoothingEnabled = true;
  } else ctx.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
  ctx.fillStyle = `rgba(119,119,119,${0.8 * Math.pow(n, 1.5)})`; ctx.fillRect(0, 0, w, h);
  const count = Math.floor(grain.length * n * w * h / (G_MAX * G_MAX));
  for (let i = 0; i < count; i++) {
    const g = grain[i], px = ((g.x + g.vx * tt) % 1 + 1) % 1, py = ((g.y + g.vy * tt) % 1 + 1) % 1;
    ctx.fillStyle = `rgba(${g.g},${g.g},${g.g},0.85)`; ctx.fillRect(px * w, py * h, g.s * 0.7, g.s * 0.7);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.rect(0, 0, w, h);
  if (win) ctx.rect(win[0], win[1], win[2], win[3]);
  ctx.fill('evenodd');
  ctx.restore();
}
const clipWin = (cx, cy, hw, hh, w, h) => { const x0 = Math.max(0, cx - hw), y0 = Math.max(0, cy - hh); return [x0, y0, Math.min(w, cx + hw) - x0, Math.min(h, cy + hh) - y0]; };
function dot(x, y, r) { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); }

// Where the growing image and video sit: image centre and final side; video centre line, top and bottom of the stack,
// final frame width, frames per stage and the progress at which each stage starts; left end and height of the legend.
const GEO1 = { icx: M_CX, icy: MI_CY, imax: MI_MAX, vcx: M_CX, vy: MV_Y, vw: MV_WMAX, frames: MV_F, stages: [0, 0.25, 0.5, 0.75], legend: [M_CX - 150, MV_Y[1] + 38] };
const M2_STAGES = [0, 0.12, 0.3];   // the temporal resolution grows early in the pass
const GEO2 = { icx: 565, icy: 262, imax: 300, vcx: 955, vy: [112, 412], vw: 250, frames: [3, 5, 7], stages: M2_STAGES, legend: [1195, 262] };      // method scene: along the top
const GEO_BIG = { icx: 480, icy: 570, imax: 500, vcx: 1040, vy: [320, 820], vw: 430, frames: [3, 5, 7], stages: M2_STAGES, legend: [1380, 570] };   // method scene: filling the screen
const mixGeo = (a, b, u) => ({ ...a, icx: lerp(a.icx, b.icx, u), icy: lerp(a.icy, b.icy, u), imax: lerp(a.imax, b.imax, u), vcx: lerp(a.vcx, b.vcx, u),
  vy: [lerp(a.vy[0], b.vy[0], u), lerp(a.vy[1], b.vy[1], u)], vw: lerp(a.vw, b.vw, u), legend: [lerp(a.legend[0], b.legend[0], u), lerp(a.legend[1], b.legend[1], u)] });

// The video at progress p as stage k's stack of frames, each Wf wide.
function drawStack(t, p, k, Wf, alpha, g) {
  const F = g.frames[k], ph = Wf * MV_PH, sk = Wf * MV_SK, x = g.vcx - (Wf + sk) / 2, q = (F - 1) / 2, n = 1 - p, phMax = g.vw * MV_PH;
  const fy = i => g.vy[0] + (g.vy[1] - g.vy[0] - phMax) * (1 - i / (F - 1)) + (phMax - ph) / 2;
  const s = winSpace(p), wn = clipWin(Wf / 2, ph / 2, s * Wf, s * ph, Wf, ph), reach = (framesInWindow(p, k, g) - 1) / 2;
  const inWin = i => Math.abs(i - q) <= reach, lo = q - reach, hi = q + reach;
  ctx.globalAlpha = alpha;
  for (let i = F - 1; i >= 0; i--) {
    ctx.save(); ctx.translate(x, fy(i)); ctx.transform(1, 0, -sk / ph, 1, sk, 0);
    stageTile(saFrames, Math.round(i / (F - 1) * 6) * 320, 0, 320, 184, Wf, ph, coarseRes(p, Wf), n, t + i, inWin(i) ? wn : null);
    ctx.lineWidth = 2; ctx.strokeStyle = COARSE; ctx.setLineDash([7, 5]); ctx.strokeRect(0, 0, Wf, ph); ctx.setLineDash([]);
    if (inWin(i)) { ctx.strokeStyle = RED; ctx.strokeRect(wn[0] + 1.5, wn[1] + 1.5, wn[2] - 3, wn[3] - 3); }
    ctx.restore();
  }
  const at = (u, v, i) => [x + sk * (1 - v / ph) + u, fy(i) + v];   // a point of frame i on the screen
  ctx.lineWidth = 1.5; ctx.strokeStyle = COARSE; ctx.setLineDash([7, 5]); ctx.beginPath();   // the block of tokens
  for (const [u, v] of [[0, 0], [Wf, 0], [0, ph], [Wf, ph]]) { ctx.moveTo(...at(u, v, 0)); ctx.lineTo(...at(u, v, F - 1)); }
  ctx.stroke(); ctx.setLineDash([]);
  dot(...at(Wf / 2, ph / 2, q), Math.max(3, Wf * 0.016));                                     // the marked token, drawn upright so it stays round
  ctx.strokeStyle = RED; ctx.beginPath();                                                    // the attention window through time
  for (const [u, v] of [[wn[0], wn[1]], [wn[0] + wn[2], wn[1]], [wn[0], wn[1] + wn[3]], [wn[0] + wn[2], wn[1] + wn[3]]]) { ctx.moveTo(...at(u, v, lo)); ctx.lineTo(...at(u, v, hi)); }
  ctx.stroke();
}

// The growing image and video at progress p of a denoising pass, with the time axis and the legend.
function drawDiagram(t, p, a, g) {
  const n = 1 - p;
  // image (Fig. 3)
  const S = g.imax * grown(p), half = winImage(p) * S, win = clipWin(MI_Q[0] * S, MI_Q[1] * S, half, half, S, S);
  ctx.globalAlpha = a;
  ctx.strokeStyle = ink(0.28); ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.strokeRect(g.icx - g.imax / 2, g.icy - g.imax / 2, g.imax, g.imax); ctx.setLineDash([]);
  ctx.save(); ctx.translate(g.icx - S / 2, g.icy - S / 2);
  stageTile(pearl, 0, 0, pearl.naturalWidth, pearl.naturalHeight, S, S, coarseRes(p, S), n, t, win);
  ctx.lineWidth = 3; ctx.strokeStyle = COARSE; ctx.setLineDash([12, 8]); ctx.strokeRect(0, 0, S, S); ctx.setLineDash([]);
  ctx.strokeStyle = RED; ctx.lineWidth = 2.5; ctx.strokeRect(win[0] + 2.5, win[1] + 2.5, win[2] - 5, win[3] - 5);
  dot(MI_Q[0] * S, MI_Q[1] * S, Math.max(2.5, S * 0.011));   // small enough to sit inside the final window
  ctx.restore();
  // video (Fig. 4): a new, denser stack fades in each time the number of frames goes up
  const k = g.stages.filter(start => p >= start).length - 1, b = k ? prog(p, g.stages[k], g.stages[k] + 0.03) : 1, Wf = g.vw * grown(p);
  if (b < 1) drawStack(t, p, k - 1, Wf, a * (1 - b), g);
  drawStack(t, p, k, Wf, a * b, g);
  ctx.globalAlpha = a;
  ctx.strokeStyle = ink(0.85); ctx.fillStyle = ink(0.85); ctx.lineWidth = 2; ctx.lineCap = 'round';   // time axis
  const ax = g.vcx + g.vw * (1 + MV_SK) / 2 + 34, ay0 = g.vy[1] - 6, ay1 = g.vy[0] + 44;
  ctx.beginPath(); ctx.moveTo(ax, ay0); ctx.lineTo(ax, ay1); ctx.moveTo(ax - 6, ay1 + 11); ctx.lineTo(ax, ay1); ctx.lineTo(ax + 6, ay1 + 11); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.font = `24px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('time', ax, ay1 - 14);
  const [lx, ly] = g.legend;
  ctx.strokeStyle = RED; ctx.lineWidth = 2.5; ctx.strokeRect(lx, ly - 15, 30, 30); dot(lx + 15, ly, 4.5);
  ctx.font = `28px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink(1); ctx.fillText('attention window for', lx + 44, ly + 1);
  dot(lx + 44 + ctx.measureText('attention window for').width + 16, ly, 7);
  ctx.globalAlpha = 1;
}

function drawTitle(at, tail = 0) {   // the title animation at its own time `at`, small at the top; tail: how far "-> wall-clock speedups" has joined it
  if (!titleAnim) {
    titleCv = document.createElement('canvas'); titleCv.width = W; titleCv.height = H;
    titleAnim = TITLE_ANIM(LIGHT, { ctx: titleCv.getContext('2d'), words: ['Coarse', '-to-', 'Sparse', ' Diffusion (C2S)'], gold: true, subtitle: false });
  }
  titleAnim(at);
  const ts = 780 / titleAnim.width;   // the title line, 780 px wide, baseline at y = 78
  ctx.font = `700 ${titleAnim.size * ts}px ${FONT}`;
  const more = '  \u2192  wall-clock speedups', dx = easeInOut(tail) * ctx.measureText(more).width / 2;   // the line stays centred as the tail joins
  ctx.drawImage(titleCv, W / 2 - W * ts / 2 - dx, 78 - titleAnim.base * ts, W * ts, H * ts);
  if (tail > 0) { ctx.globalAlpha = tail; ctx.fillStyle = acc(1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(more, W / 2 + 390 - dx, 78); ctx.globalAlpha = 1; }
}

// First version of the method scene (kept for reference, hidden from normal playback).
function drawMethod(t) {
  if (t < METHOD_TITLE || t >= M2_T) return;
  drawTitle(t - METHOD_TITLE);
  const a = prog(t, METHOD_SHOW[0], METHOD_SHOW[1]);
  if (a <= 0 || !pearl.naturalWidth || !saFrames.naturalWidth) return;   // (pictures still loading: their load event redraws)
  drawDiagram(t, methodP(t), a, GEO1);
}

// ---------- method scene ----------
// First the title and, filling the screen, the growing image and video with their attention windows. They then move to
// the top, and underneath one row appears per schedule: a power spectrum, a heat map of Fig. 3 revealed left to right
// with the schedule traced over it, and the schedule's name, joined by its equations (Sec. 4) once the map is complete.
// Times are seconds into the scene's narration:
//    0.0 -  8.4  "Our Coarse-to-Sparse Diffusion framework turns this insight into two closed-form spatiotemporal
//                schedules with only two hyperparameters."  title animation; image and video, large, one denoising pass
//    9.5 - 14.8  "The coarse schedule sets resolution matching the highest frequency that has emerged from noise,"
//                image and video move to the top; image spectrum, spectrogram and "Coarse schedule" appear; the map is
//                revealed with the schedule; then the coarse equations
//   15.1 - 20.8  "while the sparse schedule sets the attention window size to one period of the highest resolved
//                frequency."  the same for the video spectrum, the uncertainty map and the sparse schedule
//   21.8 - 30.0  "Coarse resolution reduces early computation, and sparse attention provides increasing benefits later
//                in denoising when the resolution is high."  one more pass, with a line at the current step on both maps
//   30.8 - 40.8  "C2S is compatible with optimized attention kernels such as FlashAttention, turning resolution
//                reduction and attention sparsity directly into wall-clock speedups."  the title gains "-> wall-clock speedups"
const M2_PASS = [[3.4, 9.0], [22.0, 29.6]];             // denoising passes of the image and video
const M2_SHOW = 2.8;                                    // they first appear, still noisy
const M2_RISE = [9.1, 9.9];                             // they move from the middle of the screen to the top
const M2_ROW = [9.6, 15.3];                             // each schedule's row appears
const M2_REVEAL = [[10.0, 14.8], [15.8, 20.6]];         // its heat map is revealed; its equations follow
const M2_SPEED = 38.4;                                  // "directly into wall-clock speedups"
const C_K = 0.6, C_X = 195, C_Y = [478, 775], C_H = ST_H * C_K;        // compact spectra: scale, frame left, frame tops, frame height
const HM_X = 645, HM_W = 400, EQ_X = 1160, EQ_K = 0.46;   // EQ_K: one scale for every equation picture, so all are set in the same size
//                             // heat maps: frame left and width; equations: left edge
const heat = { spectrogram: pic('spectrogram.png', '5_method'), uncertainty: pic('uncertainty.png', '5_method') };
const eqPic = Object.fromEntries(['coarse', 'cutoff', 'resolved', 'window'].map(n => [n, pic(`eq_${n}_${LIGHT ? 'light' : 'dark'}.png`, '5_method')]));

function passAt(u) {   // the pass under way at scene time u: its index, progress, and the diagram's opacity (it fades between passes)
  let i = 0; while (i + 1 < M2_PASS.length && u >= M2_PASS[i + 1][0]) i++;
  const [s, e] = M2_PASS[i], next = M2_PASS[i + 1];
  const a = (i ? prog(u, s, s + 0.3) : prog(u, M2_SHOW, M2_SHOW + 0.5)) * (next ? 1 - prog(u, next[0] - 0.3, next[0]) : 1);
  return { i, p: prog(u, s, e), a };
}

// One heat map of Fig. 3 in the frame at (x, y): shown up to `reveal` of its width, with its schedule traced that far,
// and a line at the current step `cursor` (or none).
function drawHeat(x, y, name, title, curve, colour, dashed, legend, legendAtTop, barLabel, barTicks, a, reveal, cursor) {
  if (a <= 0 || !heat[name].naturalWidth) return;
  const w = HM_W, h = C_H, img = heat[name];
  ctx.globalAlpha = a;
  ctx.drawImage(img, 0, 0, img.naturalWidth * reveal, img.naturalHeight, x, y, w * reveal, h);
  ctx.strokeStyle = ink(1); ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = ink(1); ctx.textBaseline = 'alphabetic';
  ctx.font = `600 24px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(title, x + w / 2, y - 13);
  ctx.font = `500 17px ${FONT}`;
  for (const [v, label] of [[1, '1'], [0.5, '16'], [0, '256']]) { ctx.textAlign = 'right'; ctx.fillText(label, x - 8, y + v * h + 6); }
  for (const [v, label] of [[0, '0'], [0.5, '25'], [1, '50']]) { ctx.textAlign = 'center'; ctx.fillText(label, x + v * w, y + h + 22); }
  ctx.font = `500 20px ${FONT}`; ctx.fillText('denoising steps', x + w / 2, y + h + 50);
  ctx.save(); ctx.translate(x - 46, y + h / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('frequency ω', 0, 0); ctx.restore();
  // colour bar
  const bx = x + w + 12, grad = ctx.createLinearGradient(0, y + h, 0, y);
  SCHEDULES.bars[name].forEach((c, i, all) => grad.addColorStop(i / (all.length - 1), c));
  ctx.fillStyle = grad; ctx.fillRect(bx, y, 12, h); ctx.strokeStyle = ink(0.6); ctx.lineWidth = 1; ctx.strokeRect(bx, y, 12, h);
  ctx.fillStyle = ink(1); ctx.font = `500 17px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(barTicks[1], bx + 18, y + 12); ctx.fillText(barTicks[0], bx + 18, y + h);
  ctx.save(); ctx.translate(bx + 52, y + h / 2); ctx.rotate(-Math.PI / 2); rich(barLabel[0], -barLabel[1] / 2, 0, 20, ink(1)); ctx.restore();   // barLabel: [parts, width]
  // the schedule, traced as far as the map is revealed
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w * reveal, h); ctx.clip();
  ctx.strokeStyle = colour; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.setLineDash(dashed ? [10, 7] : []);
  ctx.beginPath(); curve.forEach(([u, v], i) => i ? ctx.lineTo(x + u * w, y + v * h) : ctx.moveTo(x + u * w, y + v * h)); ctx.stroke();
  ctx.setLineDash([]); ctx.restore();
  if (cursor !== null) { ctx.strokeStyle = ink(0.85); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + cursor * w, y); ctx.lineTo(x + cursor * w, y + h); ctx.stroke(); }
  // legend
  ctx.font = `500 18px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const lw = ctx.measureText(legend).width + 56, lx = legendAtTop ? x + 8 : x + w - lw - 8, ly = legendAtTop ? y + 8 : y + h - 34;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(lx, ly, lw, 26);
  ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.setLineDash(dashed ? [8, 5] : []); ctx.beginPath(); ctx.moveTo(lx + 8, ly + 13); ctx.lineTo(lx + 40, ly + 13); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#fff'; ctx.fillText(legend, lx + 48, ly + 14);
  ctx.globalAlpha = 1;
}

// A schedule's name, vertically centred on its heat map (cy), in its colour with its section. Once f > 0 its
// equations join it ([name, x offset, scale] per line, then the hyperparameter), and the block as a whole stays centred.
function drawEquations(cy, heading, colour, section, lines, symbol, meaning, a, f) {
  if (a <= 0) return;
  const GAP = 16, heights = lines.map(row => Math.max(...row.map(([name, , k]) => eqPic[name].naturalHeight * k)));
  const block = 26 + heights.reduce((sum, h) => sum + GAP + h, 0) + GAP + 24, e = easeInOut(f);
  let y = lerp(cy - 13, cy - block / 2, e);   // top of the heading line
  ctx.globalAlpha = a; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.font = `600 28px ${FONT}`; ctx.fillStyle = colour; ctx.fillText(heading, EQ_X, y + 22);
  const hw = ctx.measureText(heading).width;
  ctx.font = `500 22px ${FONT}`; ctx.fillStyle = ink(0.7); ctx.fillText(`(${section})`, EQ_X + hw + 14, y + 22);
  ctx.globalAlpha = a * f; y += 26;
  lines.forEach((row, i) => {
    y += GAP;
    for (const [name, dx, k] of row) { const m = eqPic[name]; if (m.naturalWidth) ctx.drawImage(m, EQ_X + dx, y + (heights[i] - m.naturalHeight * k) / 2, m.naturalWidth * k, m.naturalHeight * k); }
    y += heights[i];
  });
  y += GAP;
  ctx.font = `italic 600 26px ${FONT}`; ctx.fillStyle = acc(1); ctx.fillText(symbol, EQ_X, y + 20);
  ctx.font = `500 22px ${FONT}`; ctx.fillStyle = ink(0.85); ctx.fillText(`: ${meaning}`, EQ_X + 16, y + 20);
  ctx.globalAlpha = 1;
}

function drawMethod2(t) {
  if (t < M2_T) return;
  const u = t - M2_T, old = 1 - prog(u, 0, 0.5);
  if (old > 0) {   // the last picture of the motivation scene fades out
    for (let i = 0; i < 2; i++) drawPlot(ST_X, ST_Y[i], ST_W, ST_H, i, 0, old, t);
    drawFinal(DUR - 0.01, old);
  }
  drawTitle(u - 0.05, prog(u, M2_SPEED, M2_SPEED + 0.6));
  const ps = passAt(u), again = u >= M2_PASS[1][0] - 0.3;   // again: the second pass, which drives both rows at once
  if (ps.a > 0 && pearl.naturalWidth && saFrames.naturalWidth) drawDiagram(t, ps.p, ps.a, mixGeo(GEO_BIG, GEO2, easeInOut(prog(u, M2_RISE[0], M2_RISE[1]))));
  const ROWS = [
    ['spectrogram', 'Spectrogram', SCHEDULES.curves.coarse, COARSE, true, 'coarse schedule', false, [[['log', 'n'], ['10', 'n', 'sub'], [' P', 'i'], ['ω', 'i', 'sub']], 66], ['−3', '3'],
     'Coarse schedule', 'Sec. 4.1', [[['coarse', 0, EQ_K]], [['cutoff', 0, EQ_K]]], 'δ', 'error tolerance'],
    ['uncertainty', 'Uncertainty', SCHEDULES.curves.sparse, RED, false, 'sparse schedule', true, [[['U', 'i'], ['ω', 'i', 'sub']], 24], ['0', '1'],
     'Sparse schedule', 'Sec. 4.2', [[['resolved', 0, EQ_K], ['window', 315, EQ_K]]], 'η', 'uncertainty threshold'],
  ];
  // The noise floor sinks through both spectra together: once as each map is revealed, and again with the second pass.
  const both = prog(u, M2_ROW[0], M2_ROW[0] + 0.4), second = u >= M2_REVEAL[1][0] - 0.3;
  const floor = again ? ps.a * (1 - ps.p) : second ? prog(u, M2_REVEAL[1][0] - 0.3, M2_REVEAL[1][0]) * (1 - prog(u, M2_REVEAL[1][0], M2_REVEAL[1][1])) : 1 - prog(u, M2_REVEAL[0][0], M2_REVEAL[0][1]);
  if (both <= 0) return;
  ROWS.forEach(([name, title, curve, colour, dashed, legend, top, barLabel, barTicks, heading, section, lines, symbol, meaning], i) => {
    const a = prog(u, M2_ROW[i], M2_ROW[i] + 0.4), reveal = prog(u, M2_REVEAL[i][0], M2_REVEAL[i][1]);
    ctx.save(); ctx.translate(C_X, C_Y[i]); ctx.scale(C_K, C_K);   // both spectra appear with the first row
    drawPlot(0, 0, ST_W, ST_H, i, floor, both, t);
    ctx.restore();
    if (a <= 0) return;
    drawHeat(HM_X, C_Y[i], name, title, curve, colour, dashed, legend, top, barLabel, barTicks, a, reveal, again && ps.p > 0 && ps.p < 1 ? ps.p : null);
    drawEquations(C_Y[i] + C_H / 2, heading, colour, section, lines, symbol, meaning, a, prog(u, M2_REVEAL[i][1], M2_REVEAL[i][1] + 0.6));
  });
  // With the first equations, a pointer to the paper in the bottom right corner.
  ctx.globalAlpha = prog(u, M2_REVEAL[0][1], M2_REVEAL[0][1] + 0.6);
  ctx.font = `500 22px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(0.6);
  ctx.fillText('Please see the paper for more details', 1860, 1052);
  ctx.globalAlpha = 1;
}

// The closing part only: both spectra side by side on the left (drawn at PK of their size), the two columns on the right.
const PK = 0.66, P_Y = 150, P_X = [80, 550], P_W = 560, P_H = 320;   // plot frames in unscaled units
function renderAt(t, playing) {
  ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  const saAt = (t - SA_PLAY_FIN) * SA_RATE_FIN;   // the fox clip waits on its first frame under the noise, then plays once
  CLIPS.syncVideo(saClip, Math.min(Math.max(saAt, 0), SA_LEN), playing && saAt > 0 && saAt < SA_LEN, SA_RATE_FIN);
  const nf = finNoise(t);
  ctx.save(); ctx.translate(0, 20);   // a margin above the titles, so the soft edge on the page never touches them
  [0, 1].forEach(m => { ctx.save(); ctx.translate(P_X[m], P_Y); ctx.scale(PK, PK); drawPlot(0, 0, P_W, P_H, m, nf, 1, t); ctx.restore(); });
  drawFinal(t, 1);
  ctx.font = `600 36px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';   // 'Attention localization', until it becomes 'Sparse (localized) attention'
  ctx.globalAlpha = 1 - prog(t, SPARSE_NAME, SPARSE_NAME + 0.4); ctx.fillStyle = acc(1); ctx.fillText('Attention localization', F_X2 + F_W / 2, F_Y - 25);
  ctx.globalAlpha = 1;
  ctx.restore();
}
function renderFull(t, playing) {
  ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  for (const p of PANELS) composePanel(p, t, playing);
  drawPanels(t);
  drawPlots(t);
  // The clip (5 s) never loops on screen: it waits on its first frame while the noise hides it, then plays once.
  const closing = t >= FIN_T[0], shown = closing || (t >= MORPH_T[0] && t < ROW_T[0] + 0.6);
  const saRate = closing ? SA_RATE_FIN : 1, saAt = (t - (closing ? SA_PLAY_FIN : DENOISE_V[0])) * saRate;
  if (shown) CLIPS.syncVideo(saClip, Math.min(Math.max(saAt, 0), SA_LEN), playing && saAt > 0 && saAt < SA_LEN, saRate);
  else if (!saClip.paused) saClip.pause();
  drawPicture(t);
  drawGrow(t);
  drawAttend(t);
  drawMethod(t);
  drawMethod2(t);
}
return renderAt;
}
const FROM = 49.0;   // the closing layout is in place (FIN_T); it runs to the end of the scene
SCENES.push({ name: 'final_wide', dur: DUR - FROM, build: light => { const draw = build(light); return (t, playing) => draw(FROM + t, playing); }, leave: CLIPS.pause });
})();
