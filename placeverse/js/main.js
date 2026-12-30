// Placeverse app shell: HUD, map, Daily Postcard, Guess Where I Am, city rankings.
import { CITIES, cityById, NICK_A, NICK_B, LEVELS, levelFor, BUILDOFFS, SCENES } from './data.js';
import {
  dayNumber, postcardFor, wordPuzzle, quizPuzzle, slidePuzzle, slideMove, solved, cellsFor, pointsFor, shareText,
  encodeChallenge, decodeChallenge, clueText, guessChoices, challengePoints, CLUE_KINDS, hash, rng,
} from './logic.js';
import { load, save, addPoints, playedToday, streak } from './state.js';
import { h, $, toast, sheet, shareOrCopy, ICON } from './ui.js';
import { sfx, setSound } from './sfx.js';
import { postcardArt, sceneArt } from './art.js';
import * as api from './api.js';
import { SHARE_BASE } from './config.js';

const S = load();
setSound(S.sound);
const ui = $('#ui');
let threeError = null;
let view = null; // CityView, loaded lazily so the UI shows even if WebGL fails
let tab = 'home', mapCity = S.live || S.home || 'kochi', visiting = null, pendingReveal = null;
const today = () => dayNumber();
const week = () => Math.floor((today() - 1) / 7);
const buildoffNow = () => BUILDOFFS[week() % BUILDOFFS.length];
const baseUrl = () => (SHARE_BASE || (location.origin + location.pathname)).replace(/index\.html$/, '');
// In the Android app the page runs at https://localhost, so links must use the public web address (SHARE_BASE).

// ---------------- boot ----------------
async function boot() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const c = hash.get('c'), p = hash.get('p');
  if (c || p) history.replaceState(null, '', location.pathname);
  if (p) { const v = decodeVisit(p); if (v) visiting = v; }
  // Show the screens straight away; the 3D city loads behind them.
  fallbackArt();
  let ch = null;
  if (c) { ch = decodeChallenge(c); if (ch) playChallenge(ch, c); else toast('That challenge link looks broken'); }
  if (!ch) { if (visiting) renderVisit(); else if (!S.onboarded) onboarding(); else render(); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  try {
    const { CityView } = await import('./view3d.js');
    view = new CityView($('#world'));
    view.onHomeTap = () => { sfx.tap(); showHomePop(); };
    $('#world').style.backgroundImage = '';
    refreshMap(true);
    if (visiting) view.flyToHome();
  } catch (e) {
    threeError = (e && (e.message || String(e))) || 'unknown';
  }
}

// When 3D isn't available (old phones, some browsers), show a picture of the same city
// drawn by the game's own 3D engine (tools/render_fallbacks.sh).
function fallbackArt() {
  const cityId = visiting ? visiting.live : mapCity;
  const lvl = visiting ? visiting.level : levelFor(S.points).index;
  const w = $('#world');
  w.style.background = `#8cc6e6 url(fallback/${cityId}-${lvl}.jpg) center / cover no-repeat`;
}

function refreshMap(intro = false) {
  if (!view) return fallbackArt();
  const cityId = visiting ? visiting.live : mapCity;
  const city = cityById(cityId);
  const lvl = visiting ? visiting.level : levelFor(S.points).index;
  view.show(city, lvl, { kind: buildoffNow().id, progress: buildoffProgress(cityId) });
  if (visiting) view.setLabel(visiting.nick, LEVELS[lvl].name);
  else view.setLabel(S.nick || 'Your place', LEVELS[lvl].name);
  if (intro) view.intro();
}
let cityInfo = {}; // from the server, when online
function buildoffProgress(cityId) {
  const info = cityInfo[cityId];
  if (info && info.goal) return Math.min(1, info.total / info.goal);
  // Offline: the share this player has built this week.
  const wk = week();
  const mine = S.history.filter(x => Math.floor((x.day - 1) / 7) === wk).reduce((a, b) => a + b.points, 0);
  return Math.min(1, mine / buildoffNow().goal);
}

// ---------------- main render ----------------
function render() {
  ui.innerHTML = '';
  ui.append(hud());
  if (tab === 'home') { ui.append(citySwitch(), dailyCta()); }
  if (tab === 'postcard') ui.append(postcardSheet());
  if (tab === 'challenge') ui.append(challengeSheet());
  if (tab === 'cities') ui.append(citiesSheet());
  ui.append(nav());
}

function hud() {
  const L = levelFor(S.points);
  const pct = L.next ? ((S.points - L.base) / (L.next - L.base)) * 100 : 100;
  return h('div', { class: 'hud' },
    h('button', { class: 'me', onclick: () => { setTab('home'); showHomePop(); } },
      h('div', { class: 'badge' }, String(L.index + 1)),
      h('div', { class: 'who' },
        h('div', { class: 'nick' }, S.nick || 'Guest'),
        h('div', { class: 'bar' }, h('i', { style: `width:${pct}%` })),
        h('div', { class: 'lvl' }, L.next ? `${L.name} · ${L.next - S.points} to ${LEVELS[L.index + 1].name}` : `${L.name} · top level`))),
    h('div', { class: 'pts', 'aria-label': `${S.points} points` }, h('span', { class: 'coin' }), String(S.points)),
    h('button', { class: 'iconbtn', 'aria-label': 'Settings', html: ICON.gear, onclick: settings }));
}

