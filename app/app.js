{
'use strict';
const D = window.TAROT_DATA;
const C = D.cards;
const byId = Object.fromEntries(C.map(c => [c.id, c]));
const SUITS = ['Wands', 'Cups', 'Swords', 'Pentacles'];
const RANKS = ['Ace','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Page','Knight','Queen','King'];
const ROMAN = ['0','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI'];
const view = document.getElementById('view');

/* ---------- utilities ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const O = o => o === 'u' ? 'Upright' : 'Reversed';
const flip = o => o === 'u' ? 'r' : 'u';
const kw = (c, o) => (o === 'u' ? c.keywords_upright : c.keywords_reversed).join('; ');
const bank = (c, o) => o === 'u' ? c.bank_upright : c.bank_reversed;
const show = t => esc(t).replace(/\[(this card|This card)\]/g, '<em>$1</em>');
const unmask = (t, c) => t.replace(/\[this card\]/g, 'the ' + c.name.replace(/^The /, '')).replace(/\[This card\]/g, (c.name.startsWith('The ') ? c.name : 'The ' + c.name));
const paras = list => list.flatMap(p => p.split(/ (?=(?:Compare|Contrast|Note|Note Also):)/));
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const K = { stats: 'ht.stats.v1', leit: 'ht.leitner.v1', prefs: 'ht.prefs.v1', exams: 'ht.exams.v1', exam: 'ht.exam.v1' };
let stats = store.get(K.stats, {});
let leit = store.get(K.leit, {});
let prefs = Object.assign({ scope: 'minor', orient: 'both', types: null, count: 20, adaptive: true, fscope: 'minor', forient: 'both' }, store.get(K.prefs, {}));

function record(key, ok) {
  const s = stats[key] || (stats[key] = { n: 0, c: 0, t: 0 });
  s.n++; if (ok) s.c++; s.t = Date.now();
  store.set(K.stats, stats);
}
const acc = key => { const s = stats[key]; return s ? (s.c + 1) / (s.n + 2) : 0.5; };

/* ---------- scopes ---------- */
const SCOPES = [
  ['all', 'All 78 cards', c => true],
  ['major', 'Major Arcana', c => c.arcana === 'Major'],
  ['minor', 'Minor Arcana', c => c.arcana === 'Minor'],
  ['wands', 'Wands', c => c.suit === 'Wands'],
  ['cups', 'Cups', c => c.suit === 'Cups'],
  ['swords', 'Swords', c => c.suit === 'Swords'],
  ['pentacles', 'Pentacles', c => c.suit === 'Pentacles'],
  ['pips', 'Minor pips (Ace–Ten)', c => c.arcana === 'Minor' && !c.court],
  ['courts', 'Court cards', c => c.court],
];
const scopeFn = id => (SCOPES.find(s => s[0] === id) || SCOPES[0])[2];
const ORIENTS = [['both', 'Upright + reversed'], ['u', 'Upright only'], ['r', 'Reversed only']];
const areaOf = c => c.arcana === 'Major' ? 'Major Arcana' : c.suit;

/* ---------- similar cards (for distractors) ---------- */
function similar(card, n, pool) {
  pool = (pool || C).filter(x => x.id !== card.id);
  const score = x => {
    if (card.arcana === 'Major') return x.arcana === 'Major' ? 10 - Math.min(9, Math.abs(x.number - card.number) / 2) + Math.random() * 6 : Math.random() * 2;
    if (x.arcana === 'Major') return Math.random() * 2;
    let s = Math.random() * 5;
    if (x.suit === card.suit) s += 6 - Math.min(5, Math.abs(x.number - card.number));
    if (x.rank === card.rank) s += 6;
    if (x.court === card.court) s += 2;
    return s;
  };
  return pool.map(x => [score(x), x]).sort((a, b) => b[0] - a[0]).slice(0, n).map(p => p[1]);
}

/* ---------- question generators ---------- */
function mkOpts(correct, distract) {
  const seen = new Set([correct]); const ds = [];
  for (const d of distract) if (d && !seen.has(d)) { seen.add(d); ds.push(d); }
  const opts = shuffle([correct, ...ds.slice(0, 3)]);
  return { options: opts, answer: opts.indexOf(correct) };
}
function pickSentence(c, o, { noOrient = false, minLen = 0, meaning = false } = {}) {
  let b = bank(c, o).filter(s => (!noOrient || !s.orient) && s.t.length >= minLen);
  if (meaning && b.some(s => s.m)) b = b.filter(s => s.m);
  if (!b.length) return null;
  const core = b.filter(s => s.core);
  return (core.length && Math.random() < 0.6 ? pick(core) : pick(b)).t;
}
const deMask = t => t.replace(/\[this card\]/g, 'this card').replace(/\[This card\]/g, 'This card');

const TYPES = {
  kw2card: {
    label: 'Keywords → card', desc: 'See a keyword set, name the card',
    make(c, o) {
      const sims = similar(c, 6);
      const { options, answer } = mkOpts(c.name, sims.map(s => s.name));
      return { stem: `Which card, ${O(o).toLowerCase()}, carries these keywords?`, quote: kw(c, o), options, answer, art: 'back', artO: o };
    }
  },
  card2kw: {
    label: 'Card → keywords', desc: 'See a card, pick its keywords (own opposite orientation is a trap)',
    make(c, o) {
      const sims = similar(c, 4);
      const { options, answer } = mkOpts(kw(c, o), [kw(c, flip(o)), kw(sims[0], o), kw(sims[1], o), kw(sims[2], o)]);
      return { stem: `What are the ${O(o).toLowerCase()} keywords for the ${c.name}?`, options, answer, art: 'card', artO: o };
    }
  },
  kwOrient: {
    label: 'Keywords → card + orientation', desc: 'Decide both the card and whether it is upright or reversed',
    make(c, o) {
      const sims = similar(c, 3);
      const L = (x, oo) => `${x.name} — ${O(oo)}`;
      const { options, answer } = mkOpts(L(c, o), [L(c, flip(o)), L(sims[0], o), L(sims[1], flip(o)), L(sims[2], o)]);
      return { stem: 'In the book’s keyword tables, which card and orientation do these keywords belong to?', quote: kw(c, o), options, answer, art: 'back', artO: 'u' };
    }
  },
  oneKw: {
    label: 'Upright or reversed keyword?', desc: 'One keyword: is it the card’s upright or reversed meaning?',
    make(c, o) {
      const other = new Set((o === 'u' ? c.keywords_reversed : c.keywords_upright).map(x => x.toLowerCase()));
      const mine = (o === 'u' ? c.keywords_upright : c.keywords_reversed).filter(x => !other.has(x.toLowerCase()));
      if (!mine.length) return null;
      const k = pick(mine);
      return { stem: `For the ${c.name}, is “${k}” an upright or a reversed keyword?`, options: ['Upright', 'Reversed'], answer: o === 'u' ? 0 : 1, art: 'card', artO: 'hide', fixed: true };
    }
  },
  meaning: {
    label: 'What does it mean?', desc: 'Pick the book’s interpretation for a card in a given orientation',
    make(c, o) {
      const M = { noOrient: true, minLen: 40, meaning: true };
      const right = pickSentence(c, o, M) || pickSentence(c, o);
      const trap = pickSentence(c, flip(o), M);
      const sims = similar(c, 4);
      const ds = [trap, ...sims.map(s => pickSentence(s, Math.random() < .7 ? o : flip(o), M))].filter(Boolean).map(deMask);
      if (!right || ds.length < 3) return null;
      const { options, answer } = mkOpts(deMask(right), ds);
      return { stem: `According to the book, what does the ${c.name} indicate when it appears ${O(o).toLowerCase()}?`, options, answer, art: 'card', artO: o, src: right };
    }
  },
  passage2card: {
    label: 'Book passage → card', desc: 'Read a line from the Cyclopedia and name the card',
    make(c, o) {
      const s = pickSentence(c, o, { minLen: 70 }) || pickSentence(c, o);
      if (!s) return null;
      const sims = similar(c, 6);
      const { options, answer } = mkOpts(c.name, sims.map(x => x.name));
      return { stem: `Which card is the book describing here? (The card is ${O(o).toLowerCase()}.)`, quote: s, options, answer, art: 'back', artO: o, src: s };
    }
  },
  passageOrient: {
    label: 'Passage → upright or reversed?', desc: 'A line about a named card: is it from the upright or reversed meaning?',
    make(c, o) {
      const s = pickSentence(c, o, { noOrient: true, minLen: 45 });
      if (!s) return null;
      return { stem: `The book says this about the ${c.name}. Is it describing the card upright or reversed?`, quote: s, options: ['Upright', 'Reversed'], answer: o === 'u' ? 0 : 1, art: 'card', artO: 'hide', fixed: true, src: s };
    }
  },
  imagery: {
    label: 'Imagery → card', desc: 'Identify a card from its Rider-Waite-Smith imagery as described in the book',
    upOnly: true,
    make(c) {
      if (!c.img_masked || c.img_masked.length < 40) return null;
      const sims = similar(c, 6);
      const { options, answer } = mkOpts(c.name, sims.map(x => x.name));
      return { stem: 'Which card shows this imagery?', quote: c.img_masked, options, answer, art: 'back', artO: 'u' };
    }
  },
  element: {
    label: 'Major Arcana elements', desc: 'Which classical element governs each Major Arcana card',
    upOnly: true, majorOnly: true,
    make(c) {
      if (c.arcana !== 'Major' || c.number === 20) return null;
      const els = ['Fire', 'Water', 'Air', 'Earth'];
      return { stem: `Which classical element does the book assign to ${c.name}?`, options: els, answer: els.indexOf(c.element), art: 'card', artO: 'u', fixed: true };
    }
  },
};
const SUIT_FIELDS = ['Classical Element','Fundamental Energy','Astrological Signs','Animal Symbolism','Success Factor','Prevailing Character Traits','Personal Issue Attribution','Quality','Season','Cardinal Direction','Moon Phase','Social Hierarchy','Armament','Angel Representative','Gospel','Activating Colors','Activating Minerals'];
TYPES.suit = {
  label: 'Suit correspondences', desc: 'Element, season, direction, signs and other suit attributes',
  suitQ: true,
  make() {
    const s = pick(SUITS), f = pick(SUIT_FIELDS), val = D.suits[s].table[f];
    if (!val) return null;
    if (Math.random() < .5) {
      const opts = SUITS.map(x => D.suits[x].table[f]);
      if (new Set(opts).size < 4) return null;
      const o = shuffle(SUITS);
      return { stem: `In the book’s correspondence table, what is the ${f.toLowerCase()} of the suit of ${s}?`, options: o.map(x => D.suits[x].table[f]), answer: o.indexOf(s), art: 'suit', suit: s, area: 'Suits & elements', key: 'suit|' + s, fixed: false };
    }
    return { stem: `Which suit has this ${f.toLowerCase()}: “${val}”?`, options: SUITS.slice(), answer: SUITS.indexOf(s), art: 'suit', suit: null, area: 'Suits & elements', key: 'suit|' + s, fixed: true, suitAns: s };
  }
};
const TYPE_IDS = Object.keys(TYPES);

function makeQuestion(c, o, typeIds) {
  for (let tries = 0; tries < 12; tries++) {
    const t = pick(typeIds);
    const T = TYPES[t];
    if (T.suitQ) { const q = T.make(); if (q) return Object.assign(q, { type: t }); continue; }
    if (T.majorOnly && c.arcana !== 'Major') continue;
    const oo = T.upOnly ? 'u' : o;
    const q = T.make(c, oo);
    if (q) return Object.assign(q, { type: t, card: c.id, o: oo, key: `${c.id}|${oo}`, area: areaOf(c) });
  }
  const q = TYPES.card2kw.make(c, o);
  return Object.assign(q, { type: 'card2kw', card: c.id, o, key: `${c.id}|${o}`, area: areaOf(c) });
}

function pairPool(scope, orient) {
  const cards = C.filter(scopeFn(scope));
  const os = orient === 'both' ? ['u', 'r'] : [orient];
  return cards.flatMap(c => os.map(o => [c, o]));
}
function weightedPick(pairs, adaptive, avoid) {
  const w = pairs.map(([c, o]) => {
    let x = 1;
    const k = `${c.id}|${o}`;
    if (adaptive) { const s = stats[k]; x *= s ? 1 + 4 * (1 - acc(k)) : 2.2; }
    if (avoid && avoid.has(k)) x *= 0.05;
    return x;
  });
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pairs.length; i++) { r -= w[i]; if (r <= 0) return pairs[i]; }
  return pairs[pairs.length - 1];
}
function enabledTypes(scope, types) {
  let t = (types && types.length ? types : TYPE_IDS).filter(id => TYPES[id]);
  const hasMajor = C.filter(scopeFn(scope)).some(c => c.arcana === 'Major');
  const hasMinor = C.filter(scopeFn(scope)).some(c => c.arcana === 'Minor');
  t = t.filter(id => !(TYPES[id].majorOnly && !hasMajor) && !(TYPES[id].suitQ && !hasMinor));
  return t.length ? t : ['card2kw'];
}

