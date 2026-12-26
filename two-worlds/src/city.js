// Город охотников: площадь с фонтаном, четыре дома, доска заданий и портальная арка. Здесь только вид, стены и жители; торговля — rpg/town.js, гильдии — rpg/guilds.js.
import { ROW } from './glyphs.js';
import { clamp } from './math.js';
import { CAM, MOON } from './camera.js';

const EDGE = { x0: -17.5, x1: 17.5, z0: -4, z1: 11.5 }, WALL = -4.6; // площадь и линия фасадов
export const FOUNTAIN = { x: 1.5, z: 4.6, r: 1.9 }, ARCH = [13.6, 5.4], ROAD = [-1, 10.4];
const HOMES = [
  { shop: 'smith', x0: -17, x1: -11, h: 2.9, ridge: 5.2, roof: [0.62, 0.34, 0.28], wood: [0.6, 0.46, 0.42], pane: [1, 0.42, 0.14], door: -13, wins: [-15.6] },
  { shop: 'trade', x0: -9.4, x1: -4, h: 2.8, ridge: 4.9, roof: [0.36, 0.56, 0.5], wood: [0.6, 0.52, 0.4], pane: [1, 0.72, 0.3], door: -5.4, wins: [-7.9] },
  { shop: 'guild', x0: -2.2, x1: 6.6, h: 3.9, ridge: 7.2, roof: [0.36, 0.4, 0.82], wood: [0.62, 0.56, 0.7], pane: [1, 0.66, 0.24], door: 2.2, wins: [-0.6, 5] },
  { shop: 'brew', x0: 8.4, x1: 14, h: 2.7, ridge: 5.3, roof: [0.5, 0.36, 0.68], wood: [0.46, 0.5, 0.48], pane: [0.42, 1, 0.56], door: 12.6, wins: [10] },
];
// Кто где стоит. board — не человек, а доска
export const PEOPLE = [
  { shop: 'smith', x: -14.4, z: -2.9, yaw: 0.35 }, { shop: 'trade', x: -7, z: -2.7, yaw: 0.2 }, { shop: 'guild', x: 0.9, z: -2.9, yaw: 0.1 }, { shop: 'brew', x: 11.2, z: -2.8, yaw: -0.1 }, { shop: 'board', x: -5.6, z: 4.4, yaw: 0.3 },
];
// Прохожие ходят туда и обратно; line — что скажут, если подойти
export const WALKERS = [
  { model: 'npc_hunter', a: [-13, 2.6], b: [-8.4, 8.6], v: 0.9, line: 'Говорят, после четвёртого портала пятый бывает красным.' },
  { model: 'npc_citizen', a: [4.6, 9.6], b: [10.4, 8.8], v: 0.7, line: 'Раньше по ночам здесь слышно было только фонтан.' },
  { model: 'npc_hunter', a: [7, 0.4], b: [11, 0.6], v: 0.6, line: 'Кузнец Хальга берёт рудой честнее, чем иные золотом.' },
  { model: 'npc_citizen', a: [-3.4, 0], b: [-10, 0.6], v: 0.8, line: 'Мой сын хочет стать охотником. Отговорите его.' },
];
export const walker = (w, t) => { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), T = L / w.v, wait = 2.5, p = t % ((T + wait) * 2), back = p >= T + wait, q = back ? p - T - wait : p, k = Math.min(1, q / T), e = back ? 1 - k : k, d = back ? -1 : 1; return { x: w.a[0] + (w.b[0] - w.a[0]) * e, z: w.a[1] + (w.b[1] - w.a[1]) * e, yaw: Math.atan2((w.b[0] - w.a[0]) * d, (w.b[1] - w.a[1]) * d), run: k < 1 ? w.v / 2.5 : 0, step: k < 1 ? q * w.v * 3.4 : 0 }; };

