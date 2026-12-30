// The 3D city: a low-poly island for one city, with the player's home plot,
// the city's signature landmark and the weekly build-off in the middle.
// buildCity() uses only three.js, so it also runs in Node for store renders.
import * as THREE from 'three';
import { levelFor } from './data.js';

const mats = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) {
    mats.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0, flatShading: true }, opts)));
  }
  return mats.get(key);
}
export function mesh(geo, material, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  return m;
}
export const put = (g, m) => { g.add(m); return m; };
export const box = (w, h, d, c, x, y, z, o) => mesh(new THREE.BoxGeometry(w, h, d), mat(c, o), x, y + h / 2, z);
export const cyl = (rt, rb, h, c, x, y, z, seg = 8, o) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(c, o), x, y + h / 2, z);
export const cone = (r, h, c, x, y, z, seg = 8, o) => mesh(new THREE.ConeGeometry(r, h, seg), mat(c, o), x, y + h / 2, z);
export const sphere = (r, c, x, y, z, o, w = 8, h = 6) => mesh(new THREE.SphereGeometry(r, w, h), mat(c, o), x, y, z);
export function dome(r, c, x, y, z, o) {
  const m = mesh(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(c, o), x, y, z);
  return m;
}
export function gable(w, h, d, c, x, y, z) { // triangular roof along x
  const s = new THREE.Shape();
  s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
  return mesh(g, mat(c), x, y, z);
}
function roundedRect(w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
export function slab(w, d, r, h, c, y, o) {
  const g = new THREE.ExtrudeGeometry(roundedRect(w, d, r), { depth: h, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  return mesh(g, mat(c, o), 0, y, 0, false);
}
function archShape(w, h, ow, oh) { // block with an arched opening
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-ow / 2, 0.001); hole.lineTo(ow / 2, 0.001); hole.lineTo(ow / 2, oh - ow / 2);
  hole.absarc(0, oh - ow / 2, ow / 2, 0, Math.PI, false); hole.lineTo(-ow / 2, 0.001);
  s.holes.push(hole);
  return s;
}
export function archBlock(w, h, d, ow, oh, c, x, y, z) {
  const g = new THREE.ExtrudeGeometry(archShape(w, h, ow, oh), { depth: d, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -d / 2);
  return mesh(g, mat(c), x, y, z);
}
export function tree(x, z, s = 1, kind = 0, y = 0) {
  const g = new THREE.Group();
  if (kind === 2) { // palm
    g.add(cyl(0.07 * s, 0.1 * s, 1.5 * s, '#9b7653', 0, 0, 0, 5));
    for (let i = 0; i < 5; i++) {
      const leaf = box(0.9 * s, 0.05, 0.25 * s, '#3f9b4f', 0, 0, 0);
      leaf.position.set(Math.cos(i * 1.26) * 0.38 * s, 1.5 * s, Math.sin(i * 1.26) * 0.38 * s);
      leaf.rotation.y = -i * 1.26; leaf.rotation.z = -0.35;
      g.add(leaf);
    }
  } else {
    g.add(cyl(0.08 * s, 0.11 * s, 0.5 * s, '#8a6542', 0, 0, 0, 5));
    if (kind === 1) g.add(cone(0.45 * s, 1.3 * s, '#3e8f52', 0, 0.4 * s, 0, 7));
    else g.add(sphere(0.5 * s, '#57a85a', 0, 0.85 * s, 0, {}, 7, 5));
  }
  g.position.set(x, y, z);
  return g;
}

// ---------------- the player's home, by level ----------------
export function buildHome(level, accent = '#e8704a') {
  const g = new THREE.Group();
  const wall = '#fbf1e1', wall2 = '#f3e3cb', glass = '#9fd6ef', win = '#ffd77a';
  const lit = { emissive: '#ffcf66', emissiveIntensity: 0.6 };
  g.add(slab(3.1, 3.1, 0.35, 0.08, '#cfe8a8', 0));
  if (level === 0) {
    g.add(cyl(0.75, 0.8, 0.8, '#d9b98a', 0, 0.1, 0, 10));
    g.add(cone(1.05, 0.9, '#b98a4e', 0, 0.9, 0, 10));
    g.add(box(0.35, 0.5, 0.05, '#6e4a2e', 0, 0.1, 0.79));
    g.add(cyl(0.05, 0.05, 0.7, '#6e4a2e', 1.05, 0.1, 0.8, 5));
    g.add(sphere(0.1, win, 1.05, 0.88, 0.8, lit));
    g.add(tree(-1.0, -0.9, 0.8));
  } else if (level === 1) {
    g.add(box(1.6, 1.0, 1.3, wall, 0, 0.1, 0));
    g.add(gable(1.8, 0.75, 1.5, accent, 0, 1.1, 0));
    g.add(box(0.2, 0.5, 0.2, '#b5654a', 0.5, 1.3, -0.25));
    g.add(box(0.32, 0.55, 0.05, '#7a5233', 0, 0.1, 0.66));
    g.add(box(0.3, 0.25, 0.05, win, -0.5, 0.5, 0.66, lit));
    g.add(box(0.3, 0.25, 0.05, win, 0.5, 0.5, 0.66, lit));
    for (let i = -3; i <= 3; i++) g.add(box(0.08, 0.3, 0.08, '#fff', i * 0.45, 0.1, 1.35));
    g.add(box(2.8, 0.05, 0.05, '#fff', 0, 0.32, 1.35));
    g.add(tree(-1.1, -0.9, 0.9)); g.add(tree(1.15, -0.95, 0.7, 1));
  } else if (level === 2) {
    g.add(box(1.9, 1.7, 1.6, wall, -0.2, 0.1, -0.1));
    g.add(gable(2.1, 0.9, 1.8, accent, -0.2, 1.8, -0.1));
    g.add(box(0.9, 0.9, 1.0, wall2, 1.1, 0.1, 0.1));
    g.add(box(1.0, 0.1, 1.1, accent, 1.1, 1.0, 0.1));
    for (const [x, y] of [[-0.7, 0.55], [0.3, 0.55], [-0.7, 1.25], [0.3, 1.25]]) g.add(box(0.34, 0.32, 0.05, win, x, y, 0.71, lit));
    g.add(box(0.36, 0.6, 0.05, '#7a5233', -0.2, 0.1, 0.71));
    g.add(box(0.5, 0.02, 1.0, '#e9dcc2', -0.2, 0.1, 1.15));
    g.add(tree(-1.2, 1.1, 0.75)); g.add(tree(1.2, -1.1, 0.9, 1));
  } else if (level === 3) {
    g.add(box(2.2, 1.3, 1.3, wall, -0.3, 0.1, -0.6));
    g.add(box(1.0, 1.0, 1.4, wall2, 0.9, 0.1, 0.2));
    g.add(box(2.4, 0.08, 1.5, accent, -0.3, 1.4, -0.6));
    g.add(box(1.2, 0.08, 1.6, accent, 0.9, 1.1, 0.2));
    g.add(box(1.4, 0.6, 0.05, glass, -0.4, 0.35, 0.06, { roughness: 0.2, metalness: 0.1 }));
    g.add(box(1.1, 0.06, 0.8, '#4fb3e0', -0.6, 0.1, 0.85, { roughness: 0.15 }));
    g.add(box(1.25, 0.04, 0.95, '#f4f0e6', -0.6, 0.1, 0.85));
    g.add(tree(-1.3, 1.2, 0.8, 2)); g.add(tree(1.3, 1.25, 0.7, 2)); g.add(tree(1.3, -1.2, 0.8));
  } else if (level === 4) {
    const floors = 6;
    for (let i = 0; i < floors; i++) {
      g.add(box(1.7, 0.42, 1.7, i % 2 ? wall : wall2, 0, 0.1 + i * 0.5, 0));
      g.add(box(1.76, 0.08, 1.76, glass, 0, 0.1 + i * 0.5 + 0.42, 0, { roughness: 0.2 }));
    }
    g.add(box(1.0, 0.4, 1.0, accent, 0, 0.1 + floors * 0.5, 0));
    g.add(tree(0, -0.0, 0.45, 0, 0.1 + floors * 0.5 + 0.4));
    g.add(tree(-1.25, 1.2, 0.7)); g.add(tree(1.25, 1.2, 0.7, 1));
  } else {
    g.add(cyl(1.3, 1.4, 0.3, '#efe6d4', 0, 0.1, 0, 16));
    g.add(cyl(0.95, 1.05, 1.6, wall, 0, 0.4, 0, 12));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.add(box(0.12, 1.4, 0.12, '#fff', Math.cos(a) * 1.08, 0.45, Math.sin(a) * 1.08));
    }
    g.add(cyl(1.15, 1.15, 0.15, '#fff', 0, 2.0, 0, 16));
    g.add(dome(0.95, '#f2c14e', 0, 2.15, 0, { metalness: 0.12, roughness: 0.45, emissive: '#6b4a00', emissiveIntensity: 0.25 }));
    g.add(cyl(0.03, 0.06, 0.9, '#f2c14e', 0, 3.05, 0, 6, { metalness: 0.12, roughness: 0.45 }));
    g.add(sphere(0.12, '#ffe08a', 0, 4.0, 0, { emissive: '#ffcf55', emissiveIntensity: 0.9 }));
    for (const [x, z] of [[-1.3, 1.3], [1.3, 1.3]]) {
      g.add(cyl(0.03, 0.03, 1.2, '#ddd', x, 0.1, z, 5));
      const flag = box(0.45, 0.28, 0.02, accent, x + 0.24, 1.0, z); g.add(flag);
    }
  }
  g.userData.level = level;
  return g;
}

// ---------------- signature landmarks ----------------
export function signature(sig, accent) {
  const g = new THREE.Group();
  const sand = '#e8d3a8', white = '#f7f3ea', stone = '#d9c3a0';
  switch (sig) {
    case 'needle': {
      const tiers = [[1.6, 2.2], [1.25, 2.0], [0.95, 1.8], [0.7, 1.6], [0.45, 1.4], [0.25, 1.2]];
      let y = 0;
      for (const [w, h] of tiers) { g.add(box(w, h, w, '#cfd8e3', 0, y, 0, { metalness: 0.3, roughness: 0.35 })); y += h; }
      g.add(cyl(0.02, 0.1, 2.2, '#dfe6ee', 0, y, 0, 6, { metalness: 0.4, roughness: 0.3 }));
      break;
    }
    case 'cntower': {
      g.add(cyl(0.25, 0.55, 6, '#d8d2c8', 0, 0, 0, 3));
      put(g, mesh(new THREE.TorusGeometry(0.75, 0.32, 8, 16), mat('#cbc4b8'), 0, 6.3, 0)).rotation.x = Math.PI / 2;
      g.add(cyl(0.1, 0.2, 1.4, '#d8d2c8', 0, 6.4, 0, 6));
      g.add(cyl(0.02, 0.05, 2.2, '#e9e4dc', 0, 7.8, 0, 5));
      break;
    }
    case 'clock': {
      g.add(box(1.2, 4.2, 1.2, '#d8bf8c', 0, 0, 0));
      g.add(box(1.4, 1.2, 1.4, '#cfb37f', 0, 4.2, 0));
      for (const [x, z, ry] of [[0, 0.71, 0], [0.71, 0, Math.PI / 2], [0, -0.71, 0], [-0.71, 0, Math.PI / 2]]) {
        const f = mesh(new THREE.CircleGeometry(0.42, 18), mat('#fffaf0', { emissive: '#fff3c4', emissiveIntensity: 0.25 }), x, 4.8, z);
        f.rotation.y = ry + (z < 0 || x < 0 ? Math.PI : 0); g.add(f);
      }
      put(g, cone(0.95, 1.8, '#3f6f74', 0, 5.4, 0, 4)).rotation.y = Math.PI / 4;
      break;
    }
    case 'arch': {
      g.add(archBlock(3.0, 2.4, 1.2, 1.2, 1.9, '#e4c48e', 0, 0, 0));
      for (const x of [-1.25, 1.25]) { g.add(cyl(0.35, 0.35, 0.5, '#e4c48e', x, 2.4, 0, 8)); g.add(dome(0.35, '#e4c48e', x, 2.9, 0)); }
      g.add(dome(0.6, '#e4c48e', 0, 2.4, 0));
      break;
    }
    case 'gate': {
      g.add(archBlock(2.4, 3.6, 1.0, 1.1, 2.6, '#d7a86e', 0, 0, 0));
      g.add(box(2.7, 0.35, 1.2, '#c9965c', 0, 3.6, 0));
      g.add(dome(0.35, '#c9965c', 0, 3.95, 0));
      break;
    }
    case 'minarets': {
      g.add(archBlock(2.2, 2.0, 2.2, 0.9, 1.5, '#e8cfa0', 0, 0, 0));
      put(g, archBlock(2.2, 2.0, 2.2, 0.9, 1.5, '#e8cfa0', 0, 0, 0)).rotation.y = Math.PI / 2;
      for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
        g.add(cyl(0.2, 0.25, 3.6, '#e3c793', x, 0, z, 10));
        g.add(dome(0.24, '#e3c793', x, 3.6, z));
      }
      g.add(dome(0.6, '#e3c793', 0, 2.0, 0));
      break;
    }
    case 'domes': {
      g.add(box(3.2, 1.2, 2.2, white, 0, 0, 0));
      g.add(cyl(0.75, 0.75, 0.4, white, 0, 1.2, 0, 16));
      g.add(dome(0.8, white, 0, 1.6, 0));
      for (const x of [-1.1, 1.1]) g.add(dome(0.38, white, x, 1.2, 0));
      for (const [x, z] of [[-1.7, -1.2], [1.7, -1.2], [-1.7, 1.2], [1.7, 1.2]]) {
        g.add(cyl(0.12, 0.16, 3.4, white, x, 0, z, 10)); g.add(cone(0.16, 0.5, '#f2c14e', x, 3.4, z, 10));
      }
      break;
    }
    case 'bridge': {
      for (const x of [-1.8, 1.8]) {
        g.add(box(0.35, 3.4, 0.35, '#8b98a5', x, 0, -0.5)); g.add(box(0.35, 3.4, 0.35, '#8b98a5', x, 0, 0.5));
        g.add(box(0.4, 0.25, 1.4, '#8b98a5', x, 3.2, 0));
      }
      g.add(box(6.0, 0.2, 1.2, '#7c8894', 0, 0.9, 0));
      for (let i = -5; i <= 5; i++) {
        const b = box(0.08, 1.6, 0.08, '#9aa6b2', i * 0.32, 1.1, -0.55); b.rotation.z = (i % 2 ? 0.6 : -0.6); g.add(b);
        const b2 = b.clone(); b2.position.z = 0.55; g.add(b2);
      }
      break;
    }
    case 'torch': {
      g.add(box(1.6, 1.4, 1.6, '#cbbf9f', 0, 0, 0));
      g.add(box(1.1, 0.6, 1.1, '#c2b591', 0, 1.4, 0));
      g.add(cyl(0.35, 0.55, 2.2, '#6fb7a3', 0, 2.0, 0, 8));
      g.add(sphere(0.3, '#6fb7a3', 0, 4.45, 0));
      put(g, cyl(0.08, 0.1, 1.0, '#6fb7a3', 0.35, 4.0, 0, 6)).rotation.z = -0.2;
      g.add(sphere(0.2, '#ffcf55', 0.45, 5.15, 0, { emissive: '#ffb030', emissiveIntensity: 1.2 }));
      break;
    }
    case 'lighthouse': {
      for (let i = 0; i < 6; i++) g.add(cyl(0.62 - i * 0.06, 0.66 - i * 0.06, 0.7, i % 2 ? '#d9473f' : white, 0, i * 0.7, 0, 12));
      g.add(cyl(0.38, 0.38, 0.5, '#ffe9a8', 0, 4.2, 0, 10, { emissive: '#ffd25a', emissiveIntensity: 0.9 }));
      g.add(cone(0.5, 0.5, '#2d3a45', 0, 4.7, 0, 10));
      break;
    }
    case 'nets': {
      for (const x of [-1.4, 0.4, 2.0]) {
        const a = new THREE.Group();
        const p1 = cyl(0.05, 0.06, 3.4, '#6e4f31', 0, 0, 0, 5); p1.rotation.z = 0.55; p1.position.set(-0.9, 1.4, 0); a.add(p1);
        const p2 = p1.clone(); p2.rotation.z = -0.55; p2.position.x = 0.9; a.add(p2);
        const net = mesh(new THREE.PlaneGeometry(2.4, 1.2, 4, 2), mat('#e9e2cf', { transparent: true, opacity: 0.55, side: THREE.DoubleSide }), 0, 2.5, 0, false);
        net.rotation.x = -0.3; a.add(net);
        a.position.set(x, 0, 0); a.rotation.y = 0.2 * x; g.add(a);
      }
      break;
    }
    case 'glasshouse': {
      g.add(box(3.2, 1.3, 1.8, '#d7f0f6', 0, 0, 0, { transparent: true, opacity: 0.6, roughness: 0.1 }));
      const roof = mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.2, 14, 1, true, 0, Math.PI), mat('#cdeef6', { transparent: true, opacity: 0.6, roughness: 0.1, side: THREE.DoubleSide }), 0, 1.3, 0);
      roof.rotation.z = Math.PI / 2; roof.rotation.y = 0; g.add(roof);
      for (let i = -3; i <= 3; i++) g.add(box(0.05, 1.3, 1.82, '#ffffff', i * 0.5, 0, 0));
      g.add(tree(-1.0, 0, 0.6, 2)); g.add(tree(0.8, 0.2, 0.55, 2));
      break;
    }
    case 'palace': {
      const rows = [[3.4, 1], [2.9, 1], [2.3, 1], [1.7, 0.8], [1.1, 0.7]];
      let y = 0;
      for (const [w, h] of rows) {
        g.add(box(w, h, 0.9, '#e7928a', 0, y, 0));
        const n = Math.round(w / 0.42);
        for (let i = 0; i < n; i++) g.add(box(0.22, h * 0.45, 0.06, '#fbe3c8', -w / 2 + 0.25 + i * (w - 0.5) / Math.max(1, n - 1), y + h * 0.25, 0.47));
        y += h;
      }
      g.add(dome(0.3, '#e7928a', 0, y, 0));
      break;
    }
    case 'trio': {
      for (const x of [-1.2, 0, 1.2]) g.add(box(0.8, 4.6, 0.9, '#cfdbe6', x, 0, 0, { metalness: 0.3, roughness: 0.3 }));
      const deck = box(3.8, 0.25, 1.1, '#e6eef4', 0.3, 4.6, 0); g.add(deck);
      g.add(tree(-1.0, 0, 0.35, 0, 4.85)); g.add(tree(1.4, 0, 0.35, 0, 4.85));
      break;
    }
    case 'sails': {
      const shell = (s, x, z, ry) => {
        const m = mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI, 0, Math.PI / 2), mat(white, { side: THREE.DoubleSide }), x, 0.3, z);
        m.scale.set(0.7 * s, 1.9 * s, 1.1 * s); m.rotation.y = ry; m.rotation.x = -0.25; return m;
      };
      g.add(box(3.6, 0.3, 1.8, '#e0c9a0', 0, 0, 0));
      g.add(shell(1, -0.9, 0, 0.4)); g.add(shell(0.85, 0.1, 0.1, 0.4)); g.add(shell(0.7, 0.95, 0.15, 0.4)); g.add(shell(0.6, 1.6, 0.2, 0.4));
      break;
    }
    default: g.add(box(1.5, 3, 1.5, accent, 0, 0, 0));
  }
  return g;
}

