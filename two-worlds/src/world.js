// Двор: земля, дом с окнами, забор с фонарями, деревья, пруд, соломенные чучела.
import { ROW } from './glyphs.js';
import { clamp } from './math.js';
import { CAM, MOON } from './camera.js';

const HOUSE = { x0: -9, x1: 11, z0: -10, z1: -3.4, h: 3.2, ridge: 6.3 };
const FENCE_Z = 5.4, GATE = [1.6, 4.4];
const POND = { x: 7.5, z: 12.5, rx: 5, rz: 3 };
const WINDOWS = [-7, -3, 5, 9], DOOR = 1;
export const DUMMIES = [[-5.5, 1.6], [6.5, 1.2], [8.6, 3.2], [-1.5, 9.5]];
const TREES = [{ x: -13, z: -0.5, h: 3.6, r: 2.1, leaf: true }, { x: -6, z: 12, h: 3.4 }, { x: 14.5, z: 8, h: 3.8, r: 1.7, leaf: true }];

const WARM = [1.0, 0.56, 0.2];
const LIGHTS = [
  ...WINDOWS.map(x => ({ p: [x, 1.2, -2.7], c: WARM, k: 1.5 })),
  { p: [12, 1.4, -6.7], c: WARM, k: 1.2 },
  ...[-14, -8, -2.2, 5, 11].map(x => ({ p: [x, 1.5, FENCE_Z], c: [1, 0.68, 0.3], k: 0.9 })),
];

export function pointLight(p, n) {
  const o = [0, 0, 0];
  for (const l of LIGHTS) {
    const d = l.p.map((v, i) => v - p[i]), q = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, len = Math.sqrt(q) + 0.01;
    const face = n ? 0.35 + 0.65 * Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / len) : 0.8;
    const a = l.k * face / (1 + q * 0.38);
    for (let i = 0; i < 3; i++) o[i] += l.c[i] * a;
  }
  return o;
}
export function lightAt(p, n) {
  const m = Math.max(0, n[0] * MOON[0] + n[1] * MOON[1] + n[2] * MOON[2]), o = pointLight(p, n);
  return [o[0] + 0.15 + m * 0.26, o[1] + 0.17 + m * 0.32, o[2] + 0.24 + m * 0.5];
}

// Лужи: рваные по краям овалы. Часть лежит у окон, чтобы в них отражался свет.
const PUDDLES = [[-6.4, -0.9, 2.3, 1.1], [-0.2, 0.9, 1.9, 1.0], [4.6, -0.8, 2.1, 1.0], [9.3, -0.3, 1.9, 1.2], [-9, 3.3, 1.7, 0.9], [3.2, 3.7, 1.5, 1.0], [7.6, 4.2, 1.2, 0.6]];
export const inPuddle = (x, z) => PUDDLES.some(([a, b, rx, rz]) => ((x - a) / rx) ** 2 + ((z - b) / rz) ** 2 < 1 + 0.32 * Math.sin(x * 3.1 + z) + 0.25 * Math.sin(z * 4.7 - x * 1.7));
const near = (x, z) => x > -19 && x < 20 && z > -14 && z < 20;
const hill = (x, z) => z < -13 ? (-13 - z) * 0.42 + noise(x * 0.3, z * 0.3) * Math.min(1.2, (-13 - z) * 0.15) : 0;
const inPond = (x, z, k = 1) => ((x - POND.x) / POND.rx) ** 2 + ((z - POND.z) / POND.rz) ** 2 < k;
const inHouse = (x, z) => x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1;
const inYard = (x, z) => x > -11.5 && x < 15 && z > -3.4 && z < FENCE_Z;
const noise = (x, z) => Math.sin(x * 1.3 + Math.sin(z * 0.9) * 2) * Math.sin(z * 1.1 + Math.sin(x * 0.7) * 2);

