// Shaad Dev Studio Originals: shared kit for the static games under /games/<slug>/.
// Original code by Shaad Dev Studio. No network calls, no tracking, no ads.
// Storage: localStorage only, keys prefixed "sds-originals:".

const PREFIX = 'sds-originals:';

export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const store = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(PREFIX + key);
      return v === null ? fallback : JSON.parse(v);
    } catch (_) {
      return fallback;
    }
  },
  set(key, value) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (_) { /* private mode */ }
  },
};

/** Best score for a game; returns true when `value` is a new best. */
export function submitBest(slug, value, key = 'best') {
  const prev = store.get(`${slug}:${key}`, 0) || 0;
  if (value > prev) { store.set(`${slug}:${key}`, value); return true; }
  return false;
}
export const getBest = (slug, key = 'best') => store.get(`${slug}:${key}`, 0) || 0;

/* ---------- Sound: synthesized with WebAudio, off by default, choice remembered ---------- */
let ctx = null;
let master = null;
export const sound = {
  get on() { return store.get('sound', false) === true; },
  set on(v) { store.set('sound', !!v); },
  ensure() {
    if (!this.on) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  },
  /** One enveloped oscillator note. */
  tone({ f = 440, to = null, type = 'sine', dur = 0.15, vol = 0.5, delay = 0, attack = 0.005 } = {}) {
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  },
  /** Short filtered noise burst (whoosh / thud). */
  noise({ dur = 0.2, vol = 0.3, from = 1200, to = 300, delay = 0 } = {}) {
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(from, t);
    flt.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t);
  },
};

/** Wires a sound toggle button (aria-pressed). */
export function bindSoundToggle(btn) {
  if (!btn) return;
  const paint = () => {
    btn.setAttribute('aria-pressed', String(sound.on));
    btn.querySelector('.lbl').textContent = sound.on ? 'Sound on' : 'Sound off';
    btn.classList.toggle('is-on', sound.on);
  };
  btn.addEventListener('click', () => {
    sound.on = !sound.on;
    paint();
    if (sound.on) sound.tone({ f: 660, to: 990, dur: 0.12, vol: 0.3 });
  });
  paint();
}

/* ---------- Loop: rAF with dt clamp, pauses when the tab is hidden ---------- */
export function makeLoop(step) {
  let raf = 0;
  let last = 0;
  let running = false;
  const frame = (t) => {
    if (!running) return;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    last = t;
    step(dt);
    raf = requestAnimationFrame(frame);
  };
  const api = {
    start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    get running() { return running; },
  };
  let wasRunning = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wasRunning = running; api.stop(); }
    else if (wasRunning) api.start();
  });
  return api;
}

/** Sizes a canvas to its CSS box at device pixel ratio; returns {w,h,dpr}. */
export function fitCanvas(canvas) {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const c2 = canvas.getContext('2d');
  c2.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h, dpr, ctx: c2 };
}

/** Deterministic RNG (mulberry32) and string hash, for seeded levels and daily puzzles. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function todayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Screen-reader announcement through the page's live region. */
export function announce(msg) {
  const el = document.getElementById('sr-live');
  if (el) { el.textContent = ''; setTimeout(() => { el.textContent = msg; }, 30); }
}

/** Overlay panel helper: shows title/body and one primary button. */
export function panel(el, { title, body = '', action = 'Play', onAction }) {
  el.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'panel-box';
  const h = document.createElement('p');
  h.className = 'panel-title';
  h.textContent = title;
  box.appendChild(h);
  if (body) {
    const b = document.createElement('p');
    b.className = 'panel-body';
    b.innerHTML = body;
    box.appendChild(b);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-primary';
  btn.textContent = action;
  btn.addEventListener('click', (e) => { e.stopPropagation(); hidePanel(el); onAction && onAction(); });
  box.appendChild(btn);
  el.appendChild(box);
  el.hidden = false;
  setTimeout(() => btn.focus({ preventScroll: true }), 30);
}
export function hidePanel(el) { el.hidden = true; el.innerHTML = ''; }

/** OG capture mode (?shot=og) used to render the social preview from the real game. */
export const ogMode = new URLSearchParams(location.search).get('shot') === 'og';
if (ogMode) document.documentElement.classList.add('og');
