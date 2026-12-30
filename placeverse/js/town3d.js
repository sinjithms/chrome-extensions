// 3D models for the town builder. Runs in the browser and in Node (store renders).
import * as THREE from 'three';
import { mat, mesh, put, box, cyl, cone, sphere, dome, gable, slab, tree, buildHome, signature } from './city3d.js';
import { GRID, TYPES, bounds, occupancy } from './town.js';

export const TILE = 1.5;
export const tileToWorld = (x, z, w = 1, d = 1) => new THREE.Vector3((x - GRID / 2 + w / 2) * TILE, 0, (z - GRID / 2 + d / 2) * TILE);
export const worldToTile = (px, pz) => ({ x: Math.floor(px / TILE + GRID / 2), z: Math.floor(pz / TILE + GRID / 2) });

const ROOFS = ['#e0714f', '#3f9c9a', '#e2a63b', '#8a6fd1', '#d9534f', '#4f8fd9'];
const WALLS = ['#fff3df', '#ffe1d2', '#e8f4ff', '#e6f7ea', '#fff7c9', '#f8e6ff'];
const pick = (arr, x, z) => arr[Math.abs(x * 7 + z * 13) % arr.length];
const S = TILE; // shorthand

export function model(t, it = { x: 0, z: 0 }, ctx = {}) {
  const g = new THREE.Group();
  const T = TYPES[t];
  const W = T.w * S, D = T.d * S;
  const roof = pick(ROOFS, it.x, it.z), wall = pick(WALLS, it.x + 3, it.z);
  const lit = { emissive: '#ffcf66', emissiveIntensity: 0.55 };
  switch (t) {
    case 'road': {
      g.add(box(S, 0.06, S, '#6f7782', 0, 0, 0));
      const n = ctx.roadN || {};
      const dash = (x, z, rx) => { const m = box(0.28, 0.07, 0.07, '#f4f1e6', x, 0, z); if (rx) m.rotation.y = Math.PI / 2; g.add(m); };
      if (n.e || n.w || (!n.n && !n.s)) { dash(-0.4, 0); dash(0.4, 0); }
      if (n.n || n.s) { dash(0, -0.4, true); dash(0, 0.4, true); }
      break;
    }
    case 'tree':
      g.add(tree(-0.35, -0.25, 0.75, 0)); g.add(tree(0.3, 0.2, 0.9, 1)); g.add(tree(-0.2, 0.42, 0.6, 0));
      break;
    case 'house':
      g.add(box(1.0, 0.8, 0.9, wall, 0, 0, 0));
      g.add(gable(1.15, 0.55, 1.05, roof, 0, 0.8, 0));
      g.add(box(0.26, 0.42, 0.04, '#7a5233', 0, 0, 0.46));
      g.add(box(0.22, 0.2, 0.04, '#ffd77a', -0.3, 0.4, 0.46, lit)); g.add(box(0.22, 0.2, 0.04, '#ffd77a', 0.3, 0.4, 0.46, lit));
      g.add(tree(0.55, -0.5, 0.45, 0));
      break;
    case 'shop':
      g.add(box(1.1, 0.9, 1.0, wall, 0, 0, -0.05));
      for (let i = 0; i < 5; i++) { const a = box(0.22, 0.06, 0.38, i % 2 ? '#ffffff' : roof, -0.44 + i * 0.22, 0.75, 0.6); a.rotation.x = 0.35; g.add(a); }
      g.add(box(0.8, 0.4, 0.04, '#bfe6f5', 0, 0.15, 0.46, { roughness: 0.2 }));
      g.add(box(0.7, 0.18, 0.05, '#1d2340', 0, 0.98, 0.46));
      break;
    case 'cafe':
      g.add(box(0.9, 0.8, 0.7, wall, 0, 0, -0.3));
      g.add(box(1.0, 0.08, 0.8, roof, 0, 0.8, -0.3));
      for (const x of [-0.35, 0.35]) {
        g.add(cyl(0.18, 0.18, 0.05, '#ffffff', x, 0.32, 0.45, 10)); g.add(cyl(0.02, 0.02, 0.32, '#888', x, 0, 0.45, 5));
        g.add(cone(0.36, 0.22, x < 0 ? roof : '#ffffff', x, 0.75, 0.45, 10)); g.add(cyl(0.015, 0.015, 0.75, '#888', x, 0, 0.45, 4));
      }
      break;
    case 'fountain':
      g.add(cyl(0.6, 0.65, 0.22, '#e9e1d2', 0, 0, 0, 16));
      g.add(cyl(0.5, 0.5, 0.05, '#5bb8e6', 0, 0.2, 0, 16, { roughness: 0.15, emissive: '#2a7fb0', emissiveIntensity: 0.2 }));
      g.add(cyl(0.08, 0.1, 0.5, '#e9e1d2', 0, 0.2, 0, 8));
      { const jet = sphere(0.16, '#bfe9ff', 0, 0.8, 0, { transparent: true, opacity: 0.8 }); jet.name = 'jet'; g.add(jet); }
      break;
    case 'park':
      g.add(box(W - 0.1, 0.05, D - 0.1, '#7cc96b', 0, 0, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 20), mat('#5bb8e6', { roughness: 0.2 }), 0.35, 0.07, 0.3, false));
      g.add(box(0.15, 0.06, D - 0.3, '#e9dcc2', -0.6, 0.01, 0));
      g.add(tree(-1.0, -1.0, 0.8, 0)); g.add(tree(1.0, -1.0, 0.9, 1)); g.add(tree(-1.0, 0.9, 0.7, 1)); g.add(tree(1.05, 1.0, 0.75, 0));
      g.add(box(0.5, 0.12, 0.16, '#a0714a', 0.3, 0.12, -0.6));
      break;
    case 'flats': {
      for (let i = 0; i < 3; i++) {
        g.add(box(2.4, 0.62, 2.2, i % 2 ? wall : '#ffffff', 0, i * 0.7, 0));
        g.add(box(2.46, 0.08, 2.26, roof, 0, i * 0.7 + 0.62, 0));
        for (const x of [-0.75, 0, 0.75]) g.add(box(0.36, 0.3, 0.04, '#ffd77a', x, i * 0.7 + 0.16, 1.11, lit));
      }
      g.add(box(0.5, 0.35, 0.5, roof, 0.6, 2.1, -0.4));
      break;
    }
    case 'market': {
      const cols = ['#e8704a', '#f2c14e', '#19b3a6', '#7b5cd6'];
      g.add(box(W - 0.2, 0.05, D - 0.2, '#efe4cf', 0, 0, 0));
      [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(([x, z], i) => {
        g.add(box(0.9, 0.35, 0.6, '#c9a77f', x, 0.05, z));
        g.add(gable(1.0, 0.35, 0.75, cols[i], x, 0.75, z));
        for (const px of [-0.42, 0.42]) g.add(box(0.05, 0.4, 0.05, '#8a6542', x + px, 0.38, z + 0.32));
        for (let k = 0; k < 3; k++) g.add(sphere(0.08, ['#ffb347', '#ff6f61', '#9bd16b'][k], x - 0.2 + k * 0.2, 0.47, z + 0.15));
      });
      break;
    }
    case 'school':
      g.add(box(2.6, 1.0, 1.0, '#fff0d6', 0, 0, -0.8));
      g.add(box(1.0, 1.0, 1.6, '#fff0d6', -0.8, 0, 0.3));
      g.add(gable(2.8, 0.5, 1.2, '#d9534f', 0, 1.0, -0.8));
      g.add(box(1.2, 0.05, 1.2, '#7cc96b', 0.6, 0, 0.6));
      g.add(cyl(0.03, 0.03, 1.5, '#ddd', 1.2, 0, 1.2, 5)); g.add(box(0.4, 0.25, 0.02, '#4f8fd9', 1.42, 1.2, 1.2));
      for (const x of [-0.6, 0, 0.6]) g.add(box(0.3, 0.3, 0.04, '#bfe6f5', x, 0.45, -0.29));
      break;
    case 'tower': {
      for (let i = 0; i < 8; i++) { g.add(box(1.9, 0.48, 1.9, i % 2 ? '#e8f0f8' : '#d4e2ef', 0, i * 0.55, 0, { roughness: 0.4 })); g.add(box(1.96, 0.07, 1.96, '#9fd6ef', 0, i * 0.55 + 0.48, 0, { roughness: 0.2 })); }
      g.add(box(1.0, 0.4, 1.0, roof, 0, 4.4, 0));
      g.add(cyl(0.02, 0.04, 1.0, '#ccc', 0.4, 4.8, 0.4, 5));
      break;
    }
    case 'stadium': {
      const ring = mesh(new THREE.CylinderGeometry(2.0, 1.75, 0.9, 28, 1, true), mat('#f4f4f4', { side: THREE.DoubleSide }), 0, 0.45, 0);
      g.add(ring);
      const top = mesh(new THREE.TorusGeometry(2.0, 0.08, 6, 28), mat(roof), 0, 0.92, 0); top.rotation.x = Math.PI / 2; g.add(top);
      g.add(cyl(1.7, 1.7, 0.05, '#5cb85c', 0, 0.02, 0, 28));
      g.add(box(1.6, 0.06, 0.04, '#ffffff', 0, 0.04, 0));
      for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { g.add(cyl(0.05, 0.05, 1.8, '#bbb', x, 0, z, 5)); g.add(box(0.3, 0.12, 0.3, '#fff6c8', x, 1.8, z, lit)); }
      break;
    }
    case 'landmark': {
      g.add(box(W - 0.2, 0.08, D - 0.2, '#efe4cf', 0, 0, 0));
      const sig = signature(ctx.city ? ctx.city.sig : 'clock', ctx.city ? ctx.city.accent : roof);
      sig.scale.setScalar(0.62); g.add(sig);
      break;
    }
    case 'home': {
      const h = buildHome(ctx.homeLevel || 0, ctx.city ? ctx.city.accent : '#e8704a');
      h.scale.setScalar(0.95); g.add(h);
      const ring = mesh(new THREE.RingGeometry(1.45, 1.6, 40), mat('#fff6c8', { emissive: '#ffd25a', emissiveIntensity: 0.8, transparent: true, opacity: 0.9, flatShading: false }), 0, 0.13, 0, false);
      ring.rotation.x = -Math.PI / 2; ring.name = 'homeRing'; g.add(ring);
      break;
    }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.castShadow !== false; o.receiveShadow = true; } });
  return g;
}

