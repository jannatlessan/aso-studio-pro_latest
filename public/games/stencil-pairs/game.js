// Stencil Pairs: original card-flip memory game by Shaad Dev Studio.
// Every pair is a paper cut-out and the stencil sheet it was cut from: find the two halves.
// Our twist: two matches in a row earn a short peek at one hidden pair, so streaks snowball.
import { sound, bindSoundToggle, store, reducedMotion, panel, hidePanel, announce, ogMode } from '/games/_shared/kit.js';

const SLUG = 'stencil-pairs';
const stage = document.getElementById('stage');
const elScore = document.getElementById('score');
const elBest = document.getElementById('best');
const elTears = document.getElementById('tears');
bindSoundToggle(document.getElementById('sound'));

// our own simple shapes, 0-100 view box; each has its own colour AND its own outline
const SHAPES = [
  { n: 'circle', c: '#E4573D', d: 'M50 14a36 36 0 1 0 0.01 0Z' },
  { n: 'triangle', c: '#2E7DD7', d: 'M50 12 88 84H12Z' },
  { n: 'diamond', c: '#1E9E6A', d: 'M50 8 90 50 50 92 10 50Z' },
  { n: 'star', c: '#E8A317', d: 'M50 8l11 27 29 2-22 19 7 28-25-15-25 15 7-28-22-19 29-2Z' },
  { n: 'heart', c: '#C2477A', d: 'M50 86 16 52a20 20 0 0 1 34-26 20 20 0 0 1 34 26Z' },
  { n: 'moon', c: '#6B5BD2', d: 'M62 10a40 40 0 1 0 28 62A32 32 0 0 1 62 10Z' },
  { n: 'drop', c: '#1C93A8', d: 'M50 8C66 34 80 48 80 64a30 30 0 0 1-60 0c0-16 14-30 30-56Z' },
  { n: 'leaf', c: '#5E9E2F', d: 'M14 86C14 40 40 14 88 12 86 60 60 86 14 86Z' },
  { n: 'bolt', c: '#D96B1E', d: 'M58 6 20 56h24l-6 38 42-54H56Z' },
  { n: 'hexagon', c: '#8A6D3B', d: 'M30 14h40l20 36-20 36H30L10 50Z' },
  { n: 'cross', c: '#B33A3A', d: 'M38 10h24v28h28v24H62v28H38V62H10V38h28Z' },
  { n: 'arch', c: '#3D6E8F', d: 'M14 90V50a36 36 0 0 1 72 0v40H64V52a14 14 0 0 0-28 0v38Z' },
];
const LEVELS = [
  { pairs: 3, cols: 3 }, { pairs: 4, cols: 4 }, { pairs: 6, cols: 4 }, { pairs: 8, cols: 4 },
  { pairs: 10, cols: 5 }, { pairs: 12, cols: 6 },
];

stage.innerHTML = '<div class="sp"><div class="sp-grid" id="sp-grid" aria-label="Cards"></div></div><div class="overlay" id="ov" hidden></div>';
const ov = stage.querySelector('#ov');
const grid = stage.querySelector('#sp-grid');

let S;
let focusIdx = 0;

function levelCfg(n) { return LEVELS[Math.min(LEVELS.length - 1, n - 1)]; }

function newRun() {
  S = { level: 1, score: 0, over: false, tutor: !store.get(`${SLUG}:tutored`, false) };
  loadLevel(1);
}

function loadLevel(n) {
  const cfg = levelCfg(n);
  const shapes = [...SHAPES].sort(() => Math.random() - 0.5).slice(0, cfg.pairs);
  const cards = [];
  shapes.forEach((sh, k) => {
    cards.push({ k, sh, kind: 'cut', up: false, done: false });
    cards.push({ k, sh, kind: 'stencil', up: false, done: false });
  });
  cards.sort(() => Math.random() - 0.5);
  Object.assign(S, { level: n, cfg, cards, open: [], lock: false, streak: 0, tears: cfg.pairs + 2, matched: 0, peek: null });
  focusIdx = 0;
  build();
  paintHud();
}