function citySwitch() {
  if (!S.home || !S.live) return '';
  const mk = (id, label) => h('button', { class: mapCity === id ? 'on' : '', onclick: () => { mapCity = id; sfx.tap(); refreshMap(); render(); } },
    cityById(id).name, h('small', {}, label));
  if (S.home === S.live) return h('div', { class: 'cityswitch' }, mk(S.live, 'Home and hometown'));
  return h('div', { class: 'cityswitch' }, mk(S.live, 'Lives in'), mk(S.home, 'From'));
}

function dailyCta() {
  const pc = postcardFor(today());
  const done = playedToday(S, pc.day);
  const thumb = h('div', { class: 'thumb' }, postcardArt(pc.city, 120, 120, false));
  return h('div', { class: 'homecta' },
    h('button', { class: `daily ${done ? 'done' : ''}`, onclick: () => setTab('postcard') }, thumb,
      h('div', {}, h('b', {}, `Postcard #${pc.day}`), h('span', {}, done ? `Done · back tomorrow` : `From ${pc.city.name} · 2 min`)),
      h('span', { class: 'go' }, done ? 'Share' : 'Play')));
}

function nav() {
  const pc = postcardFor(today());
  const item = (id, label, icon) => h('button', { class: tab === id ? 'on' : '', 'aria-label': label, onclick: () => setTab(id) },
    h('span', { html: icon }), label, id === 'postcard' && !playedToday(S, pc.day) ? h('span', { class: 'dot' }) : null);
  return h('nav', { class: 'nav' }, item('home', 'My place', ICON.home), item('postcard', 'Postcard', ICON.postcard),
    item('challenge', 'Guess', ICON.challenge), item('cities', 'Cities', ICON.cities));
}

function setTab(t) {
  sfx.tap(); tab = t;
  if (view) (t === 'home' ? view.flyOut() : null);
  render();
}

// ---------------- onboarding ----------------
function onboarding(after) {
  let step = 0;
  const draft = { nick: S.nick || randomNick(), home: S.home, live: S.live };
  const draw = () => {
    ui.innerHTML = '';
    if (step === 0) {
      ui.append(h('section', { class: 'sheet full splash' }, h('div', { class: 'body' },
        h('div', { class: 'logo display' }, 'Place', h('i', {}, 'verse')),
        h('div', { class: 'tag' }, 'Play for your place. Every win grows your home and your city.'),
        h('button', { class: 'btn', onclick: () => { sfx.good(); step = 1; draw(); } }, 'Start playing'))));
      return;
    }
    const steps = h('div', { class: 'steps' }, [1, 2, 3].map(i => h('i', { class: i <= step ? 'on' : '' })));
    if (step === 1) {
      const name = h('div', { class: 'big' }, draft.nick);
      ui.append(sheet({ title: 'Pick your name', full: true }, steps,
        h('p', { class: 'note' }, 'Names are made from fun words, so nobody can type anything unkind.'),
        h('div', { class: 'card nickbox' }, name,
          h('div', { class: 'btns' }, h('button', { class: 'btn ghost', onclick: () => { draft.nick = randomNick(); name.textContent = draft.nick; sfx.tap(); } }, h('span', { html: ICON.dice }), 'Shuffle'))),
        h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => { step = 2; draw(); } }, 'Keep this name'))));
    } else if (step === 2 || step === 3) {
      const key = step === 2 ? 'home' : 'live';
      ui.append(sheet({ title: step === 2 ? 'Where are you from?' : 'Where do you live now?', full: true }, steps,
        h('p', { class: 'note' }, step === 2 ? 'Your hometown. Your points will count for it.' : 'Your points count for this city too. Pick the same one if you never moved.'),
        cityPicker(draft[key], id => { draft[key] = id; sfx.tap(); draw(); }),
        h('div', { class: 'btns' }, h('button', { class: 'btn', disabled: !draft[key], onclick: () => {
          if (step === 2) { step = 3; draw(); return; }
          Object.assign(S, draft, { onboarded: true }); save(S); mapCity = S.live; sfx.win();
          refreshMap(); if (view) view.flyToHome();
          if (after) return after();
          tab = 'home'; render(); setTimeout(() => toast(`Welcome to ${cityById(S.live).name}! This hut is yours.`), 400);
        } }, step === 2 ? 'Next' : 'Build my place'))));
    }
  };
  draw();
}
function cityPicker(selected, onPick) {
  return h('div', { class: 'citylist' }, CITIES.map(c => h('button', { class: `cityopt ${selected === c.id ? 'on' : ''}`, onclick: () => onPick(c.id) },
    postcardArt(c, 80, 80, false), h('div', {}, h('b', {}, c.name), h('small', {}, c.country)))));
}
const randomNick = () => `${NICK_A[Math.floor(Math.random() * NICK_A.length)]} ${NICK_B[Math.floor(Math.random() * NICK_B.length)]} ${Math.floor(Math.random() * 90) + 10}`;