// Столкновения: возвращает исправленную точку.
export function collide(x, z, oldZ, standing) {
  x = clamp(x, -16, 17); z = clamp(z, -11, 18);
  const r = 0.35;
  if (x > HOUSE.x0 - r && x < HOUSE.x1 + r && z > HOUSE.z0 && z < -2.35) {
    const push = [[z + 2.35, 0], [x - HOUSE.x0 + r, 1], [HOUSE.x1 + r - x, 2]].sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0][1];
    if (push === 0) z = -2.35; else if (push === 1) x = HOUSE.x0 - r; else x = HOUSE.x1 + r;
  }
  if (Math.abs(z - FENCE_Z) < r && (x < GATE[0] + 0.2 || x > GATE[1] - 0.2)) z = oldZ < FENCE_Z ? FENCE_Z - r : FENCE_Z + r;
  if (inPond(x, z, 1.12)) {
    const a = (x - POND.x) / POND.rx, b = (z - POND.z) / POND.rz, l = Math.hypot(a, b) || 1, k = 1.06;
    x = POND.x + a / l * k * POND.rx; z = POND.z + b / l * k * POND.rz;
  }
  const round = [...TREES.map(t => [t.x, t.z, 0.65]), ...DUMMIES.filter((_, i) => standing[i]).map(d => [...d, 0.6])];
  for (const [a, b, q] of round) {
    const dx = x - a, dz = z - b, l = Math.hypot(dx, dz) || 0.01;
    if (l < q) { x = a + dx / l * q; z = b + dz / l * q; }
  }
  return [x, z];
}

function ground(b) {
  const { right: r, fwd: f } = CAM, up = [0, 1, 0];
  const lay = (du, dv, jit, fn, far = 30, test = near) => {
    for (let v = -far; v < far; v += dv) for (let u = -far; u < far; u += du) {
      const uu = u + (b.rand() - 0.5) * jit * du, vv = v + (b.rand() - 0.5) * jit * dv;
      const x = r[0] * uu + f[0] * vv, z = r[2] * uu + f[2] * vv;
      if (!test(x, z) || inHouse(x, z)) continue;
      const m = fn(x, z);
      if (m) b.glyph([x, m.y ?? 0.01, z], up, m.col, m.row, m.size);
    }
  };
  lay(0.135, 0.29, 0, (x, z) => {
    if (!inYard(x, z) || inPuddle(x, z)) return null;
    const path = Math.abs(x - 3 + (z - 5) * 0.25) < 0.9 ? 0.2 : 0, k = 0.62 + noise(x, z) * 0.12 + path;
    return { row: ROW.ground, col: [k, k * 0.9, k * 1.12], size: 0.2 };
  });
  lay(0.105, 0.2, 0, (x, z) => inPond(x, z) || (inYard(x, z) && inPuddle(x, z)) ? { row: ROW.water, col: [0.2, 0.3, 0.5], size: 0.155 } : null);
  // Дальняя земля и холм: символы крупнее и реже
  lay(0.5, 0.75, 1, (x, z) => {
    const k = 0.4 + noise(x * 0.4, z * 0.4) * 0.16;
    return { row: ROW.grass, col: [k * 0.75, k * 0.95, k * 0.85], size: 0.32, y: hill(x, z) + 0.1 };
  }, 62, (x, z) => !near(x, z) && Math.abs(x) < 34 && z > -48 && z < 36);
  for (let x = -36; x < 36; x += 3) for (let z = -13; z > -49; z -= 3) {
    const q = (a, c) => [a, hill(a, c) - 0.2, c];
    b.quad(q(x, z), q(x + 3, z), q(x + 3, z - 3), q(x, z - 3));
  }
  lay(0.17, 0.25, 1, (x, z) => {
    if (inYard(x, z) || inPond(x, z, 1.05)) return null;
    const k = 0.42 + noise(x * 0.7, z * 0.7) * 0.14;
    return { row: ROW.grass, col: [k * 0.72, k, k * 0.74], size: 0.19 + b.rand() * 0.06, y: 0.04 + b.rand() * 0.12 };
  });
}