// ---------------- build-off landmark in the plaza, by progress 0..1 ----------------
function buildoff(kind, progress, accent) {
  const g = new THREE.Group();
  const p = Math.max(0, Math.min(1, progress));
  g.add(slab(4.4, 4.4, 0.5, 0.06, '#efe4cf', 0));
  const done = p >= 1;
  if (kind === 'stadium') {
    const ring = mesh(new THREE.CylinderGeometry(1.9, 1.6, 0.4 + 0.9 * p, 20, 1, true), mat('#f2f2f2', { side: THREE.DoubleSide }), 0, 0.1 + (0.4 + 0.9 * p) / 2, 0);
    g.add(ring);
    g.add(cyl(1.5, 1.5, 0.05, '#5cb85c', 0, 0.1, 0, 20));
  } else if (kind === 'metro') {
    const n = Math.max(1, Math.round(16 * p));
    for (let i = 0; i < n; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.add(box(0.12, 0.9, 0.12, '#a4adb6', Math.cos(a) * 1.6, 0.1, Math.sin(a) * 1.6));
      const t = box(0.75, 0.1, 0.35, '#c4ccd4', Math.cos(a) * 1.6, 1.0, Math.sin(a) * 1.6); t.rotation.y = -a - Math.PI / 2; g.add(t);
    }
    if (done) { const tr = box(0.8, 0.3, 0.3, accent, 1.6, 1.1, 0); tr.name = 'train'; g.add(tr); }
  } else if (kind === 'park') {
    g.add(mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.05, 20), mat('#5bb8e6', { roughness: 0.2 }), 0, 0.12, 0, false));
    const n = Math.round(8 * p);
    for (let i = 0; i < n; i++) { const a = i * 0.785; g.add(tree(Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0.6, i % 3)); }
  } else { // festival
    g.add(box(2.2, 0.3 + 0.3 * p, 1.2, '#cfa57a', 0, 0.1, -0.6));
    const n = Math.round(6 * p);
    for (let i = 0; i < n; i++) {
      const a = -1 + i * 0.4;
      g.add(cyl(0.03, 0.03, 1.4, '#ddd', a * 1.8, 0.1, 1.4, 5));
      g.add(box(0.28, 0.2, 0.02, ['#e8704a', '#f2c14e', '#4fb3e0', '#7b5cd6'][i % 4], a * 1.8 + 0.15, 1.3, 1.4));
    }
    if (done) g.add(gable(2.4, 0.8, 1.4, accent, 0, 0.7, -0.6));
  }
  if (!done) { // scaffolding shows the city is still building
    for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) g.add(box(0.07, 1.6, 0.07, '#e8a33d', x, 0.1, z));
    g.add(box(3.5, 0.07, 0.07, '#e8a33d', 0, 1.6, -1.7)); g.add(box(3.5, 0.07, 0.07, '#e8a33d', 0, 1.6, 1.7));
    const crane = new THREE.Group();
    crane.add(box(0.15, 3.2, 0.15, '#f2b632', 0, 0, 0));
    crane.add(box(2.4, 0.12, 0.12, '#f2b632', 0.8, 3.2, 0));
    crane.add(box(0.02, 1.0, 0.02, '#555', 1.8, 2.2, 0));
    crane.position.set(-1.9, 0.1, 1.9); crane.name = 'crane'; g.add(crane);
  }
  return g;
}

