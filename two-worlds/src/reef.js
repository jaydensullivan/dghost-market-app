// Морское дно: песок, кораллы, водоросли, затонувший храм, медузы и кит.
import { ROW } from './glyphs.js';
import { CAM, MOON } from './camera.js';
import { clamp, smooth } from './math.js';

export const EDGE = 23, TEMPLE = { x: 3, z: -11, w: 9.5, d: 6 }, PORTAL = [3, 2.1, -12.4];
const LIGHTS = [
  { p: [-6, 0.9, 1], c: [1, 0.3, 0.6], k: 1.1 }, { p: [7, 0.8, 4], c: [1, 0.5, 0.2], k: 1.1 }, { p: [-3, 0.8, 8], c: [0.6, 0.35, 1], k: 1.2 },
  { p: [13, 0.9, -4], c: [0.2, 1, 0.75], k: 1.1 }, { p: [-13, 0.8, -8], c: [0.9, 0.35, 1], k: 1.1 }, { p: [10, 0.8, 13], c: [1, 0.35, 0.45], k: 1.1 },
  { p: [-12, 0.8, 11], c: [0.2, 0.9, 1], k: 1.1 }, { p: PORTAL, c: [0.3, 0.9, 0.8], k: 0.8 },
];
export const PEARLS = [[-6.5, 3.2], [7.6, 6], [-3.6, 10.6], [14.6, -2.2], [-14.6, -5.6], [11.6, 15.2], [-14, 13.4], [0.2, -11.4], [18.6, 5.4], [-7, -14]];

const templeK = (x, z) => 1 - smooth(clamp((Math.hypot((x - TEMPLE.x) / 1.3, z - TEMPLE.z) - 4) / 4, 0, 1));
export function floorAt(x, z) {
  const dune = Math.sin(x * 0.32 + Math.sin(z * 0.21) * 1.7) * 0.36 + Math.sin(z * 0.4 - x * 0.13) * 0.3, r = Math.hypot(x, z);
  return dune * (1 - templeK(x, z)) + Math.max(0, r - EDGE) ** 1.5 * 0.16;
}
export const standAt = (x, z) => Math.abs(x - TEMPLE.x) < TEMPLE.w / 2 && Math.abs(z - TEMPLE.z) < TEMPLE.d / 2 ? 0.6 : floorAt(x, z);

export function glowAt(p, n) {
  const o = [0, 0, 0];
  for (const l of LIGHTS) {
    const d = l.p.map((v, i) => v - p[i]), q = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
    const f = n ? 0.4 + 0.6 * Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / (Math.sqrt(q) + 0.01)) : 0.8;
    for (let i = 0; i < 3; i++) o[i] += l.c[i] * l.k * f / (1 + q * 0.3);
  }
  return o;
}
export function lightAt(p, n) {
  const m = Math.max(0, n[0] * MOON[0] + n[1] * MOON[1] + n[2] * MOON[2]), o = glowAt(p, n);
  return [o[0] + 0.13 + m * 0.18, o[1] + 0.24 + m * 0.36, o[2] + 0.34 + m * 0.46];
}

const blocks = [];  // круглые препятствия: x, z, радиус
export function collide(x, z) {
  const r = Math.hypot(x, z); if (r > EDGE) { x *= EDGE / r; z *= EDGE / r; }
  for (const [a, b, q] of blocks) { const dx = x - a, dz = z - b, l = Math.hypot(dx, dz) || 0.01, m = q + 0.35; if (l < m) { x = a + dx / l * m; z = b + dz / l * m; } }
  return [x, z];
}