const LAMPS = [[-10.4, 2.4], [-3, 7.8], [6.4, 7.8], [8.2, 1.8], [-15.8, 7.4], [15.6, 8.4]];
const LIGHTS = [
  ...HOMES.flatMap(q => q.wins.map(x => ({ p: [x, 1.4, WALL + 0.8], c: q.pane, k: 1.5 }))), { p: [2.2, 2.6, WALL + 1], c: [1, 0.7, 0.35], k: 1.6 }, { p: [-13, 1, -3.6], c: [1, 0.4, 0.12], k: 1.6 },
  ...LAMPS.map(([x, z]) => ({ p: [x, 2.1, z], c: [1, 0.72, 0.36], k: 1.5, lamp: true })), { p: [ARCH[0], 1.6, ARCH[1] + 0.5], c: [0.62, 0.5, 1], k: 1.3 }, { p: [FOUNTAIN.x, 1, FOUNTAIN.z], c: [0.4, 0.7, 1], k: 0.9 }, { p: [-5.6, 1.6, 5], c: [1, 0.8, 0.5], k: 0.9 },
];
function glow(p, n) {
  const o = [0, 0, 0];
  for (const l of LIGHTS) { const d = l.p.map((v, i) => v - p[i]), q = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; if (q > 110) continue; const f = n ? 0.35 + 0.65 * Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / (Math.sqrt(q) + 0.01)) : 0.8, a = l.k * f / (1 + q * 0.3); for (let i = 0; i < 3; i++) o[i] += l.c[i] * a; }
  return o;
}
const lightAt = (p, n) => { const m = Math.max(0, n[0] * MOON[0] + n[1] * MOON[1] + n[2] * MOON[2]), o = glow(p, n); return [o[0] + 0.17 + m * 0.28, o[1] + 0.18 + m * 0.33, o[2] + 0.25 + m * 0.48]; };

const PUDDLES = [[-11.6, 5.2, 1.7, 0.9], [-1.4, 1.4, 1.5, 0.7], [7.4, 4.4, 1.6, 0.9], [-7.6, 9.4, 1.4, 0.7], [10.6, 9.6, 1.5, 0.8]];
export const wet = (x, z) => PUDDLES.some(([a, b, rx, rz]) => ((x - a) / rx) ** 2 + ((z - b) / rz) ** 2 < 1 + 0.3 * Math.sin(x * 3.1 + z) + 0.2 * Math.sin(z * 4.7 - x * 1.7));
const inPool = (x, z, k = 1) => (x - FOUNTAIN.x) ** 2 + (z - FOUNTAIN.z) ** 2 < (FOUNTAIN.r * k) ** 2;
const paved = (x, z) => x > EDGE.x0 - 0.5 && x < EDGE.x1 + 0.5 && z > WALL && z < EDGE.z1 || Math.abs(x - ROAD[0]) < 1.6 && z >= EDGE.z1 && z < 24;
const homeAt = (x, z) => z < WALL && z > -10.6 && HOMES.some(q => x > q.x0 && x < q.x1);

const ROUND = [[FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.r + 0.15], ...PEOPLE.map(p => [p.x, p.z, p.shop === 'board' ? 1.05 : 0.45]), ...LAMPS.map(([x, z]) => [x, z, 0.22]), [ARCH[0] - 1.45, ARCH[1], 0.4], [ARCH[0] + 1.45, ARCH[1], 0.4], [-16.3, -2.9, 0.6], [-9, -3.2, 0.55], [9.2, -3.2, 0.6]];
function move(x, z) {
  x = clamp(x, EDGE.x0 + 0.4, EDGE.x1 - 0.4); z = clamp(z, EDGE.z0, EDGE.z1 - 0.45); const r = 0.32;
  for (const [a, b, q] of ROUND) { const dx = x - a, dz = z - b, l = Math.hypot(dx, dz) || 0.01; if (l < q + r) { x = a + dx / l * (q + r); z = b + dz / l * (q + r); } } return [clamp(x, EDGE.x0 + 0.4, EDGE.x1 - 0.4), clamp(z, EDGE.z0, EDGE.z1 - 0.45)];
}

export function cityMap() {
  return { mode: 0, city: true, name: 'Город охотников', start: [ROAD[0], 9], rooms: [], props: [], lightAt, glow, build, wet, move, open: (x, z) => x > EDGE.x0 && x < EDGE.x1 && z > EDGE.z0 && z < EDGE.z1 && !inPool(x, z), roomAt: () => null };
}

