// 2D illustrations drawn on canvas: postcard art for each city, and the neutral scenes
// used in Guess Where I Am (no city names, no photos).

function ctx(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
const lerp = (a, b, t) => a + (b - a) * t;

function sky(g, w, h, top, bottom) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, bottom); gr.addColorStop(1, top);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
function sun(g, x, y, r) {
  const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r * 2.4);
  gr.addColorStop(0, 'rgba(255,240,190,0.95)'); gr.addColorStop(0.35, 'rgba(255,220,150,0.5)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2.4, 0, 7); g.fill();
  g.fillStyle = '#fff3c9'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
function hills(g, w, h, y, color, amp, seed) {
  g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.012 + seed) * amp + Math.sin(x * 0.031 + seed * 2) * amp * 0.4);
  g.lineTo(w, h); g.closePath(); g.fill();
}
function skyline(g, w, base, color, seed, maxH) {
  g.fillStyle = color;
  let x = 0, s = seed;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  while (x < w) {
    const bw = 18 + r() * 34, bh = 20 + r() * maxH;
    g.fillRect(x, base - bh, bw, bh + 2);
    x += bw + 2 + r() * 6;
  }
}

// Silhouette of each city's signature landmark (simple shapes, our own drawing).
function landmark(g, sig, cx, base, s, color) {
  g.fillStyle = color; g.strokeStyle = color;
  const R = (x, y, w, h) => g.fillRect(cx + x * s, base - (y + h) * s, w * s, h * s);
  const C = (x, y, r) => { g.beginPath(); g.arc(cx + x * s, base - y * s, r * s, Math.PI, 0); g.fill(); };
  const T = (x1, y1, x2, y2, x3, y3) => { g.beginPath(); g.moveTo(cx + x1 * s, base - y1 * s); g.lineTo(cx + x2 * s, base - y2 * s); g.lineTo(cx + x3 * s, base - y3 * s); g.closePath(); g.fill(); };
  const A = (x, y, w, h, ow, oh) => { // block with arched opening
    g.beginPath(); g.rect(cx + x * s, base - (y + h) * s, w * s, h * s);
    const mx = cx + (x + w / 2) * s;
    g.moveTo(mx + (ow / 2) * s, base - y * s); g.lineTo(mx + (ow / 2) * s, base - (y + oh - ow / 2) * s);
    g.arc(mx, base - (y + oh - ow / 2) * s, (ow / 2) * s, 0, Math.PI, true);
    g.lineTo(mx - (ow / 2) * s, base - y * s); g.closePath(); g.fill('evenodd');
  };
  switch (sig) {
    case 'needle': { let y = 0; for (const [w, h] of [[16, 22], [12, 20], [9, 18], [6, 16], [4, 14], [2, 12]]) { R(-w / 2, y, w, h); y += h; } R(-0.5, y, 1, 22); break; }
    case 'cntower': R(-2.5, 0, 5, 70); C(0, 74, 9); R(-9, 70, 18, 4); R(-1.2, 74, 2.4, 22); R(-0.4, 96, 0.8, 16); break;
    case 'clock': R(-8, 0, 16, 60); R(-9, 60, 18, 14); T(-9, 74, 9, 74, 0, 98); g.fillStyle = 'rgba(255,250,235,0.9)'; g.beginPath(); g.arc(cx, base - 67 * s, 5 * s, 0, 7); g.fill(); break;
    case 'arch': A(-22, 0, 44, 32, 16, 26); C(-18, 32, 5); C(18, 32, 5); C(0, 32, 9); break;
    case 'gate': A(-16, 0, 32, 48, 14, 34); R(-18, 48, 36, 5); C(0, 53, 5); break;
    case 'minarets': A(-14, 0, 28, 26, 10, 20); C(0, 26, 8); for (const x of [-14, 12]) { R(x, 0, 3, 50); C(x + 1.5, 50, 2.4); } break;
    case 'domes': R(-22, 0, 44, 16); R(-8, 16, 16, 5); C(0, 21, 11); C(-14, 16, 5); C(14, 16, 5); for (const x of [-26, 24]) { R(x, 0, 2.4, 46); T(x - 0.6, 46, x + 3, 46, x + 1.2, 52); } break;
    case 'bridge': for (const x of [-30, 26]) R(x, 0, 4, 46); R(-44, 12, 88, 3); g.lineWidth = 2 * s; g.beginPath(); g.moveTo(cx - 44 * s, base - 15 * s); g.quadraticCurveTo(cx - 28 * s, base - 50 * s, cx, base - 18 * s); g.quadraticCurveTo(cx + 28 * s, base - 50 * s, cx + 44 * s, base - 15 * s); g.stroke(); break;
    case 'torch': R(-10, 0, 20, 18); R(-7, 18, 14, 8); T(-6, 26, 6, 26, 0, 58); C(0, 62, 4.5); R(3, 56, 2.5, 14); C(4.2, 72, 3); break;
    case 'lighthouse': T(-8, 0, 8, 0, 0, 70); R(-5, 56, 10, 10); T(-6, 66, 6, 66, 0, 74); break;
    case 'nets': g.lineWidth = 2 * s; for (const x of [-30, 0, 30]) { g.beginPath(); g.moveTo(cx + (x - 14) * s, base); g.lineTo(cx + (x + 4) * s, base - 40 * s); g.moveTo(cx + (x + 14) * s, base); g.lineTo(cx + (x - 4) * s, base - 40 * s); g.stroke(); g.globalAlpha = 0.5; T(x - 14, 34, x + 14, 34, x, 22); g.globalAlpha = 1; } break;
    case 'glasshouse': R(-30, 0, 60, 16); C(0, 16, 16); C(-22, 16, 8); C(22, 16, 8); break;
    case 'palace': { let y = 0; for (const [w, h] of [[56, 12], [46, 12], [36, 12], [26, 10], [16, 9]]) { R(-w / 2, y, w, h); y += h; } C(0, y, 4); break; }
    case 'trio': for (const x of [-20, -4, 12]) R(x, 0, 9, 56); R(-24, 56, 46, 4); break;
    case 'sails': R(-34, 0, 68, 6); for (const [x, hh, ww] of [[-20, 34, 16], [-4, 28, 14], [10, 22, 12], [22, 16, 10]]) T(x - ww / 2, 6, x + ww / 2, 6, x + ww * 0.25, 6 + hh); break;
    default: R(-8, 0, 16, 40);
  }
}

