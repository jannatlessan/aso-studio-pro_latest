// Drift Pair: original sliding puzzle by Shaad Dev Studio.
// Two stones sit on ice. Every swipe moves BOTH of them at once until they hit a wall or each
// other, so you park one stone to use it as a wall for the other. Levels are generated from a
// fixed seed (the same Level 12 for everyone) and solved by a breadth-first search for par.
import { sound, bindSoundToggle, makeLoop, fitCanvas, store, rng, hash, reducedMotion, panel, hidePanel, announce, ogMode } from '/games/_shared/kit.js';

const SLUG = 'drift-pair';
const stage = document.getElementById('stage');
const canvas = document.getElementById('c');
const ov = document.getElementById('ov');
const elLevel = document.getElementById('score');
const elMoves = document.getElementById('moves');
const elBest = document.getElementById('best');
bindSoundToggle(document.getElementById('sound'));

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIR_NAMES = ['up', 'right', 'down', 'left'];

/* ---------- rules ---------- */
function slide(L, a, b, dir) {
  const [dx, dy] = DIRS[dir];
  const N = L.n;
  const pos = (i) => [i % N, Math.floor(i / N)];
  const free = (x, y, other) => x >= 0 && y >= 0 && x < N && y < N && !L.walls[y * N + x] && y * N + x !== other;
  // the stone further along the direction moves first
  const [ax, ay] = pos(a);
  const [bx, by] = pos(b);
  const aFirst = dx * (ax - bx) + dy * (ay - by) >= 0;
  const run = (s, other) => {
    let [x, y] = pos(s);
    while (free(x + dx, y + dy, other)) { x += dx; y += dy; }
    return y * N + x;
  };
  let na, nb;
  if (aFirst) { na = run(a, b); nb = run(b, na); } else { nb = run(b, a); na = run(a, nb); }
  return [na, nb];
}

function bfs(L, a0, b0, maxDepth, goal) {
  // returns {depthMap, parent} or the path to goal if goal is given
  const key = (a, b) => a * 1000 + b;
  const seen = new Map([[key(a0, b0), { d: 0, from: null, dir: null, a: a0, b: b0 }]]);
  let frontier = [[a0, b0]];
  for (let d = 1; d <= maxDepth && frontier.length; d++) {
    const next = [];
    for (const [a, b] of frontier) {
      for (const dir of DIR_NAMES) {
        const [na, nb] = slide(L, a, b, dir);
        const k = key(na, nb);
        if (seen.has(k)) continue;
        seen.set(k, { d, from: key(a, b), dir, a: na, b: nb });
        if (goal && na === goal[0] && nb === goal[1]) {
          const path = [];
          let cur = seen.get(k);
          while (cur.from !== null) { path.unshift(cur.dir); cur = seen.get(cur.from); }
          return path;
        }
        next.push([na, nb]);
      }
    }
    frontier = next;
  }
  return goal ? null : seen;
}

function makeLevel(level) {
  const r = rng(hash(`${SLUG}:${level}`));
  const n = level < 3 ? 5 : level < 8 ? 6 : level < 15 ? 7 : 8;
  const want = Math.min(11, 2 + Math.floor((level - 1) * 0.6));
  let best = null;
  for (let attempt = 0; attempt < 250; attempt++) {
    const walls = new Array(n * n).fill(false);
    const density = 0.1 + r() * 0.1;
    for (let i = 0; i < n * n; i++) if (r() < density) walls[i] = true;
    const open = walls.map((w, i) => (w ? -1 : i)).filter((i) => i >= 0);
    if (open.length < 6) continue;
    const a = open[Math.floor(r() * open.length)];
    let b = a;
    while (b === a) b = open[Math.floor(r() * open.length)];
    const L = { n, walls };
    const seen = bfs(L, a, b, want, null);
    let pool = [];
    let maxD = 0;
    for (const s of seen.values()) {
      if (s.a === a || s.b === b) continue;
      if (s.d > maxD) { maxD = s.d; pool = []; }
      if (s.d === maxD) pool.push(s);
    }
    if (!pool.length) continue;
    const pick = pool[Math.floor(r() * pool.length)];
    const cand = { n, walls, a, b, ga: pick.a, gb: pick.b, par: pick.d };
    if (maxD >= want) return cand;
    if (!best || cand.par > best.par) best = cand;
  }
  return best;
}

