// Копит два набора данных: символы (точки на поверхностях) и тёмные тела,
// которые закрывают то, что находится за ними.
import { rng } from './math.js';

export const GLYPH_BYTES = 28;
const CELL = 6, FREE = new Set([14, 15]); // дождь и туман шейдер двигает сам

export class Builder {
  constructor(lightAt) { this.g = []; this.s = []; this.lightAt = lightAt; this.rand = rng(7); }

  glyph(p, n, col, row, size, { bone = 0, glow = 0 } = {}) {
    const lit = bone ? [1, 1, 1] : this.lightAt(p, n);
    this.g.push([p, n, col, row, size, bone, glow, lit, this.rand()]);
  }
  tri(a, b, c, bone = 0) { this.s.push(...a, bone, ...b, bone, ...c, bone); }
  quad(a, b, c, d, bone) { this.tri(a, b, c, bone); this.tri(a, c, d, bone); }
  box(x0, y0, z0, x1, y1, z1, bone) {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    for (const [a, b, c, d] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 4, 7, 3], [1, 5, 6, 2], [3, 2, 6, 7], [0, 1, 5, 4]]) this.quad(v[a], v[b], v[c], v[d], bone);
  }
  // Прямоугольник из символов: o — угол, u и v — стороны, fn решает цвет и материал.
  sheet(o, u, v, n, du, dv, fn) {
    const lu = Math.hypot(...u), lv = Math.hypot(...v), nu = Math.round(lu / du), nv = Math.round(lv / dv);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = (i + 0.5) / nu, b = (j + 0.5) / nv, m = fn(a * lu, b * lv);
      if (m) this.glyph(o.map((q, k) => q + u[k] * a + v[k] * b), n, m.col, m.row, m.size ?? 0.2, m);
    }
  }
  // Тело вращения: rx(t), rz(t) — радиусы, t идёт от y0 к y1.
  lathe(bone, y0, y1, rx, rz, row, col, size, { cx = 0, cz = 0, shrink = 0.88, stacks = 5, glow = 0, step = 0.62 } = {}) {
    const h = Math.abs(y1 - y0), rows = Math.max(1, Math.round(h / (size * 0.72)));
    for (let j = 0; j < rows; j++) {
      const t = (j + 0.5) / rows, a = rx(t), b = rz(t), y = y0 + (y1 - y0) * t;
      const cnt = Math.max(3, Math.round(Math.PI * (a + b) / (size * step)));
      const slope = -(rx(Math.min(1, t + 0.05)) - rx(Math.max(0, t - 0.05))) / (0.1 * (y1 - y0));
      for (let i = 0; i < cnt; i++) {
        const q = (i + (j % 2) * 0.5) / cnt * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), l = Math.hypot(1, slope);
        const k = typeof col === 'function' ? col(t, q) : col;
        this.glyph([cx + c * a, y, cz + s * b], [c / l, slope / l, s / l], k, row, size, { bone, glow });
      }
    }
    const N = 12, P = (t, i) => { const q = i / N * Math.PI * 2; return [cx + Math.cos(q) * rx(t) * shrink, y0 + (y1 - y0) * t, cz + Math.sin(q) * rz(t) * shrink]; };
    for (let j = 0; j < stacks; j++) for (let i = 0; i < N; i++) this.quad(P(j / stacks, i), P(j / stacks, i + 1), P((j + 1) / stacks, i + 1), P((j + 1) / stacks, i), bone);
    for (const t of [0, 1]) for (let i = 1; i < N - 1; i++) this.tri(P(t, 0), P(t, i), P(t, i + 1), bone);
  }
  pack() {
    // Порядок: отражаемое в лужах, остальное, затем то, что движется само (дождь, туман) и рисуется всегда.
    // Внутри первых двух частей символы лежат по клеткам карты: клетки за краем экрана видеокарта пропускает.
    const part = g => FREE.has(g[3]) ? 2 : [0, 4, 12].includes(g[3]) || g[0][2] <= -13 ? 1 : 0;
    const keyed = this.g.map(g => { const k = part(g); return { g, k, x: k === 2 ? 0 : Math.floor(g[0][0] / CELL), z: k === 2 ? 0 : Math.floor(g[0][2] / CELL) }; });
    keyed.sort((a, b) => a.k - b.k || a.z - b.z || a.x - b.x);
    const mirrorCount = keyed.filter(q => q.k === 0).length, buf = new ArrayBuffer(keyed.length * GLYPH_BYTES), d = new DataView(buf), cells = [];
    let cell = null;
    keyed.forEach((q, i) => {
      writeGlyph(d, i, ...q.g);
      if (!cell || cell.k !== q.k || cell.x !== q.x || cell.z !== q.z) cells.push(cell = { k: q.k, x: q.x, z: q.z, from: i, count: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
      cell.count++; const p = q.g[0], r = q.g[4] * (q.g[3] === 16 ? 7 : 1) + 0.1; // сияние намного шире своего символа
      for (let n = 0; n < 3; n++) { cell.lo[n] = Math.min(cell.lo[n], p[n] - r); cell.hi[n] = Math.max(cell.hi[n], p[n] + r); }
    });
    return { glyphs: buf, count: keyed.length, mirrorCount, cells: cells.map(c => ({ from: c.from, count: c.count, free: c.k === 2, mid: c.lo.map((v, n) => (v + c.hi[n]) / 2), half: c.lo.map((v, n) => (c.hi[n] - v) / 2) })), solids: new Float32Array(this.s) };
  }
}

const u8 = v => Math.max(0, Math.min(255, Math.round(v * 255)));
export function writeGlyph(d, i, p, n, col, row, size, bone, glow, lit, rand) {
  const o = i * GLYPH_BYTES;
  for (let k = 0; k < 3; k++) {
    d.setFloat32(o + k * 4, p[k], true);
    d.setInt8(o + 12 + k, Math.round(n[k] * 127));
    d.setUint8(o + 16 + k, u8(col[k]));
    d.setUint8(o + 20 + k, u8(lit[k] / 3));
  }
  d.setUint8(o + 15, bone);
  d.setUint8(o + 19, u8(glow));
  d.setUint8(o + 23, u8(size / 0.5));
  d.setUint8(o + 24, row);
  d.setUint8(o + 25, u8(rand));
}
