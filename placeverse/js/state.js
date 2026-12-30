// Player state, kept on this device only (localStorage).
import { levelFor } from './data.js';
import { newTown, stageBase, STAGES } from './town.js';

const KEY = 'placeverse.v1';
function newPid() {
  const a = new Uint8Array(12); (globalThis.crypto || { getRandomValues: x => x.map(() => Math.random() * 256) }).getRandomValues(a);
  return Array.from(a, b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
}
// A new town starts with two hours of coins waiting, so the first stage ("collect") works at once.
const starterTown = () => newTown(Date.now() - 2 * 3600000);
const blank = () => ({
  pid: newPid(),
  nick: null, home: null, live: null,
  points: 0, history: [], // {day, type, cells, seconds, points}
  practice: { day: 0, rounds: 0 },
  challengesSolved: [], sent: 0, sound: true, onboarded: false,
  coins: 150, town: starterTown(), stage: 0, stageBase: 0, prog: { collects: 0, postcards: 0, challenges: 0 },
});

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.pid) {
      const out = Object.assign(blank(), s);
      if (!s.town) { // players from version 0.1: keep their progress as coins and home level
        out.coins = 150 + (s.points || 0);
        out.town.homeLevel = levelFor(s.points || 0).index;
        out.stageBase = stageBase(STAGES[0], out.town, out.prog);
      }
      out.prog = Object.assign({ collects: 0, postcards: 0, challenges: 0 }, out.prog);
      return out;
    }
  } catch {}
  return blank();
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

// Lifetime points: what your city's ranking counts.
export function addPoints(s, n) {
  s.points += Math.max(0, Math.round(n));
  save(s);
}
export const playedToday = (s, day) => s.history.find(h => h.day === day);

// Streak: consecutive postcard days ending today or yesterday.
export function streak(s, today) {
  const days = new Set(s.history.map(h => h.day));
  let d = days.has(today) ? today : today - 1, n = 0;
  while (days.has(d)) { n++; d--; }
  return n;
}