function house(b) {
  const { x0, x1, z0, z1, h, ridge } = HOUSE, zm = (z0 + z1) / 2, ez = -2.45, ey = 3.0;
  b.box(x0, 0, z0, x1, h, z1);
  const wood = [0.55, 0.5, 0.62], frame = [0.85, 0.72, 0.62], pane = [1, 0.62, 0.2];
  const wall = (centers, door, off) => (u, v) => {
    const x = u + off;
    for (const c of centers) {
      const dx = Math.abs(x - c), top = v < 1.45 ? 0.95 : Math.sqrt(Math.max(0, 0.9 - (v - 1.45) ** 2));
      if (v > 0.45 && dx < top) {
        const bar = Math.abs(dx - 0.32) < 0.07 || Math.abs(v - 1.4) < 0.08;
        return bar ? { row: ROW.wall, col: [0.5, 0.26, 0.12], glow: 0.35 } : { row: ROW.window, col: pane, glow: 0.8 + 0.2 * Math.sin(c * 9) };
      }
      if (v > 0.3 && dx < top + 0.18) return { row: ROW.fence, col: frame };
    }
    if (door !== null && Math.abs(x - door) < 0.95 && v < 2.2) {
      const edge = Math.abs(x - door) > 0.8 || v > 2.05;
      return { row: ROW.fence, col: edge ? frame : Math.abs(x - door) < 0.07 || Math.abs(v - 1.1) < 0.1 ? [0.55, 0.5, 0.95] : [0.3, 0.24, 0.3] };
    }
    const seam = v % 0.6 < 0.2;
    return { row: ROW.wall, col: seam ? wood : wood.map(q => q * 0.62) };
  };
  b.sheet([x0, 0, z1 + 0.02], [x1 - x0, 0, 0], [0, h, 0], [0, 0, 1], 0.125, 0.19, wall(WINDOWS, DOOR, x0));
  b.sheet([x1 + 0.02, 0, z1], [0, 0, z0 - z1], [0, h, 0], [1, 0, 0], 0.125, 0.19, wall([3.3], null, 0));
  // Веранда и столбы
  b.box(x0 - 0.2, 0, z1, x1 + 0.2, 0.16, -2.7);
  b.sheet([x0 - 0.2, 0.18, z1], [x1 - x0 + 0.4, 0, 0], [0, 0, 0.7], [0, 1, 0], 0.13, 0.2, () => ({ row: ROW.wall, col: [0.6, 0.5, 0.52] }));
  for (let x = x0; x <= x1 + 0.1; x += 4) {
    b.box(x - 0.1, 0, -2.85, x + 0.1, ey, -2.65);
    b.sheet([x - 0.13, 0.1, -2.63], [0.26, 0, 0], [0, ey - 0.1, 0], [0, 0, 1], 0.12, 0.17, () => ({ row: ROW.fence, col: [0.62, 0.55, 0.9] }));
  }
  // Крыша и фронтон
  const X0 = x0 - 0.7, X1 = x1 + 0.7, bz = z0 - 0.95;
  const A = [X0, ey, ez], B = [X1, ey, ez], C = [X1, ridge, zm], D = [X0, ridge, zm];
  b.quad(A, B, C, D); b.quad([X0, ey, bz], [X1, ey, bz], C, D);
  b.tri([x1, h, z0], [x1, h, z1], [x1, ridge - 0.1, zm]);
  const sl = Math.hypot(ridge - ey, zm - ez), n = [0, (ez - zm) / sl, (ridge - ey) / sl];
  b.sheet(A, [X1 - X0, 0, 0], [0, ridge - ey, zm - ez], n, 0.15, 0.24, (u, v) => {
    const edge = v < 0.25 || v > sl - 0.25, tile = Math.floor(v / 0.48) % 2 ? 1 : 0.72;
    return edge ? { row: ROW.fence, col: [0.5, 0.55, 0.85] } : { row: ROW.roof, col: [0.34 * tile, 0.44 * tile, 0.8 * tile], size: 0.22 };
  });
  b.sheet([x1 + 0.02, h, z1], [0, 0, z0 - z1], [0, ridge - h, 0], [1, 0, 0], 0.13, 0.19, (u, v) =>
    Math.abs(u - 3.3) < 3.3 * (1 - v / (ridge - h)) - 0.1 ? { row: ROW.wall, col: [0.36, 0.33, 0.44] } : null);
}