/* ---------- state ---------- */
let S;
function loadLevel(level) {
  const L = makeLevel(level);
  S = {
    level, L, a: L.a, b: L.b, moves: 0, budget: L.par * 2 + 3, history: [], hinted: false,
    anim: null, won: false, lost: false, hintDir: null, pulse: 0,
    tutor: level === 1 && !store.get(`${SLUG}:tutored`, false),
  };
  if (S.tutor) S.hintDir = nextHint();
  paintHud();
}

function paintHud() {
  elLevel.textContent = S.level;
  elMoves.textContent = Math.max(0, S.budget - S.moves);
  elBest.textContent = store.get(`${SLUG}:best`, 0);
}

function nextHint() {
  const path = bfs(S.L, S.a, S.b, 14, [S.L.ga, S.L.gb]);
  return path && path.length ? path[0] : null;
}

function move(dir) {
  if (!S || S.anim || S.won || S.lost || !ov.hidden) return;
  const [na, nb] = slide(S.L, S.a, S.b, dir);
  if (na === S.a && nb === S.b) {
    sound.noise({ dur: 0.08, vol: 0.15, from: 300, to: 200 });
    return;
  }
  sound.noise({ dur: 0.18, vol: 0.22, from: 2400, to: 900 });
  S.history.push([S.a, S.b, S.moves]);
  const N = S.L.n;
  const dist = Math.max(Math.abs((na % N) - (S.a % N)) + Math.abs(Math.floor(na / N) - Math.floor(S.a / N)),
    Math.abs((nb % N) - (S.b % N)) + Math.abs(Math.floor(nb / N) - Math.floor(S.b / N)));
  S.anim = { fa: S.a, fb: S.b, ta: na, tb: nb, t: 0, dur: reducedMotion() ? 0.01 : Math.min(0.32, 0.06 + dist * 0.045) };
  S.a = na; S.b = nb; S.moves++;
  S.hintDir = S.tutor ? nextHint() : null;
  paintHud();
}

function afterMove() {
  if (!reducedMotion()) S.bump = 0.16;
  sound.tone({ f: 180, to: 120, dur: 0.08, type: 'triangle', vol: 0.25 });
  if (S.a === S.L.ga && S.b === S.L.gb) return win();
  if (S.moves >= S.budget) return lose();
}

function win() {
  S.won = true;
  const used = S.moves;
  let stars = used <= S.L.par ? 3 : used <= S.L.par + 2 ? 2 : 1;
  if (S.hinted) stars = Math.min(stars, 2);
  if (S.tutor) store.set(`${SLUG}:tutored`, true);
  const prevBest = store.get(`${SLUG}:best`, 0);
  if (S.level > prevBest) store.set(`${SLUG}:best`, S.level);
  store.set(`${SLUG}:level`, S.level + 1);
  [523.3, 659.3, 784].forEach((f, i) => sound.tone({ f, dur: 0.3, delay: i * 0.09, vol: 0.35, type: 'triangle' }));
  paintHud();
  const starTxt = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  panel(ov, {
    title: `Level ${S.level} clear`,
    body: `<span aria-label="${stars} of 3 stars" style="font-size:26px;letter-spacing:4px;color:#E8743B">${starTxt}</span><br>${used} moves · par <b>${S.L.par}</b>`,
    action: 'Next level', onAction: () => { loadLevel(S.level + 1); },
  });
  announce(`Level ${S.level} clear in ${used} moves, ${stars} stars.`);
}

function lose() {
  S.lost = true;
  sound.tone({ f: 260, to: 130, dur: 0.5, type: 'triangle', vol: 0.35 });
  panel(ov, {
    title: 'Out of moves',
    body: `Level <b>${S.level}</b> can be done in <b>${S.L.par}</b>. Try again.`,
    action: 'Retry level', onAction: () => loadLevel(S.level),
  });
  announce('Out of moves.');
}

function undo() {
  if (!S || S.anim || S.won || S.lost || !S.history.length) return;
  const [a, b, m] = S.history.pop();
  S.a = a; S.b = b; S.moves = m;
  if (S.tutor) S.hintDir = nextHint();
  paintHud();
}

