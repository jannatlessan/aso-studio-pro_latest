// Runaway Sock: original endless runner by Shaad Dev Studio.
// A sock escapes the laundry across the rooftops at night. Jump the chimneys, flatten yourself
// under the washing lines.
// Our twist: clearing a chimney by a hair builds a wind multiplier (up to x5), so brave, late
// jumps score far more than safe early ones, until one is too late.
import { sound, bindSoundToggle, makeLoop, fitCanvas, submitBest, getBest, store, reducedMotion, panel, hidePanel, announce, ogMode } from '/games/_shared/kit.js';

const SLUG = 'runaway-sock';
const stage = document.getElementById('stage');
const canvas = document.getElementById('c');
const ov = document.getElementById('ov');
const elScore = document.getElementById('score');
const elBest = document.getElementById('best');
const elMult = document.getElementById('mult');
bindSoundToggle(document.getElementById('sound'));

const H = 400;        // world height in units
const GROUND = 320;
const R = 18;
const GRAV = 2300;
const JUMP_V = 800;

let S;
function fresh() {
  return {
    running: false, over: false, t: 0, dist: 0, score: 0, speed: 230, mult: 1, multT: 0,
    y: GROUND, vy: 0, duck: false, holdJump: false, spin: 0,
    obs: [], nextIn: 1.2, pops: [], dust: [], gusts: [], squash: 0, spawned: 0,
    tutor: !store.get(`${SLUG}:tutored`, false), tutorStep: 0,
  };
}

function start() {
  S = fresh();
  S.running = true;
  hidePanel(ov);
  paintHud();
  announce('Run started. Jump with tap, Space or Up. Duck with the Duck button or Down.');
}

function paintHud() {
  elScore.textContent = Math.floor(S.score);
  elBest.textContent = Math.max(getBest(SLUG), Math.floor(S.score));
  elMult.textContent = `×${S.mult}`;
}

const onGround = () => S.y >= GROUND - 0.5;
function jump() {
  if (!S.running) return;
  if (onGround() && !S.duck) {
    S.vy = -JUMP_V;
    S.holdJump = true;
    sound.tone({ f: 300, to: 520, dur: 0.12, vol: 0.25, type: 'triangle' });
    if (S.tutor && S.tutorStep === 0) S.tutorStep = 0.5;
  }
}
function releaseJump() {
  if (S.holdJump && S.vy < -250) S.vy *= 0.55; // short tap = small hop, hold = full jump
  S.holdJump = false;
}
function setDuck(v) {
  if (!S.running) { S.duck = false; return; }
  if (v && !S.duck) {
    sound.noise({ dur: 0.08, vol: 0.15, from: 700, to: 300 });
    if (!onGround()) S.vy = Math.max(S.vy, 600); // fast-fall
  }
  S.duck = v;
}

function spawn() {
  S.spawned++;
  let kind;
  if (S.tutor && S.spawned === 1) kind = 'chimney';
  else if (S.tutor && S.spawned === 2) kind = 'line';
  else {
    const r = Math.random();
    kind = S.dist < 1500 ? (r < 0.75 ? 'chimney' : 'line') : r < 0.5 ? 'chimney' : r < 0.75 ? 'line' : 'pair';
  }
  const x = (view.ww || 600) + 40; // just beyond the right edge, in world units
  if (kind === 'chimney') {
    const hgt = 32 + Math.random() * 28;
    S.obs.push({ kind, x, w: 20 + Math.random() * 10, top: GROUND - hgt, bot: GROUND, scored: false, tut: S.tutor && S.spawned === 1 });
  } else if (kind === 'pair') {
    S.obs.push({ kind: 'chimney', x, w: 44, top: GROUND - 36, bot: GROUND, scored: false });
  } else {
    S.obs.push({ kind, x, w: 64, top: -2000, bot: GROUND - 24, scored: false, flap: Math.random() * 6, tut: S.tutor && S.spawned === 2 });
  }
  const gap = Math.max(0.62, 1.35 - S.t * 0.008) + Math.random() * 0.6;
  S.nextIn = gap;
}

function crash() {
  S.running = false; S.over = true;
  const isBest = submitBest(SLUG, Math.floor(S.score));
  sound.noise({ dur: 0.35, vol: 0.4, from: 600, to: 90 });
  sound.tone({ f: 200, to: 90, dur: 0.4, vol: 0.3, type: 'square' });
  paintHud();
  panel(ov, {
    title: isBest && S.score > 1 ? 'New best!' : 'Caught',
    body: `Score <b>${Math.floor(S.score)}</b> · ${Math.floor(S.dist / 10)} m · Best <b>${getBest(SLUG)}</b>`,
    action: 'Run again', onAction: start,
  });
  announce(`Run over. Score ${Math.floor(S.score)}.`);
}