// --- Постройка ---
function ground(b) {
  const { right: r, fwd: f } = CAM, up = [0, 1, 0], lay = (du, dv, jit, far, fn) => { for (let v = -far; v < far; v += dv) for (let u = -far; u < far; u += du) { const uu = u + (b.rand() - 0.5) * jit * du, vv = v + (b.rand() - 0.5) * jit * dv, x = r[0] * uu + f[0] * vv, z = r[2] * uu + f[2] * vv, m = homeAt(x, z) ? null : fn(x, z); if (m) b.glyph([x, m.y ?? 0.01, z], up, m.col, m.row, m.size); } };
  lay(0.14, 0.29, 0, 27, (x, z) => {
    if (!paved(x, z) || wet(x, z) || inPool(x, z, 1.05)) return null; const d = Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z), ringed = d < 6.4 && Math.abs(d % 1.6 - 0.8) < 0.13, i = Math.floor(x / 0.9), j = Math.floor(z / 0.9), seam = x / 0.9 - i < 0.1 || z / 0.9 - j < 0.16;
    const k = (0.66 + 0.13 * Math.sin(i * 12.9 + j * 78.2)) * (ringed ? 1.35 : seam ? 0.55 : 1); return { row: ROW.ground, col: [k * 0.98, k * 0.92, k * 1.08], size: 0.2 };
  });
  lay(0.105, 0.2, 0, 22, (x, z) => inPool(x, z, 0.82) || paved(x, z) && wet(x, z) && !inPool(x, z, 1.05) ? { row: ROW.water, col: [0.2, 0.32, 0.52], size: 0.155, y: inPool(x, z) ? 0.42 : 0.01 } : null);
  lay(0.26, 0.38, 1, 40, (x, z) => { if (paved(x, z) || Math.abs(x) > 34 || z < -40 || z > 30) return null; const k = 0.4 + 0.12 * Math.sin(x * 0.9 + Math.sin(z)); return { row: ROW.grass, col: [k * 0.72, k, k * 0.78], size: 0.25, y: 0.05 + b.rand() * 0.1 }; });
  b.quad([-60, -0.05, 40], [60, -0.05, 40], [60, -0.05, -60], [-60, -0.05, -60]);
}
function home(b, q) {
  const { x0, x1, h, ridge } = q, z1 = WALL, z0 = -10.4, zm = (z0 + z1) / 2, ez = z1 + 0.7, ey = h - 0.1, frame = [0.88, 0.74, 0.6]; b.box(x0, 0, z0, x1, h, z1);
  const wall = (wins, door, off) => (u, v) => {
    const x = u + off; for (const c of wins) { const dx = Math.abs(x - c), top = v < 1.6 ? 0.8 : Math.sqrt(Math.max(0, 0.64 - (v - 1.6) ** 2)); if (v > 0.65 && dx < top) return Math.abs(dx - 0.28) < 0.06 || Math.abs(v - 1.45) < 0.08 ? { row: ROW.wall, col: q.pane.map(c => c * 0.45), glow: 0.35 } : { row: ROW.window, col: q.pane, glow: 0.85 }; if (v > 0.5 && dx < top + 0.16) return { row: ROW.fence, col: frame }; }
    if (door !== null && Math.abs(x - door) < 0.8 && v < 2.1) { const e = Math.abs(x - door) > 0.66 || v > 1.95; return { row: ROW.fence, col: e ? frame : Math.abs(x - door) < 0.07 ? q.pane : [0.34, 0.26, 0.28] }; }
    if (h > 3.5 && v > 2.7 && v < 3.4) return Math.floor(x * 1.1) % 2 ? { row: ROW.window, col: q.pane, glow: 0.6 } : { row: ROW.wall, col: q.wood };
    const beam = v % 0.62 < 0.2; return { row: ROW.wall, col: beam ? q.wood : q.wood.map(c => c * 0.6) };
  };
  b.sheet([x0, 0, z1 + 0.02], [x1 - x0, 0, 0], [0, h, 0], [0, 0, 1], 0.125, 0.19, wall(q.wins, q.door, x0)); b.sheet([x1 + 0.02, 0, z1], [0, 0, z0 - z1], [0, h, 0], [1, 0, 0], 0.14, 0.2, wall([2.9], null, 0));
  const X0 = x0 - 0.5, X1 = x1 + 0.5, bz = z0 - 0.6, A = [X0, ey, ez], B = [X1, ey, ez], C = [X1, ridge, zm], D = [X0, ridge, zm]; b.quad(A, B, C, D); b.quad([X0, ey, bz], [X1, ey, bz], C, D); b.tri([x1, h, z0], [x1, h, z1], [x1, ridge - 0.1, zm]);
  const sl = Math.hypot(ridge - ey, zm - ez), n = [0, (ez - zm) / sl, (ridge - ey) / sl]; b.sheet(A, [X1 - X0, 0, 0], [0, ridge - ey, zm - ez], n, 0.16, 0.25, (u, v) => v < 0.25 || v > sl - 0.25 ? { row: ROW.fence, col: q.roof.map(c => Math.min(1, c * 1.5)) } : { row: ROW.roof, col: q.roof.map(c => c * (Math.floor(v / 0.48) % 2 ? 1 : 0.7)), size: 0.22 });
  b.sheet([x1 + 0.02, h, z1], [0, 0, z0 - z1], [0, ridge - h, 0], [1, 0, 0], 0.14, 0.2, (u, v) => { const m = (z1 - z0) / 2; return Math.abs(u - m) < m * (1 - v / (ridge - h)) - 0.1 ? { row: ROW.wall, col: q.wood.map(c => c * 0.7) } : null; });
}
const lantern = (b, x, y, z, col, r = 0.18) => { const f = t => r * 0.4 + r * 0.8 * Math.sin(t * Math.PI); b.lathe(0, y, y + r * 2.6, f, f, ROW.window, t => t < 0.12 || t > 0.88 ? [0.6, 0.45, 0.2] : col, 0.1, { cx: x, cz: z, glow: 0.95 }); b.glyph([x, y + r, z], [0, 1, 0], col.map(c => c * 0.22), ROW.halo, 0.3, { glow: 1 }); };
const post = (b, x, z, h, col = [0.5, 0.46, 0.7], r = 0.06) => b.lathe(0, 0, h, () => r, () => r, ROW.fence, col, 0.12, { cx: x, cz: z });

