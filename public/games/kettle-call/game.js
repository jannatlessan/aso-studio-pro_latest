// Kettle Call: original reflex and timing game by Shaad Dev Studio.
// Kettles heat up on a stove. Tap each one in the short moment it whistles: too soon and it is
// not ready, too late and it boils over. Our twist: every kettle whistles in its own pitch and
// more kettles join as you score, so you end up listening and watching several at once.
import { sound, bindSoundToggle, makeLoop, fitCanvas, submitBest, getBest, store, reducedMotion, panel, hidePanel, announce, ogMode } from '/games/_shared/kit.js';

const SLUG = 'kettle-call';
const stage = document.getElementById('stage');
const canvas = document.getElementById('c');
const ov = document.getElementById('ov');
const elScore = document.getElementById('score');
const elBest = document.getElementById('best');
const elLives = document.getElementById('lives');
bindSoundToggle(document.getElementById('sound'));

const COLORS = [
  { body: '#E4573D', dark: '#A8372A' }, // tomato
  { body: '#7CC6B0', dark: '#4E8F7D' }, // mint
  { body: '#F1D27A', dark: '#B9993F' }, // butter
  { body: '#8EA7E9', dark: '#5B73B5' }, // cornflower
  { body: '#F2A7B8', dark: '#B86F82' }, // rose
  { body: '#E9E4D8', dark: '#A9A291' }, // cream
];
const PITCH = [880, 988, 1175, 1319, 1480, 1760];

let S;
function fresh() {
  return {
    running: false, over: false, score: 0, lives: 3, hits: 0, t: 0,
    kettles: [], pops: [], reactions: [], shake: 0,
    tutor: !store.get(`${SLUG}:tutored`, false),
  };
}

function windowShare() { return Math.max(0.13, 0.26 - S.hits * 0.006); }
function duration() { return Math.max(1.6, 4.2 - S.hits * 0.07) * (0.8 + Math.random() * 0.5); }
function wantedKettles() { return S.tutor ? 1 : Math.min(6, 2 + Math.floor(S.hits / 6)); }

function addKettle() {
  const i = S.kettles.length;
  S.kettles.push({ i, heat: 0, dur: duration(), state: 'cool', wait: 0.4 + Math.random() * 1.2, inAt: 0, wob: 0 });
}

function start() {
  S = fresh();
  S.running = true;
  while (S.kettles.length < wantedKettles()) addKettle();
  hidePanel(ov);
  paintHud();
  announce('Game started. Tap a kettle while it whistles. Number keys 1 to 6 tap kettles too.');
}

function paintHud() {
  elScore.textContent = S.score;
  elBest.textContent = Math.max(getBest(SLUG), S.score);
  elLives.textContent = '●'.repeat(Math.max(0, S.lives)) + '○'.repeat(Math.max(0, 3 - S.lives));
  elLives.setAttribute('aria-label', `${S.lives} lives left`);
}

function avgReaction() {
  if (!S.reactions.length) return 0;
  return Math.round((S.reactions.reduce((a, b) => a + b, 0) / S.reactions.length) * 1000);
}

function gameOver() {
  S.running = false; S.over = true;
  const isBest = submitBest(SLUG, S.score);
  const ms = avgReaction();
  if (ms) {
    const prev = store.get(`${SLUG}:fastest`, 0);
    if (!prev || ms < prev) store.set(`${SLUG}:fastest`, ms);
  }
  sound.noise({ dur: 0.6, vol: 0.35, from: 2000, to: 300 });
  paintHud();
  panel(ov, {
    title: isBest && S.score > 0 ? 'New best!' : 'Boiled over',
    body: `Score <b>${S.score}</b> · Best <b>${getBest(SLUG)}</b>${ms ? `<br>Average reaction <b>${ms} ms</b>` : ''}`,
    action: 'Play again', onAction: start,
  });
  announce(`Game over. Score ${S.score}.${ms ? ` Average reaction ${ms} milliseconds.` : ''}`);
}

function loseLife(k, text) {
  if (S.tutor) { S.pops.push({ k: k.i, text: 'NOT YET', kind: 'miss', age: 0 }); return; }
  S.lives--;
  S.shake = reducedMotion() ? 0 : 0.2;
  S.pops.push({ k: k.i, text, kind: 'miss', age: 0 });
  paintHud();
  if (S.lives <= 0) gameOver();
}

