// Town building rules (pure logic, no DOM, no 3D). Tested in tests/town.test.mjs.
// A town is a 12x12 grid. Land opens in rings as you expand.

export const GRID = 12;
// Land you can build on: ring 0 is the middle 6x6, each expansion adds a ring.
export const EXPANSIONS = [
  { size: 6, cost: 0 },
  { size: 8, cost: 600 },
  { size: 10, cost: 2000 },
  { size: 12, cost: 6000 },
];
export const MAX_IDLE_HOURS = 8;

// w x d in tiles. income in coins per hour. pop = people. joy = happiness.
// unlock = population needed before it appears in the shop.
export const TYPES = {
  road:     { name: 'Road',      w: 1, d: 1, cost: 5,    income: 0,   pop: 0,   joy: 0,  unlock: 0,   needsRoad: false, group: 'Roads' },
  tree:     { name: 'Trees',     w: 1, d: 1, cost: 15,   income: 0,   pop: 0,   joy: 2,  unlock: 0,   needsRoad: false, group: 'Nature' },
  house:    { name: 'House',     w: 1, d: 1, cost: 60,   income: 6,   pop: 5,   joy: 0,  unlock: 0,   needsRoad: false,  group: 'Homes' },
  shop:     { name: 'Corner shop', w: 1, d: 1, cost: 120, income: 24,  pop: 0,   joy: 1,  unlock: 5,   needsRoad: false,  group: 'Shops' },
  fountain: { name: 'Fountain',  w: 1, d: 1, cost: 160,  income: 0,   pop: 0,   joy: 8,  unlock: 10,  needsRoad: false, group: 'Nature' },
  cafe:     { name: 'Café',      w: 1, d: 1, cost: 240,  income: 40,  pop: 0,   joy: 3,  unlock: 15,  needsRoad: false,  group: 'Shops' },
  park:     { name: 'Park',      w: 2, d: 2, cost: 200,  income: 0,   pop: 0,   joy: 15, unlock: 15,  needsRoad: false, group: 'Nature' },
  flats:    { name: 'Flats',     w: 2, d: 2, cost: 450,  income: 30,  pop: 30,  joy: 0,  unlock: 30,  needsRoad: false,  group: 'Homes' },
  market:   { name: 'Market',    w: 2, d: 2, cost: 700,  income: 95,  pop: 0,   joy: 6,  unlock: 40,  needsRoad: false,  group: 'Shops' },
  school:   { name: 'School',    w: 2, d: 2, cost: 1000, income: 0,   pop: 0,   joy: 25, unlock: 70,  needsRoad: false,  group: 'Town' },
  tower:    { name: 'Tower',     w: 2, d: 2, cost: 1800, income: 70,  pop: 90,  joy: 0,  unlock: 100, needsRoad: false,  group: 'Homes' },
  stadium:  { name: 'Stadium',   w: 3, d: 3, cost: 3500, income: 160, pop: 0,   joy: 40, unlock: 200, needsRoad: false,  group: 'Town' },
  landmark: { name: 'City landmark', w: 3, d: 3, cost: 6000, income: 220, pop: 0, joy: 60, unlock: 250, needsRoad: false, group: 'Town', unique: true },
  home:     { name: 'Your place', w: 2, d: 2, cost: 0,   income: 10,  pop: 4,   joy: 0,  unlock: 1e9, needsRoad: false, group: 'Homes', unique: true },
};
export const TYPE_IDS = Object.keys(TYPES);
// Upgrading your own place (the home levels from the first version).
export const HOME_UPGRADE = [0, 150, 500, 1200, 2500, 5000]; // cost to reach level i
export const HOME_BONUS = [1, 1.2, 1.5, 1.9, 2.4, 3]; // multiplies the home's income and people

export function newTown(now = Date.now()) {
  const t = { ring: 0, homeLevel: 0, last: now, items: [] };
  // Starter layout: a road through the middle, your place, a house and some trees.
  for (let x = 3; x <= 8; x++) t.items.push({ t: 'road', x, z: 6 });
  t.items.push({ t: 'home', x: 5, z: 7 });
  t.items.push({ t: 'house', x: 4, z: 5 });
  t.items.push({ t: 'tree', x: 7, z: 5 });
  t.items.push({ t: 'tree', x: 3, z: 7 });
  return t;
}

export function bounds(ring) {
  const size = EXPANSIONS[Math.min(ring, EXPANSIONS.length - 1)].size;
  const lo = (GRID - size) / 2;
  return { lo, hi: lo + size - 1 }; // inclusive
}
export const inLand = (ring, x, z) => { const b = bounds(ring); return x >= b.lo && x <= b.hi && z >= b.lo && z <= b.hi; };

