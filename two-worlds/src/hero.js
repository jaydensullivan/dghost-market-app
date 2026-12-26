// Странник: тело из символов на простом скелете. Все движения считаются кодом.
import { ROW } from './glyphs.js';
import { T, RX, RY, RZ, S, chain, mul, apply, clamp, mix, smooth } from './math.js';

const B = { body: 1, skirt: 2, head: 3, armL: 4, foreL: 5, armR: 6, foreR: 7, blade: 8, legL: 9, legR: 10 };
export const SKIRT_BONE = B.skirt, HERO_BONES = 11;
const BLADE = 1.15;

export function buildHero(b) {
  const cloth = [0.95, 0.93, 0.9], dim = [0.7, 0.68, 0.7], g = 0.066;
  b.lathe(B.body, 0, 0.56, t => 0.17 + 0.07 * Math.sin(t * 2.2), t => 0.13 + 0.03 * Math.sin(t * 2.6), ROW.cloth, (t, q) => t < 0.14 ? [0.85, 0.3, 0.26] : Math.abs(Math.sin(q) - 0.95) < 0.05 ? dim : cloth, g);
  b.lathe(B.body, 0.54, 0.62, t => 0.22 * (1 - t * 0.7), t => 0.15 * (1 - t * 0.6), ROW.cloth, cloth, g, { stacks: 2 });
  b.lathe(B.skirt, 0.02, -0.82, t => 0.18 + 0.15 * t, t => 0.14 + 0.17 * t, ROW.cloth, (t, q) => Math.sin(q * 9) > 0.55 ? dim : cloth, g);
  b.lathe(B.head, 0, 0.24, t => 0.1 * Math.sin(Math.PI * (0.15 + 0.7 * t)) + 0.01, t => 0.1 * Math.sin(Math.PI * (0.15 + 0.7 * t)) + 0.01, ROW.cloth, [0.8, 0.62, 0.52], 0.05);
  b.lathe(B.head, 0.15, 0.36, t => 0.43 * (1 - t) + 0.01, t => 0.43 * (1 - t) + 0.01, ROW.hat, [0.92, 0.88, 0.78], 0.052);
  for (let i = 0; i < 96; i++) { const q = i / 96 * 6.283; b.glyph([Math.cos(q) * 0.44, 0.15, Math.sin(q) * 0.44], [Math.cos(q) * 0.2, 0.97, Math.sin(q) * 0.2], [1, 0.97, 0.9], ROW.hat, 0.055, { bone: B.head, glow: 0.35 }); }
  for (const [up, fo] of [[B.armL, B.foreL], [B.armR, B.foreR]]) {
    b.lathe(up, 0.02, -0.29, t => 0.075 + 0.02 * t, t => 0.075 + 0.02 * t, ROW.cloth, cloth, g);
    b.lathe(fo, 0.02, -0.25, t => 0.09 + 0.055 * t, t => 0.085 + 0.045 * t, ROW.cloth, cloth, g);
    b.lathe(fo, -0.24, -0.34, () => 0.04, () => 0.04, ROW.cloth, [0.85, 0.65, 0.55], 0.05, { stacks: 1 });
  }
  for (const leg of [B.legL, B.legR]) {
    b.lathe(leg, 0, -0.84, t => 0.09 - 0.03 * t, t => 0.09 - 0.03 * t, ROW.cloth, dim, g);
    for (let i = 0; i < 34; i++) b.glyph([(b.rand() - 0.5) * 0.12, -0.87 + b.rand() * 0.04, -0.06 + b.rand() * 0.24], [0, 1, 0.2], [0.95, 0.85, 0.75], ROW.cloth, 0.06, { bone: leg });
    b.box(-0.055, -0.92, -0.06, 0.055, -0.85, 0.17, leg);
  }
  // Меч направлен вдоль +z от ладони, ножны висят на левом боку.
  for (let z = -0.16; z < BLADE; z += 0.034) for (const o of [-0.022, 0.022]) {
    const hilt = z < 0.06, bend = 0.05 * (z / BLADE) ** 2;
    b.glyph([0, o + bend, z], [0, 1, 0], hilt ? [0.75, 0.25, 0.22] : [1, 0.76, 0.7], ROW.blade, 0.07, { bone: B.blade, glow: hilt ? 0.2 : 0.85 });
  }
  for (let i = 0; i < 26; i++) for (const s of [-0.02, 0.02]) b.glyph([0.23, 0.08 - i * 0.017 + s, 0.16 - i * 0.031], [1, 0.2, 0], [0.5, 0.44, 0.75], ROW.fence, 0.06, { bone: B.body });
}