/* ---------- card art ---------- */
const SKY = { Wands: '#f2c230', Cups: '#7fb2e5', Swords: '#b9c4d6', Pentacles: '#e8d36a', Major: '#f2c230' };
const SYM = {
  Wands: s => `<g transform="scale(${s})"><rect x="-3.5" y="-26" width="7" height="52" rx="3" fill="#8a5a2b" stroke="#17131c" stroke-width="1.5"/><path d="M3 -16 q9 -4 10 -11 q-8 1 -10 7z M-3 2 q-9 -3 -11 -10 q8 0 11 6z M3 14 q8 -2 10 -9 q-8 0 -10 5z" fill="#3f9a4a" stroke="#17131c" stroke-width="1"/></g>`,
  Cups: s => `<g transform="scale(${s})"><path d="M-16 -22 h32 q0 22 -16 26 q-16 -4 -16 -26z" fill="#e3b23c" stroke="#17131c" stroke-width="1.6"/><rect x="-2.5" y="4" width="5" height="12" fill="#e3b23c" stroke="#17131c" stroke-width="1.4"/><path d="M-11 22 q11 -8 22 0z" fill="#e3b23c" stroke="#17131c" stroke-width="1.4"/></g>`,
  Swords: s => `<g transform="scale(${s})"><path d="M0 -30 l4 6 v30 h-8 v-30z" fill="#e8ecf2" stroke="#17131c" stroke-width="1.5"/><rect x="-12" y="6" width="24" height="5" rx="2" fill="#e3b23c" stroke="#17131c" stroke-width="1.4"/><rect x="-2.5" y="11" width="5" height="13" fill="#8a5a2b" stroke="#17131c" stroke-width="1.3"/><circle cy="27" r="3.5" fill="#e3b23c" stroke="#17131c" stroke-width="1.2"/></g>`,
  Pentacles: s => `<g transform="scale(${s})"><circle r="20" fill="#e3b23c" stroke="#17131c" stroke-width="1.8"/><circle r="15.5" fill="none" stroke="#17131c" stroke-width="1"/><path d="${starPath(5, 14, 5.4, -90)}" fill="none" stroke="#17131c" stroke-width="1.4"/></g>`,
};
function starPath(n, R, r, rot) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (rot + i * 180 / n) * Math.PI / 180, rr = i % 2 ? r : R;
    d += (i ? 'L' : 'M') + (rr * Math.cos(a)).toFixed(1) + ' ' + (rr * Math.sin(a)).toFixed(1);
  }
  return d + 'Z';
}
const PIP_LAYOUT = {
  1: [[0, 0]], 2: [[0, -45], [0, 45]], 3: [[0, -60], [0, 0], [0, 60]], 4: [[-35, -40], [35, -40], [-35, 40], [35, 40]],
  5: [[-35, -55], [35, -55], [0, 0], [-35, 55], [35, 55]], 6: [[-35, -60], [35, -60], [-35, 0], [35, 0], [-35, 60], [35, 60]],
  7: [[-35, -70], [35, -70], [0, -35], [-35, 0], [35, 0], [-35, 70], [35, 70]],
  8: [[-35, -75], [35, -75], [-35, -25], [35, -25], [-35, 25], [35, 25], [-35, 75], [35, 75]],
  9: [[-45, -75], [0, -75], [45, -75], [-45, 0], [0, 0], [45, 0], [-45, 75], [0, 75], [45, 75]],
  10: [[-45, -85], [0, -85], [45, -85], [-25, -30], [25, -30], [-45, 25], [0, 25], [45, 25], [-25, 80], [25, 80]],
};
function figure(rank, suit) {
  const robe = { Wands: '#c2182b', Cups: '#22509e', Swords: '#5b6577', Pentacles: '#3f7a3a' }[suit];
  const hat = rank === 'King' || rank === 'Queen'
    ? `<path d="M-14 -62 l4 -12 l5 8 l5 -10 l5 10 l5 -8 l4 12z" fill="#e3b23c" stroke="#17131c" stroke-width="1.4"/>`
    : rank === 'Knight' ? `<path d="M-14 -60 q14 -22 28 0z" fill="#9aa3b2" stroke="#17131c" stroke-width="1.4"/><path d="M8 -74 q10 -6 14 4" fill="none" stroke="#c2182b" stroke-width="3"/>`
    : `<path d="M-15 -60 q15 -12 30 0 q-6 -12 -15 -12 q-9 0 -15 12z" fill="#c2182b" stroke="#17131c" stroke-width="1.2"/>`;
  const body = rank === 'Queen' ? 'M-30 70 q8 -60 18 -100 h24 q10 40 18 100z' : 'M-24 70 q4 -60 12 -100 h24 q8 40 12 100z';
  return `<g transform="translate(0 20)"><path d="${body}" fill="${robe}" stroke="#17131c" stroke-width="1.8"/><circle cy="-46" r="14" fill="#f4d9b8" stroke="#17131c" stroke-width="1.6"/>${hat}<g transform="translate(34 -12)">${SYM[suit](0.85)}</g></g>`;
}
const MAJOR_ART = [
  () => `<circle cx="-40" cy="-80" r="18" fill="#fff" stroke="#17131c" stroke-width="1.5"/><path d="M-70 110 L30 110 L70 40 L70 110" fill="#c9b9a1" stroke="#17131c" stroke-width="1.6"/><circle cy="0" r="12" fill="#f4d9b8" stroke="#17131c" stroke-width="1.5"/><path d="M-14 12 h28 l10 60 h-48z" fill="#2f7d4a" stroke="#17131c" stroke-width="1.6"/><circle cx="-26" cy="40" r="5" fill="#fff" stroke="#17131c"/>`,
  () => lemn(-70) + `<rect x="-60" y="40" width="120" height="16" fill="#8a5a2b" stroke="#17131c" stroke-width="1.6"/><path d="M0 -40 v70" stroke="#fff" stroke-width="6"/><path d="M0 -40 v70" stroke="#17131c" stroke-width="1" fill="none"/>`,
  () => `<rect x="-62" y="-90" width="22" height="180" fill="#17131c"/><rect x="40" y="-90" width="22" height="180" fill="#fff" stroke="#17131c" stroke-width="1.6"/><text x="-51" y="-60" font-size="16" fill="#fff" text-anchor="middle" font-family="Cinzel">B</text><text x="51" y="-60" font-size="16" text-anchor="middle" font-family="Cinzel">J</text><path d="${crescent(28)}" fill="#e8ecf2" stroke="#17131c" stroke-width="1.5" transform="translate(0 50)"/>`,
  () => `<circle cy="-20" r="34" fill="none" stroke="#17131c" stroke-width="7"/><path d="M0 14 v60 M-24 48 h48" stroke="#17131c" stroke-width="7"/>`,
  () => `<path d="M-50 90 v-110 q50 -40 100 0 v110z" fill="#9aa3b2" stroke="#17131c" stroke-width="2"/><path d="M-40 -60 q-30 -10 -24 20 M40 -60 q30 -10 24 20" fill="none" stroke="#17131c" stroke-width="5"/>`,
  () => `<path d="M0 -90 v180 M-30 -60 h60 M-40 -30 h80 M-50 0 h100" stroke="#e3b23c" stroke-width="9"/><path d="M0 -90 v180 M-30 -60 h60 M-40 -30 h80 M-50 0 h100" stroke="#17131c" stroke-width="1.2"/>`,
  () => `<circle cy="-60" r="26" fill="#f2c230" stroke="#17131c" stroke-width="1.6"/><path d="M-45 90 v-70 q0 -16 10 -16 q10 0 10 16 v70z M45 90 v-70 q0 -16 -10 -16 q-10 0 -10 16 v70z" fill="#f4d9b8" stroke="#17131c" stroke-width="1.6"/>`,
  () => `<path d="M-60 -40 h120 l-10 -20 h-100z" fill="#22509e" stroke="#17131c" stroke-width="1.6"/><path d="${starPath(6, 14, 6, -90)}" fill="#f2c230" stroke="#17131c" transform="translate(0 -55)"/><rect x="-50" y="-40" width="100" height="90" fill="#9aa3b2" stroke="#17131c" stroke-width="1.8"/><path d="M-50 70 q-20 -20 0 -20 h20 v20z M50 70 q20 -20 0 -20 h-20 v20z" fill="#fff" stroke="#17131c" stroke-width="1.4"/>`,
  () => lemn(-70) + `<path d="M-10 60 q-46 -30 -20 -60 q20 -20 30 10 q10 -30 30 -10 q26 30 -40 60z" fill="#e9a23b" stroke="#17131c" stroke-width="1.8"/>`,
  () => `<path d="M-30 -80 l20 0 l0 30 h-20z" fill="#e3b23c" stroke="#17131c" stroke-width="1.6"/><path d="${starPath(6, 9, 4, -90)}" fill="#fff" stroke="#17131c" transform="translate(-20 -65)"/><path d="M-20 -50 v4 M10 -60 q30 0 30 40 l10 120 h-80 l20 -120z" fill="#7d8896" stroke="#17131c" stroke-width="1.6"/>`,
  () => `<circle r="70" fill="#e9a23b" stroke="#17131c" stroke-width="2"/><circle r="50" fill="none" stroke="#17131c" stroke-width="1.5"/><circle r="12" fill="#fff" stroke="#17131c" stroke-width="1.5"/>${[0, 45, 90, 135].map(a => `<path d="M0 -70 V70" transform="rotate(${a})" stroke="#17131c" stroke-width="1.8"/>`).join('')}`,
  () => `<path d="M0 -80 v150 M-60 -50 h120" stroke="#17131c" stroke-width="5"/><path d="M-60 -50 l-22 50 h44z M60 -50 l-22 50 h44z" fill="#e3b23c" stroke="#17131c" stroke-width="1.6"/><path d="M-82 0 q22 20 44 0 M38 0 q22 20 44 0" fill="#e3b23c" stroke="#17131c" stroke-width="1.6"/>`,
  () => `<path d="M-60 -90 h120 M-50 -90 v180 M50 -90 v180" stroke="#2f7d4a" stroke-width="10"/><circle cy="60" r="14" fill="#f4d9b8" stroke="#17131c" stroke-width="1.6"/><path d="M-14 46 l4 -100 h20 l4 100z" fill="#c2182b" stroke="#17131c" stroke-width="1.6" transform="rotate(180 0 0) translate(0 -20)"/>`,
  () => `<path d="${starPath(5, 46, 22, -90)}" fill="#fff" stroke="#17131c" stroke-width="2"/><circle r="14" fill="#e3b23c" stroke="#17131c" stroke-width="1.5"/>`,
  () => `<path d="M-46 -40 h30 q0 30 -15 34 q-15 -4 -15 -34z M16 10 h30 q0 30 -15 34 q-15 -4 -15 -34z" fill="#e3b23c" stroke="#17131c" stroke-width="1.6"/><path d="M-26 -10 q20 10 48 22" fill="none" stroke="#3b77c2" stroke-width="5"/>`,
  () => `<path d="${starPath(5, 48, 19, 90)}" fill="none" stroke="#fff" stroke-width="6"/><path d="${starPath(5, 48, 19, 90)}" fill="none" stroke="#17131c" stroke-width="1.6"/>`,
  () => `<path d="M-30 100 v-160 l30 -20 l30 20 v160z" fill="#9aa3b2" stroke="#17131c" stroke-width="2"/><path d="M-36 -66 l-6 -16 h84 l-6 16z" fill="#e3b23c" stroke="#17131c" stroke-width="1.6"/><path d="M60 -100 l-30 40 h20 l-30 40" fill="none" stroke="#fff" stroke-width="7"/><path d="M60 -100 l-30 40 h20 l-30 40" fill="none" stroke="#17131c" stroke-width="1.5"/><path d="M-12 -30 h24 v30 h-24z M-12 30 h24 v30 h-24z" fill="#f2c230" stroke="#17131c" stroke-width="1.2"/>`,
  () => `<path d="${starPath(8, 44, 18, -90)}" fill="#f2c230" stroke="#17131c" stroke-width="2"/>${[[-60, -70], [60, -70], [-60, 60], [60, 60], [0, 85]].map(([x, y]) => `<path d="${starPath(8, 10, 4, -90)}" fill="#fff" stroke="#17131c" transform="translate(${x} ${y})"/>`).join('')}`,
  () => `<path d="${crescent(56)}" fill="#e8ecf2" stroke="#17131c" stroke-width="2" transform="translate(0 -20)"/><path d="M-70 100 l20 -60 h14 l-14 60z M70 100 l-20 -60 h-14 l14 60z" fill="#9aa3b2" stroke="#17131c" stroke-width="1.4"/>`,
  () => `<g>${Array.from({ length: 16 }, (_, i) => `<path d="M0 -50 L6 -84 L-6 -84Z" fill="#e9a23b" stroke="#17131c" stroke-width="1" transform="rotate(${i * 22.5})"/>`).join('')}</g><circle r="46" fill="#f2c230" stroke="#17131c" stroke-width="2"/>`,
  () => `<path d="M-60 -30 l100 -40 l10 18 l-100 30z" fill="#e3b23c" stroke="#17131c" stroke-width="1.8"/><rect x="-60" y="-14" width="120" height="14" fill="#fff" stroke="#c2182b" stroke-width="3"/><path d="M-50 100 v-50 h100 v50" fill="#9aa3b2" stroke="#17131c" stroke-width="1.6"/>`,
  () => `<ellipse rx="56" ry="86" fill="none" stroke="#2f7d4a" stroke-width="12"/><ellipse rx="56" ry="86" fill="none" stroke="#17131c" stroke-width="1.4"/><path d="M-6 -30 q20 30 0 60" fill="none" stroke="#c2182b" stroke-width="6"/><circle cy="-46" r="11" fill="#f4d9b8" stroke="#17131c" stroke-width="1.4"/>`,
];
function lemn(y) { return `<path d="M0 ${y} c-12 -14 -34 -14 -34 0 s22 14 34 0 s34 -14 34 0 s-22 14 -34 0" fill="none" stroke="#17131c" stroke-width="4" transform="translate(0 0)"/>`; }
function crescent(r) { return `M0 ${-r} A${r} ${r} 0 1 0 0 ${r} A${r * 0.72} ${r} 0 1 1 0 ${-r}Z`; }