function sand(b) {
  const { right: r, fwd: f } = CAM, R = 34;
  for (let v = -R; v < R; v += 0.33) for (let u = -R; u < R; u += 0.165) {
    const x = r[0] * u + f[0] * v, z = r[2] * u + f[2] * v, d = Math.hypot(x, z);
    if (d > R || (d > 26 && b.rand() < 0.45)) continue;
    if (Math.abs(x - TEMPLE.x) < TEMPLE.w / 2 && Math.abs(z - TEMPLE.z) < TEMPLE.d / 2) continue;
    const e = 0.3, y = floorAt(x, z), nx = y - floorAt(x + e, z), nz = y - floorAt(x, z + e), l = Math.hypot(nx, e, nz);
    const k = 0.62 + 0.16 * Math.sin(z * 5 + Math.sin(x * 0.9) * 2.4); // рябь на песке
    b.glyph([x, y + 0.01, z], [nx / l, e / l, nz / l], [k, k * 0.9, k * 0.74], ROW.ground, 0.22);
  }
  for (let x = -36; x < 36; x += 1.5) for (let z = -36; z < 36; z += 1.5) {
    const q = (a, c) => [a, floorAt(a, c) - 0.13, c];
    b.quad(q(x, z), q(x + 1.5, z), q(x + 1.5, z + 1.5), q(x, z + 1.5));
  }
}

function block(b, x, y, z, w, h, d, k = 1) {
  const paint = (u, v) => ({ row: ROW.stone, col: [0.5 * k, 0.62 * k, 0.6 * k].map(c => c * (u % 1.3 < 0.13 || v % 0.62 < 0.1 ? 0.5 : 1)) });
  b.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
  b.sheet([x - w / 2, y, z + d / 2 + 0.02], [w, 0, 0], [0, h, 0], [0, 0, 1], 0.13, 0.17, paint);
  b.sheet([x + w / 2 + 0.02, y, z + d / 2], [0, 0, -d], [0, h, 0], [1, 0, 0], 0.13, 0.17, paint);
  b.sheet([x - w / 2, y + h + 0.02, z + d / 2], [w, 0, 0], [0, 0, -d], [0, 1, 0], 0.135, 0.25, paint);
}
function temple(b, portalBone) {
  const { x, z, w, d } = TEMPLE;
  block(b, x, -0.6, z, w, 0.9, d, 0.8); block(b, x, 0.3, z, w - 1, 0.3, d - 1);
  const col = (cx, cz, h) => {
    b.lathe(0, 0.6, 0.6 + h, t => 0.34 - 0.05 * t, t => 0.34 - 0.05 * t, ROW.stone, (t, q) => Math.sin(q * 10) > 0.3 ? [0.66, 0.8, 0.76] : [0.36, 0.48, 0.5], 0.13, { cx, cz, step: 0.7 });
    block(b, cx, 0.6 + h, cz, 0.85, 0.2, 0.85); blocks.push([cx, cz, 0.38]);
  };
  [[-3.8, 2, 2.9], [-1.9, 2, 1.1], [1.9, 2, 2.9], [3.8, 2, 1.9], [-3.8, -1.9, 2.9], [3.8, -1.9, 2.9], [-3.8, 0, 0.7], [3.8, 0, 2.9]].forEach(([a, c, h]) => col(x + a, z + c, h));
  block(b, x + 3.8, 3.7, z - 0.95, 0.7, 0.3, 2.7, 0.9);
  block(b, x - 6.6, -0.2, z + 3.5, 2, 0.6, 0.65, 0.8); block(b, x + 7, -0.2, z + 2.6, 0.8, 0.7, 1.7, 0.8);
  // Каменное кольцо портала и его сияние (отдельная кость, раскрывается в конце)
  const [px, py, pz] = PORTAL;
  for (let k = 0; k < 3; k++) for (let i = 0; i < 70; i++) {
    const q = i / 70 * 6.283, r = 1.35 + k * 0.12;
    b.glyph([px + Math.cos(q) * r, py + Math.sin(q) * r, pz + 0.05], [Math.cos(q) * 0.4, Math.sin(q) * 0.4, 0.8], i % 10 < 2 ? [0.3, 1, 0.85] : [0.66, 0.76, 0.7], ROW.stone, 0.15, { glow: i % 10 < 2 ? 0.8 : 0 });
  }
  for (let i = 0; i < 620; i++) {
    const t = Math.sqrt(i / 620), q = i * 2.399, c = 0.5 + 0.5 * Math.sin(t * 9 + q);
    b.glyph([Math.cos(q) * t * 1.25, Math.sin(q) * t * 1.25, 0], [0, 0, 1], [0.25 + 0.6 * c, 0.95, 0.85], ROW.jelly, 0.15, { bone: portalBone, glow: 0.9 });
  }
}

