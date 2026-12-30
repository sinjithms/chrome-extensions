// Browser side of the 3D city: renderer, touch camera, tap on your home, level-up pop.
import * as THREE from 'three';
import { buildCity, lights, animate, buildHome } from './city3d.js';
import { rng, hash } from './logic.js';

export class CityView {
  constructor(canvas) {
    this.canvas = canvas;
    const lowPower = (navigator.hardwareConcurrency || 4) <= 4 || Math.min(screen.width, screen.height) < 380;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    this.target = new THREE.Vector3(-1.3, -0.5, 0.05);
    this.baseDist = 37;
    this.orbit = { yaw: -0.52, pitch: 0.74, dist: 37, goalDist: 37, goalYaw: -0.52 };
    this.clock = new THREE.Clock();
    this.t = 0; this.running = true; this.onHomeTap = null; this.idle = 0;
    this.ray = new THREE.Raycaster(); this.v2 = new THREE.Vector2();
    this._bindInput();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { this.running = !document.hidden; if (this.running) this._loop(); });
    this.resize();
  }

  show(city, level, buildoff) {
    if (this.scene) this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    const scene = new THREE.Scene();
    scene.background = skyTexture(city.sky[0], city.sky[1]);
    scene.fog = new THREE.Fog(new THREE.Color(city.sky[1]), 40, 80);
    lights(scene, city);
    this.parts = buildCity({ city, level, rng: rng(hash(city.id)), buildoff });
    scene.add(this.parts.root);
    this.scene = scene; this.city = city; this.level = level;
    this.label = makeLabel();
    if (this.label) { this.label.position.set(0, 5.2, 0); this.parts.homeAnchor.add(this.label); }
    this.resize();
    if (!this._started) { this._started = true; this._loop(); }
  }

  setLabel(text, sub) { if (this.label) drawLabel(this.label, text, sub); }

  setLevel(level, pop = true) {
    if (!this.parts || level === this.level) return;
    const anchor = this.parts.homeAnchor;
    anchor.remove(this.parts.home);
    const home = buildHome(level, this.city.accent);
    anchor.add(home); this.parts.home = home; this.level = level;
    if (pop) { home.scale.setScalar(0.2); home.userData.pop = 0; this.burst(); }
  }

  flyToHome() { this.orbit.goalDist = 22; this.orbit.goalYaw = -0.25; this.target.set(0, 0.5, 4.5); this.idle = 0; }
  flyOut() { this.orbit.goalDist = this.baseDist; this.orbit.goalYaw = -0.52; this.target.set(-1.3, -0.5, 0.05); }
  intro() { this.orbit.dist = 70; this.orbit.yaw = -1.4; this.flyOut(); }

  burst() { // golden sparkles above the home
    if (!this.parts) return;
    const g = new THREE.Group();
    const geo = new THREE.OctahedronGeometry(0.12);
    const colors = ['#ffd25a', '#ff8a5c', '#5cd0c4', '#ffffff', '#a98bff'];
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true }));
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 3;
      m.userData.v = new THREE.Vector3(Math.cos(a) * s * 0.4, 3 + Math.random() * 3, Math.sin(a) * s * 0.4);
      m.position.set(0, 1.5, 0); g.add(m);
    }
    g.userData.life = 0; this.parts.homeAnchor.add(g); this.fx = g;
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the island in view on wide and narrow screens alike.
    const aspect = w / h;
    this.camera.fov = aspect < 0.7 ? 40 : 30;
    this.camera.updateProjectionMatrix();
    // Narrow phones: step back so the whole island fits across the screen.
    const nb = 37 * Math.pow(Math.max(1, 0.62 / aspect), 1.7);
    if (Math.abs(nb - this.baseDist) > 0.5) { if (this.orbit.goalDist === this.baseDist) this.orbit.goalDist = nb; this.baseDist = nb; }
  }

  _bindInput() {
    const c = this.canvas, pts = new Map();
    let downAt = null, moved = 0, pinch0 = 0;
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; this.idle = 0;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    c.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const p = pts.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 1) {
        this.orbit.goalYaw -= dx * 0.006;
        this.orbit.pitch = Math.min(1.25, Math.max(0.35, this.orbit.pitch + dy * 0.004));
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0) this.orbit.goalDist = clamp(this.orbit.goalDist * (pinch0 / d), 14, 60);
        pinch0 = d;
      }
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (downAt && moved < 10 && performance.now() - downAt.t < 400) this._tap(e.clientX, e.clientY);
      downAt = null;
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.orbit.goalDist = clamp(this.orbit.goalDist * (1 + Math.sign(e.deltaY) * 0.1), 14, 60); }, { passive: false });
  }

  _tap(x, y) {
    if (!this.parts) return;
    const r = this.canvas.getBoundingClientRect();
    this.v2.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.v2, this.camera);
    const hit = this.ray.intersectObjects([this.parts.homeHit, this.parts.home], true);
    if (hit.length && this.onHomeTap) this.onHomeTap();
  }

  _loop() {
    if (!this.running) return;
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(0.05, this.clock.getDelta()); this.t += dt; this.idle += dt;
    if (!this.scene) return;
    const o = this.orbit;
    if (this.idle > 6) o.goalYaw -= dt * 0.04; // slow drift when idle
    o.yaw += (o.goalYaw - o.yaw) * Math.min(1, dt * 4);
    o.dist += (o.goalDist - o.dist) * Math.min(1, dt * 2.5);
    const cp = Math.cos(o.pitch);
    this.camera.position.set(this.target.x + Math.sin(o.yaw) * cp * o.dist, this.target.y + Math.sin(o.pitch) * o.dist, this.target.z + Math.cos(o.yaw) * cp * o.dist);
    this.camera.lookAt(this.target);
    animate(this.parts, this.t, dt);
    if (this.label) this.label.position.y = 5.2 + Math.sin(this.t * 2) * 0.12 + (this.level >= 4 ? 1.8 : 0);
    if (this.fx) {
      this.fx.userData.life += dt;
      for (const m of this.fx.children) { m.userData.v.y -= 9 * dt; m.position.addScaledVector(m.userData.v, dt); m.rotation.x += dt * 6; m.material.opacity = Math.max(0, 1 - this.fx.userData.life / 1.6); }
      if (this.fx.userData.life > 1.6) { this.fx.parent.remove(this.fx); this.fx = null; }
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

function makeLabel() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(4.2, 1.31, 1); sp.renderOrder = 10; sp.userData.canvas = c;
  return sp;
}
function drawLabel(sp, text, sub) {
  const c = sp.userData.canvas, g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.font = '700 46px "Bricolage", system-ui, sans-serif';
  const w = Math.min(500, Math.max(g.measureText(text).width, 200) + 70);
  const x = (c.width - w) / 2;
  g.fillStyle = 'rgba(29,35,64,0.88)';
  roundRect(g, x, 8, w, 104, 52); g.fill();
  g.beginPath(); g.moveTo(c.width / 2 - 16, 110); g.lineTo(c.width / 2 + 16, 110); g.lineTo(c.width / 2, 132); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(text, c.width / 2, 58);
  g.font = '600 28px "Inter", system-ui, sans-serif'; g.fillStyle = '#ffd25a'; g.fillText(sub, c.width / 2, 96);
  sp.material.map.needsUpdate = true;
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