function fence(b) {
  const col = [0.52, 0.47, 0.9], rail = (a, c) => {
    for (const y of [0.42, 0.8]) { b.sheet([a, y, FENCE_Z], [c - a, 0, 0], [0, 0.12, 0], [0, 0, 1], 0.12, 0.12, () => ({ row: ROW.fence, col, size: 0.17 })); b.box(a, y, FENCE_Z - 0.04, c, y + 0.1, FENCE_Z); }
  };
  rail(-17, GATE[0]); rail(GATE[1], 18);
  const posts = [GATE[0], GATE[1]];
  for (let x = -17; x <= 18; x += 1.4) if (x < GATE[0] - 0.5 || x > GATE[1] + 0.5) posts.push(x);
  for (const x of posts) {
    b.box(x - 0.05, 0, FENCE_Z - 0.05, x + 0.05, 1.05, FENCE_Z + 0.05);
    b.sheet([x - 0.08, 0, FENCE_Z + 0.06], [0.16, 0, 0], [0, 1.1, 0], [0, 0, 1], 0.08, 0.12, () => ({ row: ROW.fence, col, size: 0.16 }));
  }
  for (const l of LIGHTS.slice(WINDOWS.length + 1)) {
    const [x, y, z] = l.p, o = { cx: x, cz: z };
    b.lathe(0, 0, 1.3, () => 0.05, () => 0.05, ROW.fence, col, 0.12, o);
    b.lathe(0, 1.3, 1.72, t => 0.1 + 0.08 * Math.sin(t * Math.PI), t => 0.1 + 0.08 * Math.sin(t * Math.PI), ROW.window, [1, 0.72, 0.3], 0.12, { ...o, glow: 1 });
  }
}

function eaves(b) { // красные бумажные фонари под крышей
  for (const x of [-5, -1, 3, 7]) {
    const r = t => 0.06 + 0.13 * Math.sin(t * Math.PI);
    b.lathe(0, 2.05, 2.5, r, r, ROW.window, t => t < 0.12 || t > 0.88 ? [0.6, 0.45, 0.2] : [1, 0.2, 0.12], 0.1, { cx: x, cz: -2.35, glow: 0.95 });
    b.glyph([x, 2.25, -2.3], [0, 1, 0], [0.26, 0.05, 0.03], ROW.halo, 0.22, { glow: 1 });
  }
}

function trees(b) {
  const bark = [0.42, 0.36, 0.42];
  const limb = (a, d, len, r, depth) => {
    const c = a.map((v, i) => v + d[i] * len), n = Math.ceil(len / 0.1);
    for (let i = 0; i < n; i++) for (let k = 0; k < Math.max(1, r * 26); k++) {
      const q = b.rand() * 6.28, rr = r * (1 - i / n * 0.4), nn = [Math.cos(q), 0.1, Math.sin(q)];
      b.glyph(a.map((v, j) => v + d[j] * len * i / n + nn[j] * rr), nn, bark, ROW.fence, 0.15);
    }
    if (r > 0.08) b.box(Math.min(a[0], c[0]) - r * 0.4, a[1], Math.min(a[2], c[2]) - r * 0.4, Math.min(a[0], c[0]) + r * 0.4, c[1], Math.min(a[2], c[2]) + r * 0.4);
    if (depth) for (let k = 0; k < 3; k++) {
      const q = k * 2.1 + b.rand(), e = [d[0] * 0.5 + Math.cos(q) * 0.7, 0.55 + b.rand() * 0.4, d[2] * 0.5 + Math.sin(q) * 0.7], l = Math.hypot(...e);
      limb(c, e.map(v => v / l), len * 0.55, r * 0.55, depth - 1);
    }
  };
  for (const t of TREES) {
    limb([t.x, 0, t.z], [0, 1, 0], t.h * 0.55, 0.2, t.leaf ? 1 : 3);
    if (!t.leaf) continue;
    for (let c = 0; c < 6; c++) {
      const q = c * 1.05, k = c ? 0.6 : 0, o = [t.x + Math.cos(q) * t.r * k, t.h + (c % 2) * 0.7, t.z + Math.sin(q) * t.r * k], R = t.r * 0.62;
      b.lathe(0, o[1] - R * 0.7, o[1] + R * 0.7, v => R * 0.65 * Math.sin(Math.PI * v), v => R * 0.65 * Math.sin(Math.PI * v), ROW.leaf, [0.1, 0.2, 0.18], 0.3, { cx: o[0], cz: o[2] });
      for (let i = 0; i < 420; i++) {
        const y = b.rand() * 2 - 1, a = b.rand() * 6.28, s = Math.sqrt(1 - y * y), n = [s * Math.cos(a), y, s * Math.sin(a)], g = 0.6 + b.rand() * 0.5;
        b.glyph(o.map((v, j) => v + n[j] * R * (0.85 + b.rand() * 0.25)), n, [0.34 * g, 0.82 * g, 0.68 * g], ROW.leaf, 0.2);
      }
    }
  }
}