function cardSVG(c, o, opts = {}) {
  const rev = o === 'r';
  const sky = SKY[c.arcana === 'Major' ? 'Major' : c.suit];
  let motif = '';
  if (c.arcana === 'Major') motif = MAJOR_ART[c.number]();
  else if (c.court) motif = figure(c.rank, c.suit);
  else {
    const n = c.number, s = n === 1 ? 2.1 : n <= 3 ? 1.15 : n <= 6 ? 0.95 : 0.8;
    motif = (n === 1 ? `<ellipse cx="-30" cy="-60" rx="34" ry="16" fill="#fff" stroke="#17131c" stroke-width="1.5"/>` : '') + PIP_LAYOUT[n].map(([x, y]) => `<g transform="translate(${x} ${y})">${SYM[c.suit](s)}</g>`).join('');
  }
  const top = c.arcana === 'Major' ? ROMAN[c.number] : (c.court ? '' : ROMAN[c.number]);
  const name = c.name.replace(/^The /, 'The ').toUpperCase();
  const fs = name.length > 16 ? 11 : 13;
  const label = esc(`${c.name}${o === 'hide' ? '' : ', ' + O(o).toLowerCase()}`);
  return `<svg viewBox="0 0 200 340" role="img" aria-label="${label}"><g${rev ? ' transform="rotate(180 100 170)"' : ''}>
  <rect x="2" y="2" width="196" height="336" rx="12" fill="#fffdf6" stroke="#17131c" stroke-width="3"/>
  <rect x="14" y="34" width="172" height="252" fill="${sky}" stroke="#17131c" stroke-width="2"/>
  <path d="M14 250 q86 -24 172 0 v36 h-172z" fill="#cfe0a8" stroke="#17131c" stroke-width="1.2" opacity=".9"/>
  <g transform="translate(100 160)">${motif}</g>
  <text x="100" y="25" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="16" fill="#17131c">${top}</text>
  <rect x="14" y="296" width="172" height="30" fill="#fffdf6" stroke="#17131c" stroke-width="1.5"/>
  <text x="100" y="316" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="${fs}" fill="#17131c">${esc(name)}</text></g></svg>`;
}
function backSVG(o) {
  const stars = Array.from({ length: 16 }, (_, i) => `<path d="${starPath(4, 6, 2, 0)}" fill="#f2c230" transform="translate(${30 + (i % 4) * 47} ${60 + Math.floor(i / 4) * 70})"/>`).join('');
  const arrow = o === 'r' ? 'Reversed' : o === 'u' ? 'Upright' : '';
  return `<svg viewBox="0 0 200 340" role="img" aria-label="Face-down card${arrow ? ', ' + arrow.toLowerCase() : ''}"><rect x="2" y="2" width="196" height="336" rx="12" fill="#2a1f45" stroke="#17131c" stroke-width="3"/><rect x="12" y="12" width="176" height="316" rx="8" fill="none" stroke="#f2c230" stroke-width="2"/>${stars}<circle cx="100" cy="170" r="42" fill="#2a1f45" stroke="#f2c230" stroke-width="3"/><text x="100" y="188" text-anchor="middle" font-family="Cinzel,serif" font-size="50" font-weight="700" fill="#f2c230">?</text>${arrow ? `<text x="100" y="312" text-anchor="middle" font-family="Inter,sans-serif" font-size="15" font-weight="700" fill="#fffdf6">${arrow}</text>` : ''}</svg>`;
}
function suitSVG(s) {
  if (!s) return backSVG('');
  const ace = C.find(c => c.suit === s && c.rank === 'Ace');
  return cardSVG(ace, 'u');
}
function artFor(q) {
  if (q.art === 'back') return backSVG(q.artO);
  if (q.art === 'suit') return suitSVG(q.suit);
  if (q.art === 'card') return cardSVG(byId[q.card], q.artO === 'hide' ? 'u' : q.artO) + (q.artO === 'hide' ? '<p class="muted" style="text-align:center;margin:.4em 0 0;font-size:14px">Orientation hidden</p>' : '');
  return '';
}

