// Sum Rush: original quick math game by Shaad Dev Studio.
// Tap number tiles so they add up to the target before the clock runs out.
// Our twist: going over is not a dead end. The extra spills into the next sum as a head start,
// but it breaks your combo and costs time. A daily run uses the same tiles for everyone.
import { sound, bindSoundToggle, makeLoop, store, rng, hash, todayKey, reducedMotion, panel, hidePanel, announce, ogMode } from '/games/_shared/kit.js';

const SLUG = 'sum-rush';
const stage = document.getElementById('stage');
const elScore = document.getElementById('score');
const elBest = document.getElementById('best');
const elTime = document.getElementById('time');
const kBest = elBest.previousElementSibling;
bindSoundToggle(document.getElementById('sound'));

const COLS = 4;
const CELLS = 16;
const START_TIME = 60;
const today = todayKey();

stage.innerHTML = `
  <div class="sr">
    <div class="sr-modes" role="group" aria-label="Mode">
      <button type="button" class="sr-mode" data-mode="free">Free run</button>
      <button type="button" class="sr-mode" data-mode="daily">Daily run</button>
    </div>
    <div class="sr-top">
      <p class="sr-box sr-target"><span class="k">Target</span><span class="v" id="sr-target">0</span></p>
      <p class="sr-box sr-sum"><span class="k">Your sum</span><span class="v" id="sr-sum">0</span><span class="sr-carry" id="sr-carry"></span></p>
      <p class="sr-box sr-combo"><span class="k">Combo</span><span class="v" id="sr-combo">×1</span></p>
    </div>
    <div class="sr-bar" aria-hidden="true"><i id="sr-bar"></i></div>
    <div class="sr-grid" id="sr-grid" aria-label="Number tiles"></div>
    <p class="sr-msg" id="sr-msg" aria-hidden="true"></p>
  </div>
  <div class="overlay" id="ov" hidden></div>`;
const ov = stage.querySelector('#ov');
const grid = stage.querySelector('#sr-grid');
const elTarget = stage.querySelector('#sr-target');
const elSum = stage.querySelector('#sr-sum');
const elCarry = stage.querySelector('#sr-carry');
const elCombo = stage.querySelector('#sr-combo');
const elBar = stage.querySelector('#sr-bar');
const elMsg = stage.querySelector('#sr-msg');

let S;
let focusIdx = 0;

function fresh(mode) {
  const r = mode === 'daily' ? rng(hash(`${SLUG}:daily:${today}`)) : rng((Math.random() * 2 ** 32) >>> 0);
  const s = {
    mode, r, running: false, over: false, time: START_TIME, score: 0, hits: 0, combo: 1,
    tiles: [], picked: [], carry: 0, target: 0, idle: 0, nudge: null, uid: 0,
    tutor: !store.get(`${SLUG}:tutored`, false),
  };
  for (let i = 0; i < CELLS; i++) s.tiles.push({ v: 1 + Math.floor(r() * 9), id: s.uid++ });
  return s;
}

function bestKey() { return S.mode === 'daily' ? `best-daily-${today}` : 'best'; }
const getB = () => store.get(`${SLUG}:${bestKey()}`, 0) || 0;

/** Picks a target that some 2-4 tiles on the board really add up to (after the carried spill). */
function newTarget() {
  const size = S.hits < 4 ? 2 : S.hits < 10 ? 2 + Math.floor(S.r() * 2) : 3 + Math.floor(S.r() * 2);
  const idx = [...Array(CELLS).keys()].sort(() => S.r() - 0.5).slice(0, size);
  S.solution = idx;
  S.target = S.carry + idx.reduce((a, i) => a + S.tiles[i].v, 0);
  S.idle = 0;
  S.nudge = null;
}

function sum() { return S.carry + S.picked.reduce((a, i) => a + S.tiles[i].v, 0); }

