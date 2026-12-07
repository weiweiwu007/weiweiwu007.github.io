(() => {
// World-action models, timed to the narration (assets/audio/world_action.m4a, 15.0 s). 1920x1080.
// Left: successful RoboMME rollouts of LingBot-VA for 8 tasks, 4 x 4, each task as a pair "Full-Dense | C2S". The
// clips are sped up (Full-Dense 9x, C2S 22.5x), so C2S plays 2.5 times as fast as Full-Dense: its denoising speedup.
// Every clip starts at START and plays once. When its task succeeds (the clip ends) it stops on its last frame and
// a "Success" check mark appears; the longest Full-Dense episode ends about 13 s after START began.
// Right: Figure 7 of the paper, drawn here bar group by bar group as the narration reaches it:
//   success rate at "a mean success rate ... similar to Full-Dense" (5.3 s), speedup at "2.5x speedup" (10.0 s),
//   memory at "32% fewer memory tokens" (11.9 s). The grid starts centred and moves left when the figure comes (MOVE).
const DUR = 14.965;
const SHOW = [0.5, 1.0];
const MOVE = [4.2, 5.0];
const START = 1.0;             // the rollouts begin
const GROUP_T = [5.2, 9.9, 11.7], GROW = 0.8;   // when each bar group starts to rise, and for how long
const A = 'assets/11_robot/';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const VIDEOS = [];
function clip(name) {
  const v = document.createElement('video');
  v.src = `${A}${name}.mp4`; v.muted = true; v.preload = 'auto'; v.playsInline = true;
  for (const ev of ['seeked', 'loadeddata']) v.addEventListener(ev, () => { v.loaded = true; if (PLAYER) PLAYER.redrawIfPaused(); });
  VIDEOS.push(v); return v;
}
const TASKS = ['StopCube', 'MoveCube', 'RouteStick', 'PickXtimes', 'ButtonUnmaskSwap', 'VideoUnmaskSwap', 'VideoRepick', 'VideoPlaceOrder']
  .map(name => ({ name, dense: clip(`${name}_dense`), c2s: clip(`${name}_c2s`) }));
// Figure 7: [label, Full-Dense height, C2S height, Full-Dense value, C2S value]; heights are relative within a pair.
const METRICS = [
  ['Success rate (%) ↑', 30.5 / 31.4, 1, '30.5%', '31.4%'],
  ['Speedup (×) ↑', 1 / 2.5, 1, '1.0×', '2.5×'],
  ['Memory (tokens) ↓', 1, 0.68, '1.0×', '0.68×'],
];

function build(LIGHT) {
const W = 1920, H = 1080;
const BG = LIGHT ? '#fff' : '#090d12', INK = LIGHT ? '17,17,17' : '255,255,255', ACC = LIGHT ? '66,115,91' : '198,240,210';
const ink = a => `rgba(${INK},${a})`, acc = a => `rgba(${ACC},${a})`;
const DENSE_BAR = '#EFE0A6', C2S_BAR = LIGHT ? '#42735B' : '#5fa684';   // the colours of Figure 7 (C2S lifted a little on black)
const FONT = FONT_FAMILY;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;
const easeInOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const easeOut = x => 1 - Math.pow(1 - x, 3);

// ---------- layout ----------
const T = 190, IN = 6, PAIR = 26, PITCH = T + 32;   // side of a clip; space inside and between pairs; row pitch
const GRID_W = 4 * T + 2 * IN + PAIR, Y0 = 172;
const FX = 960, FY = 300, FW = 890, FH = 480;       // the figure's frame

// A clip plays once from START and then holds its last frame. Returns the seconds since its task succeeded (< 0 before).
function once(v, t, playing) {
  if (v.readyState < 1) return -1;
  const end = v.duration - 0.04, at = t - START, want = clamp(at, 0, end), run = playing && at > 0 && at < end;
  if (run) { if (v.paused) v.play(); if (Math.abs(v.currentTime - want) > 0.3) v.currentTime = want; }
  else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - want) > 0.02) v.currentTime = want; }
  return at - end;
}
// The check mark and "Success" on a plate along the bottom of a clip; it pops in over 0.25 s.
function success(x, y, since, colour) {
  if (since < 0) return;
  const u = easeOut(clamp(since / 0.25)), cx = x + 26, cy = y + T - 22, r = 15 * (0.4 + 0.6 * u);
  ctx.globalAlpha = u;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y + T - 44, T, 44);
  ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fill();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(cx - r * 0.45, cy + r * 0.02); ctx.lineTo(cx - r * 0.1, cy + r * 0.4); ctx.lineTo(cx + r * 0.5, cy - r * 0.35); ctx.stroke();
  ctx.font = `700 24px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = colour;
  ctx.fillText('Success', cx + 24, cy + 8);
  ctx.globalAlpha = 1;
}
function drawGrid(x0, t, playing) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  for (let c = 0; c < 2; c++) {                     // column names over each pair
    const x = x0 + c * (2 * T + IN + PAIR);
    ctx.font = `500 22px ${FONT}`; ctx.fillStyle = ink(0.9); ctx.fillText('Full-Dense 1.0×', x + T / 2, Y0 - 14);
    ctx.font = `700 22px ${FONT}`; ctx.fillStyle = acc(1); ctx.fillText('C2S 2.5×', x + T + IN + T / 2, Y0 - 14);
  }
  TASKS.forEach((task, k) => {
    const x = x0 + (k % 2) * (2 * T + IN + PAIR), y = Y0 + Math.floor(k / 2) * PITCH;
    const doneDense = once(task.dense, t, playing), doneC2S = once(task.c2s, t, playing);
    ctx.drawImage(task.dense, x, y, T, T); ctx.drawImage(task.c2s, x + T + IN, y, T, T);
    success(x, y, doneDense, '#fff'); success(x + T + IN, y, doneC2S, 'rgb(198,240,210)');
    ctx.strokeStyle = acc(1); ctx.lineWidth = 2.5; ctx.strokeRect(x + T + IN, y, T, T);
    ctx.font = `500 20px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = ink(0.7); ctx.fillText(task.name, x + T + IN / 2, y + T + 22);
  });
}
function drawFigure(t, a) {
  if (a <= 0) return;
  ctx.globalAlpha = a;
  ctx.strokeStyle = ink(0.8); ctx.lineWidth = 2; ctx.strokeRect(FX, FY, FW, FH);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.font = `500 28px ${FONT}`;
  [['Full-Dense', DENSE_BAR], ['C2S', C2S_BAR]].forEach(([name, colour], i) => {   // legend
    const x = FX + 28 + i * 210;
    ctx.fillStyle = colour; ctx.fillRect(x, FY + 22, 34, 24); ctx.strokeStyle = ink(0.9); ctx.lineWidth = 1.5; ctx.strokeRect(x, FY + 22, 34, 24);
    ctx.fillStyle = ink(1); ctx.fillText(name, x + 46, FY + 44);
  });
  const base = FY + FH, full = 300, bw = 92;        // bar baseline, height of a full bar, bar width
  METRICS.forEach(([label, hd, hc, vd, vc], g) => {
    const cx = FX + FW * (g + 0.5) / 3, u = easeOut(prog(t, GROUP_T[g], GROUP_T[g] + GROW)), shown = prog(t, GROUP_T[g], GROUP_T[g] + 0.3);
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.font = `500 28px ${FONT}`; ctx.fillStyle = ink(1);
    ctx.fillText(label, cx, base + 40);
    ctx.globalAlpha = a * shown;
    [[hd, vd, DENSE_BAR, cx - bw - 6, '500'], [hc, vc, C2S_BAR, cx + 6, '700']].forEach(([h, value, colour, x, weight]) => {
      const hh = full * h * u;
      ctx.fillStyle = colour; ctx.fillRect(x, base - hh, bw, hh);
      ctx.strokeStyle = ink(0.9); ctx.lineWidth = 1.5; ctx.strokeRect(x, base - hh, bw, hh);
      ctx.font = `${weight} 30px ${FONT}`; ctx.fillStyle = ink(1); ctx.fillText(value, x + bw / 2, base - hh - 12);
    });
  });
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.font = `500 24px ${FONT}`; ctx.fillStyle = ink(0.7);
  ctx.fillText('LingBot-VA post-trained on RoboMME, all 16 tasks (Figure 7)', FX + FW / 2, base + 96);
  ctx.globalAlpha = 1;
}

return function renderAt(t, playing) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  if (VIDEOS.every(v => v.loaded)) {
    const m = easeInOut(prog(t, MOVE[0], MOVE[1]));
    drawGrid(lerp((W - GRID_W) / 2, 70, m), t, playing);
    drawFigure(t, m);
    ctx.font = `500 22px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink(0.6 * m);
    ctx.fillText('Please see Section 5.3 and Supplement Section C.7 for more details', FX + FW, 1040);
    const a = 1 - prog(t, SHOW[0], SHOW[1]);
    if (a > 0) { ctx.globalAlpha = a; ctx.fillStyle = BG; ctx.fillRect(0, 100, W, H - 100); ctx.globalAlpha = 1; }
  }
  ctx.font = `600 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = prog(t, 0.1, 0.5); ctx.fillStyle = ink(1);
  ctx.fillText('Post-training world-action models with C2S', W / 2, 76);
  ctx.globalAlpha = 1;
};
}

SCENES.push({ name: 'world_action', dur: DUR, build, leave: () => { for (const v of VIDEOS) v.pause(); }, audio: 'assets/audio/world_action.m4a' });
})();
