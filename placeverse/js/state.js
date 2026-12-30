// Player state, kept on this device only (localStorage).
import { levelFor } from './data.js';

const KEY = 'placeverse.v1';
function newPid() {
  const a = new Uint8Array(12); (globalThis.crypto || { getRandomValues: x => x.map(() => Math.random() * 256) }).getRandomValues(a);
  return Array.from(a, b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
}
const blank = () => ({
  pid: newPid(),
  nick: null, home: null, live: null,
  points: 0, history: [], // {day, type, cells, seconds, points}
  practice: { day: 0, rounds: 0 },
  challengesSolved: [], sent: 0, sound: true, onboarded: false, lastLevel: 0,
});

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.pid) return Object.assign(blank(), s);
  } catch {}
  return blank();
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

export function addPoints(s, n) {
  const before = levelFor(s.points).index;
  s.points += Math.max(0, Math.round(n));
  const after = levelFor(s.points).index;
  save(s);
  return { levelUp: after > before, level: after };
}
export const playedToday = (s, day) => s.history.find(h => h.day === day);

// Streak: consecutive postcard days ending today or yesterday.
export function streak(s, today) {
  const days = new Set(s.history.map(h => h.day));
  let d = days.has(today) ? today : today - 1, n = 0;
  while (days.has(d)) { n++; d--; }
  return n;
}