function paint() {
  for (const b of stage.querySelectorAll('.sr-mode')) b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode));
  elTarget.textContent = S.target;
  elSum.textContent = sum();
  elCarry.textContent = S.carry ? `incl. +${S.carry} spill` : '';
  elCombo.textContent = `×${S.combo}`;
  elScore.textContent = S.score;
  kBest.textContent = S.mode === 'daily' ? 'Best today' : 'Best';
  elBest.textContent = Math.max(getB(), S.score);
  elTime.textContent = Math.ceil(S.time);
  elBar.style.transform = `scaleX(${Math.max(0, Math.min(1, S.time / START_TIME))})`;
  elBar.classList.toggle('is-low', S.time < 10);
  const btns = grid.children;
  if (btns.length !== CELLS) {
    grid.innerHTML = '';
    for (let i = 0; i < CELLS; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sr-tile';
      b.dataset.i = i;
      b.tabIndex = i === focusIdx ? 0 : -1;
      grid.appendChild(b);
    }
  }
  S.tiles.forEach((t, i) => {
    const b = grid.children[i];
    const order = S.picked.indexOf(i);
    if (b.dataset.id !== String(t.id)) {
      b.dataset.id = t.id;
      if (!reducedMotion() && S.running) { b.classList.remove('is-new'); void b.offsetWidth; b.classList.add('is-new'); }
    }
    b.innerHTML = `<span class="n">${t.v}</span>${order >= 0 ? `<span class="o">${order + 1}</span>` : ''}`;
    b.classList.toggle('is-picked', order >= 0);
    const hint = (S.tutor && S.hits === 0 && S.solution && S.solution.includes(i) && order < 0) || S.nudge === i;
    b.classList.toggle('is-hint', !!hint && S.running);
    b.setAttribute('aria-pressed', String(order >= 0));
    b.setAttribute('aria-label', `${t.v}${order >= 0 ? `, picked ${order + 1}` : ''}`);
    b.disabled = !S.running;
  });
}

function flash(text, kind) {
  elMsg.textContent = text;
  elMsg.className = `sr-msg is-${kind}`;
  if (!reducedMotion()) { void elMsg.offsetWidth; elMsg.classList.add('go'); }
}

function toggle(i) {
  if (!S.running) return;
  const at = S.picked.indexOf(i);
  if (at >= 0) {
    S.picked.splice(at, 1);
    sound.tone({ f: 300, dur: 0.06, vol: 0.18, type: 'triangle' });
  } else {
    S.picked.push(i);
    sound.tone({ f: 380 + Math.min(12, S.picked.length) * 60, dur: 0.07, vol: 0.25, type: 'square' });
  }
  S.idle = 0;
  S.nudge = null;
  const s = sum();
  if (s === S.target) exact();
  else if (s > S.target) spill(s - S.target);
  paint();
}

function clearPicked() {
  for (const i of S.picked) S.tiles[i] = { v: 1 + Math.floor(S.r() * 9), id: S.uid++ };
  S.picked = [];
}

function exact() {
  const used = S.picked.length + (S.carry ? 1 : 0);
  const pts = used * 10 * S.combo;
  S.score += pts;
  S.hits++;
  S.combo = Math.min(5, S.combo + 1);
  S.time = Math.min(99, S.time + 2);
  S.carry = 0;
  if (S.tutor) { S.tutor = false; store.set(`${SLUG}:tutored`, true); }
  flash(`✓ ${S.target}  +${pts}`, 'good');
  [523.3, 659.3, 784].forEach((f, k) => sound.tone({ f, dur: 0.22, delay: k * 0.05, vol: 0.3, type: 'triangle' }));
  announce(`Exact ${S.target}. Plus ${pts}.`);
  clearPicked();
  newTarget();
}

function spill(extra) {
  S.combo = 1;
  S.time = Math.max(0, S.time - 3);
  flash(`SPILL +${extra} carries`, 'spill');
  sound.tone({ f: 220, to: 140, dur: 0.25, vol: 0.35, type: 'sawtooth' });
  announce(`Over by ${extra}. ${extra} carries into the next sum.`);
  clearPicked();
  S.carry = extra;
  newTarget();
}

function start(mode = S ? S.mode : 'free') {
  S = fresh(mode);
  S.running = true;
  newTarget();
  hidePanel(ov);
  paint();
  focusTile(focusIdx);
  announce(`${mode === 'daily' ? 'Daily' : 'Free'} run started. Target ${S.target}.`);
}