// ---------------- points and level-ups ----------------
function refreshChrome() { // keep the top bar and tabs in step with new points
  const oldHud = ui.querySelector('.hud'); if (oldHud) oldHud.replaceWith(hud());
  const oldNav = ui.querySelector('.nav'); if (oldNav) oldNav.replaceWith(nav());
}
function award(n, reason) {
  const before = levelFor(S.points).index;
  const res = addPoints(S, n);
  refreshChrome();
  if (view) view.setLabel(S.nick, LEVELS[levelFor(S.points).index].name);
  if (res.levelUp) {
    sfx.level();
    if (view && (mapCity === S.live || mapCity === S.home)) view.setLevel(res.level); else if (!view) fallbackArt();
    const L = LEVELS[res.level];
    const box = h('div', { class: 'levelup' }, h('div', {}, 'Your place grew!', h('b', {}, `${LEVELS[before].name} → ${L.name}`)));
    ui.append(box); setTimeout(() => box.remove(), 2700);
  } else if (reason) toast(`+${n} for ${reason}`);
}

// ---------------- Daily Postcard ----------------
function postcardSheet() {
  const pc = postcardFor(today());
  const done = playedToday(S, pc.day);
  const body = h('div');
  const el = sheet({ title: `Postcard #${pc.day}`, onClose: () => setTab('home') }, body);
  if (done) body.append(resultView(pc, done));
  else body.append(postcardIntro(pc, body));
  body.append(practiceBlock());
  return el;
}
const TYPE_INFO = {
  word: { label: 'Word puzzle', how: 'Unscramble a dish people love here.', ico: '🔤', bg: '#ffe7c2' },
  quiz: { label: 'City quiz', how: 'Four quick questions about this city.', ico: '❓', bg: '#dff3ef' },
  slide: { label: 'Picture puzzle', how: 'Slide the tiles to fix the postcard.', ico: '🧩', bg: '#ebe4ff' },
};
function postcardIntro(pc, body) {
  const info = TYPE_INFO[pc.type];
  return h('div', {},
    h('div', { class: 'pcard' }, postcardArt(pc.city, 600, 420)),
    h('div', { class: 'card', style: 'margin-top:14px' },
      h('div', { class: 'eyebrow' }, `Today · ${info.label}`),
      h('h3', { style: 'font-size:22px;margin:6px 0 4px' }, `Greetings from ${pc.city.name}`),
      h('div', { class: 'note' }, `${info.how} Everyone in the world plays the same postcard today, and your score counts for Team ${S.live ? cityById(S.live).name : 'your city'}.`),
      h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => { sfx.good(); body.innerHTML = ''; body.append(puzzle(pc, false, body)); } }, 'Start'))));
}

function puzzle(pc, practice, body) {
  const wrap = h('div');
  const t0 = performance.now();
  const timer = h('span', { class: 'timer' }, '0s');
  const tick = setInterval(() => { if (!wrap.isConnected) return clearInterval(tick); timer.textContent = Math.round((performance.now() - t0) / 1000) + 's'; }, 500);
  const finish = (result) => {
    clearInterval(tick);
    const seconds = Math.round((performance.now() - t0) / 1000);
    const cells = cellsFor(pc.type, result);
    let points = pointsFor(cells, seconds);
    if (practice) {
      points = Math.round(points / 5);
      S.practice = S.practice.day === today() ? S.practice : { day: today(), rounds: 0 };
      S.practice.rounds++; save(S);
      body.innerHTML = '';
      body.append(h('div', { class: 'card result' }, h('div', { class: 'eyebrow' }, `Practice · ${pc.city.name}`),
        h('div', { class: 'grid' }, cells.map(c => ({ g: '🟩', y: '🟨', w: '⬜' })[c]).join('')),
        h('div', { class: 'earn' }, `+${points}`), h('div', { class: 'note' }, result.answer ? `The answer was ${result.answer}.` : 'Nice work.'),
        h('div', { class: 'btns' }, h('button', { class: 'btn alt', onclick: () => { body.innerHTML = ''; body.append(practiceRun(body)); } }, 'Play another'),
          h('button', { class: 'btn ghost', onclick: () => setTab('postcard') }, 'Back to postcard'))));
      sfx.win(); award(points, 'practice');
      return;
    }
    const entry = { day: pc.day, type: pc.type, city: pc.city.id, cells, seconds, points, answer: result.answer || null };
    S.history.push(entry); save(S); refreshChrome();
    api.sendScore(S, pc.day, 'postcard', points).then(() => loadCities());
    sfx.win(); award(points, null);
    body.innerHTML = ''; body.append(resultView(pc, entry, true), practiceBlock());
    if (view) view.burst();
  };
  wrap.append(h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:6px' },
    h('div', {}, h('div', { class: 'eyebrow' }, `${practice ? 'Practice' : 'Postcard #' + pc.day} · ${TYPE_INFO[pc.type].label}`), h('h3', { style: 'font-size:20px' }, pc.city.name)), timer));
  if (pc.type === 'word') wrap.append(wordGame(pc, finish));
  else if (pc.type === 'quiz') wrap.append(quizGame(pc, finish));
  else wrap.append(slideGame(pc, finish));
  return wrap;
}