const PALETTE = [[1, 0.36, 0.56], [1, 0.58, 0.26], [0.66, 0.42, 1], [0.24, 0.95, 0.75], [1, 0.82, 0.36], [0.36, 0.7, 1]];
function branch(b, a, d, len, r, depth, col) {
  const n = Math.ceil(len / 0.06), c = a.map((v, i) => v + d[i] * len);
  for (let i = 0; i < n; i++) for (let k = 0; k < Math.max(2, r * 40); k++) {
    const q = b.rand() * 6.28, m = [Math.cos(q), 0.25, Math.sin(q)];
    b.glyph(a.map((v, j) => v + d[j] * len * i / n + m[j] * r), m, col, ROW.coral, 0.11, { glow: depth ? 0.12 : 0.25 + 0.6 * i / n });
  }
  if (depth) for (let k = 0; k < 3; k++) {
    const q = k * 2.09 + b.rand() * 1.2, e = [d[0] * 0.5 + Math.cos(q) * 0.6, 0.8, d[2] * 0.5 + Math.sin(q) * 0.6], l = Math.hypot(...e);
    branch(b, c, e.map(v => v / l), len * 0.72, r * 0.68, depth - 1, col);
  }
}
const dome = r => t => r * Math.sqrt(Math.max(0.01, 1 - t * t));
function coral(b, x, z, kind, col, s) {
  const y = floorAt(x, z) - 0.05;
  if (kind === 0) branch(b, [x, y, z], [0, 1, 0], 0.5 * s, 0.075 * s, 3, col);
  if (kind === 1) for (let i = 0; i < 6; i++) { // трубчатые губки
    const q = i * 1.05, h = (0.5 + b.rand() * 0.8) * s, r = 0.13 * s;
    b.lathe(0, y, y + h, t => r * (0.8 + 0.35 * t), t => r * (0.8 + 0.35 * t), ROW.coral, t => t > 0.88 ? col.map(c => Math.min(1, c * 1.4)) : col, 0.11, { cx: x + Math.cos(q) * 0.24 * s, cz: z + Math.sin(q) * 0.24 * s, glow: 0.15 });
  }
  if (kind === 2) b.lathe(0, y, y + 0.55 * s, dome(0.62 * s), dome(0.62 * s), ROW.coral, (t, q) => Math.sin(q * 7 + Math.sin(t * 14) * 2) > 0 ? col : col.map(c => c * 0.45), 0.12, { cx: x, cz: z });
  if (kind === 3) for (let i = 0; i < 26; i++) { // анемон
    const q = i * 2.4, r = Math.sqrt(i / 26) * 0.34 * s, h = 0.5 + b.rand() * 0.3;
    for (let j = 0; j < 9; j++) { const t = j / 9; b.glyph([x + Math.cos(q) * r * (1 + t), y + t * h * s, z + Math.sin(q) * r * (1 + t)], [t * 0.16, 0.9, 0], col, ROW.kelp, 0.12, { glow: 0.2 + 0.7 * t * t }); }
  }
}
function life(b) {
  const clear = (x, z, r) => Math.hypot(x, z - 2) > 2.4 && templeK(x, z) < 0.2 && PEARLS.every(p => Math.hypot(p[0] - x, p[1] - z) > r) && Math.hypot(x, z) < 27;
  LIGHTS.slice(0, 7).forEach((l, i) => {
    for (let k = 0; k < 9; k++) {
      const q = k * 2.4, r = 0.4 + Math.sqrt(k) * 0.85, x = l.p[0] + Math.cos(q) * r, z = l.p[2] + Math.sin(q) * r;
      if (clear(x, z, 0.8)) { coral(b, x, z, k ? (k + i) % 4 : 0, PALETTE[(k ? k + i : i) % 6], k ? 0.7 + b.rand() * 0.4 : 1.35); if (!k) blocks.push([x, z, 0.4]); }
    }
    b.glyph([l.p[0], 1.2, l.p[2]], [0, 1, 0], l.c.map(c => c * 0.13), ROW.halo, 0.5, { glow: 1 });
  });
  for (let i = 0; i < 60; i++) {
    const q = b.rand() * 6.28, r = 5 + b.rand() * 21, x = Math.cos(q) * r, z = Math.sin(q) * r;
    if (clear(x, z, 1)) coral(b, x, z, i % 4, PALETTE[i % 6], 0.5 + b.rand() * 0.6);
  }
  for (let i = 0; i < 34; i++) { // камни
    const q = i * 2.4, r = 6 + i * 0.62, x = Math.cos(q) * r, z = Math.sin(q) * r, s = 0.35 + b.rand() * 0.75;
    if (!clear(x, z, 1.4)) continue;
    b.lathe(0, floorAt(x, z) - 0.2, floorAt(x, z) + s, dome(s * 1.05), dome(s * 0.85), ROW.stone, (t, a) => t > 0.7 && Math.sin(a * 3) > 0 ? [0.3, 0.62, 0.42] : [0.36, 0.44, 0.56], 0.15, { cx: x, cz: z });
    if (s > 0.6) blocks.push([x, z, s * 0.85]);
  }
  for (const [cx, cz, n] of [[-17, 2, 34], [16, -13, 24], [18, 12, 26], [-5, 18, 24], [-9, -18, 26]]) for (let i = 0; i < n; i++) { // лес водорослей
    const q = i * 2.4, r = Math.sqrt(i) * 0.75, x = cx + Math.cos(q) * r, z = cz + Math.sin(q) * r, h = 2.4 + b.rand() * 3.6, y = floorAt(x, z), g = 0.7 + b.rand() * 0.4;
    if (!clear(x, z, 1)) continue;
    for (let t = 0; t < h; t += 0.13) for (const s of [-0.07, 0.07]) b.glyph([x + s * (1 + Math.sin(t * 6)), y + t, z], [t / 7, 0.6, 0], [0.22 * g, (0.55 + t * 0.06) * g, 0.34 * g], ROW.kelp, 0.19, { glow: 0.05 });
  }
  for (const [x, z] of PEARLS) { // раковины
    const y = standAt(x, z), shell = (t, q) => Math.sin(q * 12) > 0 ? [1, 0.72, 0.78] : [0.62, 0.4, 0.55];
    b.lathe(0, y, y + 0.17, t => 0.24 + 0.26 * t, t => 0.2 + 0.24 * t, ROW.coral, shell, 0.09, { cx: x, cz: z });
    for (let i = 0; i < 150; i++) { const a = b.rand() * Math.PI, r = Math.sqrt(b.rand()) * 0.5; b.glyph([x + Math.cos(a) * r, y + 0.17 + Math.sin(a) * r, z - 0.32 - Math.sin(a) * r * 0.25], [0, 0.3, 0.9], shell(0, a), ROW.coral, 0.09); }
  }
}