let view = { k: 1, w: 1, h: 1, px: 90, oy: 0 };
function step(dt) {
  const { w, h, ctx } = fitCanvas(canvas);
  const k = Math.min(h / H, w / 360);
  view = { k, w, h, px: Math.min(w / k * 0.22, 110), ww: w / k, oy: h * 0.82 - GROUND * k };
  if (S.running) {
    // tutorial: slow time near the first two obstacles until the right move is made
    let slow = 1;
    if (S.tutor) {
      const next = S.obs.find((o) => o.tut && !o.scored);
      if (next && next.x - view.px < 150 && next.x - view.px > 20) {
        const ok = next.kind === 'chimney' ? !onGround() : S.duck;
        if (!ok) slow = 0.18;
        next.waiting = !ok;
      }
    }
    const sdt = dt * slow;
    S.t += sdt;
    S.speed = Math.min(560, 230 + S.t * 6);
    S.dist += S.speed * sdt;
    S.score += (S.speed * sdt / 40) * S.mult;
    // physics
    S.vy += GRAV * sdt * (S.holdJump || S.vy > 0 ? 1 : 1.6);
    S.y = Math.min(GROUND, S.y + S.vy * sdt);
    if (S.y >= GROUND) { if (S.vy > 300) { sound.noise({ dur: 0.06, vol: 0.12, from: 500, to: 200 }); if (!reducedMotion()) S.squash = 0.18; } S.vy = 0; }
    S.spin += (S.speed / R) * sdt;
    // obstacles
    S.nextIn -= sdt;
    if (S.nextIn <= 0) spawn();
    const height = S.duck && onGround() ? R * 1.0 : R * 2;
    const pTop = S.y - height;
    const pBot = S.y;
    const pL = view.px - R * 0.8;
    const pR = view.px + R * 0.8;
    for (const o of S.obs) {
      o.x -= S.speed * sdt;
      if (o.kind === 'line') o.flap += sdt * 3;
      const ix = o.x < pR - 3 && o.x + o.w > pL + 3;
      const iy = pTop + 3 < o.bot && pBot - 3 > o.top;
      if (ix && iy) { crash(); break; }
      if (ix) {
        const gap = o.kind === 'line' ? pTop - o.bot : o.top - pBot;
        o.minGap = Math.min(o.minGap ?? 999, gap);
      }
      if (!o.scored && o.x + o.w < pL) {
        o.scored = true;
        if (o.tut && S.tutor) {
          S.tutorStep++;
          if (o.kind === 'line') { S.tutor = false; store.set(`${SLUG}:tutored`, true); }
        }
        if (o.kind === 'chimney' && (o.minGap ?? 999) < 12) {
          S.mult = Math.min(5, S.mult + 1);
          S.multT = 4;
          S.pops.push({ x: view.px, y: pTop - 24, text: `CLOSE! ×${S.mult}`, age: 0 });
          sound.tone({ f: 660 + S.mult * 90, dur: 0.18, vol: 0.3, type: 'triangle' });
          if (!reducedMotion()) for (let g = 0; g < 4 + S.mult; g++) S.gusts.push({ x: view.ww + Math.random() * 80, y: GROUND - 30 - Math.random() * 160, len: 30 + Math.random() * 50, age: 0 });
        }
      }
    }
    S.obs = S.obs.filter((o) => o.x + o.w > -60);
    if (S.mult > 1) { S.multT -= sdt; if (S.multT <= 0) { S.mult = 1; } }
    if (!reducedMotion() && onGround() && Math.random() < 0.4) S.dust.push({ x: view.px - R * 0.6, y: GROUND - 2, age: 0 });
    paintHud();
  }
  for (const d of S.dust) { d.age += dt; d.x -= (S.running ? S.speed : 0) * dt * 0.6; }
  S.dust = S.dust.filter((d) => d.age < 0.5);
  for (const p of S.pops) p.age += dt;
  S.pops = S.pops.filter((p) => p.age < 0.9);
  for (const g of S.gusts) { g.age += dt; g.x -= 900 * dt; }
  S.gusts = S.gusts.filter((g) => g.age < 0.8);
  if (S.squash > 0) S.squash = Math.max(0, S.squash - dt);
  draw(ctx);
}