function wordGame(pc, finish) {
  const P = wordPuzzle(pc.city, pc.seed);
  let picked = [], hints = 0, wrong = 0, locked = new Set(); // locked = slot indexes revealed by hints
  const slots = h('div', { class: 'slots' }), letters = h('div', { class: 'letters' }), hint = h('div', { class: 'hintline' }, `Hint: ${P.hint}`);
  const used = new Set();
  const draw = () => {
    slots.innerHTML = ''; letters.innerHTML = '';
    for (let i = 0; i < P.answer.length; i++) {
      const p = picked[i];
      slots.append(h('button', { class: `slot ${p != null ? 'f' : ''}`, onclick: () => { if (p != null && !locked.has(i)) { used.delete(p); picked[i] = undefined; compact(); sfx.tap(); draw(); } } }, p != null ? P.letters[p] : ''));
    }
    P.letters.forEach((L, idx) => letters.append(h('button', { class: `letter ${used.has(idx) ? 'used' : ''}`, onclick: () => place(idx) }, L)));
  };
  const compact = () => { /* keep hinted letters in place, others fill from left */ };
  const place = idx => {
    const free = [...Array(P.answer.length).keys()].find(i => picked[i] == null);
    if (free == null) return;
    picked[free] = idx; used.add(idx); sfx.tap(); draw();
    if (picked.filter(x => x != null).length === P.answer.length) check();
  };
  const check = () => {
    const word = picked.map(i => P.letters[i]).join('');
    if (word === P.answer) { slots.classList.add('good'); sfx.good(); setTimeout(() => finish({ solved: true, hints, wrong, answer: P.display }), 650); return; }
    wrong++; sfx.bad(); slots.classList.add('bad');
    setTimeout(() => { slots.classList.remove('bad'); for (let i = 0; i < picked.length; i++) if (!locked.has(i) && picked[i] != null) { used.delete(picked[i]); picked[i] = undefined; } draw(); }, 400);
  };
  const giveHint = () => {
    if (hints >= 3) return;
    const i = [...Array(P.answer.length).keys()].find(k => !locked.has(k) && (picked[k] == null || P.letters[picked[k]] !== P.answer[k]));
    if (i == null) return;
    if (picked[i] != null) { used.delete(picked[i]); picked[i] = undefined; }
    const idx = P.letters.findIndex((L, k) => L === P.answer[i] && !used.has(k));
    // free the letter if it sits in a wrong slot
    if (idx === -1) {
      const at = picked.findIndex((p, k) => p != null && !locked.has(k) && P.letters[p] === P.answer[i]);
      if (at >= 0) { const p = picked[at]; picked[at] = undefined; picked[i] = p; }
    } else { picked[i] = idx; used.add(idx); }
    locked.add(i); hints++; sfx.tap(); draw(); hintBtn.textContent = `Reveal a letter (${3 - hints} left)`;
    if (hints >= 3) hintBtn.disabled = true;
    if (picked.filter(x => x != null).length === P.answer.length) check();
  };
  const hintBtn = h('button', { class: 'btn ghost', onclick: giveHint }, 'Reveal a letter (3 left)');
  draw();
  return h('div', {}, h('div', { class: 'card' }, h('div', { class: 'note', style: 'text-align:center' }, `Which dish is ${pc.city.name} famous for?`), slots, letters, hint),
    h('div', { class: 'btns two' }, hintBtn, h('button', { class: 'btn ghost', onclick: () => finish({ solved: false, hints: 4, wrong, answer: P.display }) }, 'Show answer')));
}

function quizGame(pc, finish) {
  const Q = quizPuzzle(pc.city, pc.seed).questions;
  let i = 0; const answers = [];
  const box = h('div');
  const draw = () => {
    box.innerHTML = '';
    const q = Q[i];
    const opts = h('div', { class: 'opts' });
    q.options.forEach(o => opts.append(h('button', { class: 'opt', onclick: e => {
      const ok = o === q.answer; answers.push(ok);
      [...opts.children].forEach(b => { b.disabled = true; if (b.textContent === q.answer) b.classList.add('right'); });
      if (!ok) e.currentTarget.classList.add('wrong');
      ok ? sfx.good() : sfx.bad();
      setTimeout(() => { i++; if (i < Q.length) draw(); else finish({ answers }); }, 800);
    } }, o)));
    box.append(h('div', { class: 'pcard', style: 'margin-bottom:12px' }, postcardArt(pc.city, 600, 260, true, false)), h('div', { class: 'card' }, h('div', { class: 'dots' }, Q.map((_, k) => h('i', { class: k <= i ? 'on' : '' }))), h('div', { class: 'quizq' }, q.q), opts));
  };
  draw();
  return box;
}