/* ---------- explanations ---------- */
function explain(q) {
  if (q.type === 'suit') {
    const suit = q.suit || q.suitAns;
    const t = D.suits[suit].table;
    return `<p><b>Suit of ${esc(suit)}</b>: ${esc(t['Classical Element'])}, ${esc(t['Fundamental Energy'])}; ${esc(t['Season'])}, ${esc(t['Cardinal Direction'])}; signs ${esc(t['Astrological Signs'])}.</p><p><a href="#suit-${suit.toLowerCase()}">See the full ${esc(suit)} correspondence table</a></p>`;
  }
  const c = byId[q.card];
  const src = q.src ? `<p><b>From the book (${O(q.o).toLowerCase()}):</b> “${esc(unmask(q.src, c))}”</p>` : '';
  const sum = `<p><b>${O(q.o)} in short:</b> ${esc(q.o === 'u' ? c.summary_upright : c.summary_reversed)}</p>`;
  const el = c.arcana === 'Major' ? `<p class="muted">Element: ${esc(c.element)} (${esc(c.polarity)})${c.numbers ? '; relevant number(s): ' + esc(c.numbers) : ''}.</p>` : `<p class="muted">Suit of ${esc(c.suit)}: element ${esc(c.element)}.</p>`;
  return `${src}<div class="kwgrid"><div class="kw"><small>${esc(c.name)} — upright</small>${esc(kw(c, 'u'))}</div><div class="kw"><small>${esc(c.name)} — reversed</small>${esc(kw(c, 'r'))}</div></div>${sum}${el}<p><a href="#card-${c.id}">Read the full ${esc(c.name)} entry</a></p>`;
}
function answerLabel(q) {
  if (q.type === 'suit') return '';
  const c = byId[q.card];
  return `${c.name}, ${O(q.o).toLowerCase()}`;
}

/* ---------- router ---------- */
const routes = { practice: renderPractice, exam: renderExam, flashcards: renderFlash, library: renderLibrary, progress: renderProgress };
let cleanup = null;
function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  const h = (location.hash || '#practice').slice(1);
  let tab = h;
  if (h.startsWith('card-') || h.startsWith('suit-')) tab = 'library';
  if (!routes[tab]) tab = 'practice';
  document.querySelectorAll('#tabs a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + tab ? 'page' : 'false'));
  routes[tab](h);
  window.scrollTo({ top: 0 });
}
window.addEventListener('hashchange', route);