// The whole town scene: island, land, buildings.
export function buildTown({ town, city, rng }) {
  const root = new THREE.Group();
  const parts = { root, items: [], land: null, clouds: [], sparkles: [], coins: [], jets: [] };
  root.add(slab(GRID * S + 1.4, GRID * S + 1.4, 2.4, 0.9, '#e6cf9a', -1.16));
  root.add(slab(GRID * S + 0.4, GRID * S + 0.4, 2.0, 0.12, '#5e9e4f', -0.24)); // wild land
  const b = bounds(town.ring), size = (b.hi - b.lo + 1) * S;
  const land = slab(size, size, 0.6, 0.06, '#93d36c', -0.1); // land you own
  parts.land = land; root.add(land);
  // fence posts around your land
  const half = size / 2;
  for (let k = -half; k <= half + 0.01; k += S / 2) {
    for (const [x, z] of [[k, -half], [k, half], [-half, k], [half, k]]) root.add(box(0.07, 0.32, 0.07, '#fff6e6', x, 0.05, z));
  }
  // wild trees outside your land
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(rng() * GRID), z = Math.floor(rng() * GRID);
    if (x >= b.lo && x <= b.hi && z >= b.lo && z <= b.hi) continue;
    const p = tileToWorld(x, z); root.add(tree(p.x + (rng() - 0.5) * 0.6, p.z + (rng() - 0.5) * 0.6, 0.6 + rng() * 0.4, Math.floor(rng() * 2)));
  }
  const water = mesh(new THREE.CircleGeometry(70, 48), mat('#5fb3d8', { roughness: 0.25, flatShading: false }), 0, -0.55, 0, false);
  water.rotation.x = -Math.PI / 2; root.add(water);
  for (let i = 0; i < 3; i++) {
    const ring = mesh(new THREE.RingGeometry(11.6 + i * 1.3, 11.8 + i * 1.3, 48), mat('#bfe6f5', { transparent: true, opacity: 0.45 - i * 0.12, flatShading: false }), 0, -0.53, 0, false);
    ring.rotation.x = -Math.PI / 2; ring.userData.phase = i; parts.sparkles.push(ring); root.add(ring);
  }
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 3; k++) c.add(sphere(0.4 + rng() * 0.3, '#ffffff', k * 0.6, rng() * 0.2, (rng() - 0.5) * 0.4, { roughness: 1 }, 7, 5));
    c.position.set(-14 + rng() * 28, 10 + rng() * 2, -16 + rng() * 14); c.userData.speed = 0.2 + rng() * 0.2;
    c.traverse(o => { o.castShadow = false; }); parts.clouds.push(c); root.add(c);
  }
  const itemsGroup = new THREE.Group(); itemsGroup.name = 'items'; root.add(itemsGroup); parts.itemsGroup = itemsGroup;
  refreshItems(parts, town, city);
  return parts;
}