function slideGame(pc, finish) {
  let tiles = slidePuzzle(pc.seed).tiles, moves = 0;
  const art = postcardArt(pc.city, 600, 600, true, false).toDataURL('image/png');
  const grid = h('div', { class: 'slide', role: 'grid', 'aria-label': 'Picture puzzle' });
  const count = h('div', { class: 'note', style: 'text-align:center;margin-top:10px' }, 'Tap a tile next to the gap. Moves: 0');
  const draw = () => {
    grid.innerHTML = '';
    tiles.forEach((v, i) => {
      const x = (v % 3) * 50, y = Math.floor(v / 3) * 50;
      grid.append(h('button', { class: `tile ${v === 8 ? 'gap' : ''}`, 'aria-label': `Tile ${v + 1}`, style: v === 8 ? '' : `background-image:url(${art});background-position:${x}% ${y}%`, onclick: () => {
        const t = slideMove(tiles, i); if (!t) return;
        tiles = t; moves++; sfx.slide(); count.textContent = `Tap a tile next to the gap. Moves: ${moves}`; draw();
        if (solved(tiles)) { sfx.good(); grid.querySelector('.gap').style.cssText = `background-image:url(${art});background-position:100% 100%`; setTimeout(() => finish({ moves }), 700); }
      } }));
    });
  };
  draw();
  return h('div', {}, grid, count, h('div', { class: 'pcard', style: 'width:96px;margin:12px auto 0' }, postcardArt(pc.city, 200, 200)));
}