function tapKettle(idx) {
  if (!S.running) return;
  const k = S.kettles[idx];
  if (!k) return;
  if (k.state === 'whistle') {
    const r = S.t - k.inAt;
    const win = k.dur * windowShare();
    const quick = r <= win * 0.4;
    S.score += quick ? 2 : 1;
    S.hits++;
    S.reactions.push(r);
    if (S.tutor && S.hits >= 2) { S.tutor = false; store.set(`${SLUG}:tutored`, true); }
    S.pops.push({ k: k.i, text: quick ? `★ ${Math.round(r * 1000)} ms` : `✓ ${Math.round(r * 1000)} ms`, kind: 'good', age: 0 });
    sound.tone({ f: 620, dur: 0.05, vol: 0.3, type: 'square' });
    sound.tone({ f: PITCH[k.i] / 2, dur: 0.25, vol: 0.3, delay: 0.04, type: 'triangle' });
    k.state = 'cool'; k.heat = 0; k.wait = 0.35 + Math.random() * 1.1; k.dur = duration();
    while (S.kettles.length < wantedKettles()) addKettle();
    paintHud();
  } else if (k.state === 'heating') {
    sound.noise({ dur: 0.12, vol: 0.25, from: 300, to: 150 });
    k.state = 'cool'; k.heat = 0; k.wait = 0.8; k.dur = duration();
    loseLife(k, '✕ TOO SOON');
  }
}

let rects = [];
function layout(w, h, n) {
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const cw = w / cols;
  const ch = h / rows;
  rects = [];
  for (let i = 0; i < n; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    rects.push({ x: c * cw, y: r * ch, w: cw, h: ch });
  }
}

function step(dt) {
  const { w, h, ctx } = fitCanvas(canvas);
  if (S.running) {
    S.t += dt;
    for (const k of S.kettles) {
      if (k.state === 'cool') {
        k.wait -= dt;
        if (k.wait <= 0) { k.state = 'heating'; k.heat = 0; }
      } else {
        k.heat += dt / k.dur;
        if (k.state === 'heating' && k.heat >= 1 - windowShare()) {
          k.state = 'whistle'; k.inAt = S.t;
          sound.tone({ f: PITCH[k.i], to: PITCH[k.i] * 1.06, dur: 0.35, vol: 0.18, type: 'sine' });
        }
        if (k.state === 'whistle' && k.heat >= 1) {
          if (S.tutor) { k.heat = 1 - windowShare() * 0.5; }
          else {
            k.state = 'cool'; k.heat = 0; k.wait = 0.9; k.dur = duration();
            sound.noise({ dur: 0.35, vol: 0.3, from: 1500, to: 400 });
            loseLife(k, '✕ BOILED OVER');
            if (!S.running) break;
          }
        }
      }
      k.wob += dt;
    }
    if (S.shake > 0) S.shake -= dt;
  }
  for (const p of S.pops) p.age += dt;
  S.pops = S.pops.filter((p) => p.age < 0.9);
  layout(w, h, Math.max(1, S.kettles.length || 3));
  draw(ctx, w, h);
}

