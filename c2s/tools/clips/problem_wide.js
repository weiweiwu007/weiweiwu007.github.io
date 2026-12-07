(() => {
// Problem section laid out for a frame half as tall (1920x540), for the project page; same content and timeline as
// scenes/problem.js. Problem section, 21.5 s. The clips are loaded over http and seeked, so the page needs video/serve.py.
// Every frame is a function of t (renderAt); the clips are seeked to match t.
//   0.0 -  6.6  three columns fill the screen, each appearing as it is named: image and video generation,
//               world modeling, robotics
//   6.6 -  7.9  the clips shrink into three panels and are cut into patches
//   8.5 - 12.8  key words: "higher resolution" makes every grid finer, "longer duration" gives every panel a stack
//               of frames, "more capable" deepens the robotics stack
//  12.8 - 14.8  the panels are flattened into a row of plain tokens, and the row is copied below
//  14.8 - 18.0  each token in turn attends to every token in the copy
//  18.1 - 21.5  self-attention cost O(N^2), N: number of tokens
const DUR = 21.941;   // length of the narration, assets/audio/problem.m4a; the times below follow its words
const cv = document.getElementById('c'), ctx = cv.getContext('2d');

const { isVideo, ready, PW, PH, PANELS, drawCover, drawCredit, composePanel } = CLIPS;   // the clips and panels, from clips.js

function build(LIGHT) {
// BG is the Abstract section's background in each theme, so the clip sits on the page without a visible edge.
const W = 1920, H = 540;
const BG = LIGHT ? '#fff' : '#090d12', INK = LIGHT ? '17,17,17' : '255,255,255', ACC = LIGHT ? '196,138,8' : '255,170,60';
const ink = a => `rgba(${INK},${a})`, acc = a => `rgba(${ACC},${a})`;
const FONT = FONT_FAMILY;   // the paper's font, set in index.html

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(7);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;
const easeInOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

// ---------- timeline ----------
const MOVE_T  = [6.8, 7.7];     // clips shrink into three panels
const GRID_T  = [7.6, 8.1];     // patch grid appears
const KEYS = [                  // key words, lit as they are spoken
  { text: 'higher resolution', t: 8.4 },    // every grid gets finer, in three steps
  { text: 'longer duration',   t: 10.0 },    // every panel grows a stack of frames
  { text: 'more capable',      t: 11.1 },   // robotics only: the stack gets deeper
];
const FINER = [[16, 8, 1], [32, 16, 0.8], [64, 32, 0.55]], FINER_GAP = 0.5;   // grid refinements: columns, rows, line strength
const FLAT_T  = [12.7, 14.2];   // the panels are flattened into a row of tokens
const COPY_T  = [14.4, 15.0];   // the row is copied below
const SWEEP_T = [15.6, 19.0];   // each token in turn attends to every token in the copy
const COST_T  = 19.0;           // O(N^2)
const NOTE_T  = 20.3;           // N: number of tokens
const NTOK = 32, PITCH = 54, TS = 36, ROW_Y = 80, ROW2_Y = 300;

// ---------- panels ----------
const BIG = 1.0, MID = 0.89;   // panel scale in the opening, and after it (room for the key words and the stacks above)
const BIG_Y = 132, MID_Y = 228, SPREAD = 10;   // panel tops; SPREAD: extra gap between the clips in the opening
function geom(i, t) {
  const m = easeInOut(prog(t, MOVE_T[0], MOVE_T[1])), s = lerp(BIG, MID, m);
  const w = PW * s, h = PH * s, cx = 310 + 620 * i;
  return { x: cx - w / 2, y: lerp(BIG_Y, MID_Y, m), w, h, cx, m };
}
function gridLines(g, cols, rows, a, style) {
  if (a <= 0) return;
  ctx.strokeStyle = style(0.6 * a); ctx.lineWidth = 1; ctx.beginPath();
  for (let k = 1; k < cols; k++) { const x = g.x + g.w * k / cols; ctx.moveTo(x, g.y); ctx.lineTo(x, g.y + g.h); }
  for (let k = 1; k < rows; k++) { const y = g.y + g.h * k / rows; ctx.moveTo(g.x, y); ctx.lineTo(g.x + g.w, y); }
  ctx.stroke();
}
const white = a => `rgba(255,255,255,${a})`;
const DX = 12, DY = -10;   // offset of each frame further back in the stack
const depth = (i, t) => 4 * easeInOut(prog(t, KEYS[1].t, KEYS[1].t + 1)) + (i === 2 ? 4 * easeInOut(prog(t, KEYS[2].t, KEYS[2].t + 1)) : 0);

function drawPanels(t) {
  PANELS.forEach((p, i) => {
    const g = geom(i, t), lit = prog(t, p.lit, p.lit + 0.5);
    if (g.m < 1) {   // full-screen layout, each clip gliding to its place in the panel
      const k = g.w / PW;
      ctx.globalAlpha = lit;   // invisible until the area is named
      for (const c of p.cells) {
        const sp = SPREAD * (1 - g.m);   // the clips start slightly apart and close up into the panel
        const x = g.x + c.x * k + (c.x > 0 ? sp : 0) - sp / 2, y = g.y + c.y * k + (c.y > 0 ? sp : 0) - sp / 2;
        const w = c.w * k, h = c.h * k;
        if (ready(c.m)) drawCover(ctx, c, x, y, w, h);
        drawCredit(ctx, c, x, y, lerp(16, 13 * k, g.m));
      }
      ctx.globalAlpha = 1;
    } else {
      const L = depth(i, t);
      for (let k = Math.ceil(L); k >= 1; k--) {   // frames further back in time
        const o = Math.min(k, L), x = g.x + DX * o, y = g.y + DY * o;
        ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(x, y, g.w, g.h);
        ctx.globalAlpha = 0.5 * clamp(L - k + 1); ctx.drawImage(p.off, x, y, g.w, g.h);
        ctx.globalAlpha = clamp(L - k + 1); ctx.strokeStyle = ink(0.55); ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, g.w - 1, g.h - 1);
      }
      ctx.globalAlpha = 1;
      if (L > 0) {   // edges of the block
        ctx.strokeStyle = ink(0.8); ctx.lineWidth = 1.5; ctx.beginPath();
        for (const [x, y] of [[g.x, g.y], [g.x + g.w, g.y], [g.x + g.w, g.y + g.h]]) { ctx.moveTo(x, y); ctx.lineTo(x + DX * L, y + DY * L); }
        ctx.stroke();
      }
      ctx.fillStyle = BG; ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.drawImage(p.off, g.x, g.y, g.w, g.h);
      gridLines(g, 8, 4, prog(t, GRID_T[0], GRID_T[1]), white);
      FINER.forEach(([cols, rows, strength], k) => {   // "higher resolution": the grid is refined step by step, each with a flash
        const ts = KEYS[0].t + k * FINER_GAP;
        gridLines(g, cols, rows, strength * prog(t, ts, ts + 0.35), white);
        gridLines(g, cols, rows, Math.sin(Math.PI * prog(t, ts, ts + 0.6)), acc);
      });
      if (i === 2) gridLines(g, 64, 32, Math.sin(Math.PI * prog(t, KEYS[2].t, KEYS[2].t + 1.2)), acc); // and again for robotics
      ctx.strokeStyle = ink(0.8); ctx.lineWidth = 1.5; ctx.strokeRect(g.x, g.y, g.w, g.h);
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `600 ${lerp(38, 34, g.m)}px ${FONT}`; ctx.fillStyle = ink(lit);
    const blockCx = g.cx + DX * depth(i, t) / 2;   // centred over the whole block, including the frames behind
    ctx.fillText(p.label, blockCx, lerp(BIG_Y - 22, MID_Y - 104, g.m));
  });
}

// ---------- key words ----------
function drawKeys(t) {
  ctx.font = `600 42px ${FONT}`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const GAP = 90, widths = KEYS.map(k => ctx.measureText(k.text).width);
  let x = W / 2 - (widths.reduce((a, b) => a + b, 0) + GAP * (KEYS.length - 1)) / 2;
  KEYS.forEach((k, j) => {
    const a = prog(t, k.t, k.t + 0.4), hot = 1 - prog(t, k.t + 1.0, k.t + 1.6);   // gold while spoken, then settles
    ctx.fillStyle = ink(a); ctx.fillText(k.text, x, 62);
    ctx.fillStyle = acc(a * hot); ctx.fillText(k.text, x, 62);
    x += widths[j] + GAP;
  });
}

// ---------- tokens ----------
const TOK = LIGHT ? '70,70,70' : '205,205,205';
const tokens = [];
for (let j = 0; j < NTOK; j++) tokens.push({ p: j % 3, u: Math.floor(rnd() * 16), v: Math.floor(rnd() * 8), tb: FLAT_T[0] + rnd() * 0.5 });
const slotX = j => W / 2 + (j + 0.5 - NTOK / 2) * PITCH;

function drawTokens(t) {
  if (t < FLAT_T[0]) return;
  const copy = easeInOut(prog(t, COPY_T[0], COPY_T[1]));
  const active = t >= SWEEP_T[0] && t < SWEEP_T[1] ? Math.floor(prog(t, SWEEP_T[0], SWEEP_T[1]) * NTOK) : -1;
  tokens.forEach((k, j) => {
    if (t < k.tb) return;
    const f = easeInOut(prog(t, k.tb, k.tb + 0.9)), g = geom(k.p, t);
    const x = lerp(g.x + (k.u + 0.5) / 16 * g.w, slotX(j), f), y = lerp(g.y + (k.v + 0.5) / 8 * g.h, ROW_Y, f);
    const s = lerp(g.w / 16, TS, f);
    ctx.fillStyle = `rgba(${TOK},${prog(t, k.tb, k.tb + 0.25)})`;
    if (copy > 0) { ctx.globalAlpha = Math.min(1, copy * 3); ctx.fillRect(x - s / 2, lerp(ROW_Y, ROW2_Y, copy) - s / 2, s, s); ctx.globalAlpha = 1; }
    if (j === active) ctx.fillStyle = acc(1);
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
  });
}

// ---------- self-attention: every token attends to every token ----------
function drawAttention(t) {
  if (t < SWEEP_T[0]) return;
  const sweep = prog(t, SWEEP_T[0], SWEEP_T[1]) * NTOK, done = Math.floor(sweep);
  const y1 = ROW_Y + TS / 2 + 4, y2 = ROW2_Y - TS / 2 - 4;
  ctx.lineWidth = 1; ctx.strokeStyle = ink(LIGHT ? 0.22 : 0.2); ctx.beginPath();
  for (let j = 0; j < done; j++) for (let i = 0; i < NTOK; i++) { ctx.moveTo(slotX(j), y1); ctx.lineTo(slotX(i), y2); }
  ctx.stroke();
  if (done < NTOK) {   // the token that is attending now
    ctx.strokeStyle = acc(0.9); ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i < NTOK; i++) { ctx.moveTo(slotX(done), y1); ctx.lineTo(slotX(i), y2); }
    ctx.stroke();
  }
}

// ---------- cost ----------
function drawCost(t) {
  const a1 = prog(t, 16.6, 17.1), a2 = prog(t, COST_T, COST_T + 0.5), a3 = prog(t, NOTE_T, NOTE_T + 0.5);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const run = (parts, x, y, measureOnly) => {   // parts: [text, font, style]; returns the end x
    for (const [text, font, style] of parts) { ctx.font = font; if (!measureOnly) { ctx.fillStyle = style; ctx.fillText(text, x, y); } x += ctx.measureText(text).width; }
    return x;
  };
  const f1 = `700 50px ${FONT}`, f2 = `700 84px ${FONT}`, f2i = `italic 700 84px ${FONT}`;
  const line = [['self-attention', f1, ink(a1)], [' cost   ', f1, ink(a2)], ['O(', f2, acc(a2)], ['N', f2i, acc(a2)], ['²)', f2, acc(a2)]];
  run(line, W / 2 - run(line, 0, 0, true) / 2, 425);
  const f3 = `500 32px ${FONT}`, f3i = `italic 500 32px ${FONT}`;
  const note = [['N', f3i, ink(0.8 * a3)], [': number of tokens', f3, ink(0.8 * a3)]];
  run(note, W / 2 - run(note, 0, 0, true) / 2, 490);
}

function renderAt(t, playing) {
  ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  for (const p of PANELS) composePanel(p, t, playing);
  drawPanels(t);
  drawKeys(t);
  const out = prog(t, FLAT_T[0] + 0.5, FLAT_T[1]);   // panels and key words fade as the tokens leave them
  ctx.globalAlpha = out; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  drawAttention(t);
  drawTokens(t);
  drawCost(t);
}
return renderAt;
}
SCENES.push({ name: 'problem_wide', dur: DUR, build, leave: CLIPS.pause });
})();