function resultView(pc, entry, fresh = false) {
  const st = streak(S, today());
  const team = S.live ? cityById(S.live).name : 'Guest';
  const text = shareText({ day: pc.day, city: pc.city.name, cells: entry.cells, seconds: entry.seconds, team });
  const url = baseUrl();
  return h('div', { class: 'card result' },
    h('div', { class: 'eyebrow' }, fresh ? 'Postcard done' : 'You played today'),
    h('div', { class: 'grid' }, entry.cells.map(c => ({ g: '🟩', y: '🟨', w: '⬜' })[c]).join('')),
    h('div', { class: 'earn' }, `+${entry.points}`),
    h('div', { class: 'note' }, `${entry.seconds}s · ${st} day streak${entry.answer ? ` · the dish was ${entry.answer}` : ''}`),
    h('div', { class: 'sharebox' }, text),
    h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: async () => { const r = await shareOrCopy(text, url); if (r === 'copied') toast('Copied. Paste it in your family group!'); } }, h('span', { html: ICON.share }), 'Share result')),
    h('div', { class: 'note', style: 'margin-top:12px' }, `Next postcard in ${untilTomorrow()}.`));
}
function untilTomorrow() {
  const now = new Date(), next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const m = Math.max(0, Math.round((next - now) / 60000));
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function practiceBlock() {
  const left = 10 - (S.practice.day === today() ? S.practice.rounds : 0);
  return h('div', { style: 'margin-top:18px' },
    h('div', { class: 'eyebrow', style: 'margin-bottom:10px' }, `Practice games · ${Math.max(0, left)} left today`),
    h('div', { class: 'practice' }, ['word', 'quiz', 'slide'].map(t => h('button', { class: 'pgame', disabled: left <= 0, onclick: () => {
      const body = $('.sheet .body'); body.innerHTML = ''; body.append(practiceRun(body, t));
    } }, h('span', { class: 'ico', style: `background:${TYPE_INFO[t].bg}` }, TYPE_INFO[t].ico), TYPE_INFO[t].label))));
}
function practiceRun(body, type) {
  const left = 10 - (S.practice.day === today() ? S.practice.rounds : 0);
  if (left <= 0) { toast('That’s all the practice for today'); setTab('postcard'); return h('div'); }
  const r = Math.random;
  const city = CITIES[Math.floor(r() * CITIES.length)];
  const t = type || ['word', 'quiz', 'slide'][Math.floor(r() * 3)];
  return puzzle({ day: today(), city, type: t, seed: Math.floor(r() * 1e9) }, true, body);
}

// ---------------- Guess Where I Am ----------------
function challengeSheet() {
  const body = h('div');
  const el = sheet({ title: 'Guess where I am', onClose: () => setTab('home') }, body);
  body.append(builder());
  return el;
}

function builder(onCreated) {
  const draft = { city: S.home || S.live || 'kochi', scene: 'skyline', clues: ['food', 'hello', 'landmark'] };
  const box = h('div');
  const draw = () => {
    box.innerHTML = '';
    const city = cityById(draft.city);
    box.append(
      h('p', { class: 'note', style: 'margin-top:0' }, 'Make a challenge from ready-made parts and send the link. Friends guess the city; every play earns your place build points.'),
      h('div', { class: 'eyebrow', style: 'margin:14px 0 8px' }, '1. Which city?'),
      h('div', { class: 'chips' }, CITIES.map(c => h('button', { class: `chip ${draft.city === c.id ? 'on' : ''}`, onclick: () => { draft.city = c.id; sfx.tap(); draw(); } }, c.name))),
      h('div', { class: 'eyebrow', style: 'margin:18px 0 8px' }, '2. Pick a scene'),
      h('div', { class: 'chips' }, SCENES.map(s => h('button', { class: `chip ${draft.scene === s.id ? 'on' : ''}`, onclick: () => { draft.scene = s.id; sfx.tap(); draw(); } }, s.name))),
      h('div', { class: 'scene', style: 'margin-top:12px' }, sceneArt(draft.scene, 640, 300), h('span', { class: 'q' }, 'Where am I?')),
      h('div', { class: 'eyebrow', style: 'margin:18px 0 8px' }, `3. Pick up to 3 clues (${draft.clues.length} chosen)`),
      ...CLUE_KINDS.map(k => h('button', { class: 'clue', style: `width:100%;text-align:left;${draft.clues.includes(k) ? 'outline:3px solid var(--coral)' : 'opacity:.7'}`, onclick: () => {
        if (draft.clues.includes(k)) draft.clues = draft.clues.filter(x => x !== k);
        else if (draft.clues.length < 3) draft.clues.push(k);
        else toast('Three clues at most');
        sfx.tap(); draw();
      } }, h('span', { class: 'n' }, draft.clues.includes(k) ? String(draft.clues.indexOf(k) + 1) : '+'), h('span', {}, clueText(city, k)))),
      h('div', { class: 'btns' }, h('button', { class: 'btn', disabled: draft.clues.length === 0, onclick: create }, h('span', { html: ICON.share }), 'Create and send link')));
  };
  const create = async () => {
    if (!S.onboarded) return onboarding(() => { tab = 'challenge'; render(); });
    const id = (S.pid + Date.now().toString(36)).slice(-12).toLowerCase().replace(/[^a-z0-9]/g, 'x');
    const token = encodeChallenge({ city: draft.city, scene: draft.scene, clues: draft.clues, nick: S.nick, home: S.home, id });
    const url = `${baseUrl()}#c=${token}`;
    const r = await shareOrCopy(`${S.nick} made you a Placeverse challenge. Guess where I am!`, url);
    if (r === 'copied') toast('Link copied. Send it to a friend!');
    if (r === 'shared' || r === 'copied') {
      S.sent++; save(S); api.registerChallenge(id, S.pid);
      const firstToday = (S.sentDay !== today()); S.sentDay = today(); S.sentToday = firstToday ? 1 : (S.sentToday || 0) + 1; save(S);
      if (S.sentToday <= 3) award(20, 'sending a challenge');
      if (onCreated) onCreated();
    }
  };
  draw();
  return box;
}

function playChallenge(ch, token) {
  const city = cityById(ch.city);
  const key = 'c' + hash(token);
  const already = S.challengesSolved.find(x => x.key === key);
  const choices = guessChoices(ch.city, hash(token));
  let shown = 1, guessed = null;
  const body = h('div');
  const close = () => { tab = 'home'; S.onboarded ? render() : onboarding(); };
  const el = sheet({ title: 'Where am I?', full: true, onClose: close }, body);
  ui.innerHTML = ''; ui.append(el);
  const draw = () => {
    body.innerHTML = '';
    body.append(h('p', { class: 'note', style: 'margin-top:0' }, `${ch.nick} sent you a challenge. Fewer clues, more points.`),
      h('div', { class: 'scene' }, sceneArt(ch.scene, 640, 360), h('span', { class: 'q' }, `${ch.clues.length} clue${ch.clues.length > 1 ? 's' : ''}`)));
    ch.clues.slice(0, shown).forEach((k, i) => body.append(h('div', { class: 'clue' }, h('span', { class: 'n' }, String(i + 1)), h('span', {}, clueText(city, k)))));
    if (guessed == null) {
      if (shown < ch.clues.length) body.append(h('div', { class: 'btns' }, h('button', { class: 'btn ghost', onclick: () => { shown++; sfx.tap(); draw(); } }, 'Show another clue')));
      body.append(h('div', { class: 'guess' }, choices.map(id => h('button', { class: 'opt', onclick: () => { guessed = id; id === ch.city ? sfx.good() : sfx.bad(); draw(); } }, cityById(id).name))));
    } else {
      const ok = guessed === ch.city;
      const pts = challengePoints(shown, ok);
      if (ch.id) api.creditChallenge(ch.id, S.pid);
      body.append(h('div', { class: 'guess' }, choices.map(id => h('button', { class: `opt ${id === ch.city ? 'right' : id === guessed ? 'wrong' : ''}`, disabled: true }, cityById(id).name))));
      const reveal = () => {
        body.querySelector('.lockbox')?.remove();
        body.append(h('div', { class: 'card result lockbox', style: 'margin-top:16px' },
          h('div', { class: 'eyebrow' }, ok ? 'You got it' : `It was ${city.name}`),
          h('div', { class: 'earn' }, `+${already ? 0 : pts}`),
          h('div', { class: 'note' }, already ? 'You already played this one.' : ok ? `With ${shown} clue${shown > 1 ? 's' : ''}.` : 'Better luck with the next one.'),
          h('div', { class: 'btns' }, h('button', { class: 'btn alt', onclick: close }, 'Go to my place'))));
        if (!already) { S.challengesSolved.push({ key, at: Date.now(), pts }); save(S); if (pts) award(pts, 'guessing'); }
      };
      if (already) return reveal();
      // To see your score, send a challenge back.
      body.append(h('div', { class: 'card lock lockbox', style: 'margin-top:16px' },
        h('div', { class: 'big' }, '🔒'), h('h3', {}, 'Your score is ready'),
        h('p', { class: 'note' }, `Send ${ch.nick} a challenge back to see it.`),
        h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => {
          const go = () => {
            ui.innerHTML = '';
            const b2 = h('div');
            ui.append(sheet({ title: 'Send one back', full: true, onClose: () => { ui.innerHTML = ''; ui.append(el); } }, b2));
            b2.append(builder(() => { ui.innerHTML = ''; ui.append(el); reveal(); }));
          };
          S.onboarded ? go() : onboarding(go);
        } }, 'Make one back'))));
    }
  };
  draw();
}

