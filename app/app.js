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

// Daily entries and saved readings get an updated-at stamp `u` whenever they change, so sync can tell which copy is newer.
const LIST_KEYS = { 'ht.daily.v1': 'days', 'ht.readings.v1': 'reads' };
const entriesOf = (k, v) => LIST_KEYS[k] === 'days' ? Object.entries(v || {}) : (v || []).map(r => [String(r.t), r]);
const sansU = x => { const { u, ...r } = x || {}; return JSON.stringify(r); };
let onStoreSet = null, applyingRemote = false;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) {
    let prev = null;
    if (LIST_KEYS[k] && v && !applyingRemote) {
      prev = new Map(entriesOf(k, this.get(k, null))); const now = Date.now();
      for (const [id, x] of entriesOf(k, v)) { const o = prev.get(id); if (!o || sansU(o) !== sansU(x)) x.u = now; else if (o.u) x.u = o.u; }
    }
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
    if (onStoreSet && !applyingRemote) onStoreSet(k, v, prev);
  }
};
const K = { stats: 'ht.stats.v1', leit: 'ht.leitner.v1', prefs: 'ht.prefs.v1', exams: 'ht.exams.v1', exam: 'ht.exam.v1' };
let stats = store.get(K.stats, {});
let leit = store.get(K.leit, {});
const PREF_DEFAULTS = { scope: 'minor', orient: 'both', types: null, count: 20, adaptive: true, fscope: 'minor', forient: 'both' };
let prefs = Object.assign({}, PREF_DEFAULTS, store.get(K.prefs, {}));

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
const BOOK = { wen: 'Wen (Holistic Tarot)', waite: 'Waite (The Pictorial Key to the Tarot, 1910)', mathers: 'Mathers (The Tarot, 1888)', ouspensky: 'Ouspensky (The Symbolism of the Tarot, 1913)' };
const BOOK_SHORT = { waite: 'Waite', mathers: 'Mathers', ouspensky: 'Ouspensky' };
function classicMean(c, o) {
  const opts = [];
  for (const src of ['waite', 'mathers']) {
    const m = c.cmean[src]; if (!m) continue;
    const k = o === 'u' ? 'up' : 'rev', x = o === 'u' ? 'extra_up' : 'extra_rev';
    if (m[k]) opts.push({ src, t: m[k] });
    if (m[x] && m[x].length > 12) opts.push({ src, t: m[x], extra: true });
  }
  return opts.length ? pick(opts) : null;
}
const PT = D.patterns, PAIRS = D.pairs;
const theName = c => c.name.startsWith('The ') ? c.name.replace(/^The/, 'the') : (c.arcana === 'Major' ? c.name : 'the ' + c.name);
const plural = r => r === 'Six' ? 'Sixes' : r + 's';
const isPip = c => c.arcana === 'Minor' && !c.court;
const partners = c => [...new Set(PAIRS.filter(p => p.a === c.id || p.b === c.id).map(p => p.a === c.id ? p.b : p.a))].map(id => byId[id]);
// mask a card's own name (and "Key N") in a Wen note, keeping the other card's name visible
function maskOwn(t, c) {
  const alts = [c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')];
  if (c.arcana === 'Major') { alts.push(`Key ${c.number}\\b(?::\\s*${alts[0]})?`); if (c.name.startsWith('The ')) alts.push(c.name.slice(4) + '\\b(?! of)'); }
  return t.replace(new RegExp(`\\b(?:the |The )?(?:${alts.sort((a, b) => b.length - a.length).join('|')})( card)?`, 'g'), (m, _x, off) => '[this card]')
    .replace(/\[this card\](?:,? \[this card\])+/g, '[this card]')
    .replace(/(^|[.?!]\s+)\[this card\]/g, '$1[This card]');
}
const TOPICS = {
  love: { label: 'love and relationships', re: /\b(romance|romantic|love|relationships?|lovers?|marriage|dating|spouse)\b/i },
  career: { label: 'career and work', re: /\b(career|job|profession\w*|business|workplace|employment|colleagues?)\b/i },
  money: { label: 'money and finances', re: /\b(finances|financial|money|investments?|income|debts?)\b/i },
  health: { label: 'health and wellness', re: /\b(health|illness|medical|disease|wellness)\b/i },
};
const topicOf = t => { const h = Object.keys(TOPICS).filter(k => TOPICS[k].re.test(t)); return h.length === 1 ? h[0] : null; };
const topicLines = (c, o, topic) => bank(c, o).filter(x => x.t.length >= 45 && x.t.length <= 260 && topicOf(x.t) === topic && !/\b(Page|Knight|Queen|King|Key \d)/.test(x.t) && /\b(Seeker|indicates?|indicating|suggests?|suggesting|represents?|could|may|might|urges?|warns?|signals?|signif(y|ies)|means)\b/.test(x.t)).map(x => x.t);
// Wen ch. 15: read the overall landscape of a spread. cards = [[card, o], ...]
function landscape(cards) {
  const out = [], n = cards.length;
  if (n < 3) return out;
  const majors = cards.filter(([c]) => c.arcana === 'Major').length;
  if (majors > n / 2) out.push({ k: 'major', title: `Major Arcana dominate (${majors} of ${n})`, text: PT.major_sig.text, short: PT.major_sig.short });
  for (const su of SUITS) { const m = cards.filter(([c]) => c.suit === su).length; if (m >= 3 && m > n / 3 && m >= Math.max(...SUITS.filter(x => x !== su).map(x => cards.filter(([c]) => c.suit === x).length)) + 1) out.push({ k: 'suit', v: su, title: `A majority of ${su} (${m} of ${n})`, text: PT.suit_sig[su].text, short: PT.suit_sig[su].short }); }
  for (const r of RANKS) { const m = cards.filter(([c]) => c.rank === r).length; if (m >= 3) { const src = PT.numbers[r] || PT.courts[r], f = m >= 4 ? 'four' : 'three'; out.push({ k: 'kind', v: r, f, title: `${m >= 4 ? 'Four' : 'Three'} ${plural(r)}`, text: src[f], short: src[f] }); } }
  const courts = cards.filter(([c]) => c.court).length;
  if (courts >= 3 && courts > n / 3) out.push({ k: 'court', title: `Many court cards (${courts})`, text: PT.court_general, short: 'Strong personalities in the Seeker’s life are of influence' });
  const pips = cards.filter(([c]) => isPip(c)), idx = c => RANKS.indexOf(c.rank);
  if (pips.length >= 3) {
    const low = pips.filter(([c]) => idx(c) <= 3).length, high = pips.filter(([c]) => idx(c) >= 5).length, fives = pips.filter(([c]) => c.rank === 'Five').length;
    if (fives >= 2 && fives >= pips.length / 3) out.push({ k: 'stage', v: 2, title: `A prevalence of Fives (${fives})`, text: PT.general[2], short: 'Uncertainty, possible unexpected changes, and other shifts to come' });
    else if (low >= pips.length * .75) out.push({ k: 'stage', v: 0, title: 'Mostly low numbers (Aces to Fours)', text: PT.general[0], short: 'The matter is in its early stages of development' });
    else if (high >= pips.length * .75) out.push({ k: 'stage', v: 1, title: 'Mostly high numbers (Sixes to Tens)', text: PT.general[1], short: 'The matter has progressed for some time; issues are cropping up that demand diligence' });
  }
  const rev = cards.filter(([, o]) => o === 'r').length;
  out.push({ k: 'info', title: `${rev} of ${n} reversed`, text: rev > n / 2 ? 'Most cards are reversed: weigh how the reversals weaken, block or turn inward the energies of the upright meanings.' : 'Most cards are upright.' });
  return out;
}
const miniSpread = cards => `<div class="minispread">${cards.map(([c, o]) => cardSVG(c, o)).join('')}</div>`;
function numberLine(c) {
  if (c.arcana !== 'Minor') return '';
  if (c.court) { const R = PT.courts[c.rank]; return `<p class="muted"><b>${plural(c.rank)}</b> represent our ${esc(R.story)} · Golden Dawn element ${esc(R.element)}, so the ${esc(c.name)} is ${esc(R.element)} of ${esc(c.element)}. <a href="#patterns">Patterns</a></p>`; }
  const N = PT.numbers[c.rank]; return `<p class="muted"><b>${plural(c.rank)} — ${esc(N.label)}:</b> ${esc(N.theme)} <a href="#patterns">Patterns</a></p>`;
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
  picture2card: {
    label: 'Picture → card', desc: 'See the Rider-Waite-Smith picture (name hidden) and name the card',
    upOnly: true,
    make(c) {
      const sims = similar(c, 6);
      const { options, answer } = mkOpts(c.name, sims.map(x => x.name));
      return { stem: 'Which card is this?', options, answer, art: 'crop', artO: 'u' };
    }
  },
  picture2kw: {
    label: 'Picture → keywords', desc: 'See the picture upright or upside-down (name hidden) and pick the matching keywords',
    make(c, o) {
      const sims = similar(c, 4);
      const { options, answer } = mkOpts(kw(c, o), [kw(c, flip(o)), kw(sims[0], o), kw(sims[1], o), kw(sims[2], o)]);
      return { stem: `This card was drawn ${o === 'u' ? 'upright' : 'reversed (upside-down)'}. Which keywords does the book give it?`, options, answer, art: 'crop', artO: o };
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
  /* ---- from the public-domain classics ---- */
  classicMeaning: {
    label: 'Waite & Mathers meaning → card', desc: 'A divinatory meaning from Waite (1910) or Mathers (1888): name the card', group: 'classic',
    make(c, o) {
      const m = classicMean(c, o); if (!m) return null;
      const sims = similar(c, 6);
      const { options, answer } = mkOpts(c.name, sims.map(x => x.name));
      return { stem: `${BOOK[m.src]} gives this ${O(o).toLowerCase()} meaning${m.extra ? ' (from his “additional meanings”)' : ''}. Which card is it?`, quote: m.t, options, answer, art: 'back', artO: o, csrc: m };
    }
  },
  classicPick: {
    label: 'Card → Waite & Mathers meaning', desc: 'Pick the old masters’ meaning for a card (its own opposite orientation is a trap)', group: 'classic',
    make(c, o) {
      const src = pick(['waite', 'mathers'].filter(x => c.cmean[x] && c.cmean[x][o === 'u' ? 'up' : 'rev']));
      if (!src) return null;
      const k = o === 'u' ? 'up' : 'rev', right = c.cmean[src][k];
      const trap = c.cmean[src][o === 'u' ? 'rev' : 'up'];
      const ds = [trap, ...similar(c, 6).map(x => x.cmean[src] && x.cmean[src][Math.random() < .75 ? k : (k === 'up' ? 'rev' : 'up')])].filter(Boolean);
      if (ds.length < 3) return null;
      const { options, answer } = mkOpts(right, ds);
      return { stem: `According to ${BOOK[src]}, what does the ${c.name} mean ${O(o).toLowerCase()}?`, options, answer, art: 'card', artO: o, csrc: { src, t: right } };
    }
  },
  classicPassage: {
    label: 'Classic passage → card', desc: 'Waite’s and Mathers’ card descriptions and Ouspensky’s visions: name the card', group: 'classic',
    upOnly: true,
    make(c) {
      if (!c.cbank.length) return null;
      const b = pick(c.cbank);
      const sims = similar(c, 6);
      const { options, answer } = mkOpts(c.name, sims.map(x => x.name));
      const what = b.k === 'vision' ? 'In this vision from' : 'In this description from';
      return { stem: `${what} ${BOOK[b.s]}, which card is it?`, quote: b.t, options, answer, art: 'back', artO: 'u', csrc: { src: b.s, t: b.t } };
    }
  },
  classicNames: {
    label: 'Old names & Hebrew letters', desc: 'Mathers’ Italian and French names and Hebrew letters for the Major Arcana', group: 'classic',
    upOnly: true, majorOnly: true,
    make(c) {
      const M = c.classic && c.classic.mathers; if (c.arcana !== 'Major' || !M) return null;
      const f = pick(['italian', 'french', 'hebrew'].filter(x => M[x]));
      if (!f) return null;
      if (Math.random() < .5) {
        const sims = similar(c, 6);
        const { options, answer } = mkOpts(c.name, sims.map(x => x.name));
        const what = f === 'hebrew' ? `the Hebrew letter ${M[f]}` : `the ${f === 'italian' ? 'Italian' : 'French'} name “${M[f]}”`;
        return { stem: `Mathers (1888) gives ${what}. Which Major Arcana card is it?`, options, answer, art: 'back', artO: 'u' };
      }
      const ds = similar(c, 6).map(x => x.classic && x.classic.mathers && x.classic.mathers[f]);
      const { options, answer } = mkOpts(M[f], ds);
      const what = f === 'hebrew' ? 'Hebrew letter' : (f === 'italian' ? 'Italian' : 'French') + ' name';
      return { stem: `Which ${what} does Mathers give for ${c.name}?`, options, answer, art: 'card', artO: 'u' };
    }
  },
  /* ---- number patterns (Wen ch. 10, 12 and Appendix F) ---- */
  numTheme: {
    label: 'What does the number mean?', desc: 'Wen’s numerology for Aces through Tens', group: 'patterns',
    upOnly: true, ok: isPip,
    make(c) {
      const f = Math.random() < .5 ? 'sig' : 'label';
      const rs = shuffle(Object.keys(PT.numbers).filter(r => r !== c.rank)).slice(0, 3);
      const { options, answer } = mkOpts(PT.numbers[c.rank][f], rs.map(r => PT.numbers[r][f]));
      return { stem: `The ${c.name} is a ${c.rank}. In Wen’s numerology, what do ${plural(c.rank)} signify?`, options, answer, art: 'card', artO: 'u' };
    }
  },
  numWhich: {
    label: 'Which number is it?', desc: 'Read a card’s keywords and Wen’s number theme, name the number', group: 'patterns',
    ok: isPip,
    make(c, o) {
      const ranks = RANKS.slice(0, 10), i = ranks.indexOf(c.rank);
      const near = shuffle(ranks.filter(r => r !== c.rank).sort((a, b) => Math.abs(ranks.indexOf(a) - i) - Math.abs(ranks.indexOf(b) - i)).slice(0, 5)).slice(0, 3);
      const { options, answer } = mkOpts(plural(c.rank), near.map(plural));
      return { stem: `A ${c.suit} card shows these ${O(o).toLowerCase()} keywords. Which number is it?`, quote: kw(c, o), options, answer, art: 'back', artO: o };
    }
  },
  numSpread: {
    label: 'Numbers in a spread', desc: 'What three or four of the same number or court rank in one spread signals', group: 'patterns',
    upOnly: true, ok: c => c.arcana === 'Minor',
    make(c) {
      const n = Math.random() < .5 ? 'three' : 'four';
      const src = c.court ? PT.courts : PT.numbers;
      const others = shuffle(Object.keys(src).filter(r => r !== c.rank)).slice(0, 3);
      const { options, answer } = mkOpts(src[c.rank][n], others.map(r => src[r][n]));
      return { stem: `${n === 'three' ? 'Three' : 'Four'} ${plural(c.rank)} turn up in one spread. What does Wen say that suggests?`, options, answer, art: 'card', artO: 'u' };
    }
  },
  oddOne: {
    label: 'Odd one out (keywords)', desc: 'Three keyword sets share a number, one doesn’t: spot the odd one', group: 'patterns',
    ok: isPip,
    make(c, o) {
      const ranks = RANKS.slice(0, 10).filter(r => r !== c.rank);
      const r2 = pick(ranks);
      const three = shuffle(SUITS).slice(0, 3).map(su => C.find(x => x.suit === su && x.rank === r2));
      const { options, answer } = mkOpts(kw(c, o), three.map(x => kw(x, o)));
      return { stem: `Three of these ${O(o).toLowerCase()} keyword sets belong to cards with the same number. Which one is the odd one out?`, options, answer, art: 'back', artO: o, odd: { rank: r2, cards: three.map(x => x.id) } };
    }
  },
  courtElement: {
    label: 'Court card elements', desc: 'Golden Dawn elements of Pages, Knights, Queens and Kings, combined with the suit', group: 'patterns',
    upOnly: true, ok: c => c.arcana === 'Minor' && c.court,
    make(c) {
      const ce = PT.courts[c.rank].element, se = c.element;
      const L = (a, b) => `${a} of ${b}`;
      const els = ['Fire', 'Water', 'Air', 'Earth'];
      const ds = [L(se, ce), ...els.filter(e => e !== ce).map(e => L(e, se))];
      const { options, answer } = mkOpts(L(ce, se), ds);
      return { stem: `Wen describes the Golden Dawn system, where the court rank adds a second element to the suit’s. Which combination is the ${c.name}?`, options, answer, art: 'card', artO: 'u' };
    }
  },
  /* ---- compare & contrast (Wen’s notes) ---- */
  compareNote: {
    label: 'Compare & contrast notes', desc: 'Wen compares two cards; one name is hidden. Which card is it?', group: 'compare',
    ok: c => PAIRS.some(p => p.a === c.id),
    // only cards Wen wrote a note for
    make(c, o) {
      const ps = PAIRS.filter(p => p.a === c.id && p.o === o);
      if (!ps.length) return null;
      const p = pick(ps), other = byId[p.b];
      const t = maskOwn(p.t, c);
      const named = C.filter(x => x.id !== c.id && t.includes(x.name.replace(/^The /, '')));
      const sims = similar(c, 10).filter(x => !named.includes(x));
      const { options, answer } = mkOpts(c.name, sims.map(x => x.name));
      return { stem: `Wen ${p.kind === 'Compare' ? 'compares' : 'contrasts'} a hidden card with ${theName(other)}${p.o === 'r' ? ' (the hidden card is reversed)' : ''}. Which card is hidden?`, quote: t, options, answer, art: 'back', artO: p.o, src: null, note: p };
    }
  },
  lookalike: {
    label: 'Tell the look-alikes apart', desc: 'Two similar cards side by side: which one do these keywords or this meaning belong to?', group: 'compare',
    make(c, o) {
      const ps = partners(c);
      const other = ps.length && Math.random() < .65 ? pick(ps) : pick(similar(c, 3));
      if (!other) return null;
      let quote, kind;
      if (Math.random() < .5) { quote = kw(c, o); kind = `${O(o).toLowerCase()} keywords`; if (quote === kw(other, o)) return null; }
      else { const sn = pickSentence(c, o, { noOrient: true, minLen: 50, meaning: true }); if (!sn) return null; quote = sn; kind = `${O(o).toLowerCase()} meaning from Wen`; }
      const opts = shuffle([c, other]);
      return { stem: `Both cards are drawn ${O(o).toLowerCase()}. Which one has ${kind.includes('keywords') ? 'these' : 'this'} ${kind}?`, quote, options: opts.map(x => x.name), answer: opts.indexOf(c), art: 'pair', artO: o, other: other.id, fixed: true, src: kind.includes('meaning') ? quote : null };
    }
  },
  /* ---- scenarios ---- */
  scenarioTopic: {
    label: 'Seeker scenarios', desc: 'A Seeker asks about love, career, money or health: pick Wen’s reading that fits the card drawn', group: 'scenario',
    ok: c => ['u', 'r'].some(o => Object.keys(TOPICS).some(t => topicLines(c, o, t).length)),
    make(c, o) {
      const ts = Object.keys(TOPICS).filter(t => topicLines(c, o, t).length);
      if (!ts.length) return null;
      const t = pick(ts), right = pick(topicLines(c, o, t));
      const ds = [...topicLines(c, flip(o), t), ...similar(c, 12).flatMap(x => topicLines(x, o, t).concat(topicLines(x, flip(o), t)))].filter(x => x !== right);
      const trap = topicLines(c, flip(o), t);
      let pool = [...new Set(ds.map(deMask))].filter(x => x !== deMask(right) && !trap.map(deMask).includes(x));
      if (pool.length < 3) pool = [...new Set([...pool, ...shuffle(C).flatMap(x => x.id === c.id ? [] : topicLines(x, o, t)).map(deMask)])].filter(x => x !== deMask(right));
      const RV = /\b(in reverse|reversed|reversal)\b/i, same = x => RV.test(x) === RV.test(right);
      pool = shuffle(pool).sort((x, y) => same(y) - same(x));
      const tr = trap.map(deMask).filter(same);
      const pickD = [...new Set(shuffle(tr).slice(0, 1).concat(pool))].slice(0, 3);
      if (pickD.length < 3) return null;
      const { options, answer } = mkOpts(deMask(right), pickD);
      const who = pick(['A friend', 'A coworker', 'A Seeker', 'Your sister', 'A client']);
      return { stem: `${who} asks about ${TOPICS[t].label}. You draw ${theName(c)}, ${O(o).toLowerCase()}. Which of Wen’s readings fits?`, options, answer, art: 'card', artO: o, src: right };
    }
  },
  landscapeQ: {
    label: 'Read the spread landscape', desc: 'A dealt spread with a pattern (suit majority, Major Arcana, three of a kind, low or high numbers): what does Wen say it suggests?', group: 'scenario',
    free: true,
    make() {
      const kind = pick(['suit', 'major', 'kind', 'kind', 'stage', 'court']);
      const pips = C.filter(isPip), courtsC = C.filter(c => c.court), majorsC = C.filter(c => c.arcana === 'Major');
      const ro = () => Math.random() < .35 ? 'r' : 'u';
      let cards = [], right, ds;
      const used = new Set(), take = c => { used.add(c.id); used.add('rank:' + c.rank); return c; };
      const fresh = pool => shuffle(pool).find(c => !used.has(c.id) && (c.arcana === 'Major' || !used.has('rank:' + c.rank)));
      if (kind === 'suit') {
        const su = pick(SUITS), others = SUITS.filter(x => x !== su);
        for (let i = 0; i < 3; i++) cards.push(take(fresh(pips.filter(c => c.suit === su))));
        cards.push(take(fresh(pips.filter(c => c.suit === others[0]))), take(fresh(majorsC)));
        right = PT.suit_sig[su].short; ds = others.map(x => PT.suit_sig[x].short);
      } else if (kind === 'major') {
        for (let i = 0; i < 4; i++) cards.push(take(fresh(majorsC)));
        cards.push(take(fresh(pips)));
        right = PT.major_sig.short; ds = SUITS.slice(0, 3).map(x => PT.suit_sig[x].short);
      } else if (kind === 'kind') {
        const r = pick(RANKS), m = Math.random() < .5 ? 3 : 4, src = PT.numbers[r] ? PT.numbers : PT.courts, f = m === 4 ? 'four' : 'three';
        shuffle(SUITS).slice(0, m).forEach(su => cards.push(C.find(c => c.suit === su && c.rank === r)));
        used.add('rank:' + r); cards.forEach(c => used.add(c.id));
        while (cards.length < 6) cards.push(take(fresh(Math.random() < .5 ? majorsC : pips)));
        right = src[r][f];
        ds = [src[r][f === 'four' ? 'three' : 'four'], ...shuffle(Object.keys(src).filter(x => x !== r)).slice(0, 3).map(x => src[x][f])];
      } else if (kind === 'stage') {
        const v = rnd(3), pool = v === 0 ? pips.filter(c => RANKS.indexOf(c.rank) <= 3) : v === 1 ? pips.filter(c => RANKS.indexOf(c.rank) >= 5) : null;
        if (v === 2) { shuffle(SUITS).slice(0, 2).forEach(su => cards.push(take(C.find(c => c.suit === su && c.rank === 'Five')))); used.delete('rank:Five'); cards.push(take(fresh(pips.filter(c => c.rank !== 'Five' && c.suit !== cards[0].suit)))); cards.push(take(fresh(majorsC))); }
        else { const su = shuffle(SUITS); for (let i = 0; i < 4; i++) { const c = shuffle(pool).find(x => !used.has(x.id) && !used.has('rank:' + x.rank) && x.suit === su[i]); cards.push(take(c)); } }
        const L = ['The matter is in its early stages of development', 'The matter has progressed for some time; issues are cropping up that demand diligence', 'Uncertainty, possible unexpected changes, and other shifts to come'];
        right = L[v]; ds = [...L.filter((_, i) => i !== v), 'Strong personalities in the Seeker’s life are of influence'];
      } else {
        const ranks = shuffle(['Page', 'Knight', 'Queen', 'King']).slice(0, 3), sus = shuffle(SUITS);
        ranks.forEach((r, i) => cards.push(take(C.find(c => c.rank === r && c.suit === sus[i]))));
        cards.push(take(fresh(pips.filter(c => c.suit === sus[3]))), take(fresh(majorsC)));
        right = 'Strong personalities in the Seeker’s life are of influence'; ds = ['The matter is in its early stages of development', PT.major_sig.short, 'Uncertainty, possible unexpected changes, and other shifts to come'];
      }
      if (cards.some(c => !c)) return null;
      const spread = shuffle(cards).map(c => [c, ro()]);
      const { options, answer } = mkOpts(right, ds);
      return { stem: 'Before reading the cards one by one, Wen looks at the landscape of the whole spread. What does this spread’s landscape suggest?', options, answer, art: 'spread', spread: spread.map(([c, o]) => [c.id, o]), area: 'Spreads & scenarios', key: 'scenario|landscape' };
    }
  },
  spreadPos: {
    label: 'Spread positions', desc: 'What each position means in Wen’s Four-card, Simple Cross and Celtic Cross spreads', group: 'scenario',
    free: true,
    make() {
      const sp = pick(PT.spreads.filter(x => x.pos.length >= 4));
      const P = pick(sp.pos);
      const L = x => `Card ${x.n}: ${x.name}`;
      const others = shuffle(sp.pos.filter(x => x !== P && x.desc !== P.desc)).slice(0, 3);
      if (Math.random() < .5) {
        const { options, answer } = mkOpts(L(P), others.map(L));
        return { stem: `In Wen’s ${sp.name} spread, which position represents this?`, quote: P.desc, options, answer, art: 'layout', sp: sp.id, hi: null, ans: P.n, area: 'Spreads & scenarios', key: 'scenario|' + sp.id };
      }
      const { options, answer } = mkOpts(P.desc, others.map(x => x.desc));
      return { stem: `In Wen’s ${sp.name} spread, what does Card ${P.n} (${P.name}) represent?`, options, answer, art: 'layout', sp: sp.id, hi: P.n, area: 'Spreads & scenarios', key: 'scenario|' + sp.id, fixed: false };
    }
  },
  /* ---- games ---- */
  storyQ: {
    label: 'Story mode', desc: 'Three cards as past, present and future: write the story, then pick the one that matches', group: 'scenario',
    free: true,
    make() {
      const cards = shuffle(C).slice(0, 3).map(c => [c, Math.random() < .35 ? 'r' : 'u']);
      const ph = (c, o) => (o === 'u' ? c.keywords_upright : c.keywords_reversed).slice(0, 2).map(x => x.toLowerCase()).join(' and ');
      const tell = parts => `It began with ${parts[0][0]} (${parts[0][1]}). Now it turns to ${parts[1][0]} (${parts[1][1]}). It is heading toward ${parts[2][0]} (${parts[2][1]}).`;
      const nm = ([c, o]) => c.name + (o === 'r' ? ', reversed' : '');
      const real = cards.map(x => [ph(...x), nm(x)]);
      if (new Set(cards.flatMap(([c]) => [ph(c, 'u'), ph(c, 'r')])).size < 6) return null;
      const flipAt = i => real.map((x, j) => j === i ? [ph(cards[i][0], flip(cards[i][1])), x[1]] : x);
      const [i1, i2] = shuffle([0, 1, 2]);
      const shifted = real.map((x, j) => [real[(j + 1) % 3][0], x[1]]);
      const { options, answer } = mkOpts(tell(real), [tell(flipAt(i1)), tell(flipAt(i2)), tell(shifted)]);
      return { stem: 'Read these three cards as the past, present and future of one story. Which telling matches the cards?', options, answer, art: 'story', spread: cards.map(([c, o]) => [c.id, o]), write: true, area: 'Spreads & scenarios', key: 'game|story' };
    }
  },
  oddCard: {
    label: 'Odd one out (pictures)', desc: 'Four cards: three share a suit, number, element or polarity. Which one doesn’t belong?', group: 'patterns',
    free: true,
    make() {
      const kind = pick(['suit', 'suit', 'number', 'number', 'element', 'element', 'polarity', 'arcana']);
      const minors = C.filter(c => c.arcana === 'Minor'), majors = C.filter(c => c.arcana === 'Major');
      const EL = { Fire: 'Wands', Water: 'Cups', Air: 'Swords', Earth: 'Pentacles' };
      let three, odd, why, names = false;
      if (kind === 'suit') {
        const su = pick(SUITS); three = shuffle(minors.filter(c => c.suit === su)).slice(0, 3);
        odd = pick(minors.filter(c => c.suit !== su && !three.some(t => t.rank === c.rank)));
        why = `The other three are all ${su}. The odd one is ${odd.suit}.`;
      } else if (kind === 'number') {
        const r = pick(RANKS), sus = shuffle(SUITS); three = sus.slice(0, 3).map(su => C.find(c => c.suit === su && c.rank === r));
        odd = pick(minors.filter(c => c.suit === sus[3] && c.rank !== r && c.court === three[0].court));
        why = `The other three are all ${plural(r)}${PT.numbers[r] ? ` (${PT.numbers[r].label})` : ''}. The odd one is a ${odd.rank}.`;
      } else if (kind === 'element') {
        names = true;
        const els = shuffle(Object.keys(EL)), e = els[0];
        const group = C.filter(c => c.element === e), other = C.filter(c => ['Fire', 'Water', 'Air', 'Earth'].includes(c.element) && c.element !== e);
        three = [pick(group.filter(c => c.arcana === 'Major')), ...shuffle(group.filter(c => c.arcana === 'Minor')).slice(0, 2)];
        if (Math.random() < .5) three = shuffle([...three.slice(0, 1), ...shuffle(group.filter(c => c.arcana === 'Major' && c !== three[0])).slice(0, 1), three[1]]);
        odd = pick(other.filter(c => c.arcana === 'Major' || Math.random() < .3));
        why = `The other three all belong to ${e} (the Majors by Wen’s chapter 5 attribution, the Minors by their suit, ${EL[e]}). The odd one is ${odd.element}.`;
      } else if (kind === 'polarity') {
        names = true;
        const pol = pick(['Yin', 'Yang']), yes = majors.filter(c => c.polarity === pol), no = majors.filter(c => c.polarity === (pol === 'Yin' ? 'Yang' : 'Yin'));
        three = shuffle(yes).slice(0, 3); odd = pick(no);
        why = `The other three are ${pol} cards. The odd one is ${odd.polarity}.`;
      } else {
        three = shuffle(majors).slice(0, 3); odd = pick(minors);
        why = 'The other three are Major Arcana. The odd one is a Minor Arcana card.';
      }
      if (!odd || three.some(x => !x) || new Set([...three, odd]).size < 4) return null;
      const four = shuffle([...three, odd]);
      const opts = four.map((c, i) => names ? c.name : `Card ${'ABCD'[i]}`);
      return { stem: names ? 'Three of these cards share an element or polarity. Which one doesn’t belong?' : 'Three of these pictures share a suit, a number, or the Major Arcana. Which one doesn’t belong?',
        options: opts, answer: four.indexOf(odd), art: 'four', four: four.map(c => c.id), names, why, kind, fixed: true, area: 'Patterns', key: 'game|odd' };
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
if (prefs.types && !prefs.patternsAdded) { prefs.types = [...new Set([...prefs.types, ...TYPE_IDS.filter(id => ['patterns', 'compare'].includes(TYPES[id].group))])]; prefs.patternsAdded = true; store.set(K.prefs, prefs); }
if (prefs.types && !prefs.gamesAdded) { prefs.types = [...new Set([...prefs.types, 'storyQ', 'oddCard'])]; prefs.gamesAdded = true; store.set(K.prefs, prefs); }
if (prefs.types && !prefs.scenarioAdded) { prefs.types = [...new Set([...prefs.types, ...TYPE_IDS.filter(id => TYPES[id].group === 'scenario')])]; prefs.scenarioAdded = true; store.set(K.prefs, prefs); }
if (prefs.types && !prefs.classicAdded) { prefs.types = [...new Set([...prefs.types, ...TYPE_IDS.filter(id => TYPES[id].group === 'classic')])]; prefs.classicAdded = true; store.set(K.prefs, prefs); }

function makeQuestion(c, o, typeIds) {
  for (let tries = 0; tries < 12; tries++) {
    const t = pick(typeIds);
    const T = TYPES[t];
    if (T.suitQ || T.free) { const q = T.make(); if (q) return Object.assign(q, { type: t }); continue; }
    if (T.majorOnly && c.arcana !== 'Major') continue;
    if (T.ok && !T.ok(c)) continue;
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
  const inScope = C.filter(scopeFn(scope));
  t = t.filter(id => !(TYPES[id].majorOnly && !hasMajor) && !(TYPES[id].suitQ && !hasMinor) && !(TYPES[id].ok && !inScope.some(TYPES[id].ok)));
  return t.length ? t : ['card2kw'];
}

/* ---------- card art ---------- */
function starPath(n, R, r, rot) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (rot + i * 180 / n) * Math.PI / 180, rr = i % 2 ? r : R;
    d += (i ? 'L' : 'M') + (rr * Math.cos(a)).toFixed(1) + ' ' + (rr * Math.sin(a)).toFixed(1);
  }
  return d + 'Z';
}
// Original Rider-Waite-Smith scans (Pamela Colman Smith, 1909; public domain in the US), one file per card id.
function cardSVG(c, o) {
  const label = esc(`${c.name}${o === 'hide' ? '' : ', ' + O(o).toLowerCase()}`);
  return `<img class="rws${o === 'r' ? ' rev' : ''}" src="cards/${c.id}.jpg" width="350" height="600" alt="${label}" loading="lazy" decoding="async">`;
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
  if (q.art === 'crop') return `<div class="crop${q.artO === 'r' ? ' rev' : ''}"><img src="cards/${byId[q.card].id}.jpg" alt="Card with its name hidden${q.artO === 'r' ? ', reversed' : ''}" width="350" height="600"></div>`;
  if (q.art === 'suit') return suitSVG(q.suit);
  if (q.art === 'story') return `<div class="storyart">${q.spread.map(([id, o], i) => `<figure>${cardSVG(byId[id], o)}<figcaption>${['Past', 'Present', 'Future'][i]}</figcaption></figure>`).join('')}</div>`;
  if (q.art === 'four') return `<div class="fourart">${q.four.map((id, i) => `<figure>${q.names ? cardSVG(byId[id], 'u') : `<div class="crop"><img src="cards/${id}.jpg" alt="Card ${'ABCD'[i]}" width="350" height="600"></div>`}<figcaption>${q.names ? esc(byId[id].name) : 'Card ' + 'ABCD'[i]}</figcaption></figure>`).join('')}</div>`;
  if (q.art === 'spread') return miniSpread(q.spread.map(([id, o]) => [byId[id], o]));
  if (q.art === 'layout') return layoutHTML(PT.spreads.find(x => x.id === q.sp), null, q.hi, true);
  if (q.art === 'pair') { const a = byId[q.card], b = byId[q.other]; return `<div class="pairart">${[a, b].sort((x, y) => q.options.indexOf(x.name) - q.options.indexOf(y.name)).map(x => `<figure>${cardSVG(x, q.artO)}<figcaption>${esc(x.name)}</figcaption></figure>`).join('')}</div>`; }
  if (q.art === 'card') return cardSVG(byId[q.card], q.artO === 'hide' ? 'u' : q.artO) + (q.artO === 'hide' ? '<p class="muted" style="text-align:center;margin:.4em 0 0;font-size:14px">Orientation hidden</p>' : '');
  return '';
}

/* ---------- explanations ---------- */
function explain(q) {
  if (q.type === 'storyQ') {
    return `${q.wrote ? `<p><b>Your story:</b> <em>${esc(q.wrote)}</em></p>` : ''}${q.spread.map(([id, o], i) => { const c = byId[id]; return `<p><b>${['Past', 'Present', 'Future'][i]}: ${esc(c.name)}, ${O(o).toLowerCase()}</b> — ${esc(kw(c, o))}. ${esc(o === 'u' ? c.summary_upright : c.summary_reversed)}</p>`; }).join('')}<p class="muted">Wen reads a three-card spread like the acts of a play. The wrong tellings flip a card’s orientation or attach keywords to the wrong card.</p>`;
  }
  if (q.type === 'oddCard') {
    return `<p>${esc(q.why)}</p><ul class="poslist">${q.four.map((id, i) => { const c = byId[id]; return `<li${i === q.answer ? ' class="hi"' : ''}>${q.names ? '' : `Card ${'ABCD'[i]}: `}<a href="#card-${id}">${esc(c.name)}</a> — ${c.arcana === 'Major' ? `Major, ${esc(c.element)}, ${esc(c.polarity)}` : `${esc(c.suit)} (${esc(c.element)}), ${esc(c.rank)}`}</li>`; }).join('')}</ul>`;
  }
  if (q.type === 'landscapeQ') {
    const L = landscape(q.spread.map(([id, o]) => [byId[id], o])).filter(x => x.k !== 'info');
    return L.map(x => `<p><b>${esc(x.title)}:</b> ${esc(x.text)}</p>`).join('') + `<p class="muted">From Wen’s chapter 15, “Consideration of the Spread Landscape.” Cards: ${q.spread.map(([id, o]) => esc(byId[id].name) + (o === 'r' ? ' (r)' : '')).join(', ')}.</p><p><a href="#spreads">Practice a spread</a></p>`;
  }
  if (q.type === 'spreadPos') {
    const sp = PT.spreads.find(x => x.id === q.sp);
    return `<p class="muted">${esc(sp.note)}</p><ol class="poslist">${sp.pos.slice().sort((a, b) => a.n - b.n).map(x => `<li${x.n === (q.hi || q.ans) ? ' class="hi"' : ''}><b>${esc(x.name)}:</b> ${esc(x.desc)}</li>`).join('')}</ol>`;
  }
  if (q.type === 'suit') {
    const suit = q.suit || q.suitAns;
    const t = D.suits[suit].table;
    return `<p><b>Suit of ${esc(suit)}</b>: ${esc(t['Classical Element'])}, ${esc(t['Fundamental Energy'])}; ${esc(t['Season'])}, ${esc(t['Cardinal Direction'])}; signs ${esc(t['Astrological Signs'])}.</p><p><a href="#suit-${suit.toLowerCase()}">See the full ${esc(suit)} correspondence table</a></p>`;
  }
  const c = byId[q.card];
  const src = q.src ? `<p><b>From Holistic Tarot (${O(q.o).toLowerCase()}):</b> “${esc(unmask(q.src, c))}”</p>` : q.csrc ? `<p><b>From ${esc(BOOK[q.csrc.src])}:</b> “${esc(unmask(q.csrc.t, c))}”</p>` : '';
  const old = classicLine(c, q.o);
  const patQ = TYPES[q.type].group === 'patterns';
  let extra = patQ ? numberLine(c) : '';
  if (q.note) extra = `<p><b>Wen’s note:</b> “${esc(q.note.t)}”</p>` + extra;
  if (q.odd) extra += `<p class="muted">The other three are ${plural(q.odd.rank)} (${esc(PT.numbers[q.odd.rank].label)}): ${q.odd.cards.map(id => esc(byId[id].name)).join(', ')}.</p>`;
  if (q.other) { const b = byId[q.other]; extra += `<p class="muted"><b>${esc(b.name)}, ${O(q.o).toLowerCase()}:</b> ${esc(kw(b, q.o))}</p>`; }
  const sum = `<p><b>${O(q.o)} in short:</b> ${esc(q.o === 'u' ? c.summary_upright : c.summary_reversed)}</p>`;
  const el = c.arcana === 'Major' ? `<p class="muted">Element: ${esc(c.element)} (${esc(c.polarity)})${c.numbers ? '; relevant number(s): ' + esc(c.numbers) : ''}.</p>` : `<p class="muted">Suit of ${esc(c.suit)}: element ${esc(c.element)}.</p>`;
  return `${src}<div class="kwgrid"><div class="kw"><small>${esc(c.name)} — upright</small>${esc(kw(c, 'u'))}</div><div class="kw"><small>${esc(c.name)} — reversed</small>${esc(kw(c, 'r'))}</div></div>${sum}${extra}<details class="more"><summary>More on the ${esc(c.name.replace(/^The /, ''))}: number, element, Waite & Mathers</summary>${patQ ? '' : numberLine(c)}${old}${el}</details><p><a href="#card-${c.id}">Read the full entry, with all four books</a></p>`;
}
function classicLine(c, o) {
  const k = o === 'u' ? 'up' : 'rev';
  const rows = ['waite', 'mathers'].filter(s => c.classic[s] && c.classic[s][k]).map(s => `<b>${BOOK_SHORT[s]}:</b> ${esc(c.classic[s][k])}`);
  return rows.length ? `<p class="muted">${O(o)} in the classics — ${rows.join(' · ')}</p>` : '';
}
function answerLabel(q) {
  if (q.type === 'suit' || TYPES[q.type].free) return '';
  const c = byId[q.card];
  return `${c.name}, ${O(q.o).toLowerCase()}`;
}

/* ---------- router ---------- */
const NAV_GROUP = { library: 'learn', patterns: 'learn', practice: 'practice', exam: 'practice', flashcards: 'practice', play: 'games', journal: 'today' };
const SUBNAV = { today: [['today', 'Today’s card'], ['journal', 'Journal']], learn: [['library', 'Card library'], ['patterns', 'Patterns']], practice: [['practice', 'Quiz'], ['exam', 'Exam'], ['flashcards', 'Flashcards']] };
const routes = { home: renderHome, games: renderGames, play: () => practice && practice.active && practice.game ? drawPracticeQ() : renderGames(), today: renderToday, spreads: renderSpreads, patterns: renderPatterns, practice: renderPractice, exam: renderExam, flashcards: renderFlash, library: renderLibrary, progress: renderProgress, journal: h => renderJournal(h), account: () => renderAccount() };
let cleanup = null;
// "/" jumps to the search box on pages that have one (library, journal)
document.addEventListener('keydown', e => {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = document.activeElement; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  const q = document.getElementById('lib-q') || document.getElementById('j-q'); if (!q) return;
  e.preventDefault(); q.focus(); q.select();
});
// Remember the scroll position of each history entry, so Back returns to where you were
let navSeq = Date.now(), navCur = null;
const scrollMem = {};
window.addEventListener('scroll', () => { if (navCur !== null) scrollMem[navCur] = window.scrollY; }, { passive: true });
const MORE_GROUPS = new Set(['games', 'spreads', 'progress', 'account']);
function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  const hs = history.state, known = hs && hs.idx !== undefined;
  if (!known) history.replaceState({ idx: ++navSeq }, '');
  const fresh = navCur !== history.state.idx;
  navCur = history.state.idx;
  const sheet = document.getElementById('more-sheet'); if (sheet && sheet.open) sheet.close();
  const h = (location.hash || '#home').slice(1);
  let tab = h;
  if (h.startsWith('card-') || h.startsWith('suit-')) tab = 'library';
  if (!routes[tab]) tab = 'home';
  const grp = NAV_GROUP[tab] || tab;
  document.querySelectorAll('#tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.group === grp ? 'page' : 'false'));
  const bgrp = MORE_GROUPS.has(grp) ? 'more' : grp;
  document.querySelectorAll('#bottomnav [data-group]').forEach(a => a.setAttribute('aria-current', a.dataset.group === bgrp ? 'page' : 'false'));
  const sub = document.getElementById('subnav'), items = SUBNAV[grp];
  sub.hidden = !items;
  sub.innerHTML = items ? `<div class="subnav-in">${items.map(([id, label]) => `<a href="#${id}" aria-current="${id === tab ? 'page' : 'false'}">${label}</a>`).join('')}</div>` : '';
  const cur = document.querySelector(`#tabs a[href="#${tab}"]`); if (cur) { const n = cur.parentElement; n.scrollLeft = Math.max(0, cur.offsetLeft - (n.clientWidth - cur.offsetWidth) / 2); }
  routes[tab](h);
  if (fresh) {
    view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
    window.scrollTo({ top: known && scrollMem[navCur] ? scrollMem[navCur] : 0 });
  }
}
window.addEventListener('hashchange', route);

/* ---------- practice ---------- */
let practice = null;
function chipRow(name, items, cur) {
  return `<div class="chips" role="group">${items.map(([id, label]) => `<button type="button" class="chip" data-${name}="${id}" aria-pressed="${id === cur}">${esc(label)}</button>`).join('')}</div>`;
}
function overall() {
  let n = 0, c = 0, ur = { u: [0, 0], r: [0, 0] };
  for (const [k, s] of Object.entries(stats)) { n += s.n; c += s.c; const o = k.split('|')[1]; if (!ur[o]) continue; ur[o][0] += s.c; ur[o][1] += s.n; }
  return { n, c, ur };
}
const TYPE_GROUPS = [['wen', 'From Holistic Tarot (Wen)'], ['patterns', 'Number patterns (Wen)'], ['compare', 'Compare & contrast (Wen)'], ['scenario', 'Scenarios, stories & spreads (Wen)'], ['classic', 'From the classic texts (Waite, Mathers, Ouspensky)']];
function renderPractice() {
  if (practice && practice.active && !practice.game) return drawPracticeQ();
  if (practice && practice.game) practice = null;
  const ov = overall();
  const types = prefs.types || TYPE_IDS;
  const sample = [byId['cups-seven'], byId['major-17'], byId['swords-two']];
  view.innerHTML = `
  <div class="setup">
    <div>
      <h2>Practice by card, suit and orientation</h2>
      <p class="muted">Choose the cards and question types, then start. After every answer you see the book’s wording. Questions come from Wen’s keyword tables and Cyclopedia, plus Waite, Mathers and Ouspensky.</p>
      <fieldset><legend>Cards</legend>${chipRow('scope', SCOPES.map(s => [s[0], s[1]]), prefs.scope)}</fieldset>
      <fieldset><legend>Orientation</legend>${chipRow('orient', ORIENTS, prefs.orient)}</fieldset>
      <fieldset><legend>Question types</legend>
        ${TYPE_GROUPS.map(([g, title]) => { const ids = TYPE_IDS.filter(id => (TYPES[id].group || 'wen') === g), on = ids.filter(id => types.includes(id)).length;
          return `<details class="tgroup-box" data-g="${g}"><summary><span class="tgroup">${title}</span><span class="count" data-count="${g}">${on} of ${ids.length} on</span></summary>
          <div class="row tg-actions"><button type="button" class="btn small" data-all="${g}">All</button><button type="button" class="btn small" data-none="${g}">None</button></div>
          ${ids.map(id => `<label class="check"><input type="checkbox" id="t-${id}" data-type="${id}" data-group="${g}" ${types.includes(id) ? 'checked' : ''}><span><b>${esc(TYPES[id].label)}</b><br><span class="muted">${esc(TYPES[id].desc)}</span></span></label>`).join('')}</details>`; }).join('')}
      </fieldset>
      <fieldset><legend>Session</legend>
        <div class="row">
          <label for="p-count">Questions</label>
          <select id="p-count">${[10, 20, 40, 78, 0].map(n => `<option value="${n}" ${+prefs.count === n ? 'selected' : ''}>${n || 'Unlimited'}</option>`).join('')}</select>
          <label class="check"><input type="checkbox" id="p-adapt" ${prefs.adaptive ? 'checked' : ''}><span>Focus on cards I miss</span></label>
        </div>
      </fieldset>
      <div class="actions startbar"><button class="btn primary" id="p-start">Start practice</button><button class="btn" id="p-weak" title="Drill the 20 card + orientation pairs you miss most">Drill my weakest</button></div>
    </div>
    <div class="panel">
      <div class="hero-cards">${cardSVG(sample[0], 'u')}${cardSVG(sample[1], 'u')}${cardSVG(sample[2], 'r')}</div>
      <h3>Your record</h3>
      <div class="stats-line">
        <div><b>${ov.n}</b><span class="muted">answered</span></div>
        <div><b>${pct(ov.c, ov.n)}%</b><span class="muted">correct</span></div>
        <div><b>${ov.ur.u[1] ? pct(ov.ur.u[0], ov.ur.u[1]) + '%' : '—'}</b><span class="muted">upright</span></div>
        <div><b>${ov.ur.r[1] ? pct(ov.ur.r[0], ov.ur.r[1]) + '%' : '—'}</b><span class="muted">reversed</span></div>
      </div>
      <p class="muted">The deck holds ${C.length} cards and ${C.reduce((a, c) => a + c.bank_upright.length + c.bank_reversed.length, 0).toLocaleString()} quotable lines from the book, so questions keep changing.</p>
    </div>
  </div>`;
  view.querySelectorAll('[data-scope]').forEach(b => b.onclick = () => { prefs.scope = b.dataset.scope; savePrefs(); renderPractice(); });
  view.querySelectorAll('[data-orient]').forEach(b => b.onclick = () => { prefs.orient = b.dataset.orient; savePrefs(); renderPractice(); });
  const syncTypes = () => { prefs.types = [...view.querySelectorAll('[data-type]:checked')].map(x => x.dataset.type); savePrefs();
    view.querySelectorAll('[data-count]').forEach(el => { const g = el.dataset.count, all = view.querySelectorAll(`[data-group="${g}"]`); el.textContent = `${[...all].filter(x => x.checked).length} of ${all.length} on`; });
    document.getElementById('p-start').disabled = !prefs.types.length; };
  view.querySelectorAll('[data-type]').forEach(b => b.onchange = syncTypes);
  view.querySelectorAll('[data-all],[data-none]').forEach(b => b.onclick = () => { const g = b.dataset.all || b.dataset.none; view.querySelectorAll(`[data-group="${g}"]`).forEach(x => x.checked = !!b.dataset.all); syncTypes(); });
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
function startPractice(fixedPairs, onlyTypes, opts = {}) {
  if (fixedPairs && !fixedPairs.length) { fixedPairs = null; }
  const scope = opts.scope || (fixedPairs ? 'all' : prefs.scope);
  practice = { active: true, i: 0, right: 0, game: opts.game || null, total: opts.total || (fixedPairs ? fixedPairs.length : +prefs.count), pairs: fixedPairs || pairPool(scope, opts.orient || prefs.orient), fixed: !!fixedPairs, types: enabledTypes(scope, onlyTypes || prefs.types), recent: new Set(), q: null, answered: false };
  nextPractice();
}
function nextPractice() {
  const p = practice;
  if (p.total && p.i >= p.total) return finishPractice();
  const [c, o] = p.fixed ? p.pairs[p.i % p.pairs.length] : weightedPick(p.pairs, prefs.adaptive, p.recent);
  p.recent.add(`${c.id}|${o}`); if (p.recent.size > 12) p.recent.delete(p.recent.values().next().value);
  p.q = makeQuestion(c, o, p.types); p.answered = false; p.choice = null;
  drawPracticeQ();
  window.scrollTo({ top: 0 });
}
function qBody(q, n, total, extraHead = '') {
  return `<div class="art ${['back', 'card', 'crop', 'suit'].includes(q.art) ? 'one' : 'multi'}">${artFor(q)}</div><div>
    <div class="qhead"><span>Question ${n}${total ? ' of ' + total : ''} · ${esc(TYPES[q.type].label)}</span>${extraHead}</div>
    ${total ? `<div class="progressbar"><i style="width:${pct(n - 1, total)}%"></i></div>` : ''}
    <p class="stem">${esc(q.stem)}</p>
    ${q.quote ? `<blockquote>${show(q.quote)}</blockquote>` : ''}
    ${q.write && !q.shownOpts ? `<label for="q-write" class="writelabel"><b>Your story first.</b> What happened, what is happening, where is it going? (Optional; it isn’t graded.)</label><textarea id="q-write" rows="3" placeholder="It began with…">${esc(q.wrote || '')}</textarea><div class="actions"><button class="btn primary" id="q-showopts">Show the choices</button></div>` : ''}
    <ul class="opts"${q.write && !q.shownOpts ? ' hidden' : ''}>${q.options.map((t, i) => `<li><button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span>${show(t)}</span></button></li>`).join('')}</ul>`;
}
function drawPracticeQ() {
  if (cleanup) { cleanup(); cleanup = null; }
  const p = practice, q = p.q;
  view.innerHTML = `<div class="quiz">${qBody(q, p.i + 1, p.total, `<span id="p-right">${runLabel(p)}</span>`)}<div id="fb"></div>
    <div class="actions nextbar"><button class="btn primary" id="p-next" ${p.answered ? '' : 'hidden'}>Next question</button><button class="btn" id="p-end">End session</button><span class="kbdhint muted">Keys: A–D to answer · Enter for next</span></div></div></div>`;
  view.querySelectorAll('.opt').forEach(b => b.onclick = () => answerPractice(+b.dataset.i));
  const qw = document.getElementById('q-write'); if (qw) { qw.oninput = () => { q.wrote = qw.value; }; document.getElementById('q-showopts').onclick = () => { q.shownOpts = true; drawPracticeQ(); }; }
  document.getElementById('p-next').onclick = () => { p.i++; nextPractice(); };
  document.getElementById('p-end').onclick = finishPractice;
  if (p.answered) paintAnswer();
  const keyh = e => {
    if (e.target.closest('input,select,textarea')) return;
    const k = e.key.toUpperCase();
    if (!p.answered && q.write && !q.shownOpts) return;
    if (!p.answered && 'ABCD1234'.includes(k) && k) { const i = 'ABCD'.includes(k) ? 'ABCD'.indexOf(k) : +k - 1; if (i < q.options.length) answerPractice(i); }
    else if (p.answered && (e.key === 'Enter' || e.key === 'ArrowRight')) { p.i++; nextPractice(); }
  };
  document.addEventListener('keydown', keyh);
  cleanup = () => document.removeEventListener('keydown', keyh);
}
const runLabel = p => `${p.right} correct${p.run >= 3 ? ` · <span class="run">${p.run} in a row</span>` : ''}`;
function answerPractice(i) {
  const p = practice; if (p.answered) return;
  p.answered = true; p.choice = i;
  const ok = i === p.q.answer;
  if (ok) { p.right++; p.run = (p.run || 0) + 1; } else p.run = 0;
  record(p.q.key, ok);
  document.getElementById('p-right').innerHTML = runLabel(p);
  paintAnswer();
  document.getElementById('p-next').hidden = false;
  document.getElementById('p-next').focus({ preventScroll: true });
  if (innerWidth <= 760) document.getElementById('fb').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function paintAnswer() {
  const p = practice, q = p.q, ok = p.choice === q.answer;
  view.querySelectorAll('.opt').forEach(b => { const i = +b.dataset.i; b.disabled = true; if (i === q.answer) b.classList.add('right'); else if (i === p.choice) b.classList.add('wrong'); });
  if (q.art === 'four' && !q.names) view.querySelectorAll('.fourart figcaption').forEach((f, i) => f.textContent = byId[q.four[i]].name);
  if (q.art === 'back' || q.art === 'crop' || q.artO === 'hide') view.querySelector('.art').innerHTML = q.card ? cardSVG(byId[q.card], q.o) : suitSVG(q.suit || q.suitAns);
  document.getElementById('fb').innerHTML = `<div class="feedback ${ok ? 'good' : 'bad'}"><h3>${ok ? 'Correct' : 'Not quite'}${answerLabel(q) ? ' — ' + esc(answerLabel(q)) : ''}</h3>${explain(q)}</div>`;
}
function finishPractice() {
  const p = practice; practice = null;
  if (cleanup) { cleanup(); cleanup = null; }
  const done = p.i + (p.answered ? 1 : 0);
  if (p.game) {
    const best = store.get(K.games, {}), sc = pct(p.right, done), prev = best[p.game];
    if (done && (prev === undefined || sc > prev)) { best[p.game] = sc; store.set(K.games, best); }
    const G = GAMES.find(g => g.id === p.game);
    view.innerHTML = `<div class="panel endcard"><p class="muted">${esc(G.title)}</p><h2>${p.right} of ${done}</h2><p class="big ${sc >= 80 ? 'pass' : 'fail'}">${sc}%</p><p>${prev === undefined ? 'First score saved.' : sc > prev ? `New best! (was ${prev}%)` : `Best so far: ${prev}%`}</p><div class="actions"><button class="btn primary" id="again">Play again</button><a class="btn" href="#games">All games</a></div></div>`;
    document.getElementById('again').onclick = () => playGame(G.id);
    return;
  }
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
  const types = TYPE_IDS.filter(t => t !== 'suit' && !TYPES[t].free);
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
    <div class="actions startbar"><button class="btn primary" id="e-start">Start exam</button></div>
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
    <div class="actions startbar"><button class="btn primary" id="f-due" ${due.length ? '' : 'disabled'}>Study ${due.length} due</button><button class="btn" id="f-all">Shuffle all ${pairs.length}</button></div>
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
      ${classicLine(c, o)}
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
      <span class="searchwrap" style="display:block;margin-bottom:10px"><input type="search" id="lib-q" placeholder="Search names, keywords, text" value="${esc(libQuery)}" aria-label="Search cards" style="width:100%"><kbd aria-hidden="true">/</kbd></span>
      <div class="cardlist" id="lib-list"></div>
    </div><div id="lib-detail"></div></div>`;
  const list = () => {
    const q = libQuery.trim().toLowerCase();
    const hit = c => !q || [c.name, kw(c, 'u'), kw(c, 'r'), c.imagery, ...c.upright, ...c.reversed, classicText(c)].join(' ').toLowerCase().includes(q);
    const groups = [['Major Arcana', C.filter(c => c.arcana === 'Major')], ...SUITS.map(s => [s, C.filter(c => c.suit === s)])];
    document.getElementById('lib-list').innerHTML = groups.map(([g, cs]) => {
      const hits = cs.filter(hit); if (!hits.length) return '';
      const head = SUITS.includes(g) ? `<h4><a href="#suit-${g.toLowerCase()}">Suit of ${g} — correspondences</a></h4>` : `<h4>${g}</h4>`;
      return head + hits.map(c => `<button data-id="${c.id}" aria-current="${sel && sel.id === c.id}"><span>${esc(c.name)}</span><span class="muted">${c.arcana === 'Major' ? ROMAN[c.number] : ''}</span></button>`).join('');
    }).join('') || '<p class="muted">No cards match.</p>';
    view.querySelectorAll('#lib-list button').forEach(b => b.onclick = () => { location.hash = '#card-' + b.dataset.id; });
  };
  list();
  const libEl = view.querySelector('.lib'); libEl.classList.toggle('searching', !!libQuery.trim());
  document.getElementById('lib-q').oninput = e => { libQuery = e.target.value; libEl.classList.toggle('searching', !!libQuery.trim()); list(); if (sel) drawDetail(sel); };
  if (suitSel) drawSuit(suitSel); else drawDetail(sel);
}
function classicText(c) {
  const k = c.classic, out = [];
  for (const s of ['waite', 'mathers', 'ouspensky']) if (k[s]) for (const v of Object.values(k[s])) out.push(v);
  return out.join(' ');
}
function chunkText(t, n = 4) {
  const ss = t.match(/[^.!?]+[.!?]+["”’]?\s*|[^.!?]+$/g) || [t], out = [];
  for (let i = 0; i < ss.length; i += n) out.push(ss.slice(i, i + n).join('').trim());
  return out;
}
function classicSections(c) {
  const k = c.classic, W = k.waite, M = k.mathers, U = k.ouspensky;
  const row = (label, t) => t ? `<p><b>${label}:</b> ${hl(t)}</p>` : '';
  const q = libQuery.trim().toLowerCase();
  const open = q && classicText(c).toLowerCase().includes(q) ? ' open' : '';
  let h = '';
  if (W) h += `<details class="classic"${open}><summary>A. E. Waite, <cite>The Pictorial Key to the Tarot</cite> (1910)</summary>
    ${W.desc ? `<p><em>${hl(W.desc)}</em></p>` : ''}${row('Divinatory meaning', W.up)}${row('Reversed', W.rev || (c.id === 'cups-two' ? '(Waite gives no reversed meaning for this card.)' : ''))}${row('Additional meaning', W.extra_up)}${row('Additional, reversed', W.extra_rev)}</details>`;
  if (M) h += `<details class="classic"${open}><summary>S. L. MacGregor Mathers, <cite>The Tarot</cite> (1888)</summary>
    ${M.italian ? `<p class="muted">Italian: ${hl(M.italian)} · French: ${hl(M.french)} · Hebrew letter: ${hl(M.hebrew)}</p>` : ''}${M.desc ? `<p><em>${hl(M.desc)}</em></p>` : ''}${row('Meaning', M.up)}${row('Reversed', M.rev || (c.id === 'swords-three' ? '(blank in the source text)' : ''))}</details>`;
  if (U) h += `<details class="classic"${open}><summary>P. D. Ouspensky, <cite>The Symbolism of the Tarot</cite> (1913)</summary>${chunkText(U.text).map(p => `<p>${hl(p)}</p>`).join('')}</details>`;
  return h ? `<section><h3>In the classic texts</h3>${h}</section>` : '';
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
    ${classicSections(c)}
    ${partners(c).length ? `<section><h3>Wen compares it with</h3><p>${partners(c).map(x => `<a href="#card-${x.id}">${esc(x.name)}</a>`).join(' · ')}</p></section>` : ''}
    ${numberLine(c)}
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
    document.getElementById('pg-confirm').innerHTML = `<div class="feedback bad"><p>Erase all quiz stats, flashcard boxes and exam history${user ? ' on this device and in your account' : ' on this device'}? Your journal is kept.</p><div class="actions"><button class="btn primary" id="pg-yes">Erase</button><button class="btn" id="pg-no">Cancel</button></div></div>`;
    document.getElementById('pg-yes').onclick = () => { stats = {}; leit = {}; store.set(K.stats, stats); store.set(K.leit, leit); store.set(K.exams, []); renderProgress(); };
    document.getElementById('pg-no').onclick = () => { document.getElementById('pg-confirm').innerHTML = ''; };
  };
}

/* ---------- games hub ---------- */
K.games = 'ht.games.v1';
const GAMES = [
  { id: 'story', title: 'Story mode', card: 'major-0', types: ['storyQ'], desc: 'Three cards as past, present and future. Write your own story, then pick the telling that matches the cards.' },
  { id: 'odd', title: 'Odd one out', card: 'cups-seven', types: ['oddCard'], desc: 'Four cards. Three share a suit, a number, an element or a polarity. Spot the one that doesn’t belong.' },
  { id: 'lookalikes', title: 'Look-alikes', card: 'swords-two', types: ['lookalike', 'compareNote'], desc: 'Tell similar cards apart, with Wen’s compare and contrast notes.' },
  { id: 'seekers', title: 'Seeker scenarios', card: 'major-2', types: ['scenarioTopic'], desc: 'Someone asks about love, career, money or health. Which reading fits the card?' },
  { id: 'landscape', title: 'Read the spread', card: 'major-10', types: ['landscapeQ', 'spreadPos'], desc: 'Spot the pattern in a dealt spread, and know what each position means.' },
  { id: 'pictures', title: 'Name that picture', card: 'major-17', types: ['picture2card', 'picture2kw'], desc: 'The card’s name is cropped off. Recognize it from the art alone.' },
  { id: 'numbers', title: 'Number patterns', card: 'wands-five', types: ['numTheme', 'numWhich', 'numSpread', 'oddOne', 'courtElement'], desc: 'What Fives, Nines and Knights have in common across the suits.' },
];
function playGame(id) {
  const G = GAMES.find(g => g.id === id);
  if (location.hash !== '#play') location.hash = '#play';
  startPractice(null, G.types, { total: 10, game: G.id, scope: 'all', orient: 'both' });
}
function renderGames() {
  const best = store.get(K.games, {});
  view.innerHTML = `<div class="pagehead"><h2>Games</h2><p class="muted">Ten quick rounds each. Your best score is kept on this device.</p></div>
    <div class="tiles">${GAMES.map(g => `<article class="tile game"><div class="tile-art">${cardSVG(byId[g.card], 'u')}</div><div class="tile-body">
      <h3>${esc(g.title)}</h3><p>${esc(g.desc)}</p>
      <div class="tile-foot"><span class="muted">${best[g.id] === undefined ? 'Not played yet' : `Best: ${best[g.id]}%`}</span><button class="btn primary small" data-play="${g.id}">Play</button></div></div></article>`).join('')}</div>`;
  view.querySelectorAll('[data-play]').forEach(b => b.onclick = () => playGame(b.dataset.play));
}

/* ---------- home ---------- */
function renderHome() {
  const ov = overall();
  const mastered = C.flatMap(c => ['u', 'r'].map(o => level(`${c.id}|${o}`))).filter(l => l === 4).length;
  const days = store.get(K.daily, {}), today = days[dayKey()], st = streak(days);
  const now = Date.now(), due = pairPool(prefs.fscope, prefs.forient).filter(([c, o]) => { const l = leit[`${c.id}|${o}`]; return !l || l.due <= now; }).length;
  const exams = store.get(K.exams, []), lastExam = exams[exams.length - 1];
  const readings = store.get(K.readings, []).length;
  const tc = today && byId[today.id];
  const next = [];
  if (!today) next.push(['#today', 'Draw today’s card', st ? `Keep your ${st}-day streak going.` : 'Start a daily habit.']);
  else if (!today.pm) next.push(['#today', 'Reflect on today’s card', `${tc.name}${today.o === 'r' ? ', reversed' : ''}: how did it show up?`]);
  if (!ov.n) next.push(['#practice', 'Take your first quiz', 'The Minor Arcana are selected to start.']);
  else if (weakest(20).length) next.push(['#weak', 'Drill your weakest cards', 'Twenty card + orientation pairs you miss most.']);
  if (due) next.push(['#flashcards', `${due} flashcards due`, 'Spaced repetition keeps them in memory.']);
  if (!readings) next.push(['#spreads', 'Try a three-card spread', 'Write your own reading, then compare with the book.']);
  next.push(['#games', 'Play story mode', 'Turn three cards into one story.']);
  const MODES = [
    ['#today', 'Today', 'major-19', 'One card a day, with a morning reading and an evening reflection.'],
    ['#journal', 'Journal', 'major-9', 'Your daily pulls, readings and what you learned, in one timeline.'],
    ['#spreads', 'Spreads', 'major-10', 'Deal Wen’s spreads, from one card to the Celtic Cross, and read them.'],
    ['#practice', 'Quiz', 'cups-seven', '26 question types on meanings, keywords, pictures and patterns.'],
    ['#exam', 'Exam', 'major-11', '60 questions in 75 minutes, with a score report.'],
    ['#flashcards', 'Flashcards', 'major-2', 'Spaced repetition for all 156 card + orientation pairs.'],
    ['#games', 'Games', 'major-0', 'Story mode, odd one out, look-alikes and more.'],
    ['#patterns', 'Patterns', 'wands-five', 'Numbers, court ranks, and cards that look alike.'],
    ['#library', 'Library', 'major-5', 'Every card in Wen, Waite, Mathers and Ouspensky.'],
    ['#progress', 'Progress', 'major-21', 'Your mastery grid and weak spots.'],
  ];
  view.innerHTML = `<section class="home-hero">
    <div class="hero-text"><h2>Learn the tarot, card by card</h2>
      <p>All 78 cards upright and reversed, from Benebell Wen’s <cite>Holistic Tarot</cite> and the classic texts of Waite, Mathers and Ouspensky.</p>
      <div class="statgrid">
        <div><b>${mastered}</b><span>of 156 mastered</span></div>
        <div><b>${ov.n ? pct(ov.c, ov.n) + '%' : '—'}</b><span>${ov.n} answered</span></div>
        <div><b>${st}</b><span>day streak</span></div>
        <div><b>${lastExam ? lastExam.s + '%' : '—'}</b><span>last exam</span></div>
      </div></div>
    <a class="hero-today" href="#today">${tc ? cardSVG(tc, today.o) : backSVG('')}<span>${tc ? `Today: ${esc(tc.name)}${today.o === 'r' ? ', reversed' : ''}` : 'Draw today’s card'}</span></a>
  </section>
  <section class="home-next"><h3>Up next</h3><div class="nextlist">${next.slice(0, 4).map(([href, t, d]) => `<a class="nextitem" href="${href}"><b>${esc(t)}</b><span class="muted">${esc(d)}</span><span class="arrow" aria-hidden="true">→</span></a>`).join('')}</div></section>
  <section><h3>Everything</h3><div class="tiles modes">${MODES.map(([href, t, id, d]) => `<a class="tile mode" href="${href}"><div class="tile-art">${cardSVG(byId[id], 'u')}</div><div class="tile-body"><h3>${t}</h3><p>${d}</p></div></a>`).join('')}</div></section>`;
  const w = view.querySelector('a[href="#weak"]'); if (w) w.onclick = e => { e.preventDefault(); location.hash = '#practice'; startPractice(weakest(20)); };
}

/* ---------- spread practice ---------- */
K.readings = 'ht.readings.v1';
let reading = null;
function layoutHTML(sp, cards, hi, small) {
  // cards: null (blank slots) or array aligned with sp.pos of {c, o, up}
  return `<div class="layout${small ? ' small' : ''}" style="grid-template-columns:repeat(${sp.cols},var(--cw));grid-template-rows:repeat(${sp.rows},calc(var(--cw) * .86))">${sp.pos.map((P, i) => {
    const x = cards && cards[i];
    const face = !x ? `<div class="slot">${P.n}</div>` : x.up ? cardSVG(x.c, x.o) : backSVG('');
    return `<button type="button" class="pos${P.cross ? ' cross' : ''}${hi === P.n ? ' hi' : ''}${x && x.up ? ' up' : ''}${x && x.turning ? ' turning' : ''}" data-i="${i}" style="grid-column:${P.x};grid-row:${P.y} / span 2" aria-label="Card ${P.n}: ${esc(P.name)}${x && x.up ? ', ' + esc(x.c.name) + ' ' + O(x.o).toLowerCase() : ''}" ${small ? 'tabindex="-1"' : ''}>${face}<span class="pn">${P.n}</span></button>`;
  }).join('')}</div>`;
}
function renderSpreads() {
  if (reading) return drawReading();
  const log = store.get(K.readings, []);
  prefs.spread = prefs.spread || 'three';
  if (prefs.reversals === undefined) prefs.reversals = true;
  const sp = PT.spreads.find(x => x.id === prefs.spread);
  view.innerHTML = `<div class="setup"><div>
    <h2>Spread practice</h2>
    <p class="muted">Deal a spread from Wen’s chapter 14, write your own reading for each position, then compare with the book. Finish by telling the whole story: Wen suggests starting with “This is a story about…”.</p>
    <fieldset><legend>Spread</legend>${chipRow('sp', PT.spreads.map(x => [x.id, x.name]), prefs.spread)}</fieldset>
    <p class="muted">${esc(sp.note)}</p>
    <fieldset><legend>Reversals</legend>${chipRow('rv', [['on', 'Read with reversals'], ['off', 'Upright only']], prefs.reversals ? 'on' : 'off')}</fieldset>
    <fieldset><legend>Question (optional)</legend>
      <label for="r-topic" class="sr">Topic</label>
      <select id="r-topic">${[['', 'General reading'], ...Object.entries(TOPICS).map(([k, v]) => [k, 'About ' + v.label])].map(([k, l]) => `<option value="${k}" ${prefs.rtopic === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
      <textarea id="r-q" rows="2" placeholder="e.g. What do I need to know about my new job?" aria-label="Question">${esc(prefs.rq || '')}</textarea>
    </fieldset>
    <div class="actions startbar"><button class="btn primary" id="r-deal">Shuffle and deal</button></div>
  </div><div class="panel"><h3>${esc(sp.name)}</h3>${layoutHTML(sp, null)}<ol class="poslist">${sp.pos.slice().sort((a, b) => a.n - b.n).map(x => `<li><b>${esc(x.name)}:</b> ${esc(x.desc)}</li>`).join('')}</ol></div></div>
  ${log.length ? `<section class="panel journal"><h3>Past readings</h3>${log.slice().reverse().slice(0, 40).map(r => { const S = PT.spreads.find(x => x.id === r.sp); return `<details><summary><span>${esc(new Date(r.t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</span> <b>${esc(S.name)}</b>${r.q ? ` · ${esc(r.q)}` : ''}</summary>
      ${miniSpread(r.cards.map(([id, o]) => [byId[id], o]))}
      <ol class="poslist">${S.pos.map((P, i) => [P, i]).sort((a, b) => a[0].n - b[0].n).map(([P, i]) => `<li><b>${esc(P.name)}:</b> ${esc(byId[r.cards[i][0]].name)}${r.cards[i][1] === 'r' ? ', reversed' : ''}${r.notes[i] ? ` — <em>${esc(r.notes[i])}</em>` : ''}</li>`).join('')}</ol>
      ${r.story ? `<p><b>Story:</b> ${esc(r.story)}</p>` : ''}</details>`; }).join('')}</section>` : ''}`;
  view.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { prefs.spread = b.dataset.sp; savePrefs(); renderSpreads(); });
  view.querySelectorAll('[data-rv]').forEach(b => b.onclick = () => { prefs.reversals = b.dataset.rv === 'on'; savePrefs(); renderSpreads(); });
  document.getElementById('r-topic').onchange = e => { prefs.rtopic = e.target.value; savePrefs(); };
  document.getElementById('r-q').oninput = e => { prefs.rq = e.target.value; savePrefs(); };
  document.getElementById('r-deal').onclick = () => {
    const deck = shuffle(C);
    reading = { sp: sp.id, q: prefs.rq || '', topic: prefs.rtopic || '', t: Date.now(), cards: sp.pos.map((_, i) => ({ c: deck[i], o: prefs.reversals && Math.random() < .5 ? 'r' : 'u', up: false, shown: false, note: '' })), story: '', land: false, saved: false };
    drawReading();
  };
}
function drawReading() {
  const r = reading, sp = PT.spreads.find(x => x.id === r.sp);
  const allUp = r.cards.every(x => x.up);
  const order = sp.pos.map((P, i) => [P, i]).sort((a, b) => a[0].n - b[0].n);
  view.innerHTML = `<div class="reading"><div class="readhead"><h2>${esc(sp.name)}</h2>${r.q || r.topic ? `<p class="muted">${r.topic ? `About ${esc(TOPICS[r.topic].label)}. ` : ''}${esc(r.q)}</p>` : ''}</div>
    <div class="readgrid"><div class="panel layoutwrap">${layoutHTML(sp, r.cards)}
      <div class="actions">${allUp ? '' : '<button class="btn" id="r-all">Turn all cards</button>'}<button class="btn" id="r-new">New spread</button></div>
      <p class="muted">Tap a card to turn it over.</p></div>
    <div class="positions">${order.map(([P, i]) => { const x = r.cards[i]; return `<section class="panel posbox" id="pb-${i}"><h3><span class="tag">${P.n}</span> ${esc(P.name)}</h3><p class="muted">${esc(P.desc)}</p>
      ${!x.up ? '<p><em>Face down.</em></p>' : `<p><b>${esc(x.c.name)}, ${O(x.o).toLowerCase()}</b></p>
        <textarea data-note="${i}" rows="2" placeholder="Your reading of this card in this position…">${esc(x.note)}</textarea>
        ${x.shown ? bookFor(x, r.topic) : `<button class="btn" data-show="${i}">Show the book</button>`}`}</section>`; }).join('')}</div></div>
    ${allUp ? `<section class="panel"><h3>The whole story</h3>
      <label for="r-story">Tie the cards together. Wen suggests starting with “This is a story about…”.</label>
      <textarea id="r-story" rows="4" placeholder="This is a story about…">${esc(r.story)}</textarea>
      ${r.land ? `<h3>The spread landscape</h3>${landscape(r.cards.map(x => [x.c, x.o])).map(x => `<p><b>${esc(x.title)}:</b> ${esc(x.text)}</p>`).join('') || '<p class="muted">No strong pattern in this spread.</p>'}<p class="muted">From Wen’s chapter 15. Look at the landscape before reading card by card next time.</p>`
        : '<div class="actions"><button class="btn" id="r-land">Show the spread landscape</button></div>'}
      <div class="actions"><button class="btn primary" id="r-save">${r.saved ? 'Saved ✓' : 'Save this reading'}</button><button class="btn" id="r-quiz">Quiz me on these cards</button></div>
    </section>` : ''}</div>`;
  const keep = () => { const y = window.scrollY; drawReading(); window.scrollTo({ top: y }); };
  view.querySelectorAll('.layout .pos').forEach(b => b.onclick = () => { const x = r.cards[+b.dataset.i]; if (!x.up) { r.cards.forEach(y => y.turning = false); x.up = true; x.turning = true; keep(); x.turning = false; document.getElementById('pb-' + b.dataset.i)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } else document.getElementById('pb-' + b.dataset.i)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  view.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { r.cards[+b.dataset.show].shown = true; keep(); });
  view.querySelectorAll('[data-note]').forEach(t => t.oninput = () => { r.cards[+t.dataset.note].note = t.value; r.saved = false; });
  const el = id => document.getElementById(id);
  if (el('r-all')) el('r-all').onclick = () => { r.cards.forEach(x => { x.turning = !x.up; x.up = true; }); keep(); r.cards.forEach(x => x.turning = false); };
  el('r-new').onclick = () => { reading = null; renderSpreads(); };
  if (el('r-story')) el('r-story').oninput = e => { r.story = e.target.value; r.saved = false; };
  if (el('r-land')) el('r-land').onclick = () => { r.land = true; keep(); };
  if (el('r-save')) el('r-save').onclick = () => {
    const log = store.get(K.readings, []);
    const rec = { t: r.t, sp: r.sp, q: (r.topic ? `[${r.topic}] ` : '') + r.q, cards: r.cards.map(x => [x.c.id, x.o]), notes: r.cards.map(x => x.note), story: r.story };
    const i = log.findIndex(x => x.t === r.t); if (i >= 0) log[i] = rec; else log.push(rec);
    store.set(K.readings, log.slice(-1000)); r.saved = true; keep();
  };
  if (el('r-quiz')) el('r-quiz').onclick = () => { const pairs = r.cards.map(x => [x.c, x.o]); location.hash = '#practice'; startPractice(shuffle([...pairs, ...pairs])); };
}
function bookFor(x, topic) {
  const c = x.c, o = x.o;
  const tl = topic ? topicLines(c, o, topic) : [];
  return `<div class="book"><div class="kw"><small>${O(o)} keywords</small>${esc(kw(c, o))}</div>
    <p>${esc(o === 'u' ? c.summary_upright : c.summary_reversed)}</p>
    ${tl.length ? `<p><b>On ${esc(TOPICS[topic].label)}:</b> ${tl.slice(0, 2).map(t => esc(unmask(t, c))).join(' ')}</p>` : ''}
    ${numberLine(c)}${classicLine(c, o)}<p><a href="#card-${c.id}">Full entry</a></p></div>`;
}

/* ---------- patterns ---------- */
const thumb = (c, o = 'u') => `<a class="thumb" href="#card-${c.id}">${cardSVG(c, o)}<span>${esc(c.name)}</span></a>`;
let patTab = 'numbers';
function renderPatterns() {
  const tabs = [['numbers', 'Numbers'], ['courts', 'Court ranks'], ['compare', 'Compare & contrast']];
  view.innerHTML = `<div class="patterns"><h2>Patterns</h2>
    <p class="muted">Learn one idea per number or rank and it carries across all four suits. From Wen’s chapter 10, chapter 12 and Appendix F.</p>
    ${chipRow('pt', tabs, patTab)}<div id="pt-body"></div></div>`;
  view.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { patTab = b.dataset.pt; renderPatterns(); });
  const body = document.getElementById('pt-body');
  const quiz = (cards, types) => { location.hash = '#practice'; startPractice(shuffle(cards.flatMap(c => [[c, 'u'], [c, 'r']])), types); };
  if (patTab === 'numbers') {
    body.innerHTML = `<div class="panel"><ul>${PT.general.map(g => `<li>${esc(g)}</li>`).join('')}</ul></div>` +
      RANKS.slice(0, 10).map(r => { const N = PT.numbers[r], cs = SUITS.map(su => C.find(x => x.suit === su && x.rank === r));
        return `<section class="panel pat"><h3>${plural(r)} <span class="tag">${esc(N.label)}</span></h3>
        <p>${esc(N.theme)}</p><p class="muted">${esc(N.repeat)}</p>
        <div class="thumbs">${cs.map(c => `<div>${thumb(c)}<small>${esc(kw(c, 'u'))}</small></div>`).join('')}</div>
        <p class="muted"><b>Three ${plural(r)} in a spread:</b> ${esc(N.three)} · <b>Four:</b> ${esc(N.four)}</p>
        <button class="btn" data-quiz="${r}">Quiz me on the ${plural(r)}</button></section>`; }).join('');
    body.querySelectorAll('[data-quiz]').forEach(b => b.onclick = () => quiz(C.filter(c => c.rank === b.dataset.quiz && c.arcana === 'Minor'), ['numTheme', 'numWhich', 'numSpread', 'oddOne', 'lookalike', 'card2kw', 'kw2card']));
  } else if (patTab === 'courts') {
    body.innerHTML = `<div class="panel"><p>${esc(PT.court_general)} The pages are a universal representation of our aspirations, the knights of our quests, the queens of nurture, and the kings of our domains.</p></div>` +
      ['Page', 'Knight', 'Queen', 'King'].map(r => { const R = PT.courts[r], cs = SUITS.map(su => C.find(x => x.suit === su && x.rank === r));
        return `<section class="panel pat"><h3>${plural(r)} <span class="tag">${esc(R.story)}</span> <span class="tag">${esc(R.element)}</span></h3>
        <p>${esc(R.role)}</p>
        <div class="thumbs">${cs.map(c => `<div>${thumb(c)}<small><b>${esc(R.element)} of ${esc(c.element)}</b> · ${esc(kw(c, 'u'))}</small></div>`).join('')}</div>
        <p class="muted"><b>Three in a spread:</b> ${esc(R.three)} · <b>Four:</b> ${esc(R.four)}. ${esc(R.many)}</p>
        <button class="btn" data-quiz="${r}">Quiz me on the ${plural(r)}</button></section>`; }).join('');
    body.querySelectorAll('[data-quiz]').forEach(b => b.onclick = () => quiz(C.filter(c => c.rank === b.dataset.quiz), ['courtElement', 'numSpread', 'lookalike', 'card2kw', 'kw2card', 'meaning']));
  } else {
    const seen = new Set(), list = PAIRS.filter(p => { const k = p.a + p.b + p.t.slice(0, 30); if (seen.has(k)) return false; seen.add(k); return true; });
    body.innerHTML = `<div class="panel"><p>Wen’s compare and contrast notes, ${list.length} in all. Each one says how two cards that look or feel alike differ.</p><button class="btn primary" id="cmp-quiz">Quiz me on look-alikes</button></div>` +
      list.map(p => `<section class="panel pair"><div class="thumbs two">${thumb(byId[p.a], p.o)}${thumb(byId[p.b])}</div>
        <div><h3>${esc(byId[p.a].name)}${p.o === 'r' ? ' (reversed)' : ''} <span class="muted">${p.kind === 'Compare' ? 'compared with' : 'contrasted with'}</span> ${esc(byId[p.b].name)}</h3><p>${esc(p.t)}</p></div></section>`).join('');
    document.getElementById('cmp-quiz').onclick = () => quiz([...new Set(PAIRS.map(p => p.a))].map(id => byId[id]), ['compareNote', 'lookalike']);
  }
}

/* ---------- today: daily pull + journal ---------- */
K.daily = 'ht.daily.v1';
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function streak(days) {
  let n = 0; const d = new Date();
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
let justDrawn = false;
function renderToday(h) {
  setTimeout(() => { justDrawn = false; }, 0);
  const days = store.get(K.daily, {});
  const today = dayKey(), e = days[today];
  const save = () => store.set(K.daily, days);
  const st = streak(days);
  const past = Object.keys(days).filter(k => k !== today).sort().reverse();
  const fmtDay = k => new Date(k + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  if (!e) {
    view.innerHTML = `<div class="today"><div class="art">${backSVG('')}</div><div>
      <h2>Today’s card</h2>
      <p>Draw one card for the day. Before you read anything, write what you think it says about your day. Come back tonight and note how it showed up.</p>
      <p class="muted">${st ? `Streak: ${st} day${st > 1 ? 's' : ''}. Draw today to keep it going.` : 'Draw a card each day to build a streak.'}</p>
      <div class="actions"><button class="btn primary" id="d-draw">Draw today’s card</button></div>
    </div></div>${historyHTML(past, days, fmtDay)}`;
    document.getElementById('d-draw').onclick = () => {
      const c = pick(C), o = Math.random() < .5 ? 'u' : 'r';
      days[today] = { id: c.id, o, am: '', pm: '', learn: '', shown: false, t: Date.now() }; save(); justDrawn = true; renderToday();
    };
    return;
  }
  const c = byId[e.id], o = e.o;
  view.innerHTML = `<div class="today"><div class="art${justDrawn ? ' turning' : ''}">${cardSVG(c, o)}</div><div>
    <div class="qhead"><span>${esc(fmtDay(today))}</span><span>${st} day streak</span></div>
    <h2>${esc(c.name)}, ${O(o).toLowerCase()}</h2>
    <label for="d-am"><b>Morning:</b> what might this card mean for your day?</label>
    <textarea id="d-am" rows="3" placeholder="Write your own reading first…">${esc(e.am)}</textarea>
    ${e.shown ? `<div class="kw" style="margin-top:14px"><small>${O(o)} keywords</small>${esc(kw(c, o))}</div>
      <p>${esc(o === 'u' ? c.summary_upright : c.summary_reversed)}</p>${numberLine(c)}${classicLine(c, o)}
      <p><a href="#card-${c.id}">Read the full entry</a></p>`
    : `<div class="actions"><button class="btn" id="d-show">Show the book’s meaning</button></div>`}
    <label for="d-pm"><b>Evening:</b> how did it show up today?</label>
    <textarea id="d-pm" rows="3" placeholder="Reflect tonight…">${esc(e.pm)}</textarea>
    <label for="d-learn"><b>What I learned today:</b> about this card, a reading, or tarot in general</label>
    <textarea id="d-learn" rows="3" placeholder="A symbol I noticed, a meaning that clicked, a question to follow up…">${esc(e.learn || '')}</textarea>
    <p class="muted savenote" aria-live="polite">${saveNote()}</p>
    <div class="actions"><button class="btn primary" id="d-quiz">Quiz me on this card</button></div>
  </div></div>${historyHTML(past, days, fmtDay)}`;
  const bind = (id, f) => { let tm; document.getElementById(id).oninput = ev => { e[f] = ev.target.value; clearTimeout(tm); tm = setTimeout(save, 300); }; };
  bind('d-am', 'am'); bind('d-pm', 'pm'); bind('d-learn', 'learn');
  const sh = document.getElementById('d-show'); if (sh) sh.onclick = () => { e.shown = true; save(); renderToday(); };
  document.getElementById('d-quiz').onclick = () => { location.hash = '#practice'; startPractice([[c, o], [c, flip(o)], [c, o], [c, flip(o)], [c, o], [c, o]]); };
  cleanup = save;
}
function historyHTML(past, days, fmtDay) {
  if (!past.length) return '';
  const counts = {}; past.forEach(k => { const id = days[k].id; counts[id] = (counts[id] || 0) + 1; });
  const rep = Object.entries(counts).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<section class="panel journal"><div class="jhead"><h3>Recent days</h3><a href="#journal">Open your journal →</a></div>
    ${rep.length ? `<p class="muted">Cards that keep showing up: ${rep.map(([id, n]) => `${esc(byId[id].name)} (${n}×)`).join(', ')}</p>` : ''}
    ${past.slice(0, 7).map(k => { const x = days[k], c = byId[x.id]; return `<details><summary><span>${esc(fmtDay(k))}</span> <b>${esc(c.name)}</b>, ${O(x.o).toLowerCase()}</summary>
      <div class="jrow"><div class="mini">${cardSVG(c, x.o)}</div><div>${x.am ? `<p><b>Morning:</b> ${esc(x.am)}</p>` : ''}${x.pm ? `<p><b>Evening:</b> ${esc(x.pm)}</p>` : ''}${x.learn ? `<p><b>Learned:</b> ${esc(x.learn)}</p>` : ''}${!x.am && !x.pm && !x.learn ? '<p class="muted">No notes.</p>' : ''}<p class="muted">${esc(kw(c, x.o))} · <a href="#card-${c.id}">entry</a></p></div></div></details>`; }).join('')}
  </section>`;
}

/* ---------- accounts + sync (Supabase, optional) ---------- */
// Local-first: everything is saved in this browser as before. When signed in, changes are also
// pushed to the person's own rows in Supabase (row-level security keeps them private) and
// pulled back on other devices.
const CFG = window.TAROT_CONFIG || {};
const AUTH_ON = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
const SYNC_KEY = 'ht.sync.v1';
const STATE_KEYS = { stats: K.stats, leitner: K.leit, prefs: K.prefs, exams: K.exams, games: K.games };
const STATE_SET = new Set(Object.values(STATE_KEYS));
let sb = null, user = null, authReady = !AUTH_ON, recovering = false;
let sync = { busy: false, again: false, status: 'idle', err: '', timer: null };
const syncState = () => Object.assign({ uid: null, at: 0, state: false, days: [], reads: [], delDays: [], delReads: [] }, store.get(SYNC_KEY, {}));
const saveSync = st => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(st)); } catch {} };
const iso = ms => new Date(ms || Date.now()).toISOString();
const uniq = a => [...new Set(a)];

onStoreSet = (k, v, prev) => {
  if (!user) return;
  const st = syncState();
  if (STATE_SET.has(k)) st.state = true;
  else if (LIST_KEYS[k]) {
    const kind = LIST_KEYS[k], del = kind === 'days' ? 'delDays' : 'delReads', now = new Map(entriesOf(k, v));
    for (const [id, x] of now) if (!prev || !prev.has(id) || prev.get(id).u !== x.u) st[kind].push(id);
    if (prev) for (const id of prev.keys()) if (!now.has(id)) st[del].push(id);
    st[kind] = uniq(st[kind]); st[del] = uniq(st[del]);
  } else return;
  saveSync(st);
  clearTimeout(sync.timer); sync.timer = setTimeout(pushDirty, 1500);
};

const dayRow = (uid, day, x) => ({ user_id: uid, day, card_id: x.id, orientation: x.o, morning: x.am || '', evening: x.pm || '', learnings: x.learn || '', revealed: !!x.shown, created_at: iso(x.t), updated_at: iso(x.u || x.t) });
const rowDay = r => [r.day, { id: r.card_id, o: r.orientation, am: r.morning || '', pm: r.evening || '', learn: r.learnings || '', shown: !!r.revealed, t: Date.parse(r.created_at), u: Date.parse(r.updated_at) }];
const readRow = (uid, x) => ({ user_id: uid, client_id: x.t, spread: x.sp, question: x.q || '', cards: x.cards, notes: x.notes || [], story: x.story || '', created_at: iso(x.t), updated_at: iso(x.u || x.t) });
const rowRead = r => ({ t: Number(r.client_id), sp: r.spread, q: r.question || '', cards: r.cards, notes: r.notes || [], story: r.story || '', u: Date.parse(r.updated_at) });
const newer = (a, b) => ((a && (a.u || a.t)) || 0) >= ((b && (b.u || b.t)) || 0) ? a : b;

// Combine two copies of the progress data (used on first sign-in, after offline edits, and for backup import)
function mergeState(L, S) {
  const by = (a, b, f) => { const o = Object.assign({}, b); for (const [k, x] of Object.entries(a || {})) o[k] = o[k] ? f(x, o[k]) : x; return o; };
  const ex = new Map(); [...(S.exams || []), ...(L.exams || [])].forEach(e => ex.set(e.t, e));
  return {
    stats: by(L.stats, S.stats, (x, y) => (x.n || 0) >= (y.n || 0) ? x : y),
    leitner: by(L.leitner, S.leitner, (x, y) => (x.due || 0) >= (y.due || 0) ? x : y),
    prefs: Object.assign({}, S.prefs, L.prefs),
    exams: [...ex.values()].sort((a, b) => a.t - b.t).slice(-30),
    games: by(L.games, S.games, (x, y) => Math.max(x, y)),
  };
}
const localState = () => ({ stats: store.get(K.stats, {}), leitner: store.get(K.leit, {}), prefs: store.get(K.prefs, {}), exams: store.get(K.exams, []), games: store.get(K.games, {}) });
function reloadMemory() {
  stats = store.get(K.stats, {}); leit = store.get(K.leit, {});
  prefs = Object.assign({}, PREF_DEFAULTS, store.get(K.prefs, {})); applyTheme();
}
function applyLocal(state, days, reads) {
  applyingRemote = true;
  try {
    if (state) for (const [f, k] of Object.entries(STATE_KEYS)) if (state[f] !== undefined) store.set(k, state[f]);
    if (days) store.set(K.daily, days);
    if (reads) store.set(K.readings, reads.sort((a, b) => a.t - b.t));
  } finally { applyingRemote = false; }
  reloadMemory();
}
const fingerprint = () => [K.stats, K.leit, K.prefs, K.exams, K.games, K.daily, K.readings].map(k => localStorage.getItem(k) || '').join('\u0001');
function refreshIfSafe() {
  const tab = (location.hash || '#home').slice(1);
  const typing = document.activeElement && /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement.tagName);
  if (typing || (practice && practice.active) || reading || ['exam', 'play', 'practice', 'flashcards'].includes(tab)) return;
  const y = window.scrollY; route(); window.scrollTo({ top: y });
}

// Full sync: pull everything, merge with local changes, push what the server is missing
async function syncNow() {
  if (!sb || !user) return;
  if (sync.busy) { sync.again = true; return; }
  sync.busy = true; setSync('syncing');
  const uid = user.id;
  let taken = null;
  try {
    const [a, b, c] = await Promise.all([
      sb.from('user_state').select('*').eq('user_id', uid).maybeSingle(),
      sb.from('journal_entries').select('*').eq('user_id', uid),
      sb.from('readings').select('*').eq('user_id', uid)]);
    for (const r of [a, b, c]) if (r.error) throw r.error;
    if (!user || user.id !== uid) return;
    const before = fingerprint();
    const st = syncState(), first = st.uid !== uid;
    taken = { state: st.state, days: st.days, reads: st.reads, delDays: st.delDays, delReads: st.delReads };
    saveSync(Object.assign(st, { uid, state: false, days: [], reads: [], delDays: [], delReads: [] }));
    // progress
    const S = a.data, L = localState();
    let M, pushState = false;
    if (!S) { M = L; pushState = true; }
    else if (first || taken.state) { M = mergeState(L, S); pushState = true; }
    else M = { stats: S.stats, leitner: S.leitner, prefs: S.prefs, exams: S.exams, games: S.games };
    // journal days
    const ld = store.get(K.daily, {}), rd = Object.fromEntries(b.data.map(rowDay)), days = Object.assign({}, rd), pushDays = [];
    const dirtyD = new Set(first ? Object.keys(ld) : taken.days);
    for (const [d, x] of Object.entries(ld)) if (dirtyD.has(d) && newer(x, rd[d]) === x) { days[d] = x; pushDays.push(d); }
    const delDays = first ? [] : taken.delDays.filter(d => !dirtyD.has(d) || !ld[d]);
    delDays.forEach(d => delete days[d]);
    // readings
    const lr = new Map(store.get(K.readings, []).map(x => [String(x.t), x])), rr = new Map(c.data.map(r => [String(r.client_id), rowRead(r)]));
    const reads = new Map(rr), pushReads = [], dirtyR = new Set(first ? [...lr.keys()] : taken.reads);
    for (const [t, x] of lr) if (dirtyR.has(t) && newer(x, rr.get(t)) === x) { reads.set(t, x); pushReads.push(t); }
    const delReads = first ? [] : taken.delReads.filter(t => !lr.has(t));
    delReads.forEach(t => reads.delete(t));
    applyLocal(M, days, [...reads.values()]);
    // push
    const ops = [];
    if (pushState) ops.push(sb.from('user_state').upsert({ user_id: uid, ...M, updated_at: iso() }, { onConflict: 'user_id' }));
    if (pushDays.length) ops.push(sb.from('journal_entries').upsert(pushDays.map(d => dayRow(uid, d, days[d])), { onConflict: 'user_id,day' }));
    if (pushReads.length) ops.push(sb.from('readings').upsert(pushReads.map(t => readRow(uid, reads.get(t))), { onConflict: 'user_id,client_id' }));
    if (delDays.length) ops.push(sb.from('journal_entries').delete().eq('user_id', uid).in('day', delDays));
    if (delReads.length) ops.push(sb.from('readings').delete().eq('user_id', uid).in('client_id', delReads.map(Number)));
    const res = await Promise.all(ops);
    for (const r of res) if (r.error) throw r.error;
    taken = null;
    const s2 = syncState(); s2.at = Date.now(); saveSync(s2);
    setSync('idle');
    if (fingerprint() !== before) refreshIfSafe();
  } catch (e) {
    syncFailed(e, taken);
  } finally {
    sync.busy = false;
    if (sync.again) { sync.again = false; setTimeout(syncNow, 0); }
  }
}
// Quick push of local changes only (after each edit)
async function pushDirty() {
  if (!sb || !user) return;
  if (sync.busy) { sync.again = true; return; }
  const st = syncState();
  if (st.uid !== user.id) return syncNow();
  if (!st.state && !st.days.length && !st.reads.length && !st.delDays.length && !st.delReads.length) return;
  sync.busy = true; setSync('syncing');
  const uid = user.id, taken = { state: st.state, days: st.days, reads: st.reads, delDays: st.delDays, delReads: st.delReads };
  saveSync(Object.assign(st, { state: false, days: [], reads: [], delDays: [], delReads: [] }));
  try {
    const days = store.get(K.daily, {}), reads = new Map(store.get(K.readings, []).map(x => [String(x.t), x]));
    const d = taken.days.filter(k => days[k]), r = taken.reads.filter(k => reads.has(k));
    const ops = [];
    if (taken.state) ops.push(sb.from('user_state').upsert({ user_id: uid, ...localState(), updated_at: iso() }, { onConflict: 'user_id' }));
    if (d.length) ops.push(sb.from('journal_entries').upsert(d.map(k => dayRow(uid, k, days[k])), { onConflict: 'user_id,day' }));
    if (r.length) ops.push(sb.from('readings').upsert(r.map(k => readRow(uid, reads.get(k))), { onConflict: 'user_id,client_id' }));
    const dd = taken.delDays.filter(k => !days[k]), dr = taken.delReads.filter(k => !reads.has(k));
    if (dd.length) ops.push(sb.from('journal_entries').delete().eq('user_id', uid).in('day', dd));
    if (dr.length) ops.push(sb.from('readings').delete().eq('user_id', uid).in('client_id', dr.map(Number)));
    const res = await Promise.all(ops);
    for (const x of res) if (x.error) throw x.error;
    const s2 = syncState(); s2.at = Date.now(); saveSync(s2);
    setSync('idle');
  } catch (e) {
    syncFailed(e, taken);
  } finally {
    sync.busy = false;
    if (sync.again) { sync.again = false; setTimeout(pushDirty, 0); }
  }
}
function syncFailed(e, taken) {
  if (taken) { const st = syncState(); st.state = st.state || taken.state; for (const f of ['days', 'reads', 'delDays', 'delReads']) st[f] = uniq([...st[f], ...taken[f]]); saveSync(st); }
  const offline = !navigator.onLine || /fetch|network/i.test(String(e && e.message));
  setSync(offline ? 'offline' : 'error', offline ? '' : String((e && e.message) || e));
}
const pending = () => { const st = syncState(); return st.state || st.days.length + st.reads.length + st.delDays.length + st.delReads.length > 0; };
function setSync(status, err = '') { sync.status = status; sync.err = err; paintAcct(); }
function ago(ms) {
  if (!ms) return 'not yet';
  const s = Math.round((Date.now() - ms) / 1000);
  return s < 45 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : new Date(ms).toLocaleDateString();
}
function syncLine() {
  if (!user) return 'Saved in this browser.';
  if (sync.status === 'syncing') return 'Saving to your account…';
  if (sync.status === 'offline') return 'Offline. Saved in this browser; it will sync when you’re back online.';
  if (sync.status === 'error') return `Couldn’t sync: ${sync.err}. Saved in this browser; it will retry.`;
  return pending() ? 'Saved in this browser, syncing shortly.' : `Saved to your account (synced ${ago(syncState().at)}).`;
}
function saveNote() { return esc(user ? syncLine() : AUTH_ON ? 'Saved in this browser. Sign in to keep it in your account.' : 'Saved in this browser.'); }

const ACCT_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function paintAcct() {
  const b = document.getElementById('acct-btn');
  if (b) {
    const label = !AUTH_ON ? 'Backup' : user ? 'Account' : 'Sign in';
    const dot = user ? (sync.status === 'error' ? 'err' : sync.status === 'offline' || pending() ? 'wait' : 'ok') : '';
    b.innerHTML = `${ACCT_ICON}<span class="acct-label">${label}</span>${dot ? `<span class="dot ${dot}" aria-hidden="true"></span>` : ''}`;
    b.setAttribute('aria-label', user ? `Account: ${user.email}. ${syncLine()}` : label);
    b.title = user ? `${user.email}\n${syncLine()}` : label;
  }
  document.querySelectorAll('.savenote').forEach(el => { el.innerHTML = saveNote(); });
  const ma = document.getElementById('more-acct'); if (ma) ma.innerHTML = `${!AUTH_ON ? 'Backup' : user ? 'Account' : 'Sign in'}<small>${user ? esc(user.email) : AUTH_ON ? 'Keep your journal in your account' : 'Download or load your data'}</small>`;
  const s = document.getElementById('ac-sync'); if (s) s.textContent = syncLine();
}

function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
}
async function initAuth() {
  if (!AUTH_ON) return;
  try {
    if (!window.supabase) await loadScript('vendor/supabase.js?v=2.120.1');
    sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'ht.auth' } });
  } catch (e) { authReady = true; sync.err = String(e.message || e); setSync('error', sync.err); return; }
  sb.auth.onAuthStateChange((ev, session) => {
    const was = user && user.id;
    user = session ? session.user : null;
    authReady = true;
    // never call Supabase inside this callback: defer
    setTimeout(() => {
      if (ev === 'PASSWORD_RECOVERY') { recovering = true; if (location.hash !== '#account') location.hash = '#account'; else route(); }
      paintAcct();
      if (user && user.id !== was) syncNow();
      if (['SIGNED_IN', 'SIGNED_OUT', 'INITIAL_SESSION', 'USER_UPDATED'].includes(ev) && location.hash === '#account') route();
    }, 0);
  });
  window.addEventListener('online', () => { if (user) syncNow(); });
  document.addEventListener('visibilitychange', () => { if (user && document.visibilityState === 'visible' && Date.now() - syncState().at > 60000) syncNow(); });
}

/* ---------- account page ---------- */
let acctTab = 'in', acctMsg = null;
const friendly = e => {
  const m = String((e && e.message) || e);
  if (/invalid login/i.test(m)) return 'That email and password don’t match an account.';
  if (/not confirmed/i.test(m)) return 'Please confirm your email first: open the link Supabase sent you, then sign in.';
  if (/rate limit|too many/i.test(m)) return 'Too many emails or attempts for now. Please wait a few minutes and try again.';
  if (/already registered/i.test(m)) return 'There is already an account with that email. Try signing in instead.';
  if (/fetch|network/i.test(m)) return 'Couldn’t reach the sign-in server. Check your connection.';
  return m;
};
const backHome = () => location.origin + location.pathname;
function renderAccount() {
  const msg = acctMsg ? `<div class="feedback ${acctMsg[0]}" role="status"><p>${esc(acctMsg[1])}</p></div>` : '';
  acctMsg = null;
  const backup = `<section class="panel"><h3>Backup</h3>
    <p class="muted">Download everything (journal, readings, progress, flashcards, exam history) as one file, or load a backup. Loading adds to what’s here; nothing is erased.</p>
    <div class="actions"><button class="btn" id="ac-export">Download backup</button><label class="btn" for="ac-import">Load a backup</label><input type="file" id="ac-import" accept="application/json,.json" class="sr"></div>
    <p class="muted" id="ac-bmsg" aria-live="polite"></p></section>`;
  let main;
  if (!AUTH_ON) {
    main = `<section class="panel"><h2>Your data</h2><p>Sign-in isn’t set up on this copy of the trainer, so your journal and progress are saved in this browser only.</p>
      <p class="muted">To turn on accounts, add your Supabase project URL and public key to the <code>.env</code> file, as the README explains.</p></section>`;
  } else if (!authReady) {
    main = `<section class="panel"><h2>Account</h2><p class="muted">Connecting…</p></section>`;
  } else if (recovering) {
    main = `<section class="panel narrow"><h2>Choose a new password</h2>
      <form id="ac-newpw"><label for="ac-pw1">New password</label><input type="password" id="ac-pw1" autocomplete="new-password" minlength="6" required>
      <div class="actions"><button class="btn primary">Save password</button></div></form></section>`;
  } else if (user) {
    const st = syncState();
    main = `<section class="panel"><h2>Your account</h2>
      <p>Signed in as <b>${esc(user.email)}</b>.</p>
      <p id="ac-sync" class="muted" aria-live="polite">${esc(syncLine())}</p>
      <p class="muted">Your daily cards, reflections, learnings, saved readings, quiz stats, flashcards, exam history and game scores are kept in your account and sync across your devices. Only you can read them.</p>
      <div class="actions"><button class="btn primary" id="ac-syncnow">Sync now</button><a class="btn" href="#journal">Open your journal</a><button class="btn" id="ac-out">Sign out</button></div>
      <div id="ac-confirm"></div>
      <details class="more"><summary>Change password</summary><form id="ac-newpw"><label for="ac-pw1">New password</label><input type="password" id="ac-pw1" autocomplete="new-password" minlength="6" required><div class="actions"><button class="btn">Update password</button></div></form></details>
      ${st.at ? '' : '<p class="muted">First sync: anything you saved in this browser before signing in is added to your account.</p>'}</section>`;
  } else {
    const t = acctTab;
    main = `<section class="panel narrow"><h2>${t === 'up' ? 'Create your account' : t === 'reset' ? 'Reset your password' : 'Sign in'}</h2>
      <p class="muted">${t === 'reset' ? 'We’ll email you a link to choose a new password.' : 'Keep your journal and progress in your own account, and pick up on any device. Anything you’ve already saved in this browser is added to your account when you sign in.'}</p>
      ${t === 'reset' ? '' : chipRow('at', [['in', 'Sign in'], ['up', 'Create account']], t)}
      <form id="ac-form">
        <label for="ac-email">Email</label><input type="email" id="ac-email" autocomplete="email" required>
        ${t === 'reset' ? '' : `<label for="ac-pw">Password</label><input type="password" id="ac-pw" autocomplete="${t === 'up' ? 'new-password' : 'current-password'}" minlength="6" required>${t === 'up' ? '<p class="muted small">At least 6 characters.</p>' : ''}`}
        <div class="actions"><button class="btn primary" id="ac-go">${t === 'up' ? 'Create account' : t === 'reset' ? 'Send reset link' : 'Sign in'}</button>
        ${t === 'in' ? '<button type="button" class="btn link" id="ac-forgot">Forgot password?</button>' : t === 'reset' ? '<button type="button" class="btn link" id="ac-back">Back to sign in</button>' : ''}</div>
      </form></section>`;
  }
  view.innerHTML = `<div class="account">${msg}${main}${backup}</div>`;
  const $ = id => document.getElementById(id);
  view.querySelectorAll('[data-at]').forEach(b => b.onclick = () => { acctTab = b.dataset.at; renderAccount(); });
  if ($('ac-forgot')) $('ac-forgot').onclick = () => { acctTab = 'reset'; renderAccount(); };
  if ($('ac-back')) $('ac-back').onclick = () => { acctTab = 'in'; renderAccount(); };
  const busy = (btn, on, text) => { btn.disabled = on; if (text) btn.textContent = text; };
  if ($('ac-form')) $('ac-form').onsubmit = async ev => {
    ev.preventDefault();
    const email = $('ac-email').value.trim(), pw = $('ac-pw') && $('ac-pw').value, go = $('ac-go'), label = go.textContent;
    busy(go, true, 'One moment…');
    try {
      if (acctTab === 'in') {
        const { error } = await sb.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
        acctMsg = ['good', 'Signed in. Syncing your journal and progress…'];
      } else if (acctTab === 'up') {
        const { data, error } = await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: backHome() } });
        if (error) throw error;
        if (data.session) acctMsg = ['good', 'Account created and signed in. Syncing…'];
        else { acctMsg = ['good', `Check ${email} for a confirmation link, then come back and sign in.`]; acctTab = 'in'; }
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: backHome() });
        if (error) throw error;
        acctMsg = ['good', `If ${email} has an account, a reset link is on its way. Open it in this browser.`]; acctTab = 'in';
      }
      renderAccount();
    } catch (e) { acctMsg = ['bad', friendly(e)]; busy(go, false, label); renderAccount(); }
  };
  if ($('ac-newpw')) $('ac-newpw').onsubmit = async ev => {
    ev.preventDefault();
    const { error } = await sb.auth.updateUser({ password: $('ac-pw1').value });
    acctMsg = error ? ['bad', friendly(error)] : ['good', 'Password updated.'];
    if (!error) recovering = false;
    renderAccount();
  };
  if ($('ac-syncnow')) $('ac-syncnow').onclick = () => syncNow();
  if ($('ac-out')) $('ac-out').onclick = () => {
    const warn = pending() ? '<p><b>Some changes haven’t reached your account yet.</b> Sync first if you can, or they’ll be lost when you sign out.</p>' : '';
    $('ac-confirm').innerHTML = `<div class="feedback bad">${warn}<p>Signing out removes your journal and progress from this browser. They stay safe in your account.</p><div class="actions"><button class="btn primary" id="ac-outyes">Sign out</button><button class="btn" id="ac-outno">Cancel</button></div></div>`;
    $('ac-outno').onclick = () => { $('ac-confirm').innerHTML = ''; };
    $('ac-outyes').onclick = async () => {
      clearTimeout(sync.timer);
      try { await sb.auth.signOut(); } catch {}
      user = null;
      [K.stats, K.leit, K.prefs, K.exams, K.exam, K.games, K.daily, K.readings, SYNC_KEY].forEach(k => localStorage.removeItem(k));
      const theme = prefs.theme; reloadMemory(); if (theme) { prefs.theme = theme; savePrefs(); applyTheme(); }
      exam = null; practice = null; reading = null;
      acctMsg = ['good', 'Signed out.']; setSync('idle'); renderAccount();
    };
  };
  $('ac-export').onclick = () => {
    const data = {}; [K.stats, K.leit, K.prefs, K.exams, K.games, K.daily, K.readings].forEach(k => { const v = store.get(k, null); if (v !== null) data[k] = v; });
    const blob = new Blob([JSON.stringify({ app: 'holistic-tarot-trainer', version: 1, exported: new Date().toISOString(), data }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `tarot-journal-${dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('ac-import').onchange = async ev => {
    const f = ev.target.files[0], out = $('ac-bmsg'); if (!f) return;
    try {
      const j = JSON.parse(await f.text()), d = j && j.data;
      if (!d || j.app !== 'holistic-tarot-trainer') throw new Error('This isn’t a backup from this trainer.');
      const L = localState(), F = { stats: d[K.stats] || {}, leitner: d[K.leit] || {}, prefs: d[K.prefs] || {}, exams: d[K.exams] || [], games: d[K.games] || {} };
      const M = mergeState(L, F);
      for (const [f2, k] of Object.entries(STATE_KEYS)) store.set(k, M[f2]);
      const days = store.get(K.daily, {}); let nd = 0;
      for (const [k, x] of Object.entries(d[K.daily] || {})) if (x && byId[x.id] && /^\d{4}-\d\d-\d\d$/.test(k) && newer(x, days[k]) === x && sansU(x) !== sansU(days[k])) { days[k] = x; nd++; }
      store.set(K.daily, days);
      const reads = new Map(store.get(K.readings, []).map(x => [x.t, x])); let nr = 0;
      for (const x of d[K.readings] || []) if (x && x.t && Array.isArray(x.cards) && newer(x, reads.get(x.t)) === x && sansU(x) !== sansU(reads.get(x.t))) { reads.set(x.t, x); nr++; }
      store.set(K.readings, [...reads.values()].sort((a, b) => a.t - b.t));
      reloadMemory();
      out.textContent = `Backup loaded: ${nd} journal day${nd === 1 ? '' : 's'} and ${nr} reading${nr === 1 ? '' : 's'} added or updated, progress combined.`;
    } catch (e) { out.textContent = 'Couldn’t load that file: ' + (e.message || e); }
    ev.target.value = '';
  };
}

/* ---------- journal ---------- */
let jFilter = 'all', jQuery = '', jCard = '', jEdit = null, jLimit = 40;
function renderJournal() {
  const days = store.get(K.daily, {}), reads = store.get(K.readings, []);
  const fmt = d => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const items = [
    ...Object.entries(days).filter(([, x]) => byId[x.id]).map(([k, x]) => ({ kind: 'day', key: k, at: new Date(k + 'T12:00'), x, cards: [x.id], text: [x.am, x.pm, x.learn].join(' ') })),
    ...reads.filter(r => PT.spreads.some(s => s.id === r.sp) && r.cards.every(([id]) => byId[id])).map(r => ({ kind: 'reading', key: String(r.t), at: new Date(r.t), x: r, cards: r.cards.map(c => c[0]), text: [r.q, r.story, ...(r.notes || [])].join(' ') })),
  ].sort((a, b) => b.at - a.at || (a.kind === 'day' ? -1 : 1));
  const q = jQuery.trim().toLowerCase();
  const shown = items.filter(it => (jFilter === 'all' || (jFilter === 'learn' ? it.kind === 'day' && it.x.learn : it.kind === jFilter))
    && (!jCard || it.cards.includes(jCard))
    && (!q || (it.text + ' ' + it.cards.map(id => byId[id].name).join(' ')).toLowerCase().includes(q)));
  const dayList = Object.values(days), learned = dayList.filter(x => x.learn).length;
  const counts = {}; items.forEach(it => it.cards.forEach(id => counts[id] = (counts[id] || 0) + 1));
  const top = Object.entries(counts).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const usedCards = C.filter(c => counts[c.id]);
  let month = '';
  const list = shown.slice(0, jLimit).map(it => {
    const m = it.at.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const head = m !== month ? `<h3 class="jmonth">${esc(m)}</h3>` : ''; month = m;
    return head + (it.kind === 'day' ? dayEntry(it, fmt) : readingEntry(it, fmt));
  }).join('');
  view.innerHTML = `<div class="jpage">
    <div class="pagehead"><h2>Journal</h2><p class="muted">Your daily cards, reflections and learnings, with the spreads you saved. ${user ? 'Kept in your account.' : AUTH_ON ? '<a href="#account">Sign in</a> to keep it in your account and on all your devices.' : 'Saved in this browser.'}</p></div>
    <div class="statgrid jstats"><div><b>${dayList.length}</b><span>daily cards</span></div><div><b>${reads.length}</b><span>saved readings</span></div><div><b>${learned}</b><span>days with learnings</span></div><div><b>${streak(days)}</b><span>day streak</span></div></div>
    ${top.length ? `<p class="muted">Cards that keep showing up: ${top.map(([id, n]) => `<button type="button" class="linkish" data-jc="${id}">${esc(byId[id].name)}</button> (${n}×)`).join(', ')}</p>` : ''}
    <div class="jtools">
      <label class="sr" for="j-q">Search your journal</label><span class="searchwrap jsearch"><input type="search" id="j-q" placeholder="Search notes, questions, cards…" value="${esc(jQuery)}"><kbd aria-hidden="true">/</kbd></span>
      <label class="sr" for="j-card">Card</label><select id="j-card"><option value="">All cards</option>${usedCards.map(c => `<option value="${c.id}" ${jCard === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    </div>
    ${chipRow('jf', [['all', 'Everything'], ['day', 'Daily cards'], ['reading', 'Spreads'], ['learn', 'Learnings']], jFilter)}
    <div class="jlist" id="j-list">${items.length ? (list || '<p class="muted">Nothing matches.</p>') : `<div class="panel"><p>Your journal is empty for now.</p><div class="actions"><a class="btn primary" href="#today">Draw today’s card</a><a class="btn" href="#spreads">Deal a spread</a></div></div>`}</div>
    ${shown.length > jLimit ? `<div class="actions"><button class="btn" id="j-more">Show older entries</button></div>` : ''}
    <p class="muted savenote" aria-live="polite">${saveNote()}</p>
  </div>`;
  const rerender = () => { const y = window.scrollY; renderJournal(); window.scrollTo({ top: y }); };
  const qi = document.getElementById('j-q');
  qi.oninput = () => { jQuery = qi.value; const pos = qi.selectionStart; rerender(); const n = document.getElementById('j-q'); n.focus(); n.setSelectionRange(pos, pos); };
  document.getElementById('j-card').onchange = e => { jCard = e.target.value; rerender(); };
  view.querySelectorAll('[data-jc]').forEach(b => b.onclick = () => { jCard = b.dataset.jc; rerender(); });
  view.querySelectorAll('[data-jf]').forEach(b => b.onclick = () => { jFilter = b.dataset.jf; jLimit = 40; rerender(); });
  const more = document.getElementById('j-more'); if (more) more.onclick = () => { jLimit += 40; rerender(); };
  view.querySelectorAll('[data-jedit]').forEach(b => b.onclick = () => { jEdit = b.dataset.jedit; rerender(); document.getElementById('je-am')?.focus(); });
  view.querySelectorAll('[data-jcancel]').forEach(b => b.onclick = () => { jEdit = null; rerender(); });
  view.querySelectorAll('[data-jsave]').forEach(b => b.onclick = () => {
    const all = store.get(K.daily, {}), x = all[b.dataset.jsave]; if (!x) return;
    x.am = document.getElementById('je-am').value; x.pm = document.getElementById('je-pm').value; x.learn = document.getElementById('je-learn').value;
    store.set(K.daily, all); jEdit = null; rerender();
  });
  view.querySelectorAll('[data-jdel]').forEach(b => b.onclick = () => {
    const box = b.closest('.jentry').querySelector('.jconfirm');
    box.innerHTML = `<div class="feedback bad"><p>Delete this entry${user ? ' from this browser and your account' : ''}? This can’t be undone.</p><div class="actions"><button class="btn primary" data-yes>Delete</button><button class="btn" data-no>Cancel</button></div></div>`;
    box.querySelector('[data-no]').onclick = () => { box.innerHTML = ''; };
    box.querySelector('[data-yes]').onclick = () => {
      const [kind, key] = b.dataset.jdel.split(':');
      if (kind === 'day') { const all = store.get(K.daily, {}); delete all[key]; store.set(K.daily, all); }
      else store.set(K.readings, store.get(K.readings, []).filter(r => String(r.t) !== key));
      rerender();
    };
  });
}
function dayEntry(it, fmt) {
  const x = it.x, c = byId[x.id], editing = jEdit === it.key;
  const ta = (id, label, v, ph) => `<label for="${id}"><b>${label}</b></label><textarea id="${id}" rows="3" placeholder="${ph}">${esc(v || '')}</textarea>`;
  return `<article class="panel jentry"><div class="jrow"><a class="mini" href="#card-${c.id}" aria-label="${esc(c.name)}">${cardSVG(c, x.o)}</a><div>
    <div class="qhead"><span>${esc(fmt(it.at))} · Daily card</span>${it.key === dayKey() ? '<a href="#today">Today</a>' : ''}</div>
    <h3>${esc(c.name)}, ${O(x.o).toLowerCase()}</h3>
    ${editing ? `${ta('je-am', 'Morning', x.am, 'What might this card mean for the day?')}${ta('je-pm', 'Evening', x.pm, 'How did it show up?')}${ta('je-learn', 'What I learned', x.learn, 'A symbol, a meaning, a question…')}
      <div class="actions"><button class="btn primary" data-jsave="${it.key}">Save</button><button class="btn" data-jcancel>Cancel</button></div>`
    : `${x.am ? `<p><b>Morning:</b> ${esc(x.am)}</p>` : ''}${x.pm ? `<p><b>Evening:</b> ${esc(x.pm)}</p>` : ''}${x.learn ? `<p class="learned"><b>Learned:</b> ${esc(x.learn)}</p>` : ''}${!x.am && !x.pm && !x.learn ? '<p class="muted">No notes yet.</p>' : ''}
      <p class="muted small">${esc(kw(c, x.o))}</p>
      <div class="actions"><button class="btn small" data-jedit="${it.key}">Edit notes</button><button class="btn small" data-jdel="day:${it.key}">Delete</button></div>`}
    <div class="jconfirm"></div></div></div></article>`;
}
function readingEntry(it, fmt) {
  const r = it.x, S = PT.spreads.find(s => s.id === r.sp);
  return `<article class="panel jentry"><div class="qhead"><span>${esc(fmt(it.at))} · ${esc(S.name)}</span></div>
    ${r.q ? `<h3>${esc(r.q)}</h3>` : `<h3>${esc(S.name)}</h3>`}
    ${miniSpread(r.cards.map(([id, o]) => [byId[id], o]))}
    <ol class="poslist">${S.pos.map((P, i) => [P, i]).filter(([, i]) => r.cards[i]).sort((a, b) => a[0].n - b[0].n).map(([P, i]) => `<li><b>${esc(P.name)}:</b> <a href="#card-${r.cards[i][0]}">${esc(byId[r.cards[i][0]].name)}</a>${r.cards[i][1] === 'r' ? ', reversed' : ''}${r.notes && r.notes[i] ? ` — <em>${esc(r.notes[i])}</em>` : ''}</li>`).join('')}</ol>
    ${r.story ? `<p><b>Story:</b> ${esc(r.story)}</p>` : ''}
    <div class="actions"><button class="btn small" data-jdel="reading:${it.key}">Delete</button></div><div class="jconfirm"></div></article>`;
}

/* ---------- welcome tour (first visit, or from the footer / More menu) ---------- */
const TOUR_KEY = 'ht.tour.v1';
const LEVELS = [
  ['new', 'New to tarot', 'Start with the 22 Major Arcana, upright only. Add the rest when you’re ready.', { scope: 'major', orient: 'u', fscope: 'major', forient: 'u' }],
  ['basics', 'I know the basics', 'The 56 Minor Arcana, upright and reversed. Most people find these the hardest.', { scope: 'minor', orient: 'both', fscope: 'minor', forient: 'both' }],
  ['all', 'Test me on everything', 'All 78 cards, upright and reversed.', { scope: 'all', orient: 'both', fscope: 'all', forient: 'both' }],
];
let tourStep = 0;
const tourLevel = () => (LEVELS.find(L => Object.entries(L[3]).every(([k, v]) => prefs[k] === v)) || [])[0];
function tourSteps() {
  return [
    { art: ['major-0'], title: 'Welcome', body: `<p>This is a study companion for all 78 tarot cards, upright and reversed, using Benebell Wen’s <cite>Holistic Tarot</cite> and three classic books by Waite, Mathers and Ouspensky.</p><p>Here’s a quick look around. It takes under a minute.</p>` },
    { art: ['major-19'], title: 'A card a day', body: `<p><b>Today</b> gives you one card each morning. Write what you think it means before you peek at the book, then come back in the evening to note how it showed up and what you learned.</p><p>Every day lands in your <b>Journal</b>, together with the spreads you save, so you can look back and spot the cards that keep returning.</p>` },
    { art: ['major-9', 'cups-seven', 'major-10'], title: 'Learn, practise, play', body: `<ul class="tour-list"><li><b>Learn:</b> every card in all four books, plus number patterns and look-alike cards.</li><li><b>Practice:</b> quizzes with the book’s answer after each question, a timed exam, and flashcards that bring back the cards you forget.</li><li><b>Games and Spreads:</b> story mode, odd one out, and real spreads to read and save.</li></ul>` },
    { art: null, title: 'Where would you like to start?', body: `<p>This sets up your quizzes and flashcards. You can change it any time on the Practice page.</p>
      <div class="tour-levels" role="radiogroup" aria-label="Starting level">${LEVELS.map(([id, t, d]) => `<button type="button" class="tour-level" role="radio" aria-checked="${tourLevel() === id}" data-level="${id}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>` },
    { art: ['major-21'], title: 'You’re all set', body: `<p>${AUTH_ON ? 'Everything you do is saved in this browser straight away. <b>Sign in</b> (top right) to keep your journal and progress in your own account and use them on any device.' : 'Everything you do is saved in this browser. You can download a backup from the account page any time.'}</p><p>Want to begin with today’s card?</p>`, last: true },
  ];
}
function openTour() {
  let d = document.getElementById('tour');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'tour'; d.className = 'tour'; d.setAttribute('aria-labelledby', 'tour-h');
    document.body.appendChild(d);
    d.addEventListener('close', () => { try { localStorage.setItem(TOUR_KEY, String(Date.now())); } catch {} });
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('keydown', e => {
      if (e.target.tagName === 'TEXTAREA') return;
      if (e.target.closest && e.target.closest('[data-level]') && /Arrow(Up|Down)/.test(e.key)) return;
      if (e.key === 'ArrowRight' && tourStep < tourSteps().length - 1) { tourStep++; paintTour(); document.getElementById('tour-h').focus(); }
      if (e.key === 'ArrowLeft' && tourStep > 0) { tourStep--; paintTour(); document.getElementById('tour-h').focus(); }
    });
  }
  const sheet = document.getElementById('more-sheet'); if (sheet && sheet.open) sheet.close();
  tourStep = 0; paintTour(); if (!d.open) d.showModal();
  d.querySelector('#tour-h').focus();
}
function paintTour() {
  const d = document.getElementById('tour'), steps = tourSteps(), S = steps[tourStep];
  d.innerHTML = `<button type="button" class="tour-skip" id="tour-skip">${S.last ? 'Close' : 'Skip'}</button>
    ${S.art ? `<div class="tour-art n${S.art.length}">${S.art.map(id => cardSVG(byId[id], 'u')).join('')}</div>` : ''}
    <h2 id="tour-h" tabindex="-1">${S.title}</h2>
    <div class="tour-body">${S.body}</div>
    <div class="tour-foot">
      <div class="tour-dots" aria-label="Step ${tourStep + 1} of ${steps.length}">${steps.map((_, i) => `<span class="${i === tourStep ? 'on' : ''}"></span>`).join('')}</div>
      <div class="tour-btns">${tourStep ? '<button type="button" class="btn" id="tour-back">Back</button>' : ''}
      ${S.last ? '<button type="button" class="btn" id="tour-look">Look around</button><button type="button" class="btn primary" id="tour-today">Draw today’s card</button>'
        : `<button type="button" class="btn primary" id="tour-next">${tourStep ? 'Next' : 'Show me'}</button>`}</div>
    </div>`;
  const $ = id => document.getElementById(id);
  $('tour-skip').onclick = () => d.close();
  if ($('tour-back')) $('tour-back').onclick = () => { tourStep--; paintTour(); $('tour-h').focus(); };
  if ($('tour-next')) $('tour-next').onclick = () => { tourStep++; paintTour(); $('tour-h').focus(); };
  if ($('tour-look')) $('tour-look').onclick = () => d.close();
  if ($('tour-today')) $('tour-today').onclick = () => { d.close(); location.hash = '#today'; };
  d.querySelectorAll('[data-level]').forEach(b => b.onclick = () => {
    Object.assign(prefs, LEVELS.find(L => L[0] === b.dataset.level)[3]); savePrefs();
    d.querySelectorAll('[data-level]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
  });
}
function maybeTour() {
  if (localStorage.getItem(TOUR_KEY)) return;
  const used = [K.stats, K.daily, K.readings, K.leit].some(k => { const v = store.get(k, null); return v && Object.keys(v).length; }) || localStorage.getItem('ht.auth');
  if (used || /^#account/.test(location.hash) || /[?&]code=/.test(location.search)) { try { localStorage.setItem(TOUR_KEY, 'existing'); } catch {} return; }
  setTimeout(openTour, 350);
}

/* ---------- theme toggle ---------- */
const THEME_ICON = {
  auto: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
  light: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g></svg>',
  dark: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/></svg>',
};
const THEMES = [['auto', 'Auto theme'], ['light', 'Light theme'], ['dark', 'Dark theme']];
function applyTheme() {
  const t = prefs.theme || 'auto';
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const b = document.getElementById('theme-btn');
  if (b) { const lbl = THEMES.find(x => x[0] === t)[1]; b.setAttribute('aria-label', `${lbl}. Change theme`); b.title = lbl; b.innerHTML = THEME_ICON[t]; }
}
document.getElementById('theme-btn').onclick = () => { const i = THEMES.findIndex(x => x[0] === (prefs.theme || 'auto')); prefs.theme = THEMES[(i + 1) % 3][0]; savePrefs(); applyTheme(); };
applyTheme();
{
  const sheet = document.getElementById('more-sheet');
  document.getElementById('more-btn').onclick = () => sheet.showModal();
  document.getElementById('more-close').onclick = () => sheet.close();
  document.getElementById('more-theme').onclick = () => document.getElementById('theme-btn').click();
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); }); // tap outside the sheet
  sheet.querySelectorAll('a').forEach(a => a.addEventListener('click', () => sheet.close()));
}
paintAcct();
initAuth();
document.querySelectorAll('[data-tour]').forEach(b => b.onclick = openTour);
window.__tarot = { makeQuestion, TYPES, C, buildExam, maskOwn, PAIRS, landscape, topicLines }; // handy for debugging in the console
route();
maybeTour();
}