// Which item covers each tile.
export function occupancy(town) {
  const occ = new Map();
  town.items.forEach((it, i) => {
    const T = TYPES[it.t];
    for (let dx = 0; dx < T.w; dx++) for (let dz = 0; dz < T.d; dz++) occ.set(`${it.x + dx},${it.z + dz}`, i);
  });
  return occ;
}

// Can type t go with its top-left corner at (x, z)? ignore = index of an item being moved.
export function canPlace(town, t, x, z, ignore = -1) {
  const T = TYPES[t];
  if (!T) return { ok: false, why: 'unknown' };
  if (T.unique && town.items.some((it, i) => it.t === t && i !== ignore)) return { ok: false, why: 'You already have one' };
  const occ = occupancy(town);
  for (let dx = 0; dx < T.w; dx++) for (let dz = 0; dz < T.d; dz++) {
    const X = x + dx, Z = z + dz;
    if (!inLand(town.ring, X, Z)) return { ok: false, why: 'Expand your land to build here' };
    const o = occ.get(`${X},${Z}`);
    if (o != null && o !== ignore) return { ok: false, why: 'Something is already here' };
  }
  return { ok: true };
}

// A building works if any tile next to it is a road.
export function touchesRoad(town, it, occ = occupancy(town)) {
  const T = TYPES[it.t];
  if (!T.needsRoad) return true;
  for (let dx = -1; dx <= T.w; dx++) for (let dz = -1; dz <= T.d; dz++) {
    const edge = (dx === -1 || dx === T.w) !== (dz === -1 || dz === T.d); // sides only, not corners
    if (!edge) continue;
    const o = occ.get(`${it.x + dx},${it.z + dz}`);
    if (o != null && town.items[o].t === 'road') return true;
  }
  return false;
}

export function stats(town) {
  const occ = occupancy(town);
  let pop = 0, joy = 0, income = 0;
  const idle = [];
  town.items.forEach((it, i) => {
    const T = TYPES[it.t];
    if (!touchesRoad(town, it, occ)) { idle.push(i); return; }
    const k = it.t === 'home' ? HOME_BONUS[town.homeLevel] : 1;
    pop += T.pop * k; joy += T.joy; income += T.income * k;
  });
  // Kept simple on purpose: parks, trees and fountains make people happy, and happy towns earn up to 50% more.
  const happy = Math.min(0.5, joy / 100);
  income = income * (1 + happy);
  return { pop: Math.round(pop), joy, happy, income: Math.round(income), idle };
}

export function pending(town, now = Date.now()) {
  const hours = Math.min(MAX_IDLE_HOURS, Math.max(0, (now - town.last) / 3600000));
  return Math.floor(stats(town).income * hours);
}
export function collect(town, now = Date.now()) {
  const c = pending(town, now);
  town.last = now;
  return c;
}

export function place(town, t, x, z) {
  const r = canPlace(town, t, x, z);
  if (!r.ok) return r;
  town.items.push({ t, x, z });
  return { ok: true, index: town.items.length - 1 };
}
export function move(town, i, x, z) {
  const it = town.items[i]; if (!it) return { ok: false };
  const r = canPlace(town, it.t, x, z, i);
  if (!r.ok) return r;
  it.x = x; it.z = z; return { ok: true };
}
export const refund = t => Math.floor(TYPES[t].cost / 2);
export function remove(town, i) {
  const it = town.items[i];
  if (!it || it.t === 'home') return { ok: false, why: 'Your place stays' };
  town.items.splice(i, 1);
  return { ok: true, refund: refund(it.t) };
}

// What the shop offers at this population, cheapest first.
export const shopList = pop => TYPE_IDS.filter(id => id !== 'home' && TYPES[id].unlock <= pop);
export const nextUnlock = pop => TYPE_IDS.filter(id => id !== 'home' && TYPES[id].unlock > pop).sort((a, b) => TYPES[a].unlock - TYPES[b].unlock)[0] || null;

