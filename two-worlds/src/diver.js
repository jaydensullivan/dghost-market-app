// Водолаз в медном шлеме с фонарём. Стоя парит, на ходу ложится в воду и гребёт.
import { ROW } from './glyphs.js';
import { T, RX, RY, RZ, S, chain, apply, clamp, mix } from './math.js';

const B = { body: 1, shinL: 2, head: 3, armL: 4, foreL: 5, armR: 6, foreR: 7, lamp: 8, legL: 9, legR: 10, shinR: 11 };
export const DIVER_BONES = 12;
const ball = r => t => r * Math.sin(Math.PI * (0.06 + 0.88 * t));

export function buildDiver(b) {
  const suit = [0.95, 0.86, 0.62], seam = [0.7, 0.56, 0.36], copper = [1, 0.58, 0.28], glass = [0.6, 1, 0.92], g = 0.068;
  const tube = (bone, y0, y1, r0, r1, col = suit) => b.lathe(bone, y0, y1, t => mix(r0, r1, t), t => mix(r0, r1, t), ROW.cloth, col, g);
  b.lathe(B.body, -0.06, 0.5, t => 0.2 + 0.05 * Math.sin(t * 2.6), t => 0.16 + 0.04 * Math.sin(t * 2.6), ROW.cloth, t => t > 0.12 && t < 0.28 ? [0.6, 0.34, 0.2] : suit, g);
  b.lathe(B.body, 0.46, 0.58, t => 0.28 - 0.1 * t, t => 0.23 - 0.07 * t, ROW.stone, copper, 0.06, { stacks: 2 });
  for (const x of [-0.1, 0.1]) b.lathe(B.body, 0.04, 0.5, ball(0.1), ball(0.1), ROW.stone, [0.45, 0.7, 0.78], 0.06, { cx: x, cz: -0.25 });
  b.lathe(B.head, -0.02, 0.42, ball(0.235), ball(0.235), ROW.stone, (t, q) => Math.abs(t - 0.5) < 0.05 ? [1, 0.8, 0.5] : copper, 0.058, { stacks: 7 });
  for (const [yaw, r] of [[0, 0.135], [1.45, 0.08], [-1.45, 0.08]]) for (let i = 0; i < 90; i++) { // стёкла
    const t = Math.sqrt(i / 90), q = i * 2.399, x = Math.cos(q) * t * r, z = 0.25, c = Math.cos(yaw), s = Math.sin(yaw), rim = t > 0.86;
    b.glyph([x * c + z * s, 0.2 + Math.sin(q) * t * r, z * c - x * s], [s, 0, c], rim ? [1, 0.85, 0.55] : glass, ROW.jelly, 0.055, { bone: B.head, glow: rim ? 0.4 : 0.78 });
  }
  for (const [u, f] of [[B.armL, B.foreL], [B.armR, B.foreR]]) { tube(u, 0.03, -0.27, 0.09, 0.085); tube(f, 0.02, -0.23, 0.085, 0.075); b.lathe(f, -0.22, -0.36, ball(0.075), ball(0.075), ROW.cloth, seam, 0.055, { stacks: 3 }); }
  for (const [u, f] of [[B.legL, B.shinL], [B.legR, B.shinR]]) {
    tube(u, 0.02, -0.38, 0.115, 0.1); tube(f, 0.02, -0.3, 0.1, 0.09);
    b.lathe(f, -0.28, -0.44, t => 0.1, t => 0.12, ROW.stone, [0.5, 0.42, 0.38], 0.06, { cz: 0.02, stacks: 2 });
    for (let i = 0; i < 60; i++) b.glyph([(b.rand() - 0.5) * 0.24, -0.45, b.rand() * 0.42], [0, 0.9, 0.3], [0.3, 0.85, 0.75], ROW.cloth, 0.07, { bone: f }); // ласты
  }
  b.lathe(B.lamp, -0.22, 0, ball(0.09), ball(0.09), ROW.window, [1, 0.86, 0.5], 0.06, { glow: 1, stacks: 3 });
  b.glyph([0, -0.1, 0], [0, 1, 0], [0.3, 0.22, 0.1], ROW.halo, 0.28, { bone: B.lamp, glow: 1 });
}

export class Diver {
  constructor(x, z) { Object.assign(this, { x, y: 1.5, z, yaw: 0.4, run: 0, phase: 0, t: 0, bank: 0, push: 0, lamp: [x, 1, z], face: [x, 2, z] }); this.bones = Array.from({ length: DIVER_BONES }, () => S(1)); }
  update(dt, speed, floor) {
    this.t += dt; const old = this.old ?? this.yaw, d = this.yaw - old; this.old = this.yaw;
    this.bank = mix(this.bank, clamp(-Math.atan2(Math.sin(d), Math.cos(d)) / dt * 0.12, -0.5, 0.5), 1 - Math.exp(-dt * 5));
    this.run = mix(this.run, clamp(speed / 2.8, 0, 1.3), 1 - Math.exp(-dt * 4));
    this.phase += dt * (1.6 + this.run * 6.5); this.push = Math.max(0, this.push - dt * 1.6);
    this.y = mix(this.y, floor + 1.35 + Math.sin(this.t * 1.1) * 0.1, 1 - Math.exp(-dt * 3));
    this.pose();
  }
  pose() {
    const k = Math.min(1, this.run), s = Math.sin(this.phase), slow = Math.sin(this.t * 1.3), M = this.bones, tilt = 0.06 + 1.08 * k;
    const root = chain(T(this.x, this.y, this.z), RY(this.yaw), RX(tilt), RZ(this.bank));
    M[B.body] = chain(root, RY(s * 0.09 * k));
    M[B.head] = chain(M[B.body], T(0, 0.53, 0), RX(-tilt * 0.62), RY(slow * 0.18 * (1 - k)));
    const arm = (side, th, out, bend, u, f) => { M[u] = chain(M[B.body], T(side * 0.26, 0.42, 0), RZ(side * out), RX(th)); M[f] = chain(M[u], T(0, -0.26, 0), RX(bend)); };
    arm(-1, mix(-0.75 + slow * 0.08, -2.3, k) - this.push * 0.5, 0.22, mix(-0.75, -0.2, k), B.armR, B.foreR);
    arm(1, mix(-0.25 + slow * 0.2, -1.5 + Math.sin(this.phase * 0.5) * 1.15, k), mix(0.55 + slow * 0.12, 0.35 + 0.35 * Math.cos(this.phase * 0.5), k), mix(-0.4, -0.35, k), B.armL, B.foreL);
    M[B.lamp] = chain(M[B.foreR], T(0, -0.36, 0), RX(tilt * -0.5 + 0.9));
    const leg = (side, q, u, f) => { M[u] = chain(root, T(side * 0.11, -0.05, 0), RX(mix(-0.15 + side * slow * 0.12, q * 0.42, k)), RZ(side * 0.07)); M[f] = chain(M[u], T(0, -0.38, 0), RX(mix(0.35 + side * slow * 0.12, 0.3 - Math.cos(this.phase + (side < 0 ? Math.PI : 0)) * 0.35, k))); };
    leg(1, s, B.legL, B.shinL); leg(-1, -s, B.legR, B.shinR);
    this.lamp = apply(M[B.lamp], 0, -0.1, 0); this.face = apply(M[B.head], 0, 0.25, 0.3);
  }
}