// ---------------- city rankings and build-off ----------------
let rankings = null;
async function loadCities() {
  if (!api.online()) return;
  const cr = await api.getCredits(S.pid);
  if (cr && Number.isInteger(cr.plays) && cr.plays > (S.creditsSeen || 0)) {
    const fresh = Math.min(10, cr.plays - (S.creditsSeen || 0));
    S.creditsSeen = cr.plays; save(S);
    if (S.onboarded) award(fresh * 50, `${fresh} friend${fresh > 1 ? 's' : ''} playing your challenge`);
  }
  const r = await api.getRankings(today());
  if (r && Array.isArray(r.cities)) rankings = r;
  for (const id of new Set([S.home, S.live].filter(Boolean))) {
    const info = await api.getCity(id, today());
    if (info) cityInfo[id] = info;
  }
  if (tab === 'cities') render();
}
function citiesSheet() {
  const body = h('div');
  const el = sheet({ title: 'Cities', onClose: () => setTab('home') }, body);
  const bo = buildoffNow();
  const mine = [S.live, S.home].filter((v, i, a) => v && a.indexOf(v) === i);
  const todayPts = S.history.filter(x => x.day === today()).reduce((a, b) => a + b.points, 0);
  const weekPts = S.history.filter(x => Math.floor((x.day - 1) / 7) === week()).reduce((a, b) => a + b.points, 0);
  body.append(h('div', { class: 'card' },
    h('div', { class: 'eyebrow' }, 'Your points count for'),
    h('h3', { style: 'font-size:22px;margin:6px 0' }, mine.map(id => cityById(id).name).join(' and ') || 'your cities'),
    h('div', { class: 'row', style: 'gap:24px;margin-top:6px' },
      h('div', {}, h('div', { class: 'big-num' }, String(todayPts)), h('div', { class: 'note' }, 'today')),
      h('div', {}, h('div', { class: 'big-num' }, String(weekPts)), h('div', { class: 'note' }, 'this week')))));
  for (const id of mine) {
    const info = cityInfo[id];
    const prog = buildoffProgress(id);
    body.append(h('div', { class: 'card' },
      h('div', { class: 'eyebrow' }, `This week in ${cityById(id).name}`),
      h('h3', { style: 'font-size:20px;margin:6px 0' }, `Build the ${bo.name}`),
      h('div', { class: 'bar', style: 'height:12px' }, h('i', { style: `width:${Math.round(prog * 100)}%` })),
      h('div', { class: 'note', style: 'margin-top:8px' }, info ? `${Math.round(prog * 100)}% built by ${info.players} player${info.players === 1 ? '' : 's'}` : `You've built ${Math.round(prog * 100)}% of your share. Every postcard adds to it.`)));
  }
  if (rankings && rankings.cities.length) {
    body.append(h('div', { class: 'card' }, h('div', { class: 'eyebrow', style: 'margin-bottom:6px' }, `Today's ranking · average per player`),
      ...rankings.cities.slice(0, 15).map((c, i) => h('div', { class: `rank ${mine.includes(c.id) ? 'me' : ''}` },
        h('span', { class: 'pos' }, String(i + 1)), h('span', { class: 'name' }, cityById(c.id).name, h('small', {}, `${c.players} player${c.players === 1 ? '' : 's'}`)),
        h('span', { class: 'score' }, String(Math.round(c.avg)))))));
  } else {
    body.append(h('div', { class: 'card' }, h('div', { class: 'eyebrow' }, 'City rankings'),
      h('p', { class: 'note' }, api.online() ? 'No scores yet today. Play the postcard to put your city on the board.' : 'City boards switch on when the game server goes live. Until then, every point still grows your place.'),
      h('p', { class: 'note' }, 'Cities are ranked by average points per active player, so small cities can beat big ones.')));
  }
  return el;
}

