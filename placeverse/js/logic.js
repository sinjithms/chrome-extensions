// Pure game logic: no DOM, no network. Tested in Node (tests/logic.test.mjs).
import { CITIES, EPOCH, PUZZLE_TYPES, cityById, SCENES } from './data.js';

// ---------- seeded random ----------
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function shuffle(arr, r) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- daily postcard ----------
export function dayNumber(now = Date.now()) {
  const d = new Date(now);
  const utc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.floor((utc - EPOCH) / 86400000) + 1; // #1 on launch day
}
export function postcardFor(day) {
  // Walk the cities in a fixed shuffled order so neighbours rarely repeat.
  const order = shuffle(CITIES.map(c => c.id), rng(20261230));
  const n = Math.max(1, day);
  const city = cityById(order[(n - 1) % order.length]);
  const type = PUZZLE_TYPES[(n - 1) % PUZZLE_TYPES.length];
  return { day: n, city, type, seed: hash('pc' + n) };
}

// Word puzzle: unscramble the city's dish.
export function wordPuzzle(city, seed) {
  const answer = city.food.toUpperCase().replace(/[^A-Z]/g, '');
  const r = rng(seed);
  let letters = shuffle(answer.split(''), r);
  for (let t = 0; t < 5 && letters.join('') === answer; t++) letters = shuffle(answer.split(''), r);
  return { answer, letters, hint: city.foodNote, display: city.food };
}

// Quiz: four questions built from the city data, so facts stay consistent.
export function quizPuzzle(city, seed) {
  const r = rng(seed);
  const others = shuffle(CITIES.filter(c => c.id !== city.id), r);
  const pick3 = (key) => shuffle([city[key], others[0][key], others[1][key]], r);
  const qs = [
    { q: `Which dish is a favourite in ${city.name}?`, options: pick3('food'), answer: city.food },
    { q: `How might someone greet you in ${city.name}?`, options: shuffle([city.hello, others[2].hello, others[3].hello], r), answer: city.hello },
    { q: `Which landmark is in ${city.name}?`, options: shuffle([city.landmark, others[4].landmark, others[5].landmark], r), answer: city.landmark },
    { q: `Which nickname belongs to ${city.name}?`, options: shuffle([city.nick, others[6].nick, others[7].nick], r), answer: city.nick },
  ];
  // Options must be distinct (two cities can share a greeting).
  for (const q of qs) {
    const seen = new Set();
    q.options = q.options.filter(o => !seen.has(o) && seen.add(o));
    let k = 8;
    while (q.options.length < 3 && k < others.length) {
      const alt = q.q.startsWith('How') ? others[k].hello : q.q.startsWith('Which dish') ? others[k].food : q.q.startsWith('Which landmark') ? others[k].landmark : others[k].nick;
      if (!q.options.includes(alt)) q.options.push(alt);
      k++;
    }
  }
  return { questions: qs };
}

// Slide puzzle: 3x3 with one gap, always solvable (made by random legal moves).
export function slidePuzzle(seed, moves = 60) {
  const r = rng(seed);
  const t = [0, 1, 2, 3, 4, 5, 6, 7, 8]; // 8 = gap
  let gap = 8, last = -1;
  for (let i = 0; i < moves; i++) {
    const nb = neighbours(gap).filter(n => n !== last);
    const n = nb[Math.floor(r() * nb.length)];
    [t[gap], t[n]] = [t[n], t[gap]]; last = gap; gap = n;
  }
  if (t.every((v, i) => v === i)) return slidePuzzle(seed + 1, moves);
  return { tiles: t };
}
export function neighbours(i) {
  const x = i % 3, y = Math.floor(i / 3), out = [];
  if (x > 0) out.push(i - 1); if (x < 2) out.push(i + 1);
  if (y > 0) out.push(i - 3); if (y < 2) out.push(i + 3);
  return out;
}
export function slideMove(tiles, i) {
  const gap = tiles.indexOf(8);
  if (!neighbours(gap).includes(i)) return null;
  const t = tiles.slice(); [t[gap], t[i]] = [t[i], t[gap]]; return t;
}
export const solved = tiles => tiles.every((v, i) => v === i);