function draw(ctx) {
  const { k, w, h, px, oy } = view;
  const X = (x) => x * k;
  const Y = (y) => y * k + oy;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1B2F4B');
  sky.addColorStop(1, '#5D7FA3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // moon
  ctx.fillStyle = 'rgba(246,238,214,.95)';
  ctx.beginPath(); ctx.arc(w * 0.78, Y(GROUND - 210), X(30), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = sky;
  ctx.beginPath(); ctx.arc(w * 0.78 + X(12), Y(GROUND - 216), X(26), 0, Math.PI * 2); ctx.fill();
  // far rooftops (parallax silhouettes, our own skyline)
  const layers = [{ f: 0.15, c: '#2C4766', base: 70, step: 90 }, { f: 0.4, c: '#3A587A', base: 34, step: 70 }];
  for (const L of layers) {
    ctx.fillStyle = L.c;
    const off = (S.dist * L.f) % (L.step * 7);
    for (let i = -1; i < (w / k) / L.step + 8; i++) {
      const x = i * L.step - off;
      const hh = L.base + ((i * 37) % 5) * 14 + ((Math.floor(S.dist * L.f / (L.step * 7)) + i) % 2) * 0;
      ctx.fillRect(X(x), Y(GROUND - hh), X(L.step - 6), Y(GROUND) - Y(GROUND - hh) + 2);
      ctx.beginPath(); ctx.moveTo(X(x - 4), Y(GROUND - hh)); ctx.lineTo(X(x + (L.step - 6) / 2), Y(GROUND - hh - 18)); ctx.lineTo(X(x + L.step - 2), Y(GROUND - hh)); ctx.fill();
      if (L.f > 0.3 && i % 3 === 0) { ctx.fillStyle = 'rgba(255,214,140,.55)'; ctx.fillRect(X(x + 14), Y(GROUND - hh + 12), X(8), X(10)); ctx.fillStyle = L.c; }
    }
  }
  // our roof: terracotta ridge with tile rows
  ctx.fillStyle = '#A9473A';
  ctx.fillRect(0, Y(GROUND), w, h - Y(GROUND));
  ctx.fillStyle = '#7E3329';
  ctx.fillRect(0, Y(GROUND), w, X(5));
  ctx.strokeStyle = 'rgba(0,0,0,.18)';
  ctx.lineWidth = 1.5;
  for (let row = 1; row < 6; row++) {
    const yy = Y(GROUND + row * 16);
    if (yy > h) break;
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke();
    for (let x = -((S.dist + row * 12) % 32); x < w / k; x += 32) { ctx.beginPath(); ctx.moveTo(X(x), yy - X(16)); ctx.lineTo(X(x), yy); ctx.stroke(); }
  }
  // obstacles
  for (const o of S.obs) {
    if (o.kind === 'chimney') {
      const x = X(o.x); const top = Y(o.top); const wd = X(o.w); const bot = Y(o.bot);
      ctx.fillStyle = '#8C3B2E';
      ctx.fillRect(x, top, wd, bot - top);
      ctx.fillStyle = '#4E211B';
      ctx.fillRect(x - X(3), top, wd + X(6), X(6));
      ctx.strokeStyle = 'rgba(255,220,200,.22)';
      ctx.lineWidth = 1;
      for (let yy = top + X(12); yy < bot; yy += X(9)) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + wd, yy); ctx.stroke(); }
    } else {
      const x = X(o.x); const wd = X(o.w); const rope = Y(o.bot - 26);
      // poles run off the top: you cannot jump this, you must duck
      ctx.fillStyle = '#2A2F38';
      ctx.fillRect(x - X(3), 0, X(4), rope + X(4));
      ctx.fillRect(x + wd - X(1), 0, X(4), rope + X(4));
      ctx.strokeStyle = '#EDE6D6';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, rope); ctx.quadraticCurveTo(x + wd / 2, rope + X(6), x + wd, rope); ctx.stroke();
      const sway = reducedMotion() ? 0 : Math.sin(o.flap) * X(2);
      ctx.fillStyle = '#F2C14E';
      ctx.fillRect(x + wd * 0.12 + sway, rope + X(2), wd * 0.32, Y(o.bot) - rope - X(2));
      ctx.fillStyle = '#5FB3A1';
      ctx.beginPath();
      ctx.moveTo(x + wd * 0.52 + sway, rope + X(3)); ctx.lineTo(x + wd * 0.9 + sway, rope + X(3));
      ctx.lineTo(x + wd * 0.84 + sway, Y(o.bot)); ctx.lineTo(x + wd * 0.58 + sway, Y(o.bot)); ctx.closePath(); ctx.fill();
    }
    if (o.tut && o.waiting) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.max(13, Math.round(X(20)))}px Outfit, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(o.kind === 'chimney' ? 'TAP to jump ▲' : 'HOLD Duck ▼', Math.max(80, X(o.x + o.w / 2) - X(60)), o.kind === 'chimney' ? Y(o.top - 30) : Y(o.bot - 60));
    }
  }
  // wind streaks after a close call
  ctx.strokeStyle = 'rgba(247,243,234,.55)';
  ctx.lineWidth = 2;
  for (const g of S.gusts) { ctx.globalAlpha = 1 - g.age / 0.8; ctx.beginPath(); ctx.moveTo(X(g.x), Y(g.y)); ctx.lineTo(X(g.x + g.len), Y(g.y)); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // the sock
  const height = S.duck && onGround() ? R * 1.0 : R * 2;
  const cx = X(px);
  const cy = Y(S.y - height / 2);
  const s = X(R);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1 + S.squash * 1.2, (height / (R * 2)) * (1 - S.squash * 1.4));
  ctx.rotate(reducedMotion() ? 0 : Math.sin(S.spin * 0.5) * 0.25 + (onGround() ? 0 : -0.35));
  ctx.fillStyle = '#F7F3EA';
  ctx.beginPath();
  ctx.moveTo(-s * 0.45, -s);
  ctx.lineTo(s * 0.2, -s);
  ctx.lineTo(s * 0.2, s * 0.25);
  ctx.quadraticCurveTo(s * 1.0, s * 0.2, s * 1.0, s * 0.62);
  ctx.quadraticCurveTo(s * 1.0, s * 1.0, s * 0.5, s * 1.0);
  ctx.lineTo(-s * 0.2, s * 1.0);
  ctx.quadraticCurveTo(-s * 0.55, s * 0.95, -s * 0.45, s * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#E4573D';
  ctx.fillRect(-s * 0.45, -s * 0.78, s * 0.65, s * 0.2);
  ctx.fillRect(-s * 0.45, -s * 0.38, s * 0.65, s * 0.2);
  ctx.fillStyle = '#C9C2B2';
  ctx.beginPath(); ctx.arc(s * 0.62, s * 0.64, s * 0.26, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  for (const d of S.dust) {
    ctx.fillStyle = `rgba(200,150,100,${0.5 - d.age})`;
    ctx.beginPath(); ctx.arc(X(d.x), Y(d.y), X(3 + d.age * 8), 0, Math.PI * 2); ctx.fill();
  }
  for (const p of S.pops) {
    ctx.globalAlpha = 1 - p.age / 0.9;
    ctx.fillStyle = '#1B1A17';
    ctx.font = `800 ${Math.max(13, Math.round(X(18)))}px Outfit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(p.text, X(p.x), Y(p.y - p.age * 30));
    ctx.globalAlpha = 1;
  }
}

/* ---------- input ---------- */
const duckBtn = document.createElement('button');
duckBtn.type = 'button';
duckBtn.className = 'dt-duck';
duckBtn.textContent = 'Duck ▼';
duckBtn.setAttribute('aria-label', 'Duck (hold)');
stage.appendChild(duckBtn);
duckBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); sound.ensure(); setDuck(true); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) duckBtn.addEventListener(ev, () => setDuck(false));

let swipe = null;
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.ensure();
  swipe = { y: e.clientY, ducked: false };
  jump();
});
canvas.addEventListener('pointermove', (e) => {
  if (swipe && e.clientY - swipe.y > 30 && !swipe.ducked) { swipe.ducked = true; setDuck(true); }
});
window.addEventListener('pointerup', () => { if (swipe) { if (swipe.ducked) setDuck(false); releaseJump(); swipe = null; } });

document.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT') return;
  const isJump = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
  const isDuck = e.code === 'ArrowDown' || e.code === 'KeyS';
  if (!S.running && !ov.hidden && (e.code === 'Space' || e.code === 'Enter') && tag !== 'BUTTON') { e.preventDefault(); start(); return; }
  if (!S.running) return;
  if (isJump) { e.preventDefault(); if (!e.repeat) jump(); }
  if (isDuck) { e.preventDefault(); setDuck(true); }
});
document.addEventListener('keyup', (e) => {
  if (!S) return;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') releaseJump();
  if (e.code === 'ArrowDown' || e.code === 'KeyS') setDuck(false);
});
document.getElementById('restart').addEventListener('click', start);

S = fresh();
paintHud();
makeLoop(step).start();
if (ogMode) {
  S.running = true; S.tutor = false; S.dist = 900; S.score = 412; S.mult = 3;
  S.obs = [{ kind: 'chimney', x: 240, w: 26, top: GROUND - 50, bot: GROUND, scored: false }, { kind: 'line', x: 470, w: 64, top: -2000, bot: GROUND - 24, scored: false, flap: 1 }];
  S.y = GROUND - 70;
  S.vy = 0;
  setTimeout(() => { S.running = false; }, 60);
} else {
  panel(ov, { title: 'Runaway Sock', body: `Best <b>${getBest(SLUG)}</b>`, action: 'Play', onAction: start });
}

window.__game = {
  state: () => ({ running: S.running, over: S.over, score: Math.floor(S.score), dist: S.dist, mult: S.mult }),
  next: () => { const o = S.obs.find((q) => q.x + q.w > view.px - R); return o ? { kind: o.kind, dx: o.x - view.px } : null; },
  speed: () => S.speed,
};
