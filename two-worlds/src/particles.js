// Искры, след клинка, солома, светлячки: те же символы, но живут недолго.
import { ROW } from './glyphs.js';
import { GLYPH_BYTES, writeGlyph } from './builder.js';

export const MAX = 7000;
const UP = [0, 1, 0], ONE = [1, 1, 1], R = (a = 1) => (Math.random() - 0.5) * 2 * a;

export class Particles {
  constructor() { this.list = []; this.thin = 1; this.data = new DataView(new ArrayBuffer(MAX * GLYPH_BYTES)); }
  add(p, v, life, row, col, size, o = {}) { if (this.list.length < 3200 * this.thin && (this.thin === 1 || Math.random() < this.thin)) this.list.push({ p, v, life, age: 0, row, col, size, g: 0, drag: 1, r: Math.random(), glow: 1, ...o }); }
  spark(p, k = 1) { this.add([...p], [R(k), Math.random() * 1.6 * k, R(k)], 0.4 + Math.random() * 0.6, ROW.spark, Math.random() < 0.5 ? [1, 0.72, 0.12] : [1, 0.4, 0.08], 0.09 + Math.random() * 0.06, { g: 3.5 }); }
  trail(p) { this.add([...p], [R(0.1), R(0.1), R(0.1)], 0.16 + Math.random() * 0.12, ROW.blade, [1, 0.66, 0.58], 0.085); }
  burst(x, z, dx, dz) {
    for (let i = 0; i < 230; i++) {
      const h = 0.4 + Math.random() * 1.25;
      this.add([x + R(0.25), h, z + R(0.2)], [dx * (1 + Math.random() * 4) + R(1.6), Math.random() * 3.4, dz * (1 + Math.random() * 4) + R(1.6)], 0.8 + Math.random() * 1.3, ROW.straw, [0.95, 0.72, 0.34], 0.08 + Math.random() * 0.04, { g: 8, glow: 0.35, drag: 1.6 });
    }
    for (let i = 0; i < 40; i++) this.spark([x + R(0.2), 0.8 + Math.random() * 0.6, z + R(0.2)], 2.4);
  }
  splash(x, z) { for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, v = 0.6 + Math.random() * 1.1; this.add([x, 0.06, z], [Math.cos(a) * v, 0.8 + Math.random() * 1.5, Math.sin(a) * v], 0.3 + Math.random() * 0.25, ROW.spark, [0.5, 0.64, 0.95], 0.075, { g: 7, glow: 0.7 }); } }
  // Символ на один кадр поверх частиц: рыбы, жемчуг.
  once(i, p, row, col, size, glow, r) { if (i < MAX) writeGlyph(this.data, i, p, UP, col, row, size, 0, glow, ONE, r); return Math.min(MAX, i + 1); }
  firefly(x, z) { this.add([x + R(9), 0.4 + Math.random() * 1.6, z + R(9)], [R(0.3), R(0.12), R(0.3)], 3 + Math.random() * 3, ROW.spark, [0.75, 1, 0.45], 0.12, { fly: true, drag: 0 }); }
  update(dt) {
    for (const q of this.list) {
      q.age += dt; q.v[1] -= q.g * dt;
      const k = Math.exp(-q.drag * dt);
      for (let i = 0; i < 3; i++) { q.v[i] *= k; q.p[i] += q.v[i] * dt; }
      if (q.p[1] < 0.04) { q.p[1] = 0.04; q.v[1] *= -0.35; q.v[0] *= 0.5; q.v[2] *= 0.5; }
    }
    this.list = this.list.filter(q => q.age < q.life);
    this.list.forEach((q, i) => {
      const t = q.age / q.life, f = q.fly ? Math.sin(t * Math.PI) * (0.55 + 0.45 * Math.sin(q.age * 5 + q.r * 9)) : 1 - t * t;
      writeGlyph(this.data, i, q.p, UP, q.col.map(c => c * f), q.row, q.size, 0, q.glow, ONE, (q.r + q.age * 2) % 1);
    });
    return this.list.length;
  }
}
