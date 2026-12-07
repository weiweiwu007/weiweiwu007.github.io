(() => {
// C2S with feature caching, timed to the narration (assets/audio/caching.m4a, 7.2 s). 1920x1080.
// Three groups side by side, one per caching method (TeaCache, MagCache, SeaCache). Each shows C2S results on
// Ideogram 4 (12 pictures) and on WAN 2.2 at 720p (4 looping clips) with the total speedup of caching + C2S over the
// base model (supplement Section C.6, the two feature-caching tables). Nothing is denoised: everything appears at once.
// In each group the picks of the supplemental website come first; the rest are top-ranked results of
// ideogram4k_ours_caches_top50 and wan22_a14b_720p_ours3stage_caches_top10, chosen so that no prompt repeats within
// this scene or from the image, video and WAN distillation results before it.
// Exception: the website's MagCache plane picture (prompt 498) has artifacts and is replaced by prompt 176 (mag_i_02).
const DUR = 7.179;
const SHOW = [0.3, 0.8];     // everything fades in after the title
const PEAK = [3.9, 5.3];     // "28 times": the 27.7x of MagCache on Ideogram 4 swells once
const A = 'assets/9_caching/';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const ALL = [], VIDEOS = [];
const redraw = () => { if (PLAYER) PLAYER.redrawIfPaused(); };
function img(name) { const i = new Image(); i.onload = () => { i.loaded = true; redraw(); }; i.src = `${A}${name}.jpg`; ALL.push(i); return i; }
function clip(name) {
  const v = document.createElement('video');
  v.src = `${A}${name}.mp4`; v.muted = true; v.loop = true; v.preload = 'auto'; v.playsInline = true;
  for (const ev of ['seeked', 'loadeddata']) v.addEventListener(ev, () => { v.loaded = true; redraw(); });
  ALL.push(v); VIDEOS.push(v); return v;
}
// key: file prefix. image, video: total speedups. clips: prompt ids, the website's two first.
const group = (name, key, image, video, clips) => ({
  name, image, video,
  images: Array.from({ length: 12 }, (_, k) => img(`${key}_i_${String(k).padStart(2, '0')}`)),
  clips: clips.map(p => clip(`${key}_v_${p}`)),
});
const GROUPS = [
  group('+ TeaCache', 'tea', 22.3, 6.3, ['p0151', 'p0199', 'p0051', 'p0110']),
  group('+ MagCache', 'mag', 27.7, 4.7, ['p0161', 'p0171', 'p0102', 'p0111']),
  group('+ SeaCache', 'sea', 21.5, 4.9, ['p0181', 'p0189', 'p0118', 'p0180']),
];

function build(LIGHT) {
const W = 1920, H = 1080;
const BG = LIGHT ? '#fff' : '#090d12', INK = LIGHT ? '17,17,17' : '255,255,255', ACC = LIGHT ? '66,115,91' : '198,240,210';
const ink = a => `rgba(${INK},${a})`, acc = a => `rgba(${ACC},${a})`;
const FONT = FONT_FAMILY;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));

// ---------- layout ----------
const GW = 590, GX = [45, 665, 1285], GAP = 6;       // width and left edge of each group; space between pictures
const Y_NAME = 138, Y_IMG = 198, Y_VID = 702;         // baseline of the method name; top of the pictures; top of the clips
const TI = (GW - 3 * GAP) / 4;                        // pictures: 4 x 3
const TV = (GW - GAP) / 2, TVH = TV * 9 / 16;         // clips: 2 x 2

// "name  speed" centred on cx: the name in ink, the speedup in the C2S colour and bold, enlarged by `grow`.
function label(name, speed, cx, y, grow = 0) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const f1 = `500 30px ${FONT}`, f2 = `700 ${36 * (1 + 0.45 * grow)}px ${FONT}`;
  ctx.font = f1; const w1 = ctx.measureText(name + '  ').width;
  ctx.font = `700 36px ${FONT}`; const w2 = ctx.measureText(speed).width;
  const x = cx - (w1 + w2) / 2;
  ctx.font = f1; ctx.fillStyle = ink(0.85); ctx.fillText(name + '  ', x, y);
  ctx.font = f2; ctx.fillStyle = acc(1); ctx.fillText(speed, x + w1, y);
}
function drawGroup(g, x, t) {
  const cx = x + GW / 2;
  ctx.font = `600 42px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(1);
  ctx.fillText(g.name, cx, Y_NAME);
  const grow = g.image === 27.7 ? Math.sin(Math.PI * prog(t, PEAK[0], PEAK[1])) : 0;
  label('Ideogram 4', `${g.image.toFixed(1)}×`, cx, Y_IMG - 14, grow);
  g.images.forEach((p, k) => ctx.drawImage(p, x + (k % 4) * (TI + GAP), Y_IMG + Math.floor(k / 4) * (TI + GAP), TI, TI));
  label('WAN 2.2 720p', `${g.video.toFixed(1)}×`, cx, Y_VID - 14);
  g.clips.forEach((v, k) => ctx.drawImage(v, x + (k % 2) * (TV + GAP), Y_VID + Math.floor(k / 2) * (TVH + GAP), TV, TVH));
}

return function renderAt(t, playing) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  for (const v of VIDEOS) CLIPS.syncVideo(v, Math.max(0, t), playing, 1);   // every clip loops on the scene's clock
  if (ALL.every(m => m.loaded)) {   // "has loaded once": a looping clip's readyState drops for an instant at each loop
    GROUPS.forEach((g, i) => drawGroup(g, GX[i], t));
    ctx.font = `500 22px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(0.6);
    ctx.fillText('Please see Supplement Section C.6 for more details', GX[2] + GW, 1068);
    const a = 1 - prog(t, SHOW[0], SHOW[1]);                              // everything fades in from the background
    if (a > 0) { ctx.globalAlpha = a; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
  ctx.font = `600 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = prog(t, 0.1, 0.5); ctx.fillStyle = ink(1);
  ctx.fillText('C2S with feature caching (training-free)', W / 2, 76);
  ctx.globalAlpha = 1;
};
}

SCENES.push({ name: 'caching', dur: DUR, build, leave: () => { for (const v of VIDEOS) v.pause(); }, audio: 'assets/audio/caching.m4a' });
})();