// ---------- scoring and share grid ----------
// Every puzzle ends as four cells: 'g' great, 'y' okay, 'w' missed.
export function cellsFor(type, result) {
  if (type === 'word') { // result.hints used 0..3, result.wrong tries
    const bad = Math.min(4, result.hints + Math.min(2, result.wrong));
    return Array.from({ length: 4 }, (_, i) => (i < 4 - bad ? 'g' : (result.solved ? 'y' : 'w')));
  }
  if (type === 'quiz') return result.answers.map(ok => (ok ? 'g' : 'w'));
  if (type === 'slide') { // fewer moves is better
    const m = result.moves;
    const g = m <= 30 ? 4 : m <= 45 ? 3 : m <= 65 ? 2 : m <= 90 ? 1 : 0;
    return Array.from({ length: 4 }, (_, i) => (i < g ? 'g' : 'y'));
  }
  return ['w', 'w', 'w', 'w'];
}
export function pointsFor(cells, seconds) {
  const base = cells.reduce((s, c) => s + (c === 'g' ? 30 : c === 'y' ? 15 : 0), 0);
  const speed = seconds <= 45 ? 30 : seconds <= 90 ? 15 : 5;
  return 40 + base + speed; // 40 for finishing
}
const EMOJI = { g: '🟩', y: '🟨', w: '⬜' };
export function shareText({ day, city, cells, seconds, team, url }) {
  const grid = cells.map(c => EMOJI[c]).join('');
  return `🌍 Postcard #${day} · ${city} ${grid} · ${seconds}s · Team ${team}${url ? '\n' + url : ''}`;
}

// ---------- Guess Where I Am challenge links ----------
// The whole challenge travels in the link: no server, no storage.
const b64u = {
  enc: s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))),
};
export const CLUE_KINDS = ['food', 'hello', 'landmark', 'nick'];
export function encodeChallenge(ch) {
  const payload = { v: 1, c: ch.city, s: ch.scene, k: ch.clues, n: ch.nick, h: ch.home, i: ch.id };
  return b64u.enc(JSON.stringify(payload));
}
export function decodeChallenge(token) {
  try {
    const p = JSON.parse(b64u.dec(token));
    if (p.v !== 1) return null;
    const city = CITIES.find(c => c.id === p.c);
    if (!city) return null;
    const scene = SCENES.find(s => s.id === p.s) ? p.s : 'skyline';
    const clues = (Array.isArray(p.k) ? p.k : []).filter(k => CLUE_KINDS.includes(k)).slice(0, 3);
    if (clues.length < 1) return null;
    const nick = typeof p.n === 'string' && /^[A-Za-z]+ [A-Za-z]+ \d{1,3}$/.test(p.n) ? p.n : 'A friend';
    const home = CITIES.find(c => c.id === p.h) ? p.h : null;
    const id = typeof p.i === 'string' && /^[a-z0-9]{6,16}$/.test(p.i) ? p.i : null;
    return { city: city.id, scene, clues, nick, home, id };
  } catch { return null; }
}
export function clueText(city, kind) {
  if (kind === 'food') return `People here love ${city.food} (${city.foodNote}).`;
  if (kind === 'hello') return `You might be greeted with “${city.hello}”.`;
  if (kind === 'landmark') return `You can visit the ${city.landmark}.`;
  if (kind === 'nick') return `Some call it the ${city.nick}.`;
  return '';
}
export function guessChoices(cityId, seed) {
  const r = rng(seed);
  const others = shuffle(CITIES.filter(c => c.id !== cityId), r).slice(0, 5).map(c => c.id);
  return shuffle([cityId, ...others], r);
}
// 300 with one clue shown, 200 with two, 100 with three, 0 if wrong.
export const challengePoints = (cluesShown, correct) => (correct ? Math.max(100, 400 - cluesShown * 100) : 0);

// ---------- nicknames ----------
export const validNick = n => /^[A-Za-z]+ [A-Za-z]+ \d{1,3}$/.test(n);