// Три удара подряд: справа налево, обратно и круговой.
const SLASHES = [
  { a: -2.0, b: 1.7, lift: 0.25, dur: 0.38, spin: 0 },
  { a: 1.7, b: -2.0, lift: -0.35, dur: 0.38, spin: 0 },
  { a: -1.7, b: -0.4, lift: 0.05, dur: 0.56, spin: Math.PI * 2 },
];

// Завершающий после серии лёгких и удар из рывка
const FINISH = { a: -2.6, b: 1.2, lift: 0.5, dur: 0.74, spin: Math.PI * 2, heavy: true, finish: true }, RUSH = { a: -2.2, b: 2, lift: 0.1, dur: 0.34, spin: 0, rush: true };
const HEAVY = { a: -2.5, b: 2.2, lift: 0.55, dur: 0.66, spin: 0, heavy: true };

const SIGNS = { hurt: 0.3, cast: 0.45, call: 0.9, win: 2.2, fall: 0.55 };

export class Hero {
  constructor(x, z) {
    Object.assign(this, { x, z, yaw: 0.5, speed: 0, phase: 0, t: 0, combo: 0, slash: null, st: 0, queued: false, weight: 0, struck: false, lights: 0, exact: false, beat: [0.6, 0.92], lag: [0, 0], lagV: [0, 0] });
    this.bones = Array.from({ length: HERO_BONES }, () => S(1));
    this.blade = [[0, 1, 0], [0, 1, 0]]; this.sign = null;
  }
  // Жест поверх обычных движений: hurt — отшатнулся, cast — рука вперёд, call — рука вверх, win — меч к небу, fall — упал и лежит
  gesture(id) { if (this.sign?.id === 'fall' && id) return; this.sign = id ? { id, t: 0, dur: SIGNS[id] } : null; }
  attack(heavy = false) {
    if (this.slash) { const p = this.st / this.slash.dur; if (p > 0.4 && (!this.queued || heavy)) { this.queued = heavy ? 'heavy' : 'light'; this.exact = p >= this.beat[0] && p <= this.beat[1]; } return false; }
    if (this.t - (this.lastEnd ?? -9) >= 0.5) this.lights = 0; this.exact = false;
    this.combo = this.t - (this.lastEnd ?? -9) < 0.5 ? (this.combo + 1) % 3 : 0;
    this.start(heavy); return true;
  }
  // Серия: лёгкие удары копятся, сильный после двух и больше становится завершающим
  start(heavy, rush = false) {
    const base = rush ? RUSH : heavy ? this.lights > 1 ? FINISH : HEAVY : SLASHES[this.combo]; this.lights = heavy ? 0 : this.lights + 1;
    this.slash = { ...base, exact: this.exact, light: this.lights }; this.exact = false; this.st = 0; this.struck = false; this.queued = false;
  }
  get cutting() { const p = this.slash ? this.st / this.slash.dur : 0; return p > 0.2 && p < 0.85; }