/* ---------- practice ---------- */
let practice = null;
function chipRow(name, items, cur) {
  return `<div class="chips" role="group">${items.map(([id, label]) => `<button type="button" class="chip" data-${name}="${id}" aria-pressed="${id === cur}">${esc(label)}</button>`).join('')}</div>`;
}
function overall() {
  let n = 0, c = 0, ur = { u: [0, 0], r: [0, 0] };
  for (const [k, s] of Object.entries(stats)) { if (k.startsWith('suit|')) continue; n += s.n; c += s.c; const o = k.split('|')[1]; ur[o][0] += s.c; ur[o][1] += s.n; }
  return { n, c, ur };
}
function renderPractice() {
  if (practice && practice.active) return drawPracticeQ();
  const ov = overall();
  const types = prefs.types || TYPE_IDS;
  const sample = [byId['cups-seven'], byId['major-17'], byId['swords-two']];
  view.innerHTML = `
  <div class="setup">
    <div>
      <h2>Practice by card, suit and orientation</h2>
      <p class="muted">Questions are drawn from the book’s keyword tables (Ch. 8) and the full Cyclopedia entries (Ch. 9). You get immediate feedback with the book’s wording after each answer. Minor Arcana is selected by default.</p>
      <fieldset><legend>Cards</legend>${chipRow('scope', SCOPES.map(s => [s[0], s[1]]), prefs.scope)}</fieldset>
      <fieldset><legend>Orientation</legend>${chipRow('orient', ORIENTS, prefs.orient)}</fieldset>
      <fieldset><legend>Question types</legend>
        ${TYPE_IDS.map(id => `<label class="check"><input type="checkbox" id="t-${id}" data-type="${id}" ${types.includes(id) ? 'checked' : ''}><span><b>${esc(TYPES[id].label)}</b><br><span class="muted">${esc(TYPES[id].desc)}</span></span></label>`).join('')}
      </fieldset>
      <fieldset><legend>Session</legend>
        <div class="row">
          <label for="p-count">Questions</label>
          <select id="p-count">${[10, 20, 40, 78, 0].map(n => `<option value="${n}" ${+prefs.count === n ? 'selected' : ''}>${n || 'Unlimited'}</option>`).join('')}</select>
          <label class="check"><input type="checkbox" id="p-adapt" ${prefs.adaptive ? 'checked' : ''}><span>Focus on cards I miss</span></label>
        </div>
      </fieldset>
      <div class="actions"><button class="btn primary" id="p-start">Start practice</button><button class="btn" id="p-weak">Drill my 20 weakest</button></div>
    </div>
    <div class="panel">
      <div class="hero-cards">${cardSVG(sample[0], 'u')}${cardSVG(sample[1], 'u')}${cardSVG(sample[2], 'r')}</div>
      <h3>Your record</h3>
      <div class="stats-line">
        <div><b>${ov.n}</b><span class="muted">answered</span></div>
        <div><b>${pct(ov.c, ov.n)}%</b><span class="muted">correct</span></div>
        <div><b>${pct(ov.ur.u[0], ov.ur.u[1])}%</b><span class="muted">upright</span></div>
        <div><b>${pct(ov.ur.r[0], ov.ur.r[1])}%</b><span class="muted">reversed</span></div>
      </div>
      <p class="muted">The deck holds ${C.length} cards and ${C.reduce((a, c) => a + c.bank_upright.length + c.bank_reversed.length, 0).toLocaleString()} quotable lines from the book, so questions keep changing.</p>
    </div>
  </div>`;
  view.querySelectorAll('[data-scope]').forEach(b => b.onclick = () => { prefs.scope = b.dataset.scope; savePrefs(); renderPractice(); });
  view.querySelectorAll('[data-orient]').forEach(b => b.onclick = () => { prefs.orient = b.dataset.orient; savePrefs(); renderPractice(); });
  view.querySelectorAll('[data-type]').forEach(b => b.onchange = () => { prefs.types = [...view.querySelectorAll('[data-type]:checked')].map(x => x.dataset.type); savePrefs(); });
  document.getElementById('p-count').onchange = e => { prefs.count = +e.target.value; savePrefs(); };
  document.getElementById('p-adapt').onchange = e => { prefs.adaptive = e.target.checked; savePrefs(); };
  document.getElementById('p-start').onclick = () => startPractice();
  document.getElementById('p-weak').onclick = () => startPractice(weakest(20));
}
function savePrefs() { store.set(K.prefs, prefs); }
function weakest(n) {
  const pairs = pairPool('all', 'both').map(([c, o]) => [c, o, stats[`${c.id}|${o}`]]).filter(p => p[2]);
  pairs.sort((a, b) => acc(`${a[0].id}|${a[1]}`) - acc(`${b[0].id}|${b[1]}`));
  return pairs.slice(0, n).map(p => [p[0], p[1]]);
}
function startPractice(fixedPairs) {
  if (fixedPairs && !fixedPairs.length) { fixedPairs = null; }
  practice = { active: true, i: 0, right: 0, total: fixedPairs ? fixedPairs.length : +prefs.count, pairs: fixedPairs || pairPool(prefs.scope, prefs.orient), fixed: !!fixedPairs, types: enabledTypes(fixedPairs ? 'all' : prefs.scope, prefs.types), recent: new Set(), q: null, answered: false };
  nextPractice();
}
function nextPractice() {
  const p = practice;
  if (p.total && p.i >= p.total) return finishPractice();
  const [c, o] = p.fixed ? p.pairs[p.i % p.pairs.length] : weightedPick(p.pairs, prefs.adaptive, p.recent);
  p.recent.add(`${c.id}|${o}`); if (p.recent.size > 12) p.recent.delete(p.recent.values().next().value);
  p.q = makeQuestion(c, o, p.types); p.answered = false; p.choice = null;
  drawPracticeQ();
}
function qBody(q, n, total, extraHead = '') {
  return `<div class="art">${artFor(q)}</div><div>
    <div class="qhead"><span>Question ${n}${total ? ' of ' + total : ''} · ${esc(TYPES[q.type].label)}</span>${extraHead}</div>
    ${total ? `<div class="progressbar"><i style="width:${pct(n - 1, total)}%"></i></div>` : ''}
    <p class="stem">${esc(q.stem)}</p>
    ${q.quote ? `<blockquote>${show(q.quote)}</blockquote>` : ''}
    <ul class="opts">${q.options.map((t, i) => `<li><button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span>${show(t)}</span></button></li>`).join('')}</ul>`;
}
function drawPracticeQ() {
  const p = practice, q = p.q;
  view.innerHTML = `<div class="quiz">${qBody(q, p.i + 1, p.total, `<span id="p-right">${p.right} correct</span>`)}<div id="fb"></div>
    <div class="actions"><button class="btn primary" id="p-next" ${p.answered ? '' : 'hidden'}>Next question</button><button class="btn" id="p-end">End session</button></div></div></div>`;
  view.querySelectorAll('.opt').forEach(b => b.onclick = () => answerPractice(+b.dataset.i));
  document.getElementById('p-next').onclick = () => { p.i++; nextPractice(); };
  document.getElementById('p-end').onclick = finishPractice;
  if (p.answered) paintAnswer();
  const keyh = e => {
    if (e.target.closest('input,select,textarea')) return;
    const k = e.key.toUpperCase();
    if (!p.answered && 'ABCD1234'.includes(k) && k) { const i = 'ABCD'.includes(k) ? 'ABCD'.indexOf(k) : +k - 1; if (i < q.options.length) answerPractice(i); }
    else if (p.answered && (e.key === 'Enter' || e.key === 'ArrowRight')) { p.i++; nextPractice(); }
  };
  document.addEventListener('keydown', keyh);
  cleanup = () => document.removeEventListener('keydown', keyh);
}
function answerPractice(i) {
  const p = practice; if (p.answered) return;
  p.answered = true; p.choice = i;
  const ok = i === p.q.answer;
  if (ok) p.right++;
  record(p.q.key, ok);
  document.getElementById('p-right').textContent = `${p.right} correct`;
  paintAnswer();
  document.getElementById('p-next').hidden = false;
  document.getElementById('p-next').focus();
}
function paintAnswer() {
  const p = practice, q = p.q, ok = p.choice === q.answer;
  view.querySelectorAll('.opt').forEach(b => { const i = +b.dataset.i; b.disabled = true; if (i === q.answer) b.classList.add('right'); else if (i === p.choice) b.classList.add('wrong'); });
  if (q.art === 'back' || q.artO === 'hide') view.querySelector('.art').innerHTML = q.card ? cardSVG(byId[q.card], q.o) : suitSVG(q.suit || q.suitAns);
  document.getElementById('fb').innerHTML = `<div class="feedback ${ok ? 'good' : 'bad'}"><h3>${ok ? 'Correct' : 'Not quite'}${answerLabel(q) ? ' — ' + esc(answerLabel(q)) : ''}</h3>${explain(q)}</div>`;
}
function finishPractice() {
  const p = practice; practice = null;
  if (cleanup) { cleanup(); cleanup = null; }
  const done = p.i + (p.answered ? 1 : 0);
  view.innerHTML = `<div class="panel"><h2>Session complete</h2><p class="big ${pct(p.right, done) >= 80 ? 'pass' : 'fail'}">${pct(p.right, done)}%</p><p>${p.right} of ${done} correct.</p><div class="actions"><button class="btn primary" id="again">New session</button><a class="btn" href="#progress">See progress</a></div></div>`;
  document.getElementById('again').onclick = () => renderPractice();
}