// Scenery buildings that fill the city blocks (city texture, not players).
function scenery(r, palette, x, z, tall) {
  const g = new THREE.Group();
  const h = tall ? 1.2 + r() * 3.2 : 0.8 + r() * 1.4;
  const w = 0.9 + r() * 0.6, d = 0.9 + r() * 0.6;
  const c = palette[Math.floor(r() * palette.length)];
  g.add(box(w, h, d, c, 0, 0, 0));
  const rows = Math.max(1, Math.floor(h / 0.45));
  for (let i = 0; i < rows; i++) g.add(box(w * 0.8, 0.12, 0.02, '#a9d4ea', 0, 0.2 + i * 0.42, d / 2 + 0.01, { roughness: 0.3 }));
  const roofs = ['#e0714f', '#3f9c9a', '#e2a63b', '#8a6fd1', '#d9534f'];
  if (!tall && r() > 0.35) g.add(gable(w + 0.12, 0.5, d + 0.12, roofs[Math.floor(r() * roofs.length)], 0, h, 0));
  else { g.add(box(w + 0.06, 0.08, d + 0.06, '#ffffff', 0, h, 0)); if (tall) g.add(box(w * 0.4, 0.35, d * 0.4, roofs[Math.floor(r() * roofs.length)], 0, h + 0.08, 0)); }
  if (r() > 0.5) g.add(box(0.3, 0.45, 0.04, '#8a5a3a', 0, 0, d / 2 + 0.02));
  g.position.set(x, 0.05, z);
  g.rotation.y = Math.floor(r() * 4) * Math.PI / 2;
  return g;
}

