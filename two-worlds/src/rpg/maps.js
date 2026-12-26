// Карты: ночной двор и подземелья, которые каждый раз строятся заново.
import { ROW } from '../glyphs.js';
import { CAM } from '../camera.js';
import { clamp } from '../math.js';
import { buildWorld, lightAt as yardLight, pointLight as yardGlow, collide as yardCollide, DUMMIES } from '../world.js';
import { DUNGEONS } from './data.js';
import { DUNGEON } from './balance.js';

export const GATE = [-8.2, 0.2];
export function yardMap() {
  return {
    mode: 0, start: [-0.5, 1.6], rooms: [], props: [], lightAt: yardLight, glow: yardGlow, build: buildWorld, dummies: DUMMIES,
    move: (x, z, ox, oz) => yardCollide(x, z, oz, DUMMIES.map(() => true)), open: (x, z) => x > -11 && x < 14 && z > -2 && z < 4.8, roomAt: () => null,
  };
}

const CX = 17, CZ = 15, H = 2.3;
export function dungeonMap(rank, trial = false, red = false, look = null) { // trial — только вход и комната стража
  const D = look ? { ...DUNGEONS[rank], ...look, rooms: trial ? 2 : DUNGEONS[rank].rooms } : trial ? { ...DUNGEONS[rank], name: 'Зал испытания', rooms: 2 } : red ? { ...DUNGEONS[rank], name: 'Красный портал', rooms: DUNGEONS[rank].rooms + 1, floor: [0.6, 0.34, 0.36], wall: [0.66, 0.24, 0.28], torch: [1, 0.2, 0.15] } : DUNGEONS[rank], R = Math.random, ri = (a, b) => a + Math.floor(R() * (b - a + 1)), dirs = [[1, 0], [0, -1], [-1, 0], [0, 1]];
  // 1. Путь комнат без самопересечений, затем боковые и секретная
  let rooms, used;
  const key = (a, b) => a + ',' + b;
  for (let ok = false; !ok;) {
    rooms = [{ gx: 0, gz: 0, type: 'start' }]; used = new Set([key(0, 0)]); ok = true;
    for (let i = 1; i < D.rooms && ok; i++) {
      const p = rooms.at(-1), free = dirs.filter(([a, b]) => !used.has(key(p.gx + a, p.gz + b)));
      if (!free.length) { ok = false; break; }
      const [a, b] = free[Math.floor(R() * free.length)], r = { gx: p.gx + a, gz: p.gz + b, from: p, type: i === D.rooms - 1 ? 'boss' : 'fight' };
      used.add(key(r.gx, r.gz)); rooms.push(r);
    }
  }
  const main = rooms.slice();
  // Боковые: чем выше ранг, тем их больше. vault — за дверью с ключом, shrine и trial — алтари, rare — редкая сокровищница
  const side = trial ? [] : ['treasure', 'secret', R() < 0.5 ? 'shrine' : 'trial', ...rank > 0 ? ['vault'] : [], ...rank > 2 ? ['secret', 'shrine'] : [], ...R() < DUNGEON.rare ? ['rare'] : []];
  for (const type of side) {
    const spots = main.slice(0, -1).flatMap(p => dirs.map(([a, b]) => ({ gx: p.gx + a, gz: p.gz + b, from: p, type }))).filter(s => !used.has(key(s.gx, s.gz)));
    if (spots.length) { const s = spots[Math.floor(R() * spots.length)]; used.add(key(s.gx, s.gz)); rooms.push(s); }
  }
  main.slice(1, -1).sort(() => R() - 0.5).slice(0, 1 + (rank > 2 ? 1 : 0) + (red ? 1 : 0)).forEach(r => { r.type = 'elite'; });

  // 2. Клетки пола
  const x0 = Math.min(...rooms.map(r => r.gx)) * CX - 10, z0 = Math.min(...rooms.map(r => r.gz)) * CZ - 10;
  const W = Math.max(...rooms.map(r => r.gx)) * CX + 11 - x0, L = Math.max(...rooms.map(r => r.gz)) * CZ + 11 - z0, tiles = new Uint8Array(W * L);
  const tile = (i, j) => i >= x0 && j >= z0 && i < x0 + W && j < z0 + L ? tiles[(j - z0) * W + i - x0] : 0;
  const carve = (a, b, c, d) => { for (let j = b; j < d; j++) for (let i = a; i < c; i++) tiles[(j - z0) * W + i - x0] = 1; };
  const doors = [], blocks = [];
  rooms.forEach((r, n) => {
    r.id = n; r.x = r.gx * CX; r.z = r.gz * CZ; r.seen = false;
    [r.hw, r.hh] = r.type === 'boss' ? [7, 6] : ['secret', 'treasure', 'vault', 'rare'].includes(r.type) ? [3, 3] : r.type === 'shrine' ? [3, 3] : r.type === 'start' ? [4, 4] : [ri(5, 6), ri(4, 5)];
    carve(r.x - r.hw, r.z - r.hh, r.x + r.hw, r.z + r.hh);
    if (!r.from) return;
    const p = r.from, a = [Math.min(p.x, r.x), Math.max(p.x, r.x)], b = [Math.min(p.z, r.z), Math.max(p.z, r.z)];
    if (p.x !== r.x) carve(a[0], p.z - 1, a[1], p.z + 2); else carve(p.x - 1, b[0], p.x + 2, b[1]);
    const kind = r.type === 'vault' ? 'lock' : red && r.type === 'boss' ? 'seal' : ''; if (r.type === 'secret' || kind) { const sx = Math.sign(r.x - p.x), sz = Math.sign(r.z - p.z); doors.push({ x: p.x + sx * (p.hw + 0.5) + (sz ? 0.5 : 0), z: p.z + sz * (p.hh + 0.5) + (sx ? 0.5 : 0), side: !!sx, hp: 3, room: r, kind }); }
  });
  for (const r of rooms) if (['fight', 'elite', 'boss'].includes(r.type) && R() < 0.8) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) blocks.push([r.x + a * (r.hw - 2.2), r.z + b * (r.hh - 1.9), 0.42]);

  // 3. Факелы на дальних стенах
  const lights = [];
  for (const r of rooms) for (let x = r.x - r.hw + 1.5; x < r.x + r.hw; x += r.type === 'boss' ? 3.6 : 4.2) if (!tile(Math.floor(x), r.z - r.hh - 1)) lights.push({ p: [x, 1.55, r.z - r.hh + 0.2], c: r.type === 'boss' ? [1, 0.3, 0.25] : r.type === 'vault' || r.type === 'rare' ? [1, 0.8, 0.3] : r.type === 'shrine' ? [0.4, 0.9, 0.8] : r.type === 'secret' ? [0.6, 0.5, 1] : D.torch, k: 1.5 });
  const glow = (p, n) => {
    const o = [0, 0, 0];
    for (const l of lights) {
      const dx = l.p[0] - p[0], dz = l.p[2] - p[2], q = dx * dx + dz * dz; if (q > 90) continue;
      const dy = l.p[1] - p[1], e = q + dy * dy, f = n ? 0.4 + 0.6 * Math.max(0, (dx * n[0] + dy * n[1] + dz * n[2]) / (Math.sqrt(e) + 0.01)) : 0.8, a = l.k * f / (1 + e * 0.24);
      for (let i = 0; i < 3; i++) o[i] += l.c[i] * a;
    }
    return o;
  };
  const lightAt = (p, n) => { const o = glow(p, n), m = 0.29 + 0.18 * Math.max(0, n[1]); return [o[0] + m, o[1] + m, o[2] + m * 1.25]; };

  function build(b) {
    const { right: r, fwd: f } = CAM, U = (Math.max(W, L) + 20) * 0.75, mx = x0 + W / 2, mz = z0 + L / 2;
    for (let v = -U; v < U; v += 0.3) for (let u = -U; u < U; u += 0.16) {
      const x = mx + r[0] * u + f[0] * v, z = mz + r[2] * u + f[2] * v, i = Math.floor(x), j = Math.floor(z);
      if (!tile(i, j)) continue;
      const seam = x - i < 0.1 || z - j < 0.17, k = (0.78 + 0.22 * Math.sin(i * 12.9 + j * 78.2)) * (seam ? 0.5 : 1);
      b.glyph([x, 0.01, z], [0, 1, 0], D.floor.map(c => c * k), ROW.ground, 0.21);
    }
    const face = (o, u, n) => b.sheet(o, u, [0, H, 0], n, 0.14, 0.2, (a, h) => ({ row: ROW.wall, col: D.wall.map(c => c * (h % 0.6 < 0.2 ? 0.5 : h > H - 0.25 ? 1.3 : 0.9)) }));
    const cap = (o, u, v) => b.sheet(o, u, v, [0, 1, 0], 0.15, 0.22, () => ({ row: ROW.stone, col: D.wall.map(c => c * 0.75) }));
    for (let j = z0; j < z0 + L; j++) for (let i = x0; i < x0 + W; i++) if (tile(i, j)) {
      if (!tile(i, j - 1)) { b.box(i, 0, j - 0.5, i + 1, H, j); face([i, 0, j + 0.02], [1, 0, 0], [0, 0, 1]); cap([i, H + 0.02, j], [1, 0, 0], [0, 0, -0.5]); }
      if (!tile(i - 1, j)) { b.box(i - 0.5, 0, j, i, H, j + 1); face([i + 0.02, 0, j + 1], [0, 0, -1], [1, 0, 0]); cap([i - 0.5, H + 0.02, j + 1], [0.5, 0, 0], [0, 0, -1]); }
      if (!tile(i, j + 1)) { b.box(i, -0.4, j + 1, i + 1, 0.2, j + 1.35); cap([i, 0.22, j + 1.35], [1, 0, 0], [0, 0, -0.35]); }
      if (!tile(i + 1, j)) { b.box(i + 1, -0.4, j, i + 1.35, 0.2, j + 1); cap([i + 1, 0.22, j + 1], [0.35, 0, 0], [0, 0, -1]); }
    }
    for (const [x, z] of blocks) b.lathe(0, 0, 1.9, t => 0.36 - 0.06 * Math.sin(t * Math.PI), t => 0.36 - 0.06 * Math.sin(t * Math.PI), ROW.stone, (t, q) => t < 0.08 || t > 0.92 ? D.wall.map(c => c * 1.4) : D.wall.map(c => c * (Math.sin(q * 9) > 0 ? 1 : 0.6)), 0.14, { cx: x, cz: z });
    for (const l of lights) {
      const [x, y, z] = l.p;
      for (let i = 0; i < 16; i++) b.glyph([x + (b.rand() - 0.5) * 0.16, y - 0.5 + i * 0.03, z], [0, 0, 1], [0.5, 0.36, 0.26], ROW.fence, 0.12);
      for (let i = 0; i < 26; i++) { const t = b.rand(), q = b.rand() * 6.28; b.glyph([x + Math.cos(q) * 0.13 * (1 - t), y + t * 0.42, z + Math.sin(q) * 0.1], [0, 0, 1], l.c, ROW.window, 0.13, { glow: 1 }); }
      b.glyph(l.p, [0, 1, 0], l.c.map(c => c * 0.24), ROW.halo, 0.36, { glow: 1 });
    }
    for (const q of rooms) for (let i = 0; i < 14; i++) { const x = q.x + (b.rand() * 2 - 1) * (q.hw - 0.5), z = q.z + (b.rand() * 2 - 1) * (q.hh - 0.5); b.glyph([x, 0.06, z], [0, 1, 0], [0.7, 0.68, 0.6], ROW.hat, 0.13 + b.rand() * 0.08); }
    for (let i = 0; i < 700; i++) { const q = rooms[i % rooms.length]; b.glyph([q.x + (b.rand() * 2 - 1) * q.hw, 0.2 + b.rand() * 1.4, q.z + (b.rand() * 2 - 1) * q.hh], [0, 1, 0], D.torch.map(c => c * 0.16), ROW.mist, 0.3); }
  }

  const free = (x, z, r) => tile(Math.floor(x - r), Math.floor(z - r)) && tile(Math.floor(x + r), Math.floor(z - r)) && tile(Math.floor(x - r), Math.floor(z + r)) && tile(Math.floor(x + r), Math.floor(z + r))
    && !doors.some(d => d.hp > 0 && Math.abs(x - d.x) < (d.side ? 0.5 : 1.5) + r && Math.abs(z - d.z) < (d.side ? 1.5 : 0.5) + r);
  function move(x, z, ox, oz, r = 0.32) {
    if (!free(x, oz, r)) x = ox; if (!free(x, z, r)) z = oz;
    for (const [a, b, q] of blocks) { const dx = x - a, dz = z - b, l = Math.hypot(dx, dz) || 0.01; if (l < q + r) { const nx = a + dx / l * (q + r), nz = b + dz / l * (q + r); if (free(nx, nz, 0.1)) { x = nx; z = nz; } } }
    return [x, z];
  }
  const roomAt = (x, z) => rooms.find(r => Math.abs(x - r.x) <= r.hw && Math.abs(z - r.z) <= r.hh) ?? null;
  const spot = (r, m = 1.2) => { for (let i = 0; i < 40; i++) { const x = r.x + (R() * 2 - 1) * (r.hw - m), z = r.z + (R() * 2 - 1) * (r.hh - m); if (blocks.every(q => Math.hypot(q[0] - x, q[1] - z) > 1)) return [x, z]; } return [r.x, r.z]; };
  return { mode: 2, rank, red, name: D.name, start: [0, 1], rooms, doors, blocks, lightAt, glow, build, move, open: (x, z) => free(x, z, 0.3), roomAt, spot, bounds: [x0, z0, W, L], clampTo: (r, x, z) => [clamp(x, r.x - r.hw + 0.8, r.x + r.hw - 0.8), clamp(z, r.z - r.hh + 0.8, r.z + r.hh - 0.8)] };
}