function props(b) {
  for (let i = 0; i < 26; i++) { // камни вокруг пруда
    const q = i / 26 * 6.28, r = 0.14 + b.rand() * 0.16, x = POND.x + Math.cos(q) * POND.rx * 1.02, z = POND.z + Math.sin(q) * POND.rz * 1.04;
    b.lathe(0, 0, r * 1.3, t => r * Math.sqrt(1 - t * t * 0.96), t => r * Math.sqrt(1 - t * t * 0.96), ROW.hat, [0.45, 0.46, 0.55], 0.12, { cx: x, cz: z });
  }
  for (let i = 0; i < 70; i++) { // цветы в траве
    const x = -18 + b.rand() * 36, z = 6.2 + b.rand() * 12;
    if (!inPond(x, z, 1.3)) for (let k = 0; k < 3; k++) b.glyph([x + b.rand() * 0.3, 0.22, z + b.rand() * 0.3], [0, 1, 0], [1, 0.75, 0.35], ROW.spark, 0.18, { glow: 0.3 });
  }
}

function cottage(b, x, z, w, d, h, lit) {
  const y = hill(x, z - d) - 0.1, y0 = hill(x, z) - 0.6, top = y + h, a = x - w / 2, c = x + w / 2, zm = z - d / 2, r = top + 0.9;
  b.box(a, y0, z - d, c, top, z);
  const win = b.rand() * 9;
  b.sheet([a, y0, z + 0.03], [w, 0, 0], [0, top - y0, 0], [0, 0, 1], 0.2, 0.27, (u, v) => {
    const k = Math.floor(u / (w / 3)), m = Math.abs(u - (k + 0.5) * w / 3), vv = v - (top - y0 - h);
    if (m < 0.3 && vv > h * 0.35 && vv < h * 0.8) return Math.sin(win + k * 2.4) < lit ? { row: ROW.window, col: [1, 0.68, 0.28], glow: 0.85, size: 0.28 } : { row: ROW.wall, col: [0.2, 0.22, 0.34], size: 0.28 };
    return { row: ROW.wall, col: [0.42, 0.36, 0.42], size: 0.28 };
  });
  const A = [a - 0.3, top - 0.1, z + 0.35], B = [c + 0.3, top - 0.1, z + 0.35], C = [c + 0.3, r, zm], D = [a - 0.3, r, zm];
  b.quad(A, B, C, D); b.quad([a - 0.3, top, z - d], [c + 0.3, top, z - d], C, D);
  b.sheet(A, [w + 0.6, 0, 0], [0, r - A[1], zm - A[2]], [0, 0.85, 0.5], 0.24, 0.34, () => ({ row: ROW.roof, col: [0.36, 0.4, 0.62], size: 0.3 }));
  if (b.rand() < 0.6) b.glyph([x, y + h * 0.5, z + 0.5], [0, 1, 0], [0.2, 0.12, 0.05], ROW.halo, 0.32, { glow: 1 });
}
function village(b) {
  for (let k = 0; k < 7; k++) for (let i = 0; i < 9; i++) {
    const x = -29 + i * 7 + (k % 2) * 3.2 + b.rand() * 1.6, z = -17.5 - k * 4.2 - b.rand();
    if (b.rand() < 0.86) cottage(b, x, z, 2.8 + b.rand() * 1.4, 2, 1.5 + b.rand() * 0.6, 0.45);
    const h = 2.6 + b.rand() * 2.2, px = x + 3.3, y = hill(px, z);
    const r = t => 0.5 * Math.sin(Math.PI * (0.12 + 0.86 * t)) * (1.1 - t * 0.6);
    b.lathe(0, y, y + h, r, r, ROW.leaf, [0.2, 0.42, 0.42], 0.26, { cx: px, cz: z });
  }
  for (const [x, z] of [[-26, -6], [-25, 4], [27, -4], [28, 8], [-24, 25], [2, 27], [21, 26]]) cottage(b, x, z, 4.2, 2.8, 2, 0.6);
}

