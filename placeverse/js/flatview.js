// A flat, top-down town for phones without 3D. Same methods as TownView, drawn on a 2D canvas.
import { GRID, TYPES, bounds } from './town.js';

export const EMOJI = {
  road: '', tree: '🌳', house: '🏠', shop: '🏪', fountain: '⛲', cafe: '☕', park: '🌷',
  flats: '🏢', market: '🛒', school: '🏫', tower: '🏙️', stadium: '🏟️', landmark: '🗼', home: '🏡',
};
const FILL = {
  road: '#7a8290', tree: '#8fd17e', house: '#ffe1c2', shop: '#ffd0c4', fountain: '#c6ecff', cafe: '#ffe9b0', park: '#9fe08f',
  flats: '#e3ecfa', market: '#ffe0a8', school: '#ffd9d9', tower: '#d8e6f4', stadium: '#d4f3d0', landmark: '#ffe9a8', home: '#ffd25a',
};

export class FlatView {
  constructor(canvas) {
    this.canvas = canvas; this.g = canvas.getContext('2d'); this.onTap = null; this.ghostState = null; this.pops = new Map();
    canvas.addEventListener('pointerup', e => this._tap(e.clientX, e.clientY));
    window.addEventListener('resize', () => this.draw());
  }
  show(city, town) { this.city = city; this.town = town; this.draw(); }
  refresh(town) { this.town = town; this.draw(); }
  setGhost(type, x, z, ok) { this.ghostState = type ? { type, x, z, ok } : null; this.draw(); }
  pop(i) { this.pops.set(i, performance.now()); const step = () => { this.draw(); if ([...this.pops.values()].some(t => performance.now() - t < 500)) requestAnimationFrame(step); }; step(); }
  burst() {}
  zoom() {} turn() {}
  layout() {
    const r = this.canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = r.width || window.innerWidth, H = r.height || window.innerHeight;
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) { this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr); }
    // Zoom to your land plus one row of wild land around it, so tiles stay big and easy to tap.
    const b = bounds(this.town ? this.town.ring : 0), r0 = Math.max(0, b.lo - 1), r1 = Math.min(GRID - 1, b.hi + 1), n = r1 - r0 + 1;
    const top = 160, bottom = 190;
    const cell = Math.floor(Math.min((W - 24) / n, (H - top - bottom) / n));
    return { dpr, W, H, cell, ox: (W - cell * n) / 2 - r0 * cell, oy: top + Math.max(0, (H - top - bottom - cell * n) / 2) - r0 * cell };
  }
  screenOf(x, z) { const L = this.layout(), r = this.canvas.getBoundingClientRect(); return { x: r.left + L.ox + (x + 0.5) * L.cell, y: r.top + L.oy + (z + 0.2) * L.cell }; }
  draw() {
    if (!this.town) return;
    const L = this.layout(), g = this.g, { cell, ox, oy } = L;
    g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, L.H); sky.addColorStop(0, this.city.sky[1]); sky.addColorStop(1, this.city.sky[0]);
    g.fillStyle = sky; g.fillRect(0, 0, L.W, L.H);
    g.fillStyle = '#e6cf9a'; rr(g, ox - 10, oy - 10, cell * GRID + 20, cell * GRID + 20, 22); g.fill();
    g.fillStyle = '#6fae5f'; rr(g, ox - 4, oy - 4, cell * GRID + 8, cell * GRID + 8, 16); g.fill();
    const b = bounds(this.town.ring);
    g.font = `${Math.round(cell * 0.6)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let x = 0; x < GRID; x++) for (let z = 0; z < GRID; z++) if ((x < b.lo || x > b.hi || z < b.lo || z > b.hi) && ((x * 7 + z * 13) % 5 === 0)) g.fillText('🌲', ox + (x + 0.5) * cell, oy + (z + 0.5) * cell);
    g.fillStyle = '#93d36c'; rr(g, ox + b.lo * cell, oy + b.lo * cell, (b.hi - b.lo + 1) * cell, (b.hi - b.lo + 1) * cell, 10); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
    for (let i = b.lo; i <= b.hi + 1; i++) {
      g.beginPath(); g.moveTo(ox + i * cell, oy + b.lo * cell); g.lineTo(ox + i * cell, oy + (b.hi + 1) * cell); g.stroke();
      g.beginPath(); g.moveTo(ox + b.lo * cell, oy + i * cell); g.lineTo(ox + (b.hi + 1) * cell, oy + i * cell); g.stroke();
    }
    const tile = (t, x, z, alpha = 1, i = -1) => {
      const T = TYPES[t];
      const started = this.pops.get(i), k = started ? Math.min(1, (performance.now() - started) / 500) : 1;
      const s = 0.5 + 0.5 * k;
      const w = T.w * cell, d = T.d * cell, cx = ox + x * cell + w / 2, cz = oy + z * cell + d / 2;
      g.globalAlpha = alpha;
      g.fillStyle = FILL[t]; rr(g, cx - w * s / 2 + 2, cz - d * s / 2 + 2, w * s - 4, d * s - 4, t === 'road' ? 2 : 8); g.fill();
      if (EMOJI[t]) { g.font = `${Math.round(Math.min(w, d) * 0.62 * s)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(EMOJI[t], cx, cz + 1); }
      g.globalAlpha = 1;
    };
    this.town.items.forEach((it, i) => tile(it.t, it.x, it.z, 1, i));
    if (this.ghostState) {
      const { type, x, z, ok } = this.ghostState, T = TYPES[type];
      g.fillStyle = ok ? 'rgba(63,185,107,.6)' : 'rgba(255,90,74,.6)'; rr(g, ox + x * cell, oy + z * cell, T.w * cell, T.d * cell, 8); g.fill();
      tile(type, x, z, 0.9);
      g.strokeStyle = ok ? '#1f8443' : '#c23a22'; g.lineWidth = 4; g.setLineDash([8, 6]); rr(g, ox + x * cell + 2, oy + z * cell + 2, T.w * cell - 4, T.d * cell - 4, 8); g.stroke(); g.setLineDash([]);
    }
  }
  _tap(px, py) {
    if (!this.onTap || !this.town) return;
    const L = this.layout(), r = this.canvas.getBoundingClientRect();
    const x = Math.floor((px - r.left - L.ox) / L.cell), z = Math.floor((py - r.top - L.oy) / L.cell);
    if (x < 0 || z < 0 || x >= GRID || z >= GRID) return;
    const i = this.town.items.findIndex(it => x >= it.x && x < it.x + TYPES[it.t].w && z >= it.z && z < it.z + TYPES[it.t].d);
    this.onTap(x, z, i < 0 ? null : i);
  }
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