function drift(b) {
  const r = b.rand;
  for (let i = 0; i < 420; i++) b.glyph([-28 + r() * 56, r() * 13, -28 + r() * 56], [0, -1, 0], [0.4, 0.8, 0.9], ROW.bubble, 0.09 + r() * 0.11, { glow: 0.2 });
  for (let i = 0; i < 1500; i++) b.glyph([-30 + r() * 60, 0.5 + r() * 7, -30 + r() * 60], [0, 1, 0], [0.12, 0.3, 0.36], ROW.mist, 0.1);
  for (let i = 0; i < 26; i++) { const q = i * 2.4, d = 3 + i * 0.85; b.glyph([Math.cos(q) * d, 0.2, Math.sin(q) * d], [0, 1, 0], [0.035, 0.1, 0.12], ROW.ray, 0.2 + r() * 0.3, { glow: 1 }); }
}

export const JELLIES = [[-3.5, 5, 0], [6, 9, 1], [11, 1, 2], [-10, -3, 3], [-8, 12, 4], [16, 8, 5]];
function jellies(b, first) {
  JELLIES.forEach((_, j) => {
    const bone = first + j, col = [[1, 0.5, 0.85], [0.5, 0.8, 1], [0.75, 0.55, 1]][j % 3];
    for (let i = 0; i < 300; i++) {
      const t = i / 300, y = t * 0.5, r = 0.52 * Math.sqrt(1 - t * t), q = i * 2.399;
      b.glyph([Math.cos(q) * r, y, Math.sin(q) * r], [0, 1, 0], col.map(c => c * (0.45 + 0.5 * (Math.sin(q * 8) > 0.2 ? 1 : 0.3))), ROW.jelly, 0.11, { bone, glow: 0.85 });
    }
    for (let k = 0; k < 12; k++) { const q = k / 12 * 6.283, r = k % 3 ? 0.42 : 0.14, len = k % 3 ? 1.1 : 1.7; for (let y = 0.02; y < len; y += 0.07) b.glyph([Math.cos(q) * r, -y, Math.sin(q) * r], [0, 1, 0], col.map(c => c * (0.85 - y * 0.4)), ROW.jelly, 0.09, { bone, glow: 0.85 }); }
    b.glyph([0, 0.2, 0], [0, 1, 0], col.map(c => c * 0.17), ROW.halo, 0.26, { bone, glow: 1 });
  });
}