// ---------------- my place ----------------
function showHomePop() {
  ui.querySelectorAll('.pop').forEach(p => p.remove());
  const L = levelFor(S.points);
  const pop = h('div', { class: 'pop' },
    h('div', { class: 'row' }, h('div', { style: 'flex:1' }, h('div', { class: 'eyebrow' }, `${S.nick || 'Your'}'s place`), h('h3', { style: 'font-size:22px' }, L.name)),
      h('button', { class: 'close', 'aria-label': 'Close', html: ICON.x, onclick: () => { pop.remove(); view && view.flyOut(); } })),
    h('div', { class: 'ladder' }, LEVELS.map((_, i) => h('i', { class: i <= L.index ? 'on' : '' }))),
    h('div', { class: 'ladder-l' }, h('span', {}, LEVELS[0].name), h('span', {}, LEVELS[LEVELS.length - 1].name)),
    h('p', { class: 'note' }, L.next ? `${L.next - S.points} more points to grow into a ${LEVELS[L.index + 1].name}.` : 'Your place is a landmark. Legend.'),
    h('div', { class: 'btns two' },
      h('button', { class: 'btn teal', onclick: inviteVisit }, h('span', { html: ICON.share }), 'Invite a visit'),
      h('button', { class: 'btn', onclick: () => setTab('postcard') }, 'Earn points')));
  ui.append(pop);
  if (view) view.flyToHome();
}
function inviteVisit() {
  if (!S.onboarded) return onboarding();
  const tok = btoa(JSON.stringify({ v: 1, n: S.nick, h: S.home, l: S.live, lv: levelFor(S.points).index })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  shareOrCopy(`Come see my place in ${cityById(S.live).name} on Placeverse!`, `${baseUrl()}#p=${tok}`).then(r => { if (r === 'copied') toast('Link copied'); });
}
function decodeVisit(tok) {
  try {
    const p = JSON.parse(atob(tok.replace(/-/g, '+').replace(/_/g, '/')));
    if (p.v !== 1 || !/^[A-Za-z]+ [A-Za-z]+ \d{1,3}$/.test(p.n)) return null;
    if (!CITIES.find(c => c.id === p.l)) return null;
    return { nick: p.n, home: CITIES.find(c => c.id === p.h) ? p.h : p.l, live: p.l, level: Math.max(0, Math.min(LEVELS.length - 1, p.lv | 0)) };
  } catch { return null; }
}
function renderVisit() {
  ui.innerHTML = '';
  ui.append(h('div', { class: 'homecta' }, h('div', { class: 'daily' },
    h('div', {}, h('b', {}, `${visiting.nick}'s place`), h('span', {}, `${LEVELS[visiting.level].name} in ${cityById(visiting.live).name}${visiting.home !== visiting.live ? `, from ${cityById(visiting.home).name}` : ''}`)),
    h('button', { class: 'go', onclick: () => { visiting = null; refreshMap(); S.onboarded ? render() : onboarding(); } }, S.onboarded ? 'My place' : 'Build mine'))));
  if (view) view.flyToHome();
}

// ---------------- settings ----------------
function settings() {
  sfx.tap();
  const body = h('div');
  const el = sheet({ title: 'Settings', onClose: () => render() }, body);
  const tg = h('button', { class: `toggle ${S.sound ? 'on' : ''}`, 'aria-label': 'Sound', onclick: () => { S.sound = !S.sound; setSound(S.sound); save(S); tg.classList.toggle('on', S.sound); } });
  body.append(
    h('div', { class: 'card row' }, h('b', {}, 'Sound'), tg),
    h('div', { class: 'card' }, h('div', { class: 'eyebrow' }, 'You'), h('p', {}, `${S.nick} · from ${S.home ? cityById(S.home).name : '?'} · lives in ${S.live ? cityById(S.live).name : '?'}`),
      h('div', { class: 'btns two' }, h('button', { class: 'btn ghost', onclick: () => { S.nick = randomNick(); save(S); toast(`You're now ${S.nick}`); refreshMap(); settings(); } }, 'New name'),
        h('button', { class: 'btn ghost', onclick: () => onboarding(() => { tab = 'home'; render(); }) }, 'Change cities'))),
    h('div', { class: 'card' }, h('div', { class: 'eyebrow' }, 'Privacy'),
      h('p', { class: 'note' }, 'No account, no location, no ads, no tracking. Your progress stays on this phone. When city boards are live, only your game name, your two cities and your scores are sent.'),
      h('a', { href: 'privacy.html', target: '_blank', rel: 'noopener' }, 'Privacy policy')),
    h('div', { class: 'card' }, h('button', { class: 'btn ghost', onclick: () => { if (confirmClear()) { localStorage.clear(); location.reload(); } } }, 'Delete my progress')),
    h('p', { class: 'note', style: 'text-align:center' }, `Placeverse 0.1 · 3D ${view ? 'on' : 'off' + (threeError ? ' (' + threeError.slice(0, 120) + ')' : '')}`),
    h('p', { class: 'note', style: 'text-align:center' }, 'three.js (MIT) · Inter and Bricolage Grotesque fonts (OFL)'));
  ui.innerHTML = ''; ui.append(hud(), el);
}
let clearArmed = 0;
function confirmClear() { // two taps instead of a browser dialog
  if (Date.now() - clearArmed < 4000) return true;
  clearArmed = Date.now(); toast('Tap again to delete everything on this phone'); return false;
}

// ---------------- start ----------------
loadCities();
boot();
// A new challenge or visit link opened while the game is already open in this tab.
window.addEventListener('hashchange', () => { if (/#(c|p)=/.test(location.hash)) location.reload(); });
window.__pv = { S, setTab, render }; // for tests