function signs(b) { // у каждой лавки своя примета
  // Кузнец: горн, наковальня, труба
  b.lathe(0, 0, 0.55, t => 0.3 - 0.12 * Math.sin(t * Math.PI), t => 0.24 - 0.1 * Math.sin(t * Math.PI), ROW.stone, [0.6, 0.62, 0.75], 0.09, { cx: -16.3, cz: -2.9 }); b.box(-16.75, 0.55, -3.08, -15.85, 0.74, -2.72); b.sheet([-16.8, 0.76, -2.7], [1, 0, 0], [0, 0, -0.4], [0, 1, 0], 0.09, 0.1, () => ({ row: ROW.stone, col: [0.85, 0.88, 1] })); b.sheet([-16.8, 0.55, -2.68], [1, 0, 0], [0, 0.2, 0], [0, 0, 1], 0.09, 0.1, () => ({ row: ROW.stone, col: [0.7, 0.72, 0.86] }));
  b.lathe(0, 4, 6.2, () => 0.42, () => 0.42, ROW.stone, [0.5, 0.42, 0.44], 0.18, { cx: -15.8, cz: -7.6 }); for (let i = 0; i < 40; i++) b.glyph([-15.8 + (b.rand() - 0.5) * (0.4 + i * 0.05), 6.3 + i * 0.07, -7.6 + (b.rand() - 0.5) * 0.6], [0, 1, 0], [0.2, 0.18, 0.2], ROW.mist, 0.34);
  // Торговец: полосатый навес, ящики
  b.sheet([-9.2, 2, WALL + 1.5], [4.6, 0, 0], [0, 0.55, -1.4], [0, 0.93, 0.36], 0.13, 0.18, u => ({ row: ROW.cloth, col: Math.floor(u / 0.46) % 2 ? [0.95, 0.85, 0.62] : [0.9, 0.3, 0.24] })); b.quad([-9.2, 1.98, WALL + 1.5], [-4.6, 1.98, WALL + 1.5], [-4.6, 2.53, WALL + 0.1], [-9.2, 2.53, WALL + 0.1]); post(b, -9.1, WALL + 1.45, 2, [0.66, 0.5, 0.36]); post(b, -4.7, WALL + 1.45, 2, [0.66, 0.5, 0.36]);
  for (const [x, z, k] of [[-9.3, -3.4, 0.5], [-8.7, -3.2, 0.4]]) { b.box(x - k / 2, 0, z - k / 2, x + k / 2, k, z + k / 2); b.sheet([x - k / 2, 0, z + k / 2 + 0.02], [k, 0, 0], [0, k, 0], [0, 0, 1], 0.09, 0.11, () => ({ row: ROW.fence, col: [0.75, 0.56, 0.34] })); b.sheet([x - k / 2, k + 0.02, z + k / 2], [k, 0, 0], [0, 0, -k], [0, 1, 0], 0.09, 0.1, () => ({ row: ROW.jelly, col: b.rand() < 0.5 ? [1, 0.5, 0.25] : [0.5, 0.95, 0.4], size: 0.16 })); }
  // Гильдия: знамёна и крыльцо
  for (const x of [0.4, 4]) { b.quad([x - 0.42, 1.5, WALL + 0.1], [x + 0.42, 1.5, WALL + 0.1], [x + 0.42, 3.7, WALL + 0.1], [x - 0.42, 3.7, WALL + 0.1]); b.sheet([x - 0.42, 1.5, WALL + 0.13], [0.84, 0, 0], [0, 2.2, 0], [0, 0, 1], 0.1, 0.13, (u, v) => v < 0.3 && Math.abs(u - 0.42) > v * 1.4 ? null : Math.abs(u - 0.42) + Math.abs(v - 1.2) * 0.7 < 0.26 ? { row: ROW.rune, col: [1, 0.85, 0.4], glow: 0.7 } : { row: ROW.cloth, col: u < 0.09 || u > 0.75 ? [1, 0.8, 0.4] : [0.42, 0.26, 0.85] }); }
  b.box(0.8, 0, WALL, 3.6, 0.14, WALL + 0.8); b.sheet([0.8, 0.16, WALL + 0.8], [2.8, 0, 0], [0, 0, -0.8], [0, 1, 0], 0.13, 0.19, () => ({ row: ROW.stone, col: [0.75, 0.72, 0.85] }));
  // Алхимик: большая колба с зелёным светом
  b.lathe(0, 0, 0.4, () => 0.34, () => 0.34, ROW.stone, [0.5, 0.48, 0.56], 0.1, { cx: 9.2, cz: -3.2 }); b.lathe(0, 0.4, 1.5, t => t < 0.62 ? 0.4 * Math.sin((0.12 + t * 1.25) * Math.PI) + 0.05 : 0.12, t => t < 0.62 ? 0.4 * Math.sin((0.12 + t * 1.25) * Math.PI) + 0.05 : 0.12, ROW.jelly, t => t < 0.5 ? [0.3, 1, 0.5] : [0.7, 0.9, 1], 0.09, { cx: 9.2, cz: -3.2, glow: 0.7 }); b.glyph([9.2, 0.8, -3], [0, 1, 0], [0.06, 0.24, 0.12], ROW.halo, 0.34, { glow: 1 });
  for (const [x, c] of [[-11.6, [1, 0.4, 0.15]], [-3.8, [1, 0.75, 0.35]], [-1.6, [1, 0.25, 0.15]], [6, [1, 0.25, 0.15]], [8.7, [0.4, 1, 0.55]], [13.6, [0.4, 1, 0.55]]]) lantern(b, x, 2.05, WALL + 0.72, c);
}
function square(b) {
  const F = FOUNTAIN, side = t => F.r * (0.98 + 0.06 * Math.sin(t * Math.PI)); b.lathe(0, 0, 0.5, side, side, ROW.stone, [0.72, 0.74, 0.88], 0.12, { cx: F.x, cz: F.z, shrink: 0.7 });
  for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; b.glyph([F.x + Math.cos(a) * F.r * 0.93, 0.52, F.z + Math.sin(a) * F.r * 0.93], [0, 1, 0], [0.8, 0.82, 0.95], ROW.stone, 0.17); }
  b.lathe(0, 0.3, 1.7, t => 0.2 + 0.1 * Math.cos(t * 7), t => 0.2 + 0.1 * Math.cos(t * 7), ROW.stone, [0.75, 0.76, 0.9], 0.1, { cx: F.x, cz: F.z }); b.lathe(0, 1.6, 1.85, t => 0.3 + 0.4 * t, t => 0.3 + 0.4 * t, ROW.stone, [0.8, 0.82, 0.95], 0.1, { cx: F.x, cz: F.z });
  for (let i = 0; i < 260; i++) { const a = i * 2.4, t = b.rand(); b.glyph([F.x + Math.cos(a) * (0.7 + t * 0.55), 1.8 - t * t * 1.35, F.z + Math.sin(a) * (0.7 + t * 0.55)], [Math.cos(a), 0.3, Math.sin(a)], [0.55, 0.8, 1], ROW.bubble, 0.1, { glow: 0.5 }); }
  for (const [x, z] of LAMPS) { post(b, x, z, 1.95); lantern(b, x, 1.9, z, [1, 0.74, 0.36], 0.2); }
  // Доска заданий: листы бумаги под козырьком
  const B = PEOPLE.at(-1), wide = 0.95; post(b, B.x - wide, B.z, 2, [0.7, 0.52, 0.36], 0.08); post(b, B.x + wide, B.z, 2, [0.7, 0.52, 0.36], 0.08); b.box(B.x - wide, 0.7, B.z - 0.05, B.x + wide, 1.85, B.z + 0.02);
  b.sheet([B.x - wide, 0.7, B.z + 0.05], [wide * 2, 0, 0], [0, 1.15, 0], [0, 0, 1], 0.09, 0.12, (u, v) => { const c = u % 0.62, d = v % 0.56; return c > 0.1 && c < 0.52 && d > 0.09 && d < 0.47 ? { row: ROW.sym, col: Math.floor(u / 0.62) === 1 && v > 0.56 ? [1, 0.78, 0.4] : [0.95, 0.92, 0.8], size: 0.14, glow: 0.25 } : { row: ROW.fence, col: [0.5, 0.36, 0.26] }; });
  b.quad([B.x - 1.2, 2, B.z + 0.4], [B.x + 1.2, 2, B.z + 0.4], [B.x + 1.2, 2.3, B.z - 0.2], [B.x - 1.2, 2.3, B.z - 0.2]); b.sheet([B.x - 1.2, 2, B.z + 0.4], [2.4, 0, 0], [0, 0.3, -0.6], [0, 0.9, 0.4], 0.13, 0.17, () => ({ row: ROW.roof, col: [0.5, 0.42, 0.66] }));
  // Портальная арка
  for (const s of [-1, 1]) b.lathe(0, 0, 2.7, t => 0.34 - 0.08 * Math.sin(t * Math.PI), t => 0.34 - 0.08 * Math.sin(t * Math.PI), ROW.stone, (t, q) => Math.sin(q * 5 + t * 20) > 0.7 ? [0.7, 0.6, 1] : [0.6, 0.6, 0.74], 0.12, { cx: ARCH[0] + s * 1.45, cz: ARCH[1] });
  for (let i = 0; i < 260; i++) { const a = Math.PI * b.rand(), r = 1.45 + (b.rand() - 0.5) * 0.4; b.glyph([ARCH[0] + Math.cos(a) * r, 2.65 + Math.sin(a) * r * 0.55, ARCH[1] + (b.rand() - 0.5) * 0.4], [Math.cos(a), Math.sin(a), 0.4], b.rand() < 0.2 ? [0.8, 0.65, 1] : [0.62, 0.62, 0.76], ROW.stone, 0.16); }
  for (let i = 0; i < 120; i++) { const a = i / 120 * 6.283; b.glyph([ARCH[0] + Math.cos(a) * 2.3, 0.03, ARCH[1] + 0.6 + Math.sin(a) * 1.7], [0, 1, 0], [0.6, 0.5, 1], ROW.rune, 0.17, { glow: 0.5 }); }
  // Ограда на юге с проходом к дороге домой
  const col = [0.52, 0.47, 0.9]; for (const [a, c] of [[EDGE.x0, ROAD[0] - 1.6], [ROAD[0] + 1.6, EDGE.x1]]) { for (const y of [0.42, 0.8]) b.sheet([a, y, EDGE.z1], [c - a, 0, 0], [0, 0.12, 0], [0, 0, 1], 0.13, 0.12, () => ({ row: ROW.fence, col, size: 0.17 })); for (let x = a; x <= c + 0.01; x += (c - a) / Math.round((c - a) / 1.5)) post(b, x, EDGE.z1, 1.1, col); }
  for (const s of [-1, 1]) { post(b, ROAD[0] + s * 1.6, EDGE.z1, 2.1, col, 0.09); lantern(b, ROAD[0] + s * 1.6, 2, EDGE.z1, [1, 0.3, 0.16], 0.2); }
}
function around(b) { // дальние дома, деревья и дождь
  for (let k = 0; k < 5; k++) for (let i = 0; i < 10; i++) {
    const x = -32 + i * 7 + (k % 2) * 3 + b.rand() * 1.6, z = -15 - k * 4.6 - b.rand(), w = 3 + b.rand() * 1.4, h = 2 + k * 0.35 + b.rand() * 1.2, a = x - w / 2, c = x + w / 2, on = b.rand() * 9; b.box(a, 0, z - 2.4, c, h, z);
    b.sheet([a, 0, z + 0.03], [w, 0, 0], [0, h, 0], [0, 0, 1], 0.2, 0.27, (u, v) => { const j = Math.floor(u / (w / 3)), f = Math.floor(v / 1.2); return Math.abs(u - (j + 0.5) * w / 3) < 0.28 && v % 1.2 > 0.4 && v % 1.2 < 0.95 && Math.sin(on + j * 2.4 + f) < 0.4 ? { row: ROW.window, col: [1, 0.68, 0.28], glow: 0.8, size: 0.27 } : { row: ROW.wall, col: [0.42, 0.37, 0.46], size: 0.27 }; });
    const A = [a - 0.3, h - 0.1, z + 0.3], r = h + 1; b.quad(A, [c + 0.3, h - 0.1, z + 0.3], [c + 0.3, r, z - 1.2], [a - 0.3, r, z - 1.2]); b.quad([a - 0.3, h, z - 2.6], [c + 0.3, h, z - 2.6], [c + 0.3, r, z - 1.2], [a - 0.3, r, z - 1.2]); b.sheet(A, [w + 0.6, 0, 0], [0, r - A[1], -1.5], [0, 0.85, 0.5], 0.24, 0.32, () => ({ row: ROW.roof, col: [0.36, 0.4, 0.62], size: 0.29 }));
  }
  for (const [x, z, h] of [[-20.5, 0, 4], [-20, 8, 3.4], [20.5, -3, 4.2], [20.6, 7, 3.6], [-9, 15.5, 3.2], [8, 16, 3.6]]) { const r = t => 1.5 * Math.sin(Math.PI * (0.12 + 0.86 * t)) * (1.1 - t * 0.6); post(b, x, z, 1, [0.42, 0.36, 0.42], 0.16); b.lathe(0, 0.8, h + 1, r, r, ROW.leaf, (t, q) => { const k = 0.6 + 0.4 * Math.sin(q * 5 + t * 14); return [0.28 * k, 0.62 * k, 0.5 * k]; }, 0.2, { cx: x, cz: z }); }
  const up = [0, 1, 0], r = b.rand; for (let i = 0; i < 2600; i++) b.glyph([r() * 36, r() * 10, r() * 36], up, [0.36, 0.45, 0.7], ROW.rain, 0.17 + r() * 0.08); for (let i = 0; i < 1200; i++) b.glyph([r() * 36, -1, r() * 36], up, [0.5, 0.6, 0.85], ROW.rain, 0.15); for (let i = 0; i < 800; i++) b.glyph([-30 + r() * 60, 0.25 + r() * 0.9, -13 + r() * 34], up, [0.16, 0.17, 0.24], ROW.mist, 0.42);
  for (const l of LIGHTS) b.glyph(l.p, up, l.c.map(c => c * 0.2), ROW.halo, 0.42, { glow: 1 });
}
function build(b) { ground(b); for (const q of HOMES) home(b, q); signs(b); square(b); around(b); }