function end() {
  S.running = false; S.over = true;
  const k = `${SLUG}:${bestKey()}`;
  const prev = store.get(k, 0) || 0;
  const isBest = S.score > prev;
  if (isBest) store.set(k, S.score);
  sound.tone({ f: 330, to: 160, dur: 0.6, vol: 0.35, type: 'triangle' });
  paint();
  panel(ov, {
    title: isBest && S.score > 0 ? 'New best!' : "Time's up",
    body: `Score <b>${S.score}</b> · ${S.hits} sums · Best <b>${Math.max(prev, S.score)}</b>`,
    action: 'Play again', onAction: () => start(S.mode),
  });
  announce(`Time's up. Score ${S.score}.`);
}

function focusTile(i) {
  focusIdx = (i + CELLS) % CELLS;
  [...grid.children].forEach((b, k) => { b.tabIndex = k === focusIdx ? 0 : -1; });
  if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.sr-grid')) grid.children[focusIdx].focus();
}

grid.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.sr-tile');
  if (!b || b.disabled) return;
  e.preventDefault();
  sound.ensure();
  focusIdx = Number(b.dataset.i);
  toggle(focusIdx);
});
grid.addEventListener('click', (e) => {
  // keyboard activation (Enter/Space) arrives as a click with detail 0; pointer taps are handled above
  const b = e.target.closest('.sr-tile');
  if (b && e.detail === 0) toggle(Number(b.dataset.i));
});
grid.addEventListener('keydown', (e) => {
  const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS };
  if (moves[e.key] !== undefined) {
    e.preventDefault();
    focusIdx = (focusIdx + moves[e.key] + CELLS) % CELLS;
    [...grid.children].forEach((b, k) => { b.tabIndex = k === focusIdx ? 0 : -1; });
    grid.children[focusIdx].focus();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Backspace' && S.running && S.picked.length) { e.preventDefault(); toggle(S.picked[S.picked.length - 1]); }
});
stage.querySelector('.sr-modes').addEventListener('click', (e) => {
  const m = e.target.closest('.sr-mode');
  if (!m) return;
  S = fresh(m.dataset.mode);
  newTarget();
  paint();
  panel(ov, { title: m.dataset.mode === 'daily' ? `Daily run · ${today}` : 'Free run', body: `Same 60 seconds${m.dataset.mode === 'daily' ? ', same tiles for everyone today' : ''}. Best <b>${getB()}</b>`, action: 'Start', onAction: () => start(m.dataset.mode) });
});
document.getElementById('restart').addEventListener('click', () => start(S.mode));

makeLoop((dt) => {
  if (!S.running) return;
  S.time -= dt;
  S.idle += dt;
  if (S.idle > 6 && S.nudge === null) {
    // stuck for 6 s: light up the next tile of a real solution
    const left = S.solution.filter((i) => !S.picked.includes(i));
    if (left.length && S.picked.every((i) => S.solution.includes(i))) { S.nudge = left[0]; paint(); }
  }
  if (S.time <= 0) { S.time = 0; end(); return; }
  elTime.textContent = Math.ceil(S.time);
  elBar.style.transform = `scaleX(${Math.max(0, S.time / START_TIME)})`;
  elBar.classList.toggle('is-low', S.time < 10);
}).start();

S = fresh(store.get(`${SLUG}:tutored`, false) ? 'free' : 'free');
newTarget();
paint();
if (ogMode) {
  S.running = true; S.score = 340; S.combo = 3; S.time = 41;
  S.picked = S.solution.slice(0, 1);
  paint();
  S.running = false;
  [...grid.children].forEach((b) => { b.disabled = false; });
} else {
  panel(ov, { title: 'Sum Rush', body: `Add tiles up to the target. Best <b>${getB()}</b>`, action: 'Play', onAction: () => start('free') });
}

window.__game = {
  state: () => ({ running: S.running, over: S.over, score: S.score, hits: S.hits, time: S.time, target: S.target, carry: S.carry, mode: S.mode }),
  solution: () => S.solution.slice(),
  setTime: (v) => { S.time = v; },
};