function whale(b, body, tail) { // нос смотрит вдоль +y кости
  const back = [0.3, 0.46, 0.66], belly = [0.72, 0.86, 0.9];
  const r = t => 1.25 * Math.sin(Math.PI * Math.min(1, 0.09 + t * 0.86)) ** 0.75 * (0.55 + 0.45 * t) + 0.05;
  b.lathe(body, -3.4, 3.4, r, r, ROW.skin, (t, q) => Math.sin(q) > 0.35 ? (Math.sin(q * 26) > 0 ? belly : back) : back, 0.19, { stacks: 12 });
  for (let i = 0; i < 90; i++) { const t = 0.1 + (i % 45) / 52, q = (i < 45 ? 0.12 : Math.PI - 0.12), y = -3.4 + 6.8 * t; b.glyph([Math.cos(q) * r(t) * 1.03, y, Math.sin(q) * r(t)], [Math.cos(q), 0, 0], [0.35, 1, 0.9], ROW.bubble, 0.16, { bone: body, glow: 0.9 }); }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) for (let k = 0; k < 7; k++) { const u = i / 12; b.glyph([s * (1 + u * 1.7), 1.3 - u * 1.3 - k * 0.1 * (1.3 - u), 0.35 + u * 0.3], [0, 0, -1], back, ROW.skin, 0.17, { bone: body, glow: 0.12 }); }
    for (let i = 0; i < 14; i++) for (let k = 0; k < 8; k++) { const u = i / 14; b.glyph([s * u * 1.6, -0.1 - u * 0.7 - k * 0.11 * (1.15 - u), 0], [0, 0, -1], back, ROW.skin, 0.17, { bone: tail, glow: 0.12 }); }
  }
}

export function buildReef(b, bones) { sand(b); temple(b, bones.portal); life(b); drift(b); jellies(b, bones.jelly); whale(b, bones.whale, bones.tail); }