// Postcard art for a city (used by the slide puzzle and the result card).
export function postcardArt(city, w = 600, h = 600, withName = true, perforate = true) {
  const [c, g] = ctx(w, h);
  sky(g, w, h, city.sky[0], city.sky[1]);
  sun(g, w * 0.74, h * 0.3, w * 0.07);
  hills(g, w, h, h * 0.66, 'rgba(255,255,255,0.25)', h * 0.03, 1.3);
  skyline(g, w, h * 0.74, 'rgba(40,50,90,0.18)', 7 + city.name.length, h * 0.16);
  landmark(g, city.sig, w * 0.42, h * 0.76, w / 240, 'rgba(29,35,64,0.82)');
  hills(g, w, h, h * 0.76, city.ground, h * 0.015, 4.2);
  g.fillStyle = 'rgba(80,170,215,0.55)'; g.fillRect(0, h * 0.86, w, h * 0.14);
  if (withName) {
    g.fillStyle = '#ffffff'; g.font = `800 ${Math.round(w * 0.1)}px Bricolage, system-ui, sans-serif`;
    g.textAlign = 'left'; g.shadowColor = 'rgba(29,35,64,0.35)'; g.shadowBlur = w * 0.02;
    const top = Math.max(h * 0.06, w * 0.06);
    g.fillText(city.name, w * 0.07, top + w * 0.045 + w * 0.095);
    g.font = `600 ${Math.round(w * 0.04)}px Inter, system-ui, sans-serif`; g.shadowBlur = 0;
    g.fillText('Greetings from', w * 0.075, top + w * 0.035);
  }
  if (!perforate) return c;
  // perforated stamp edge
  g.globalCompositeOperation = 'destination-out';
  const step = w / 20;
  for (let x = step / 2; x < w; x += step) { g.beginPath(); g.arc(x, 0, step * 0.22, 0, 7); g.arc(x, h, step * 0.22, 0, 7); g.fill(); }
  for (let y = step / 2; y < h; y += step) { g.beginPath(); g.arc(0, y, step * 0.22, 0, 7); g.arc(w, y, step * 0.22, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  return c;
}

// Neutral scene art for challenges: shows a kind of place, never which city.
export function sceneArt(scene, w = 640, h = 400) {
  const [c, g] = ctx(w, h);
  const palettes = {
    beach: ['#ffe2b0', '#86c9e8'], market: ['#ffd8b8', '#f2a97e'], skyline: ['#ffd9b5', '#8fb6e2'],
    old: ['#ffe0bf', '#d9b48a'], park: ['#e9f6d8', '#9cd3a6'], water: ['#ffe6c4', '#79b9e0'],
  };
  const [a, b] = palettes[scene] || palettes.skyline;
  sky(g, w, h, a, b);
  sun(g, w * 0.8, h * 0.25, w * 0.05);
  if (scene === 'beach') {
    g.fillStyle = '#5fb3d8'; g.fillRect(0, h * 0.58, w, h * 0.2);
    g.fillStyle = '#f1d7a2'; g.beginPath(); g.moveTo(0, h * 0.75); g.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.78); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    for (const x of [0.15, 0.27]) { g.strokeStyle = '#8a6542'; g.lineWidth = 6; g.beginPath(); g.moveTo(w * x, h * 0.86); g.quadraticCurveTo(w * (x + 0.02), h * 0.6, w * (x + 0.05), h * 0.48); g.stroke(); g.fillStyle = '#3f9b4f'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(w * (x + 0.05) + Math.cos(i * 1.3) * 28, h * 0.48 + Math.sin(i * 1.3) * 10, 34, 8, i * 1.3, 0, 7); g.fill(); } }
    g.fillStyle = '#e8704a'; g.beginPath(); g.moveTo(w * 0.6, h * 0.84); g.lineTo(w * 0.72, h * 0.84); g.lineTo(w * 0.66, h * 0.66); g.fill();
  } else if (scene === 'market') {
    g.fillStyle = '#e9d2b4'; g.fillRect(0, h * 0.72, w, h * 0.28);
    const cols = ['#e8704a', '#f2c14e', '#19b3a6', '#7b5cd6', '#e05656'];
    for (let i = 0; i < 5; i++) {
      const x = w * 0.04 + i * w * 0.19;
      g.fillStyle = '#c9a77f'; g.fillRect(x + 8, h * 0.5, 6, h * 0.25); g.fillRect(x + w * 0.15, h * 0.5, 6, h * 0.25);
      g.fillStyle = cols[i]; g.beginPath(); g.moveTo(x, h * 0.52); g.lineTo(x + w * 0.17, h * 0.52); g.lineTo(x + w * 0.15, h * 0.42); g.lineTo(x + w * 0.02, h * 0.42); g.fill();
      for (let k = 0; k < 5; k++) { g.fillStyle = ['#ffb347', '#ff6f61', '#9bd16b', '#ffe066'][k % 4]; g.beginPath(); g.arc(x + 20 + k * 18, h * 0.7, 8, 0, 7); g.fill(); }
    }
  } else if (scene === 'skyline') {
    skyline(g, w, h * 0.78, 'rgba(60,80,130,0.35)', 3, h * 0.35);
    skyline(g, w, h * 0.82, 'rgba(40,50,90,0.6)', 11, h * 0.28);
    g.fillStyle = '#5fa3cf'; g.fillRect(0, h * 0.82, w, h * 0.18);
  } else if (scene === 'old') {
    g.fillStyle = '#e8cfa6'; g.fillRect(0, h * 0.75, w, h * 0.25);
    g.fillStyle = '#d4a979';
    for (let i = 0; i < 4; i++) { const x = w * 0.05 + i * w * 0.24; g.fillRect(x, h * 0.42, w * 0.2, h * 0.33); g.fillStyle = '#c4925f'; g.beginPath(); g.arc(x + w * 0.1, h * 0.42, w * 0.06, Math.PI, 0); g.fill(); g.fillStyle = '#8a5a3a'; g.fillRect(x + w * 0.075, h * 0.58, w * 0.05, h * 0.17); g.fillStyle = '#d4a979'; }
  } else if (scene === 'park') {
    hills(g, w, h, h * 0.62, '#8ccf7e', h * 0.03, 2);
    g.fillStyle = '#7fc6e8'; g.beginPath(); g.ellipse(w * 0.55, h * 0.8, w * 0.22, h * 0.07, 0, 0, 7); g.fill();
    for (const x of [0.1, 0.25, 0.82, 0.92]) { g.fillStyle = '#8a6542'; g.fillRect(w * x - 4, h * 0.55, 8, h * 0.18); g.fillStyle = '#4f9f5b'; g.beginPath(); g.arc(w * x, h * 0.52, 30, 0, 7); g.fill(); }
  } else {
    g.fillStyle = '#5fb3d8'; g.fillRect(0, h * 0.62, w, h * 0.38);
    skyline(g, w, h * 0.62, 'rgba(40,50,90,0.45)', 5, h * 0.2);
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(w * 0.3, h * 0.8); g.lineTo(w * 0.5, h * 0.8); g.lineTo(w * 0.46, h * 0.86); g.lineTo(w * 0.34, h * 0.86); g.fill();
    g.fillStyle = '#e8704a'; g.beginPath(); g.moveTo(w * 0.4, h * 0.8); g.lineTo(w * 0.4, h * 0.66); g.lineTo(w * 0.48, h * 0.78); g.fill();
  }
  // soft vignette
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(29,35,64,0.18)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  return c;
}