function hint() {
  if (!S || S.won || S.lost) return;
  S.hintDir = nextHint();
  S.hinted = true;
  if (S.hintDir) announce(`Hint: swipe ${S.hintDir}.`);
}

/* ---------- drawing ---------- */
let layout = { s: 40, ox: 0, oy: 0 };
function step(dt) {
  const { w, h, ctx } = fitCanvas(canvas);
  const N = S.L.n;
  const padBottom = 64;
  const s = Math.floor(Math.min((w - 24) / N, (h - padBottom - 24) / N));
  layout = { s, ox: Math.floor((w - s * N) / 2), oy: Math.floor((h - padBottom - s * N) / 2) + 6 };
  S.pulse += dt;
  if (S.bump > 0) S.bump = Math.max(0, S.bump - dt);
  if (S.anim) {
    S.anim.t += dt;
    if (S.anim.t >= S.anim.dur) { S.anim = null; afterMove(); }
  }
  draw(ctx, w, h);
}

function cellXY(i) {
  const N = S.L.n;
  return [layout.ox + (i % N) * layout.s, layout.oy + Math.floor(i / N) * layout.s];
}

function lerpPos(from, to, k) {
  const [fx, fy] = cellXY(from);
  const [tx, ty] = cellXY(to);
  return [fx + (tx - fx) * k, fy + (ty - fy) * k];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function draw(ctx, w, h) {
  const { s, ox, oy } = layout;
  const N = S.L.n;
  ctx.fillStyle = '#12293D';
  ctx.fillRect(0, 0, w, h);
  // ice
  roundRect(ctx, ox - 6, oy - 6, s * N + 12, s * N + 12, 10);
  ctx.fillStyle = '#2E5675';
  ctx.fill();
  ctx.fillStyle = '#DCE8EE';
  ctx.fillRect(ox, oy, s * N, s * N);
  ctx.strokeStyle = 'rgba(46,86,117,.14)';
  ctx.lineWidth = 1;
  for (let i = 1; i < N; i++) {
    ctx.beginPath(); ctx.moveTo(ox + i * s + 0.5, oy); ctx.lineTo(ox + i * s + 0.5, oy + s * N); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox, oy + i * s + 0.5); ctx.lineTo(ox + s * N, oy + i * s + 0.5); ctx.stroke();
  }
  // frost streaks: our own light texture on the ice
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < N; i++) {
    const x = ox + ((i * 37) % N) * s + s * 0.2;
    const y = oy + i * s + s * 0.3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s * 0.35, y - s * 0.12); ctx.stroke();
  }
  // walls
  for (let i = 0; i < N * N; i++) {
    if (!S.L.walls[i]) continue;
    const [x, y] = cellXY(i);
    roundRect(ctx, x + 2, y + 2, s - 4, s - 4, 6);
    ctx.fillStyle = '#2E5675';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fillRect(x + 6, y + 6, s - 12, 4);
  }
  // goals: circle ring for the round stone, square outline for the square stone
  const [gax, gay] = cellXY(S.L.ga);
  ctx.strokeStyle = '#E8743B';
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(gax + s / 2, gay + s / 2, s * 0.34, 0, Math.PI * 2); ctx.stroke();
  const [gbx, gby] = cellXY(S.L.gb);
  ctx.strokeStyle = '#2B6CB0';
  roundRect(ctx, gbx + s * 0.17, gby + s * 0.17, s * 0.66, s * 0.66, 4);
  ctx.stroke();
  ctx.setLineDash([]);
  // stones
  const k = S.anim ? easeOut(S.anim.t / S.anim.dur) : 1;
  const [axp, ayp] = S.anim ? lerpPos(S.anim.fa, S.anim.ta, k) : cellXY(S.a);
  const [bxp, byp] = S.anim ? lerpPos(S.anim.fb, S.anim.tb, k) : cellXY(S.b);
  ctx.fillStyle = 'rgba(18,41,61,.25)';
  ctx.beginPath(); ctx.ellipse(axp + s / 2, ayp + s * 0.78, s * 0.3, s * 0.08, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(bxp + s * 0.2, byp + s * 0.74, s * 0.6, s * 0.08);
  const ag = ctx.createRadialGradient(axp + s * 0.4, ayp + s * 0.38, 2, axp + s / 2, ayp + s / 2, s * 0.32);
  ag.addColorStop(0, '#FFB38A'); ag.addColorStop(1, '#D9602A');
  ctx.fillStyle = ag;
  const bz = 1 + (S.bump || 0) * 0.9;
  ctx.beginPath(); ctx.arc(axp + s / 2, ayp + s / 2, s * 0.3 * bz, 0, Math.PI * 2); ctx.fill();
  const bgd = ctx.createLinearGradient(bxp, byp, bxp + s, byp + s);
  bgd.addColorStop(0, '#5A9BE0'); bgd.addColorStop(1, '#1F5596');
  ctx.fillStyle = bgd;
  roundRect(ctx, bxp + s * (0.5 - 0.28 * bz), byp + s * (0.5 - 0.28 * bz), s * 0.56 * bz, s * 0.56 * bz, 5);
  ctx.fill();
  // on-goal marks (shape + tick, not colour only)
  ctx.fillStyle = '#fff';
  ctx.font = `800 ${Math.round(s * 0.3)}px Outfit, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (!S.anim && S.a === S.L.ga) ctx.fillText('✓', axp + s / 2, ayp + s / 2 + 1);
  if (!S.anim && S.b === S.L.gb) ctx.fillText('✓', bxp + s / 2, byp + s / 2 + 1);
  // hint arrow
  if (S.hintDir && !S.anim) {
    const [dx, dy] = DIRS[S.hintDir];
    const cx = ox + (s * N) / 2;
    const cy = oy + (s * N) / 2;
    const wob = reducedMotion() ? 0 : Math.sin(S.pulse * 6) * 6;
    ctx.save();
    ctx.translate(cx + dx * wob, cy + dy * wob);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#12293D';
    ctx.beginPath();
    ctx.moveTo(34, 0); ctx.lineTo(4, -22); ctx.lineTo(4, -9); ctx.lineTo(-30, -9); ctx.lineTo(-30, 9); ctx.lineTo(4, 9); ctx.lineTo(4, 22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
}
const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, t), 3);

/* ---------- input ---------- */
let p0 = null;
canvas.addEventListener('pointerdown', (e) => { p0 = [e.clientX, e.clientY]; sound.ensure(); });
canvas.addEventListener('pointerup', (e) => {
  if (!p0) return;
  const dx = e.clientX - p0[0];
  const dy = e.clientY - p0[1];
  p0 = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
document.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT') return;
  if (KEYS[e.code]) { e.preventDefault(); move(KEYS[e.code]); }
  else if (e.code === 'KeyZ' || e.code === 'Backspace') { e.preventDefault(); undo(); }
  else if (e.code === 'KeyR') loadLevel(S.level);
});

// on-stage control bar: arrows, undo, hint
const bar = document.createElement('div');
bar.className = 'dp-bar';
bar.innerHTML = `
  <button type="button" data-d="left" aria-label="Slide left">◀</button>
  <button type="button" data-d="up" aria-label="Slide up">▲</button>
  <button type="button" data-d="down" aria-label="Slide down">▼</button>
  <button type="button" data-d="right" aria-label="Slide right">▶</button>
  <button type="button" data-a="undo" aria-label="Undo last move">Undo</button>
  <button type="button" data-a="hint" aria-label="Show a hint (max 2 stars)">Hint</button>`;
stage.appendChild(bar);
bar.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  sound.ensure();
  if (b.dataset.d) move(b.dataset.d);
  else if (b.dataset.a === 'undo') undo();
  else if (b.dataset.a === 'hint') hint();
});
document.getElementById('restart').addEventListener('click', () => { hidePanel(ov); loadLevel(S.level); });

const startLevel = Math.max(1, store.get(`${SLUG}:level`, 1));
loadLevel(ogMode ? 9 : startLevel);
makeLoop(step).start();
if (!ogMode && startLevel === 1 && !store.get(`${SLUG}:tutored`, false)) {
  announce('Swipe or use the arrow keys. Both stones slide together. Put the round stone on the ring and the square stone on the square.');
}

window.__game = {
  state: () => ({ level: S.level, moves: S.moves, budget: S.budget, par: S.L.par, won: S.won, lost: S.lost, a: S.a, b: S.b }),
  solution: () => bfs(S.L, S.a, S.b, 14, [S.L.ga, S.L.gb]),
  busy: () => !!S.anim,
};