function drawKettle(ctx, k, r) {
  const col = COLORS[k.i];
  const s = Math.min(r.w, r.h) * 0.36;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h * 0.56;
  const whistling = k.state === 'whistle';
  const jig = whistling && !reducedMotion() ? Math.sin(k.wob * 60) * 1.5 : 0;
  // burner ring glows with heat
  const heat = k.state === 'cool' ? 0 : Math.min(1, k.heat);
  ctx.strokeStyle = `rgba(255,${Math.round(150 - heat * 90)},60,${0.25 + heat * 0.7})`;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.78, s * 0.95, s * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#3A3531';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.78, s * 1.12, s * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(cx + jig, cy);
  // handle
  ctx.strokeStyle = '#2B2623';
  ctx.lineWidth = Math.max(4, s * 0.12);
  ctx.beginPath(); ctx.arc(0, -s * 0.3, s * 0.42, Math.PI + 0.25, Math.PI * 2 - 0.25); ctx.stroke();
  // spout
  ctx.fillStyle = col.dark;
  ctx.beginPath();
  ctx.moveTo(s * 0.55, s * 0.05); ctx.lineTo(s * 1.05, -s * 0.45); ctx.lineTo(s * 1.12, -s * 0.36); ctx.lineTo(s * 0.7, s * 0.35);
  ctx.closePath(); ctx.fill();
  // body
  ctx.fillStyle = col.body;
  ctx.beginPath();
  ctx.moveTo(-s * 0.45, -s * 0.35);
  ctx.quadraticCurveTo(-s * 0.85, s * 0.6, -s * 0.7, s * 0.7);
  ctx.lineTo(s * 0.7, s * 0.7);
  ctx.quadraticCurveTo(s * 0.85, s * 0.6, s * 0.45, -s * 0.35);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = col.dark;
  ctx.fillRect(-s * 0.48, -s * 0.42, s * 0.96, s * 0.12);
  ctx.beginPath(); ctx.arc(0, -s * 0.5, s * 0.1, 0, Math.PI * 2); ctx.fill();
  // highlight
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(-s * 0.35, s * 0.05, s * 0.08, s * 0.25, 0.3, 0, Math.PI * 2); ctx.fill();
  // heat gauge on the body: fill level + tick at the whistle line
  const gx = -s * 0.12;
  const gy = -s * 0.15;
  const gh = s * 0.7;
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(gx, gy, s * 0.24, gh);
  ctx.fillStyle = whistling ? '#FFFFFF' : '#2B2623';
  ctx.fillRect(gx, gy + gh * (1 - heat), s * 0.24, gh * heat);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(gx - 3, gy + gh * windowShare(), s * 0.24 + 6, 2);
  // key number
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.font = `700 ${Math.max(11, Math.round(s * 0.2))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(k.i + 1), s * 0.45, s * 0.52);
  ctx.restore();
  // steam: size grows with heat; whistle adds a note sign and a label (not colour only)
  if (heat > 0.25) {
    const puffs = whistling ? 5 : 3;
    for (let j = 0; j < puffs; j++) {
      const ph = (k.wob * (whistling ? 2.2 : 1) + j / puffs) % 1;
      const px = cx + s * 1.1 + ph * s * 0.6 + jig;
      const py = cy - s * 0.42 - ph * s * 1.1;
      ctx.fillStyle = `rgba(255,255,255,${(1 - ph) * (whistling ? 0.75 : 0.3) * heat})`;
      ctx.beginPath(); ctx.arc(px, py, s * (0.08 + ph * 0.2) * (whistling ? 1.3 : 1), 0, Math.PI * 2); ctx.fill();
    }
  }
  if (whistling) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.max(16, Math.round(s * 0.34))}px Outfit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(S.tutor ? '♪ TAP NOW' : '♪ NOW', cx, r.y + r.h * 0.1 + 10);
  } else if (S.tutor && k.state === 'heating') {
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = `600 ${Math.max(13, Math.round(s * 0.2))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('wait for the whistle…', cx, r.y + r.h * 0.1 + 10);
  }
}

function draw(ctx, w, h) {
  ctx.fillStyle = '#23201E';
  ctx.fillRect(0, 0, w, h);
  // enamel stove top: our own pattern of faint grates
  ctx.strokeStyle = 'rgba(255,255,255,.04)';
  ctx.lineWidth = 2;
  for (let x = 20; x < w; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * 6, 0);
  const list = S.kettles.length ? S.kettles : [0, 1, 2].map((i) => ({ i, heat: 0.3 + i * 0.25, state: i === 2 ? 'whistle' : 'heating', wob: i }));
  list.forEach((k, i) => rects[i] && drawKettle(ctx, k, rects[i]));
  for (const p of S.pops) {
    const r = rects[p.k];
    if (!r) continue;
    ctx.globalAlpha = 1 - p.age / 0.9;
    ctx.fillStyle = p.kind === 'miss' ? '#FFB4A3' : '#FFF3C4';
    ctx.font = '800 17px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, r.x + r.w / 2, r.y + r.h * 0.95 - p.age * 26);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function hitTest(x, y) {
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

stage.addEventListener('pointerdown', (e) => {
  if (e.target !== canvas) return;
  e.preventDefault();
  sound.ensure();
  const b = canvas.getBoundingClientRect();
  const i = hitTest(e.clientX - b.left, e.clientY - b.top);
  if (i >= 0) tapKettle(i);
});
document.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT') return;
  if (/^Digit[1-6]$/.test(e.code) || /^Numpad[1-6]$/.test(e.code)) {
    e.preventDefault();
    tapKettle(Number(e.code.slice(-1)) - 1);
  } else if ((e.code === 'Space' || e.code === 'Enter') && !S.running && !ov.hidden && tag !== 'BUTTON') {
    e.preventDefault(); start();
  }
});
document.getElementById('restart').addEventListener('click', start);

S = fresh();
paintHud();
makeLoop(step).start();
if (ogMode) {
  S.tutor = false;
  S.kettles = [0, 1, 2, 3].map((i) => ({ i, heat: [0.45, 0.93, 0.7, 0.3][i], state: i === 1 ? 'whistle' : 'heating', wob: i * 0.3, dur: 3, inAt: 0, wait: 0 }));
} else {
  panel(ov, { title: 'Kettle Call', body: `Best <b>${getBest(SLUG)}</b>`, action: 'Play', onAction: start });
}

window.__game = {
  state: () => ({ running: S.running, over: S.over, score: S.score, lives: S.lives, hits: S.hits, kettles: S.kettles.length }),
  whistling: () => S.kettles.filter((k) => k.state === 'whistle').map((k) => k.i),
};