function svgFor(card) {
  const { sh, kind } = card;
  if (kind === 'cut') {
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${sh.d}" fill="${sh.c}" transform="translate(50 50) scale(.78) translate(-50 -50)"/><path d="${sh.d}" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="3" transform="translate(51.5 52) scale(.78) translate(-50 -50)"/></svg>`;
  }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="6" y="6" width="88" height="88" rx="8" fill="${sh.c}"/><path d="${sh.d}" fill="#FFFDF8" stroke="#1B1A17" stroke-width="2.5" stroke-dasharray="5 4" transform="translate(50 50) scale(.66) translate(-50 -50)"/></svg>`;
}

function build() {
  grid.style.setProperty('--cols', S.cfg.cols);
  grid.style.setProperty('--rows', Math.ceil(S.cards.length / S.cfg.cols));
  grid.innerHTML = '';
  S.cards.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sp-card';
    b.dataset.i = i;
    b.tabIndex = i === 0 ? 0 : -1;
    b.innerHTML = `<span class="sp-in"><span class="sp-back"></span><span class="sp-face sp-${c.kind}">${svgFor(c)}</span></span>`;
    grid.appendChild(b);
  });
  paintCards();
}

function hintIndex() {
  if (!S.tutor || S.matched > 0) return -1;
  if (!S.open.length) return 0;
  const o = S.cards[S.open[0]];
  return S.cards.findIndex((c, i) => i !== S.open[0] && c.k === o.k);
}

function paintCards() {
  const hint = hintIndex();
  S.cards.forEach((c, i) => {
    const b = grid.children[i];
    const shown = c.up || c.done || (S.peek && S.peek.includes(i));
    b.classList.toggle('is-up', !!shown);
    b.classList.toggle('is-done', c.done);
    b.classList.toggle('is-peek', !!(S.peek && S.peek.includes(i)) && !c.up && !c.done);
    b.classList.toggle('is-hint', i === hint);
    b.setAttribute('aria-label', shown ? `${c.sh.n} ${c.kind === 'cut' ? 'cut-out' : 'stencil'}${c.done ? ', matched' : ''}` : `Card ${i + 1}, face down`);
    b.disabled = c.done;
  });
}

function paintHud() {
  elScore.textContent = S.score;
  elBest.textContent = Math.max(store.get(`${SLUG}:best`, 0), S.score);
  elTears.textContent = S.tears;
}

function flip(i) {
  if (S.over || S.lock || !ov.hidden) return;
  const c = S.cards[i];
  if (!c || c.up || c.done) return;
  c.up = true;
  S.open.push(i);
  sound.noise({ dur: 0.07, vol: 0.18, from: 3000, to: 1500 });
  if (S.open.length === 2) {
    const [a, b] = S.open.map((j) => S.cards[j]);
    if (a.k === b.k) {
      a.done = b.done = true; a.up = b.up = false;
      S.open = [];
      S.matched++;
      S.streak++;
      const pts = 10 * S.streak;
      S.score += pts;
      if (S.tutor) { S.tutor = false; store.set(`${SLUG}:tutored`, true); }
      sound.tone({ f: 523.3, dur: 0.18, vol: 0.3, type: 'triangle' });
      sound.tone({ f: 784, dur: 0.25, vol: 0.25, delay: 0.07, type: 'triangle' });
      announce(`Match: ${a.sh.n}. Plus ${pts}.`);
      if (S.matched === S.cfg.pairs) { paintCards(); paintHud(); return levelClear(); }
      if (S.streak >= 2 && S.streak % 2 === 0) peek();
    } else {
      S.streak = 0;
      S.tears--;
      S.lock = true;
      sound.tone({ f: 200, to: 150, dur: 0.18, vol: 0.3, type: 'sawtooth' });
      announce(`No match. ${S.tears} tears left.`);
      setTimeout(() => {
        a.up = b.up = false;
        S.open = [];
        S.lock = false;
        paintCards();
        if (S.tears <= 0) gameOver();
      }, reducedMotion() ? 500 : 750);
    }
  }
  paintCards();
  paintHud();
}

function peek() {
  const hidden = S.cards.map((c, i) => (!c.done && !c.up ? i : -1)).filter((i) => i >= 0);
  if (!hidden.length) return;
  const first = hidden[Math.floor(Math.random() * hidden.length)];
  const mate = S.cards.findIndex((c, i) => i !== first && c.k === S.cards[first].k);
  S.peek = [first, mate];
  sound.tone({ f: 1046, dur: 0.12, vol: 0.2, delay: 0.25 });
  announce('Streak peek: one pair shows for a moment.');
  setTimeout(() => { S.peek = null; paintCards(); }, 1000);
}

function levelClear() {
  const bonus = S.tears * 5;
  S.score += bonus;
  if (S.score > store.get(`${SLUG}:best`, 0)) store.set(`${SLUG}:best`, S.score);
  paintHud();
  [523.3, 659.3, 784, 1046].forEach((f, k) => sound.tone({ f, dur: 0.25, delay: k * 0.07, vol: 0.28, type: 'triangle' }));
  panel(ov, {
    title: `Level ${S.level} clear`,
    body: `Spare tears bonus <b>+${bonus}</b> · Score <b>${S.score}</b>`,
    action: 'Next level', onAction: () => loadLevel(S.level + 1),
  });
}

function gameOver() {
  S.over = true;
  const prev = store.get(`${SLUG}:best`, 0);
  const isBest = S.score > prev;
  if (isBest) store.set(`${SLUG}:best`, S.score);
  sound.tone({ f: 260, to: 130, dur: 0.5, vol: 0.3, type: 'triangle' });
  paintHud();
  panel(ov, {
    title: isBest && S.score > 0 ? 'New best!' : 'Out of tears',
    body: `Reached level <b>${S.level}</b> · Score <b>${S.score}</b> · Best <b>${Math.max(prev, S.score)}</b>`,
    action: 'Play again', onAction: newRun,
  });
}

grid.addEventListener('click', (e) => {
  const b = e.target.closest('.sp-card');
  if (!b) return;
  sound.ensure();
  focusIdx = Number(b.dataset.i);
  flip(focusIdx);
});
grid.addEventListener('keydown', (e) => {
  const cols = S.cfg.cols;
  const n = S.cards.length;
  const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
  if (moves[e.key] === undefined) return;
  e.preventDefault();
  focusIdx = (focusIdx + moves[e.key] + n) % n;
  [...grid.children].forEach((b, k) => { b.tabIndex = k === focusIdx ? 0 : -1; });
  grid.children[focusIdx].focus();
});
document.getElementById('restart').addEventListener('click', () => { hidePanel(ov); newRun(); });

newRun();
if (ogMode) {
  loadLevel(4);
  [0, 3, 5, 6, 9, 12].forEach((i) => { S.cards[i].up = true; });
  const k0 = S.cards[1].k;
  S.cards.forEach((c) => { if (c.k === k0) c.done = true; });
  paintCards();
}

window.__game = {
  state: () => ({ level: S.level, score: S.score, tears: S.tears, matched: S.matched, pairs: S.cfg.pairs, over: S.over, lock: S.lock }),
  layout: () => S.cards.map((c) => c.k),
};