// Pack a town into a short link-safe string for "visit my town" links.
export function packTown(town) {
  const bytes = [town.ring, town.homeLevel];
  for (const it of town.items) bytes.push(TYPE_IDS.indexOf(it.t), it.x * GRID + it.z);
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unpackTown(str) {
  try {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
    const b = [...s].map(c => c.charCodeAt(0));
    if (b.length < 2 || b.length > 2 + 2 * GRID * GRID || b.length % 2) return null;
    const town = { ring: Math.min(EXPANSIONS.length - 1, b[0]), homeLevel: Math.min(HOME_UPGRADE.length - 1, b[1]), last: Date.now(), items: [] };
    for (let i = 2; i < b.length; i += 2) {
      const t = TYPE_IDS[b[i]], pos = b[i + 1];
      if (!t || pos >= GRID * GRID) return null;
      const x = Math.floor(pos / GRID), z = pos % GRID;
      if (canPlace(town, t, x, z).ok) town.items.push({ t, x, z });
    }
    return town;
  } catch { return null; }
}

// Stages: one simple goal at a time. Early ones take seconds and pay well.
// kind: 'count' (have n of a type), 'pop' (people), 'joy', 'collect' (collect coins once),
// 'postcard' (play today's postcard), 'upgrade' (home level), 'expand' (land ring), 'challenge' (send a challenge)
export const STAGES = [
  { title: 'Welcome home',    goal: 'Tap your coins to collect them', kind: 'collect', n: 1,  reward: 50 },
  { title: 'First neighbours', goal: 'Build 1 house',                  kind: 'count', t: 'house', n: 1, reward: 60 },
  { title: 'Green street',    goal: 'Plant 2 trees',                   kind: 'count', t: 'tree', n: 2, reward: 60 },
  { title: 'Little village',  goal: 'Reach 15 people',                 kind: 'pop',   n: 15, reward: 100 },
  { title: 'Open for business', goal: 'Build a corner shop',           kind: 'count', t: 'shop', n: 1, reward: 120 },
  { title: 'Daily postcard',  goal: 'Solve today\u2019s postcard',      kind: 'postcard', n: 1, reward: 150 },
  { title: 'Upgrade your place', goal: 'Upgrade your place once',      kind: 'upgrade', n: 1, reward: 150 },
  { title: 'Happy town',      goal: 'Build a park',                    kind: 'count', t: 'park', n: 1, reward: 200 },
  { title: 'Coffee time',     goal: 'Build a caf\u00e9',                kind: 'count', t: 'cafe', n: 1, reward: 200 },
  { title: 'Growing town',    goal: 'Reach 40 people',                 kind: 'pop',   n: 40, reward: 300 },
  { title: 'More land',       goal: 'Expand your land',                kind: 'expand', n: 1, reward: 400 },
  { title: 'Market day',      goal: 'Build a market',                  kind: 'count', t: 'market', n: 1, reward: 400 },
  { title: 'Play with friends', goal: 'Send a friend a challenge',     kind: 'challenge', n: 1, reward: 300 },
  { title: 'Busy town',       goal: 'Reach 100 people',                kind: 'pop',   n: 100, reward: 600 },
  { title: 'School bells',    goal: 'Build a school',                  kind: 'count', t: 'school', n: 1, reward: 700 },
  { title: 'Sky high',        goal: 'Build a tower',                   kind: 'count', t: 'tower', n: 1, reward: 900 },
  { title: 'Big town',        goal: 'Reach 250 people',                kind: 'pop',   n: 250, reward: 1200 },
  { title: 'Game day',        goal: 'Build a stadium',                 kind: 'count', t: 'stadium', n: 1, reward: 1500 },
  { title: 'Famous city',     goal: 'Build your city\u2019s landmark',  kind: 'count', t: 'landmark', n: 1, reward: 3000 },
];

// How many of a type you have now; a 'count' stage measures what you add after it starts.
export const countOf = (town, t) => town.items.filter(it => it.t === t).length;
// Call when a stage begins, to remember the starting point.
export function stageBase(stage, town, progress = {}) {
  if (!stage) return 0;
  if (stage.kind === 'count') return countOf(town, stage.t);
  if (stage.kind === 'collect') return progress.collects || 0;
  if (stage.kind === 'postcard') return progress.postcards || 0;
  if (stage.kind === 'challenge') return progress.challenges || 0;
  return 0;
}
// progress: { collects, postcards, challenges } counters kept in state. base from stageBase().
export function stageProgress(stage, town, progress = {}, base = 0) {
  if (!stage) return { have: 0, need: 0, done: false };
  let have = 0;
  switch (stage.kind) {
    case 'count': have = countOf(town, stage.t) - base; break;
    case 'pop': have = stats(town).pop; break;
    case 'collect': have = (progress.collects || 0) - base; break;
    case 'postcard': have = (progress.postcards || 0) - base; break;
    case 'challenge': have = (progress.challenges || 0) - base; break;
    case 'upgrade': have = town.homeLevel; break;
    case 'expand': have = town.ring; break;
  }
  return { have: Math.max(0, Math.min(have, stage.n)), need: stage.n, done: have >= stage.n };
}