// ---------------- the whole city ----------------
// opts: { city, level, buildoff: {kind, progress}, seed, rng }
export function buildCity(opts) {
  const { city, level = 0 } = opts;
  const r = opts.rng;
  const root = new THREE.Group();
  const parts = { root, cars: [], clouds: [], water: null, home: null, homeAnchor: null, crane: null, train: null, sparkles: [] };

  // island
  root.add(slab(19, 19, 2.2, 0.9, '#e6cf9a', -1.16));
  root.add(slab(18, 18, 2, 0.12, city.ground, -0.24));
  const water = mesh(new THREE.CircleGeometry(60, 48), mat('#5fb3d8', { roughness: 0.25, metalness: 0.05, flatShading: false }), 0, -0.55, 0, false);
  water.rotation.x = -Math.PI / 2; parts.water = water; root.add(water);
  for (let i = 0; i < 3; i++) {
    const ring = mesh(new THREE.RingGeometry(10.4 + i * 1.3, 10.6 + i * 1.3, 48), mat('#bfe6f5', { transparent: true, opacity: 0.45 - i * 0.12, flatShading: false }), 0, -0.53, 0, false);
    ring.rotation.x = -Math.PI / 2; ring.userData.phase = i; parts.sparkles.push(ring); root.add(ring);
  }

  // roads in a # pattern
  const road = '#6f7782', line = '#f4f1e6';
  for (const p of [-3, 3]) {
    root.add(box(17, 0.04, 1.3, road, 0, 0.0, p, {}));
    root.add(box(1.3, 0.045, 17, road, p, 0.0, 0, {}));
    for (let k = -7; k <= 7; k += 1.4) {
      root.add(box(0.5, 0.05, 0.08, line, k, 0.01, p)); root.add(box(0.08, 0.05, 0.5, line, p, 0.01, k));
    }
  }
  // cars loop around the inner square
  const carCols = ['#e8704a', '#f2c14e', '#4fb3e0', '#ffffff', city.accent, '#7b5cd6'];
  for (let i = 0; i < 6; i++) {
    const car = new THREE.Group();
    car.add(box(0.7, 0.26, 0.36, carCols[i % carCols.length], 0, 0.05, 0));
    car.add(box(0.38, 0.2, 0.32, '#cfe9f5', -0.05, 0.31, 0, { roughness: 0.3 }));
    car.userData.t = i / 6; car.userData.speed = 0.035 + r() * 0.02; car.userData.lane = i % 2 ? 0.3 : -0.3;
    parts.cars.push(car); root.add(car);
  }

  // blocks: centres at -6, 0, 6
  const palette = ['#ffe3c4', '#ffd0c2', '#e4dcfb', '#cfeedd', '#fff0b8', '#ffd9e4', '#d6ecfb'];
  const homeAt = new THREE.Vector3(0, 0.08, 6); // front-centre block
  const sigAt = new THREE.Vector3(0, 0.05, -6);
  for (const bx of [-6, 0, 6]) for (const bz of [-6, 0, 6]) {
    if (bx === 0 && bz === 0) continue; // plaza
    if (bx === homeAt.x && bz === homeAt.z) continue;
    if (bx === sigAt.x && bz === sigAt.z) continue;
    const tall = Math.abs(bz) === 6 && bz < 0;
    for (const [ox, oz] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]]) {
      if (r() < 0.22) root.add(tree(bx + ox + (r() - 0.5) * 0.4, bz + oz + (r() - 0.5) * 0.4, 0.8 + r() * 0.3, city.ground === '#e3c98f' || city.ground === '#e6cf98' ? 2 : Math.floor(r() * 2)));
      else root.add(scenery(r, palette, bx + ox, bz + oz, tall && r() > 0.3));
    }
  }
  // trees along the island edge
  for (let i = 0; i < 26; i++) {
    const side = i % 4, t = (r() - 0.5) * 16;
    const x = side === 0 ? t : side === 1 ? t : side === 2 ? 8.4 : -8.4;
    const z = side === 0 ? 8.4 : side === 1 ? -8.4 : t;
    if (Math.abs(x - homeAt.x) < 2 && Math.abs(z - homeAt.z) < 2.5) continue;
    root.add(tree(x, z, 0.6 + r() * 0.4, Math.floor(r() * 3)));
  }

  // signature landmark
  const sig = signature(city.sig, city.accent);
  sig.position.copy(sigAt); root.add(sig);

  // build-off in the plaza
  const bo = buildoff(opts.buildoff?.kind || 'festival', opts.buildoff?.progress ?? 0, city.accent);
  root.add(bo);
  parts.crane = bo.getObjectByName('crane') || null;
  parts.train = bo.getObjectByName('train') || null;

  // player's home
  const anchor = new THREE.Group(); anchor.position.copy(homeAt); root.add(anchor);
  const ringGlow = mesh(new THREE.RingGeometry(1.75, 1.95, 40), mat('#fff6c8', { emissive: '#ffd25a', emissiveIntensity: 0.8, transparent: true, opacity: 0.9, flatShading: false }), 0, 0.12, 0, false);
  ringGlow.rotation.x = -Math.PI / 2; ringGlow.name = 'homeRing'; anchor.add(ringGlow);
  const home = buildHome(level, city.accent); anchor.add(home);
  parts.home = home; parts.homeAnchor = anchor;
  parts.homeHit = mesh(new THREE.BoxGeometry(3.2, 4, 3.2), new THREE.MeshBasicMaterial({ visible: false }), 0, 2, 0, false);
  anchor.add(parts.homeHit);

  // clouds
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 3; k++) c.add(sphere(0.42 + r() * 0.35, '#ffffff', k * 0.7, r() * 0.2, (r() - 0.5) * 0.5, { roughness: 1 }, 7, 5));
    c.position.set(-14 + r() * 28, 9.5 + r() * 2.5, -16 + r() * 18);
    c.userData.speed = 0.2 + r() * 0.25;
    c.traverse(o => { o.castShadow = false; });
    parts.clouds.push(c); root.add(c);
  }
  return parts;
}