/* ---------- exam ---------- */
let exam = store.get(K.exam, null);
const EXAM_SPEC = { n: 60, mins: 75, target: 80 };
function buildExam() {
  const plan = [];
  const add = (filter, count) => {
    const pool = shuffle(C.filter(filter));
    for (let i = 0; i < count; i++) plan.push([pool[i % pool.length], i % 2 ? 'r' : 'u']);
  };
  add(c => c.arcana === 'Major', 12);
  SUITS.forEach(s => add(c => c.suit === s, 11));
  const types = TYPE_IDS.filter(t => t !== 'suit');
  const qs = shuffle(plan).map(([c, o]) => makeQuestion(c, Math.random() < .5 ? 'u' : 'r', types));
  for (let i = 0; i < 4; i++) { let q; do { q = TYPES.suit.make(); } while (!q); qs.splice(rnd(qs.length), 0, Object.assign(q, { type: 'suit' })); }
  return { qs, ans: Array(qs.length).fill(null), flag: Array(qs.length).fill(false), cur: 0, start: Date.now(), mins: EXAM_SPEC.mins, done: false };
}
function saveExam() { store.set(K.exam, exam); }
function renderExam() {
  if (exam && !exam.done) return drawExamQ();
  if (exam && exam.done) return drawExamResult();
  const hist = store.get(K.exams, []);
  view.innerHTML = `<div class="setup"><div>
    <h2>Timed exam</h2>
    <p>${EXAM_SPEC.n} questions in ${EXAM_SPEC.mins} minutes, mixed across every question type. The blueprint mirrors where memorization is hardest: 12 Major Arcana, 11 from each Minor suit (44), and 4 on suit correspondences, split between upright and reversed meanings.</p>
    <p class="muted">No feedback until you submit. You can flag questions, jump around with the navigator, and your exam is saved if you close the page. Target score: ${EXAM_SPEC.target}%.</p>
    <div class="actions"><button class="btn primary" id="e-start">Start exam</button></div>
  </div><div class="panel"><h3>Past exams</h3>${hist.length ? `<div class="bars">${hist.slice(-8).reverse().map(h => `<div class="bar"><span>${esc(new Date(h.t).toLocaleDateString())}</span><span class="t"><i class="${h.s >= EXAM_SPEC.target ? 'hi' : 'lo'}" style="width:${h.s}%"></i></span><span>${h.s}%</span></div>`).join('')}</div>` : '<p class="muted">No exams yet. Your scores will be charted here.</p>'}</div></div>`;
  document.getElementById('e-start').onclick = () => { exam = buildExam(); saveExam(); drawExamQ(); };
}
function timeLeft() { return Math.max(0, exam.start + exam.mins * 60000 - Date.now()); }
const fmt = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function drawExamQ() {
  const q = exam.qs[exam.cur], n = exam.qs.length;
  const answered = exam.ans.filter(a => a !== null).length;
  view.innerHTML = `<div class="quiz">${qBody(q, exam.cur + 1, n, `<span class="timer" id="timer">${fmt(timeLeft())}</span>`)}
    <div class="actions">
      <button class="btn" id="e-prev" ${exam.cur ? '' : 'disabled'}>Previous</button>
      <button class="btn" id="e-flag">${exam.flag[exam.cur] ? 'Unflag' : 'Flag for review'}</button>
      <button class="btn primary" id="e-next">${exam.cur < n - 1 ? 'Next' : 'Review'}</button>
      <button class="btn" id="e-submit">Submit exam (${answered}/${n})</button>
    </div>
    <div class="navgrid">${exam.qs.map((_, i) => `<button data-j="${i}" class="${exam.ans[i] !== null ? 'done' : ''} ${exam.flag[i] ? 'flag' : ''} ${i === exam.cur ? 'cur' : ''}" aria-label="Question ${i + 1}">${i + 1}</button>`).join('')}</div>
    <div id="confirm"></div></div></div>`;
  view.querySelectorAll('.opt').forEach(b => {
    if (exam.ans[exam.cur] === +b.dataset.i) b.setAttribute('aria-pressed', 'true');
    b.onclick = () => { exam.ans[exam.cur] = +b.dataset.i; saveExam(); view.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-pressed', String(x === b))); view.querySelector(`.navgrid [data-j="${exam.cur}"]`).classList.add('done'); document.getElementById('e-submit').textContent = `Submit exam (${exam.ans.filter(a => a !== null).length}/${n})`; };
  });
  const go = j => { exam.cur = Math.max(0, Math.min(n - 1, j)); saveExam(); drawExamQ(); };
  document.getElementById('e-prev').onclick = () => go(exam.cur - 1);
  document.getElementById('e-next').onclick = () => go(exam.cur + 1);
  document.getElementById('e-flag').onclick = () => { exam.flag[exam.cur] = !exam.flag[exam.cur]; saveExam(); drawExamQ(); };
  view.querySelectorAll('.navgrid button').forEach(b => b.onclick = () => go(+b.dataset.j));
  document.getElementById('e-submit').onclick = () => {
    const left = n - exam.ans.filter(a => a !== null).length, fl = exam.flag.filter(Boolean).length;
    document.getElementById('confirm').innerHTML = `<div class="feedback bad"><h3>Submit now?</h3><p>${left} unanswered, ${fl} flagged. Unanswered questions count as wrong.</p><div class="actions"><button class="btn primary" id="e-yes">Submit</button><button class="btn" id="e-no">Keep working</button></div></div>`;
    document.getElementById('e-yes').onclick = submitExam;
    document.getElementById('e-no').onclick = () => { document.getElementById('confirm').innerHTML = ''; };
  };
  const tick = setInterval(() => { const t = document.getElementById('timer'); if (!t) return; const l = timeLeft(); t.textContent = fmt(l); if (l <= 0) submitExam(); }, 1000);
  const keyh = e => {
    if (e.target.closest('input,select,textarea')) return;
    const k = e.key.toUpperCase();
    if ('ABCD'.includes(k) && k) { const b = view.querySelector(`.opt[data-i="${'ABCD'.indexOf(k)}"]`); if (b) b.click(); }
    else if (e.key === 'ArrowRight') go(exam.cur + 1); else if (e.key === 'ArrowLeft') go(exam.cur - 1);
  };
  document.addEventListener('keydown', keyh);
  cleanup = () => { clearInterval(tick); document.removeEventListener('keydown', keyh); };
}
function submitExam() {
  if (!exam || exam.done) return;
  if (cleanup) { cleanup(); cleanup = null; }
  exam.done = true; exam.end = Date.now();
  exam.qs.forEach((q, i) => record(q.key, exam.ans[i] === q.answer));
  const right = exam.qs.filter((q, i) => exam.ans[i] === q.answer).length;
  exam.score = pct(right, exam.qs.length);
  const hist = store.get(K.exams, []); hist.push({ t: Date.now(), s: exam.score }); store.set(K.exams, hist.slice(-30));
  saveExam(); drawExamResult();
}
function groupBars(groups) {
  return `<div class="bars">${groups.map(([label, r, n]) => { const p = pct(r, n); return `<div class="bar"><span>${esc(label)}</span><span class="t"><i class="${p >= 80 ? 'hi' : p < 60 ? 'lo' : ''}" style="width:${p}%"></i></span><span>${n ? p + '%' : '—'}</span></div>`; }).join('')}</div>`;
}
function drawExamResult() {
  const qs = exam.qs, ok = i => exam.ans[i] === qs[i].answer;
  const tally = f => { const m = new Map(); qs.forEach((q, i) => { const k = f(q); if (!k) return; const v = m.get(k) || [0, 0]; v[0] += ok(i) ? 1 : 0; v[1]++; m.set(k, v); }); return [...m].map(([k, [r, n]]) => [k, r, n]); };
  const right = qs.filter((_, i) => ok(i)).length;
  const order = ['Major Arcana', ...SUITS, 'Suits & elements'];
  const areas = tally(q => q.area).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  const orient = tally(q => q.type === 'suit' || TYPES[q.type].upOnly ? null : O(q.o));
  const types = tally(q => TYPES[q.type].label);
  const mins = Math.round(((exam.end || Date.now()) - exam.start) / 60000);
  view.innerHTML = `<div class="score"><div class="panel">
      <h2>Exam result</h2><p class="big ${exam.score >= EXAM_SPEC.target ? 'pass' : 'fail'}">${exam.score}%</p>
      <p>${right} of ${qs.length} correct in ${mins} min. ${exam.score >= EXAM_SPEC.target ? 'You hit the target.' : `Target is ${EXAM_SPEC.target}%: drill the red rows below.`}</p>
      <div class="actions"><button class="btn primary" id="e-new">New exam</button><button class="btn" id="e-drill">Drill the cards I missed</button></div>
    </div><div>
      <h3>By area</h3>${groupBars(areas)}
      <h3 style="margin-top:20px">Upright vs reversed</h3>${groupBars(orient)}
      <h3 style="margin-top:20px">By question type</h3>${groupBars(types)}
    </div></div>
    <h3 style="margin-top:28px">Review every question</h3>
    <div class="row"><label class="check"><input type="checkbox" id="only-wrong" checked><span>Show only questions I missed</span></label></div>
    <div class="review" id="review"></div>`;
  const drawReview = () => {
    const only = document.getElementById('only-wrong').checked;
    document.getElementById('review').innerHTML = qs.map((q, i) => (only && ok(i)) ? '' : `<details><summary>${ok(i) ? '✓' : '✗'} ${i + 1}. ${esc(q.stem)}</summary>
      ${q.quote ? `<blockquote>${show(q.quote)}</blockquote>` : ''}
      <p><b>Your answer:</b> ${exam.ans[i] === null ? '<em>none</em>' : show(q.options[exam.ans[i]])}</p>
      <p><b>Correct answer:</b> ${show(q.options[q.answer])}${answerLabel(q) ? ` <span class="muted">(${esc(answerLabel(q))})</span>` : ''}</p>${explain(q)}</details>`).join('') || '<p class="muted">Nothing missed.</p>';
  };
  drawReview();
  document.getElementById('only-wrong').onchange = drawReview;
  document.getElementById('e-new').onclick = () => { exam = null; store.set(K.exam, null); renderExam(); };
  document.getElementById('e-drill').onclick = () => {
    const missed = qs.filter((q, i) => !ok(i) && q.card).map(q => [byId[q.card], q.o]);
    exam = null; store.set(K.exam, null);
    location.hash = '#practice'; startPractice(missed.length ? missed : null);
  };
}

/* ---------- flashcards (Leitner) ---------- */
const BOX_DAYS = [0, 0, 1, 3, 7, 16];
let flash = null;
function renderFlash() {
  if (flash) return drawFlash();
  const pairs = pairPool(prefs.fscope, prefs.forient);
  const now = Date.now();
  const due = pairs.filter(([c, o]) => { const l = leit[`${c.id}|${o}`]; return !l || l.due <= now; });
  const boxes = [1, 2, 3, 4, 5].map(b => pairs.filter(([c, o]) => (leit[`${c.id}|${o}`]?.box || 1) === b).length);
  view.innerHTML = `<div class="setup"><div>
    <h2>Flashcards with spaced repetition</h2>
    <p class="muted">See the card (upright or reversed), recall its keywords and meaning, then flip. Cards you know move up a box and come back later; missed cards return to box 1. Boxes repeat after 0, 1, 3, 7 and 16 days.</p>
    <fieldset><legend>Cards</legend>${chipRow('fscope', SCOPES.map(s => [s[0], s[1]]), prefs.fscope)}</fieldset>
    <fieldset><legend>Orientation</legend>${chipRow('forient', ORIENTS, prefs.forient)}</fieldset>
    <div class="boxes">${boxes.map((n, i) => `<span>Box ${i + 1}: ${n}</span>`).join('')}</div>
    <div class="actions"><button class="btn primary" id="f-due" ${due.length ? '' : 'disabled'}>Study ${due.length} due</button><button class="btn" id="f-all">Shuffle all ${pairs.length}</button></div>
  </div><div class="panel"><div class="hero-cards">${cardSVG(byId['wands-ace'], 'u')}${cardSVG(byId['pentacles-queen'], 'r')}${cardSVG(byId['cups-five'], 'u')}</div></div></div>`;
  view.querySelectorAll('[data-fscope]').forEach(b => b.onclick = () => { prefs.fscope = b.dataset.fscope; savePrefs(); renderFlash(); });
  view.querySelectorAll('[data-forient]').forEach(b => b.onclick = () => { prefs.forient = b.dataset.forient; savePrefs(); renderFlash(); });
  document.getElementById('f-due').onclick = () => { flash = { list: shuffle(due), i: 0, shown: false, got: 0 }; drawFlash(); };
  document.getElementById('f-all').onclick = () => { flash = { list: shuffle(pairs), i: 0, shown: false, got: 0 }; drawFlash(); };
}
function drawFlash() {
  const f = flash;
  if (f.i >= f.list.length) {
    view.innerHTML = `<div class="panel"><h2>Deck finished</h2><p>You knew ${f.got} of ${f.list.length}.</p><div class="actions"><button class="btn primary" id="f-back">Back to flashcards</button></div></div>`;
    flash = null; if (cleanup) { cleanup(); cleanup = null; } document.getElementById('f-back').onclick = renderFlash; return;
  }
  const [c, o] = f.list[f.i], k = `${c.id}|${o}`, box = leit[k]?.box || 1;
  view.innerHTML = `<div class="flash"><div class="art">${cardSVG(c, o)}</div><div>
    <div class="qhead"><span>Card ${f.i + 1} of ${f.list.length} · box ${box}</span><span>${f.got} known</span></div>
    <div class="progressbar"><i style="width:${pct(f.i, f.list.length)}%"></i></div>
    <h2>${esc(c.name)}, ${O(o).toLowerCase()}</h2>
    ${f.shown ? `<div class="kw" style="font-size:19px;font-weight:600"><small>${O(o)} keywords</small>${esc(kw(c, o))}</div>
      <p style="margin-top:14px">${esc(o === 'u' ? c.summary_upright : c.summary_reversed)}</p>
      <p class="muted"><b>Opposite orientation (${O(flip(o)).toLowerCase()}):</b> ${esc(kw(c, flip(o)))}</p>
      <p><a href="#card-${c.id}">Read the full entry</a></p>
      <div class="actions"><button class="btn" id="f-miss">Missed it (1)</button><button class="btn primary" id="f-got">Knew it (2)</button></div>`
    : `<p class="muted">Say the ${O(o).toLowerCase()} keywords and what the card means for the Seeker, then flip.</p><div class="actions"><button class="btn primary" id="f-show">Flip card (space)</button><button class="btn" id="f-stop">Stop</button></div>`}
  </div></div>`;
  const grade = good => {
    const l = leit[k] || { box: 1 };
    l.box = good ? Math.min(5, l.box + 1) : 1;
    l.due = Date.now() + BOX_DAYS[l.box] * 864e5;
    leit[k] = l; store.set(K.leit, leit); record(k, good);
    if (good) f.got++;
    f.i++; f.shown = false; drawFlash();
  };
  const el = id => document.getElementById(id);
  if (el('f-show')) el('f-show').onclick = () => { f.shown = true; drawFlash(); };
  if (el('f-stop')) el('f-stop').onclick = () => { flash = null; renderFlash(); };
  if (el('f-miss')) el('f-miss').onclick = () => grade(false);
  if (el('f-got')) el('f-got').onclick = () => grade(true);
  if (cleanup) cleanup();
  const keyh = e => {
    if (flash !== f || e.target.closest('input,select,textarea')) return;
    if (!f.shown && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); f.shown = true; drawFlash(); }
    else if (f.shown && e.key === '1') grade(false);
    else if (f.shown && e.key === '2') grade(true);
  };
  document.addEventListener('keydown', keyh);
  cleanup = () => document.removeEventListener('keydown', keyh);
}