export function refreshItems(parts, town, city) {
  const grp = parts.itemsGroup;
  while (grp.children.length) grp.remove(grp.children[0]);
  parts.items = []; parts.jets = [];
  const occ = occupancy(town);
  const isRoad = (x, z) => { const o = occ.get(`${x},${z}`); return o != null && town.items[o].t === 'road'; };
  town.items.forEach((it, i) => {
    const T = TYPES[it.t];
    const ctx = { city, homeLevel: town.homeLevel, roadN: it.t === 'road' ? { n: isRoad(it.x, it.z - 1), s: isRoad(it.x, it.z + 1), e: isRoad(it.x + 1, it.z), w: isRoad(it.x - 1, it.z) } : null };
    const m = model(it.t, it, ctx);
    m.position.copy(tileToWorld(it.x, it.z, T.w, T.d)); m.position.y = 0.06;
    m.userData.index = i; grp.add(m); parts.items[i] = m;
    const jet = m.getObjectByName('jet'); if (jet) parts.jets.push(jet);
  });
}

// A see-through preview of what you're placing, on a coloured base.
export function ghost(t, ctx) {
  const T = TYPES[t];
  const g = new THREE.Group();
  const m = model(t, { x: 0, z: 0 }, ctx);
  m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.7; o.castShadow = false; } });
  g.add(m);
  const base = mesh(new THREE.BoxGeometry(T.w * S - 0.06, 0.04, T.d * S - 0.06), new THREE.MeshBasicMaterial({ color: '#3fb96b', transparent: true, opacity: 0.55 }), 0, 0.03, 0, false);
  base.name = 'base'; g.add(base);
  return g;
}
export function setGhostOk(g, ok) { const b = g.getObjectByName('base'); if (b) b.material.color.set(ok ? '#3fb96b' : '#ff5a4a'); }

export function animateTown(parts, t, dt) {
  for (const c of parts.clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 16) c.position.x = -16; }
  for (const r of parts.sparkles) { const k = 1 + 0.03 * Math.sin(t * 0.9 + r.userData.phase); r.scale.set(k, k, k); }
  for (const j of parts.jets) { const k = 1 + 0.25 * Math.sin(t * 6); j.scale.set(1, k, 1); }
  for (const m of parts.items) {
    if (!m) continue;
    const ring = m.getObjectByName('homeRing'); if (ring) ring.material.opacity = 0.55 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.4));
    if (m.userData.pop != null) {
      m.userData.pop += dt; const p = m.userData.pop;
      const s = p < 0.5 ? 0.3 + 0.7 * (1 + 2.70158 * Math.pow(p / 0.5 - 1, 3) + 1.70158 * Math.pow(p / 0.5 - 1, 2)) : 1;
      m.scale.setScalar(s); if (p > 0.5) { m.userData.pop = null; m.scale.setScalar(1); }
    }
  }
}