export function lights(scene, city) {
  const hemi = new THREE.HemisphereLight(new THREE.Color(city.sky[1]).lerp(new THREE.Color('#ffffff'), 0.4), '#c9b38a', 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1dc', 2.1);
  sun.position.set(-9, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = 14; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 50 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(new THREE.Color(city.sky[1]), 0.45); fill.position.set(10, 6, -8); scene.add(fill);
  return { hemi, sun, fill };
}

// Per-frame animation shared by browser and renders. t in seconds.
export function animate(parts, t, dt) {
  const L = 3; // inner square half-size (road centre)
  for (const car of parts.cars) {
    car.userData.t = (car.userData.t + car.userData.speed * dt) % 1;
    const u = car.userData.t * 4, seg = Math.floor(u), f = u - seg, lane = car.userData.lane;
    const pts = [[-L, -L], [L, -L], [L, L], [-L, L]];
    const a = pts[seg], b = pts[(seg + 1) % 4];
    car.position.set(a[0] + (b[0] - a[0]) * f, 0.05, a[1] + (b[1] - a[1]) * f);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    car.rotation.y = -ang;
    car.position.x += Math.sin(ang) * lane; car.position.z -= Math.cos(ang) * lane;
  }
  for (const c of parts.clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 16) c.position.x = -16; }
  for (const ring of parts.sparkles) {
    const k = 1 + 0.03 * Math.sin(t * 0.9 + ring.userData.phase);
    ring.scale.set(k, k, k);
  }
  if (parts.crane) parts.crane.rotation.y = Math.sin(t * 0.4) * 0.8;
  if (parts.train) { const a = t * 0.6; parts.train.position.set(Math.cos(a) * 1.6, 1.1, Math.sin(a) * 1.6); parts.train.rotation.y = -a - Math.PI / 2; }
  const ring = parts.homeAnchor?.getObjectByName('homeRing');
  if (ring) ring.material.opacity = 0.55 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.4));
  if (parts.home && parts.home.userData.pop != null) {
    parts.home.userData.pop += dt;
    const p = parts.home.userData.pop;
    const s = p < 0.6 ? 0.2 + 0.8 * easeOutBack(p / 0.6) : 1;
    parts.home.scale.setScalar(s);
    if (p > 0.6) parts.home.userData.pop = null;
  }
}
const easeOutBack = x => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);

export function homeLevelIndex(points) { return levelFor(points).index; }
