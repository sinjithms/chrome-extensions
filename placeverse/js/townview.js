// Browser side of the 3D town: renderer, touch camera, tap a tile, place preview, pop and sparkle effects.
import * as THREE from 'three';
import { lights } from './city3d.js';
import { buildTown, refreshItems, animateTown, ghost, setGhostOk, tileToWorld, worldToTile } from './town3d.js';
import { TYPES, occupancy } from './town.js';
import { rng, hash } from './logic.js';

export class TownView {
  constructor(canvas) {
    this.canvas = canvas;
    const lowPower = (navigator.hardwareConcurrency || 4) <= 4 || Math.min(screen.width, screen.height) < 380;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
    this.target = new THREE.Vector3(0, 0, 0.6);
    this.orbit = { yaw: -0.6, goalYaw: -0.6, pitch: 0.9, dist: 30, goalDist: 30, base: 30 };
    this.clock = new THREE.Clock();
    this.t = 0; this.running = true; this.onTap = null;
    this.ray = new THREE.Raycaster(); this.v2 = new THREE.Vector2();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.06);
    this.fx = [];
    this._bindInput();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { this.running = !document.hidden; if (this.running) this._loop(); });
    this.resize();
  }

  show(city, town) {
    if (this.scene) this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    const scene = new THREE.Scene();
    scene.background = skyTexture(city.sky[0], city.sky[1]);
    scene.fog = new THREE.Fog(new THREE.Color(city.sky[1]), 45, 90);
    lights(scene, city);
    this.parts = buildTown({ town, city, rng: rng(hash(city.id)) });
    scene.add(this.parts.root);
    this.scene = scene; this.city = city; this.town = town;
    this.ghostObj = null;
    this.ringK = [0.72, 0.84, 0.96, 1.08][town.ring] || 1; // start close, step back as your land grows
    this.orbit.base = 0; this.resize(); this.orbit.goalDist = this.orbit.base;
    if (!this._started) { this._started = true; this._loop(); }
  }
  refresh(town) { this.town = town; if (this.parts) refreshItems(this.parts, town, this.city); if (this.ghostObj) this.parts.root.add(this.ghostObj); }

  setGhost(type, x, z, ok, homeLevel = 0) {
    if (!this.parts) return;
    if (this.ghostObj) { this.parts.root.remove(this.ghostObj); this.ghostObj = null; }
    if (!type) return;
    const g = ghost(type, { city: this.city, homeLevel });
    const T = TYPES[type];
    g.position.copy(tileToWorld(x, z, T.w, T.d)); g.position.y = 0.08;
    setGhostOk(g, ok);
    this.ghostObj = g; this.parts.root.add(g);
  }

  pop(index) { const m = this.parts && this.parts.items[index]; if (m) { m.userData.pop = 0; m.scale.setScalar(0.3); this.burst(m.position); } }
  burst(at = new THREE.Vector3(0, 0, 0)) {
    if (!this.parts) return;
    const g = new THREE.Group();
    const geo = new THREE.OctahedronGeometry(0.11);
    const colors = ['#ffd25a', '#ff8a5c', '#5cd0c4', '#ffffff', '#a98bff'];
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true }));
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 2;
      m.userData.v = new THREE.Vector3(Math.cos(a) * s, 3 + Math.random() * 3, Math.sin(a) * s);
      m.position.set(at.x, 1, at.z); g.add(m);
    }
    g.userData.life = 0; this.parts.root.add(g); this.fx.push(g);
  }
  // Screen position of a tile, for floating "+coins" labels.
  screenOf(x, z) {
    const p = tileToWorld(x, z); p.y = 1.5; p.project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  }
  zoom(dir) { this.orbit.goalDist = clamp(this.orbit.goalDist * (dir > 0 ? 0.82 : 1.22), 12, 55); }
  turn(dir) { this.orbit.goalYaw += dir * Math.PI / 4; }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const nb = 30 * (this.ringK || 1) * Math.pow(Math.max(1, 0.72 / (w / h)), 1.05);
    if (Math.abs(nb - this.orbit.base) > 0.5) { if (Math.abs(this.orbit.goalDist - this.orbit.base) < 0.5) this.orbit.goalDist = nb; this.orbit.base = nb; }
  }

  _bindInput() {
    const c = this.canvas, pts = new Map();
    let downAt = null, moved = 0, pinch0 = 0;
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    c.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const p = pts.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 1 && moved > 10) {
        this.orbit.goalYaw -= dx * 0.006;
        this.orbit.pitch = clamp(this.orbit.pitch + dy * 0.003, 0.55, 1.25);
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0) this.orbit.goalDist = clamp(this.orbit.goalDist * (pinch0 / d), 12, 55);
        pinch0 = d;
      }
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (downAt && moved < 12 && performance.now() - downAt.t < 500) this._tap(e.clientX, e.clientY);
      downAt = null;
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(-Math.sign(e.deltaY)); }, { passive: false });
  }

  _tap(x, y) {
    if (!this.parts || !this.onTap) return;
    const r = this.canvas.getBoundingClientRect();
    this.v2.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.v2, this.camera);
    // A building first, so tall ones can be tapped on their roof.
    const hits = this.ray.intersectObjects(this.parts.itemsGroup.children, true);
    for (const hit of hits) {
      let o = hit.object; while (o && o.userData.index == null) o = o.parent;
      if (o && this.town.items[o.userData.index] && this.town.items[o.userData.index].t !== 'road') {
        const it = this.town.items[o.userData.index];
        return this.onTap(it.x, it.z, o.userData.index);
      }
    }
    const p = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.plane, p)) return;
    const tile = worldToTile(p.x, p.z);
    const occ = occupancy(this.town).get(`${tile.x},${tile.z}`);
    this.onTap(tile.x, tile.z, occ == null ? null : occ);
  }

  _loop() {
    if (!this.running) return;
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(0.05, this.clock.getDelta()); this.t += dt;
    if (!this.scene) return;
    const o = this.orbit;
    o.yaw += (o.goalYaw - o.yaw) * Math.min(1, dt * 5);
    o.dist += (o.goalDist - o.dist) * Math.min(1, dt * 4);
    const cp = Math.cos(o.pitch);
    this.camera.position.set(this.target.x + Math.sin(o.yaw) * cp * o.dist, this.target.y + Math.sin(o.pitch) * o.dist, this.target.z + Math.cos(o.yaw) * cp * o.dist);
    this.camera.lookAt(this.target);
    animateTown(this.parts, this.t, dt);
    if (this.ghostObj) this.ghostObj.position.y = 0.12 + Math.abs(Math.sin(this.t * 4)) * 0.18;
    for (const g of this.fx.slice()) {
      g.userData.life += dt;
      for (const m of g.children) { m.userData.v.y -= 9 * dt; m.position.addScaledVector(m.userData.v, dt); m.rotation.x += dt * 6; m.material.opacity = Math.max(0, 1 - g.userData.life / 1.3); }
      if (g.userData.life > 1.3) { g.parent && g.parent.remove(g); this.fx.splice(this.fx.indexOf(g), 1); }
    }
    this.renderer.render(this.scene, this.camera);
  }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function skyTexture(top, bottom) {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, bottom); grad.addColorStop(0.75, top); grad.addColorStop(1, top);
  g.fillStyle = grad; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