  // Возвращает 'hit' в момент, когда клинок проходит цель, и 'swing' при новом ударе серии.
  update(dt, vx, vz) {
    this.t += dt; const g = this.sign; if (g && (g.t += dt) >= g.dur && g.id !== 'fall') this.sign = null;
    let event = null;
    this.speed = mix(this.speed, Math.hypot(vx, vz), 1 - Math.exp(-dt * 12));
    const was = Math.floor(this.phase / Math.PI + 0.5);
    this.phase += this.speed * dt * 3.1;
    if (this.speed > 0.6 && Math.floor(this.phase / Math.PI + 0.5) !== was) event = 'step';
    // В повороте наклоняется внутрь, как бегун.
    const turn = Math.atan2(Math.sin(this.yaw - (this.oldYaw ?? this.yaw)), Math.cos(this.yaw - (this.oldYaw ?? this.yaw))) / dt;
    this.oldYaw = this.yaw; this.bank = mix(this.bank ?? 0, clamp(-turn * 0.045, -0.24, 0.24), 1 - Math.exp(-dt * 8));
    if (this.slash) {
      this.st += dt * (this.rate ?? 1);
      if (!this.struck && this.st > this.slash.dur * 0.4) { this.struck = true; event = 'hit'; }
      if (this.st >= this.slash.dur) {
        this.lastEnd = this.t;
        if (this.queued) { this.combo = (this.combo + 1) % 3; this.start(this.queued === 'heavy'); event = 'swing'; } else this.slash = null;
      }
    }
    this.weight = mix(this.weight, this.slash ? 1 : 0, 1 - Math.exp(-dt * (this.slash ? 30 : 9)));
    // Подол отстаёт от тела, как на пружине.
    [vx, vz].forEach((v, i) => {
      this.lagV[i] += ((-v * 0.085 - this.lag[i]) * 90 - this.lagV[i] * 9) * dt;
      this.lag[i] = clamp(this.lag[i] + this.lagV[i] * dt, -0.5, 0.5);
    });
    this.pose();
    return event;
  }
  pose() {
    const run = clamp(this.speed / 3.6, 0, 1), sn = Math.sin(this.phase), breathe = Math.sin(this.t * 1.7) * 0.012, w = this.weight;
    const s = this.slash ?? SLASHES[this.combo], p = this.slash ? smooth((this.st / s.dur - 0.12) / 0.62) : 1, sweep = mix(s.a, s.b, p);
    const g = this.sign, part = g ? clamp(g.t / g.dur, 0, 1) : 0, wave = Math.min(1, part * 6, (1 - part) * 4), of = id => g?.id === id ? wave : 0, fall = g?.id === 'fall' ? smooth(part) : 0, up = of('call'), fwd = of('cast'), win = this.slash ? 0 : of('win');
    const spin = this.slash ? s.spin * p : 0;
    const root = chain(T(this.x, 0.93 + breathe + Math.abs(Math.cos(this.phase)) * 0.04 * run - 0.07 * w - 0.6 * fall, this.z), RY(this.yaw + spin), RX(run * 0.12 + (this.dash > 0 ? 0.6 : 0) - 0.34 * of('hurt') - 1.4 * fall), RZ(this.bank ?? 0));
    const twist = sweep * 0.32 * w - sn * 0.14 * run, B0 = this.bones;
    const body = chain(root, RY(twist), RX(0.06 + 0.16 * w));
    B0[B.body] = body;
    B0[B.skirt] = mul(root, RY(twist * 0.4));
    B0[B.head] = chain(body, T(0, 0.6, 0.02), RY(-twist * 0.7), RX(0.1 - 0.1 * w), RZ(sn * 0.03 * run));
    const lift = s.lift * (1 - 2 * p);
    const arm = (side, psi, th, bend, up, fo, roll) => {
      B0[up] = chain(body, T(side * 0.23, 0.5, 0), RY(psi), RZ(roll), RX(th));
      B0[fo] = chain(B0[up], T(0, -0.28, 0), RX(bend));
    };
    arm(-1, sweep * 0.68 * w, mix(mix(sn * 0.5 * run - 0.12, -1.35 + lift, w), -2.35, win), mix(mix(-0.35 - 0.3 * run, -0.15, w), -0.05, win), B.armR, B.foreR, -0.14 * (1 - w));
    arm(1, mix(0.5 * w, 0, Math.max(up, fwd)), mix(mix(mix(-sn * 0.5 * run - 0.1, -0.5, w), -1.5, fwd), -2.15, up), mix(mix(-0.3 - 0.4 * run, -1.1, w), -0.1, Math.max(up, fwd)), B.armL, B.foreL, 0.14 + 0.35 * w);
    B0[B.blade] = chain(B0[B.foreR], T(0, -0.31, 0.02), RX(mix(0.95 + 0.25 * run, 1.35, w)));
    const lunge = 0.45 * w; if (this.block > 0) { arm(-1, 0.9, -1.5, -0.9, B.armR, B.foreR, 0); B0[B.blade] = chain(B0[B.foreR], T(0, -0.31, 0.02), RX(-0.2), RZ(1.2)); }
    B0[B.legL] = chain(root, T(0.09, 0, 0), RX(-sn * 0.62 * run - lunge));
    B0[B.legR] = chain(root, T(-0.09, 0, 0), RX(sn * 0.62 * run + lunge));
    this.blade = [apply(B0[B.blade], 0, 0, 0.1), apply(B0[B.blade], 0, 0.05, BLADE)];
  }
}