/* ---------- library ---------- */
let libQuery = '';
function renderLibrary(h) {
  let sel = h && h.startsWith('card-') ? byId[h.slice(5)] : null;
  const suitSel = h && h.startsWith('suit-') ? SUITS.find(s => s.toLowerCase() === h.slice(5)) : null;
  if (!sel && !suitSel) sel = C[0];
  view.innerHTML = `<div class="lib"><div>
      <input type="search" id="lib-q" placeholder="Search names, keywords, text" value="${esc(libQuery)}" aria-label="Search cards" style="width:100%;margin-bottom:10px">
      <div class="cardlist" id="lib-list"></div>
    </div><div id="lib-detail"></div></div>`;
  const list = () => {
    const q = libQuery.trim().toLowerCase();
    const hit = c => !q || [c.name, kw(c, 'u'), kw(c, 'r'), c.imagery, ...c.upright, ...c.reversed].join(' ').toLowerCase().includes(q);
    const groups = [['Major Arcana', C.filter(c => c.arcana === 'Major')], ...SUITS.map(s => [s, C.filter(c => c.suit === s)])];
    document.getElementById('lib-list').innerHTML = groups.map(([g, cs]) => {
      const hits = cs.filter(hit); if (!hits.length) return '';
      const head = SUITS.includes(g) ? `<h4><a href="#suit-${g.toLowerCase()}">Suit of ${g} — correspondences</a></h4>` : `<h4>${g}</h4>`;
      return head + hits.map(c => `<button data-id="${c.id}" aria-current="${sel && sel.id === c.id}"><span>${esc(c.name)}</span><span class="muted">${c.arcana === 'Major' ? ROMAN[c.number] : ''}</span></button>`).join('');
    }).join('') || '<p class="muted">No cards match.</p>';
    view.querySelectorAll('#lib-list button').forEach(b => b.onclick = () => { location.hash = '#card-' + b.dataset.id; });
  };
  list();
  document.getElementById('lib-q').oninput = e => { libQuery = e.target.value; list(); if (sel) drawDetail(sel); };
  if (suitSel) drawSuit(suitSel); else drawDetail(sel);
}
function hl(text) {
  const q = libQuery.trim();
  const t = esc(text);
  if (q.length < 3) return t;
  const re = new RegExp('(' + esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
  return t.replace(re, '<mark>$1</mark>');
}
function cardStatLine(c) {
  return ['u', 'r'].map(o => { const s = stats[`${c.id}|${o}`]; return `${O(o)}: ${s ? `${s.c}/${s.n} correct` : 'not practiced yet'}`; }).join(' · ');
}
function drawDetail(c) {
  const meta = c.arcana === 'Major'
    ? `<span class="tag">Key ${c.number}</span><span class="tag">Element: ${esc(c.element)}</span><span class="tag">${esc(c.polarity)}</span>${c.numbers ? `<span class="tag">Number(s): ${esc(c.numbers)}</span>` : ''}`
    : `<span class="tag">Suit of ${esc(c.suit)}</span><span class="tag">Element: ${esc(c.element)}</span><span class="tag">${c.court ? 'Court card' : 'Pip card'}</span>`;
  document.getElementById('lib-detail').innerHTML = `<div class="detail"><div class="art">${cardSVG(c, 'u')}${cardSVG(c, 'r')}</div><div>
    <h2>${esc(c.name)}</h2><p>${meta}</p>
    <p class="muted">${esc(cardStatLine(c))}</p>
    <div class="kwgrid"><div class="kw"><small>Upright keywords</small>${hl(kw(c, 'u'))}</div><div class="kw"><small>Reversed keywords</small>${hl(kw(c, 'r'))}</div></div>
    <section><h3>Imagery</h3><p><em>${hl(c.imagery)}</em></p></section>
    <section><h3>Upright meaning</h3>${paras(c.upright).map(p => `<p>${hl(p)}</p>`).join('')}</section>
    <section><h3>Reversed meaning</h3>${paras(c.reversed).map(p => `<p>${hl(p)}</p>`).join('')}</section>
    <div class="actions"><button class="btn primary" id="lib-drill">Quiz me on this card</button>${navLinks(c)}</div>
  </div></div>`;
  document.getElementById('lib-drill').onclick = () => { location.hash = '#practice'; startPractice([[c, 'u'], [c, 'r'], [c, 'r'], [c, 'u'], [c, 'r'], [c, 'u'], [c, 'r'], [c, 'u']]); };
}
function navLinks(c) {
  const i = C.indexOf(c), prev = C[i - 1], next = C[i + 1];
  return (prev ? `<a class="btn" href="#card-${prev.id}">← ${esc(prev.name)}</a>` : '') + (next ? `<a class="btn" href="#card-${next.id}">${esc(next.name)} →</a>` : '');
}
function drawSuit(s) {
  const S = D.suits[s];
  document.getElementById('lib-detail').innerHTML = `<div class="detail"><div class="art">${suitSVG(s)}</div><div>
    <h2>Suit of ${esc(s)}</h2><p>${esc(S.intro)}</p>
    <div class="scroll"><table class="corr"><tbody>${Object.entries(S.table).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>
    <div class="actions"><button class="btn primary" id="suit-drill">Practice the ${esc(s)}</button></div></div></div>`;
  document.getElementById('suit-drill').onclick = () => { prefs.scope = s.toLowerCase(); savePrefs(); location.hash = '#practice'; startPractice(); };
}

/* ---------- progress ---------- */
function level(k) { const s = stats[k]; if (!s || !s.n) return 0; const a = s.c / s.n; return a < .5 ? 1 : a < .75 ? 2 : (a < .9 || s.n < 3) ? 3 : 4; }
function renderProgress() {
  const ov = overall();
  const area = g => { let r = 0, n = 0; C.filter(c => areaOf(c) === g).forEach(c => ['u', 'r'].forEach(o => { const s = stats[`${c.id}|${o}`]; if (s) { r += s.c; n += s.n; } })); return [g, r, n]; };
  const court = f => { let r = 0, n = 0; C.filter(f).forEach(c => ['u', 'r'].forEach(o => { const s = stats[`${c.id}|${o}`]; if (s) { r += s.c; n += s.n; } })); return [r, n]; };
  const mastered = C.flatMap(c => ['u', 'r'].map(o => level(`${c.id}|${o}`))).filter(l => l === 4).length;
  const groups = [['Major Arcana', C.filter(c => c.arcana === 'Major')], ...SUITS.map(s => [s, C.filter(c => c.suit === s)])];
  view.innerHTML = `<div class="score"><div class="panel">
      <h2>Progress</h2><p class="big">${mastered}<span class="muted" style="font-size:.35em"> / 156</span></p>
      <p>card-orientation pairs mastered (90%+ over at least 3 tries). ${ov.n} answers so far, ${pct(ov.c, ov.n)}% correct.</p>
      <div class="actions"><button class="btn primary" id="pg-weak">Drill my 20 weakest</button><button class="btn" id="pg-reset">Reset progress</button></div><div id="pg-confirm"></div>
    </div><div>
      <h3>By area</h3>${groupBars([...['Major Arcana', ...SUITS].map(area), (() => { const [r, n] = court(c => c.court); return ['Court cards', r, n]; })(), (() => { const [r, n] = court(c => c.arcana === 'Minor' && !c.court); return ['Minor pips', r, n]; })()])}
      <h3 style="margin-top:20px">Upright vs reversed</h3>${groupBars([['Upright', ...ov.ur.u], ['Reversed', ...ov.ur.r]])}
    </div></div>
    <h3 style="margin-top:28px">Mastery grid</h3>
    <div class="legend"><span><i class="lv0"></i>Not seen</span><span><i class="lv1"></i>Under 50%</span><span><i class="lv2"></i>50–74%</span><span><i class="lv3"></i>75–89%</span><span><i class="lv4"></i>Mastered</span></div>
    ${groups.map(([g, cs]) => `<h3 style="font-size:17px;margin-top:16px">${esc(g)}</h3><div class="mastery">${cs.map(c => `<button class="mcell" data-id="${c.id}"><b>${esc(c.name)}</b><span class="pair"><span class="lv${level(c.id + '|u')}">Up</span><span class="lv${level(c.id + '|r')}">Rev</span></span></button>`).join('')}</div>`).join('')}`;
  view.querySelectorAll('.mcell').forEach(b => b.onclick = () => { location.hash = '#card-' + b.dataset.id; });
  document.getElementById('pg-weak').onclick = () => { location.hash = '#practice'; startPractice(weakest(20)); };
  document.getElementById('pg-reset').onclick = () => {
    document.getElementById('pg-confirm').innerHTML = `<div class="feedback bad"><p>Erase all quiz stats, flashcard boxes and exam history on this device?</p><div class="actions"><button class="btn primary" id="pg-yes">Erase</button><button class="btn" id="pg-no">Cancel</button></div></div>`;
    document.getElementById('pg-yes').onclick = () => { stats = {}; leit = {}; store.set(K.stats, stats); store.set(K.leit, leit); store.set(K.exams, []); renderProgress(); };
    document.getElementById('pg-no').onclick = () => { document.getElementById('pg-confirm').innerHTML = ''; };
  };
}

window.__tarot = { makeQuestion, TYPES, C, buildExam }; // handy for debugging in the console
route();
}