// Дождь, брызги и туман двигает шейдер, здесь только исходные точки.
function weather(b) {
  const up = [0, 1, 0], r = b.rand;
  for (let i = 0; i < 3000; i++) b.glyph([r() * 36, r() * 10, r() * 36], up, [0.36, 0.45, 0.7], ROW.rain, 0.17 + r() * 0.08);
  for (let i = 0; i < 1500; i++) b.glyph([r() * 36, -1, r() * 36], up, [0.5, 0.6, 0.85], ROW.rain, 0.15);
  for (let i = 0; i < 1100; i++) b.glyph([-32 + r() * 64, 0.25 + r() * 0.9, -13 + r() * 40], up, [0.17, 0.18, 0.25], ROW.mist, 0.42);
  for (let i = 0; i < 900; i++) { const x = -32 + r() * 64, z = -14 - r() * 32; b.glyph([x, hill(x, z) + 1 + r() * 2.5, z], up, [0.24, 0.22, 0.27], ROW.mist, 0.5); }
  LIGHTS.forEach((l, i) => b.glyph(l.p, up, l.c.map(c => c * (i < WINDOWS.length + 1 ? 0.2 : 0.3)), ROW.halo, i < WINDOWS.length + 1 ? 0.5 : 0.34, { glow: 1 }));
}

export function buildDummy(b) {
  const straw = [0.95, 0.74, 0.36];
  {
    const bone = 1, o = { bone };
    b.lathe(bone, 0, 0.75, () => 0.045, () => 0.045, ROW.fence, [0.6, 0.45, 0.35], 0.09);
    b.lathe(bone, 0.55, 1.3, t => 0.27 - 0.1 * t + 0.04 * Math.sin(t * 9), t => 0.22 - 0.07 * t, ROW.straw, t => Math.abs(t - 0.4) < 0.07 ? [0.8, 0.25, 0.2] : straw, 0.085);
    b.lathe(bone, 1.32, 1.66, t => 0.17 * Math.sin(Math.PI * (0.1 + 0.8 * t)), t => 0.17 * Math.sin(Math.PI * (0.1 + 0.8 * t)), ROW.straw, straw, 0.08);
    for (let x = -0.62; x <= 0.62; x += 0.05) if (Math.abs(x) > 0.15) for (let k = 0; k < 4; k++) {
      const q = b.rand() * 6.28; b.glyph([x, 1.14 + Math.sin(q) * 0.06, Math.cos(q) * 0.06], [0, Math.sin(q), Math.cos(q)], straw, ROW.straw, 0.09, o);
    }
    b.box(-0.6, 1.1, -0.04, 0.6, 1.18, 0.04, bone);
  }
}

export function buildWorld(b) { ground(b); house(b); fence(b); trees(b); props(b); eaves(b); village(b); weather(b); }
