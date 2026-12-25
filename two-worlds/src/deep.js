// Подводный мир: собрать жемчуг, открыть портал, посветить импульсом.
import { Builder } from './builder.js';
import { ROW } from './glyphs.js';
import { CAM } from './camera.js';
import { buildReef, lightAt, glowAt, collide, floorAt, standAt, PEARLS, JELLIES, PORTAL } from './reef.js';
import { buildDiver, Diver, DIVER_BONES } from './diver.js';
import { Particles } from './particles.js';
import { Renderer } from './render.js';
import { T, RX, RY, S, chain, clamp, mix, smooth } from './math.js';

const SPEED = 2.9, ZOOM = [2.8, 24];
const BONES = { jelly: DIVER_BONES, whale: DIVER_BONES + JELLIES.length, tail: DIVER_BONES + JELLIES.length + 1, portal: DIVER_BONES + JELLIES.length + 2 };
const SHOALS = [
  { col: [1, 0.66, 0.2], x: -2, z: 3, r: 5, v: 0.22, n: 34 }, { col: [0.45, 0.85, 1], x: 6, z: 2, r: 7, v: -0.17, n: 40 }, { col: [1, 0.42, 0.5], x: -8, z: 6, r: 5, v: 0.2, n: 30 },
  { col: [0.8, 1, 0.5], x: 8, z: 12, r: 6, v: -0.2, n: 30 }, { col: [0.85, 0.7, 1], x: 0, z: -9, r: 8, v: 0.15, n: 36 },
];
const CH = i => (i + 0.5) / 8; // номер символа в строке «рыбы»: > < ( ) ° o = @
const R = a => (Math.random() - 0.5) * 2 * a;

export function createDeep({ canvas, sound, calm, leave, taken = [], onPearl }) {
  const b = new Builder(lightAt);
  buildReef(b, BONES); buildDiver(b);
  const gfx = new Renderer(canvas, b.pack(), BONES.portal + 1, { mode: 1 });
  const hero = new Diver(0, 2), fx = new Particles(), vel = [0, 0], cam = [0, 1.2, 2];
  const pearls = PEARLS.map(([x, z], i) => ({ x, z, i, y: standAt(x, z) + 0.36, got: taken.includes(i) }));
  const fish = SHOALS.flatMap((s, k) => Array.from({ length: s.n }, () => { const o = [R(1.5), R(0.7), R(1.5)]; return { s, k, o, p: [s.x + s.r + o[0], 2 + o[1], s.z + o[2]], v: [0, 0, 0], w: Math.random() * 6 }; }));
  const jelly = JELLIES.map(([x, z, k]) => ({ x, z, k, y: 2.2 + k * 0.25, up: 0 }));
  let span = calm ? 6.5 : 22, goal = 6.5, time = 0, pulse = -1, from = [0, 0, 0], open = 0, song = 9, breath = 1, left = false;
  const found = () => pearls.filter(p => p.got).length;

  function swim(dt) {
    for (const f of fish) {
      const { s } = f, a = time * s.v + f.k * 2, q = a + f.o[0] * 0.05, x = s.x + Math.cos(q) * s.r + f.o[0], z = s.z + Math.sin(q) * s.r * 0.8 + f.o[2];
      const want = [x, floorAt(x, z) + 1.9 + f.o[1] + Math.sin(time * 0.6 + f.k) * 0.5, z], dx = f.p[0] - hero.x, dy = f.p[1] - hero.y, dz = f.p[2] - hero.z, d = Math.hypot(dx, dy, dz) + 0.01;
      const wave = pulse >= 0 ? Math.abs(Math.hypot(f.p[0] - from[0], f.p[2] - from[2]) - pulse) < 0.8 : false, fear = d < 1.7 ? (1.7 - d) * 26 : wave ? 9 : 0;
      const push = [dx / d * fear, dy / d * fear * 0.4, dz / d * fear];
      for (let i = 0; i < 3; i++) { f.v[i] += ((want[i] - f.p[i]) * 2.6 - f.v[i] * 2.3 + push[i]) * dt; f.p[i] += f.v[i] * dt; }
      f.p[1] = Math.max(f.p[1], floorAt(f.p[0], f.p[2]) + 0.35);
    }
  }
  function drawFish(n) {
    for (const f of fish) {
      const l = Math.hypot(f.v[0], f.v[2]) + 0.05, hx = f.v[0] / l, hz = f.v[2] / l, right = hx * CAM.right[0] + hz * CAM.right[2] > 0;
      const wag = Math.sin(time * 9 + f.w) * 0.03, col = f.s.col, at = k => [f.p[0] + hx * k - hz * wag * (k < 0 ? 2 : 0), f.p[1], f.p[2] + hz * k + hx * wag * (k < 0 ? 2 : 0)];
      n = fx.once(n, at(-0.13), ROW.fish, col.map(c => c * 0.75), 0.17, 0.35, CH(right ? 0 : 1));
      n = fx.once(n, at(0), ROW.fish, col, 0.18, 0.45, CH(right ? 3 : 2));
      n = fx.once(n, at(0.1), ROW.fish, col, 0.17, 0.5, CH(right ? 0 : 1));
    }
    return n;
  }
  function drawPearls(n) {
    for (const p of pearls) if (!p.got) {
      const y = p.y + Math.sin(time * 2 + p.x) * 0.04, d = pulse >= 0 ? Math.hypot(p.x - from[0], p.z - from[2]) - pulse : 9, hot = 1 + 2.5 * Math.exp(-d * d);
      for (let i = 0; i < 26; i++) { const t = 1 - i / 13, q = i * 2.399 + time, s = Math.sqrt(Math.max(0, 1 - t * t)) * 0.13; n = fx.once(n, [p.x + Math.cos(q) * s, y + t * 0.13, p.z + Math.sin(q) * s], ROW.jelly, [1, 0.95, 0.88], 0.075, 0.95, 0.5); }
      n = fx.once(n, [p.x, y, p.z], ROW.halo, [0.2, 0.18, 0.15].map(c => Math.min(1, c * hot)), 0.17, 1, 0.5);
    }
    return n;
  }
  function step(dt, i) {
    time += dt;
    goal = clamp(goal * i.zoom, ...ZOOM); span *= Math.exp(Math.log(goal / span) * (1 - Math.exp(-dt * (time < 3 ? 1.8 : 8))));
    if (i.attack && (pulse < 0 || pulse > 8)) {
      pulse = 0.02; from = [hero.x, hero.y, hero.z]; hero.push = 1; sound.sonar();
      vel[0] += Math.sin(hero.yaw) * 3.2; vel[1] += Math.cos(hero.yaw) * 3.2; // импульс толкает вперёд
      for (let k = 0; k < 22; k++) fx.add([hero.x + R(0.3), hero.y - 0.2, hero.z + R(0.3)], [R(0.9), 0.5 + Math.random(), R(0.9)], 1 + Math.random(), ROW.bubble, [0.6, 0.95, 1], 0.12, { glow: 0.5 });
    }
    if (pulse >= 0) { pulse += dt * 11; if (pulse > 17) pulse = -1; }

    // Вода: разгон и торможение плавные.
    const wx = (CAM.right[0] * i.x + CAM.fwd[0] * i.y) * SPEED, wz = (CAM.right[2] * i.x + CAM.fwd[2] * i.y) * SPEED, k = 1 - Math.exp(-dt * 2.6);
    vel[0] = mix(vel[0], wx, k); vel[1] = mix(vel[1], wz, k);
    if (Math.hypot(wx, wz) > 0.2) { const a = Math.atan2(vel[0], vel[1]) - hero.yaw; hero.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 5)); }
    [hero.x, hero.z] = collide(hero.x + vel[0] * dt, hero.z + vel[1] * dt);
    hero.update(dt, Math.hypot(...vel), standAt(hero.x, hero.z));

    breath -= dt * (1 + hero.run);
    if (breath < 0) { breath = 2.2; sound.bubble(); for (let q = 0; q < 7; q++) fx.add(hero.face.map(v => v + R(0.05)), [R(0.12), 0.7 + Math.random() * 0.6, R(0.12)], 1.6 + Math.random(), ROW.bubble, [0.65, 0.95, 1], 0.07 + Math.random() * 0.08, { glow: 0.4, drag: 0.1 }); }
    if (hero.run > 0.5 && Math.random() < dt * 7) fx.add([hero.x + R(0.3), floorAt(hero.x, hero.z) + 0.1, hero.z + R(0.3)], [R(0.3), 0.25, R(0.3)], 1.1, ROW.mist, [0.45, 0.42, 0.34], 0.16, { glow: 0.2 });

    for (const p of pearls) if (!p.got && Math.hypot(p.x - hero.x, p.z - hero.z) < 1) {
      p.got = true; sound.pearl(found()); onPearl?.(p.i);
      for (let q = 0; q < 60; q++) fx.add([p.x, p.y, p.z], [R(1.6), Math.random() * 2.2, R(1.6)], 0.7 + Math.random() * 0.9, ROW.spark, Math.random() < 0.5 ? [1, 0.93, 0.8] : [0.5, 1, 0.9], 0.1, { drag: 1.5 });
    }
    const all = found() === pearls.length; open = clamp(open + (all ? dt * 0.7 : 0), 0, 1);
    if (open === 1 && !left && Math.hypot(hero.x - PORTAL[0], hero.z - PORTAL[2]) < 1.5) { left = true; leave(); }
    if (Math.hypot(hero.x - PORTAL[0], hero.z - PORTAL[2]) > 2.5) left = false;
    song -= dt; if (song < 0) { song = 24 + Math.random() * 14; sound.whale(); }

    swim(dt);
    const n = drawPearls(drawFish(fx.update(dt))), f = 1 - Math.exp(-dt * 4);
    cam[0] = mix(cam[0], hero.x, f); cam[1] = mix(cam[1], hero.y + 0.1, f); cam[2] = mix(cam[2], hero.z, f);
    const bones = [...hero.bones];
    for (const j of jelly) {
      const beat = Math.sin(time * 2 + j.k * 1.7), near = Math.hypot(j.x - hero.x, j.z - hero.z);
      j.up = mix(j.up, near < 2 ? 1.4 : 0, 1 - Math.exp(-dt)); // подплывёте ближе, медуза поднимется
      const m = chain(T(j.x + Math.sin(time * 0.2 + j.k) * 1.4, j.y + j.up + Math.sin(time * 0.5 + j.k) * 0.4 + beat * 0.07, j.z + Math.cos(time * 0.17 + j.k) * 1.4), RX(Math.sin(time * 0.4 + j.k) * 0.18));
      const w = 1 + beat * 0.13, h = 1 - beat * 0.16; for (let q = 0; q < 3; q++) { m[q] *= w; m[4 + q] *= h; m[8 + q] *= w; }
      bones.push(m);
    }
    const a = time * 0.075 + 3.6, body = chain(T(Math.cos(a) * 17, 5.6 + Math.sin(time * 0.3) * 0.5, -5 + Math.sin(a) * 15), RY(-a), RX(Math.PI / 2 + Math.sin(time * 0.8) * 0.06));
    bones.push(body, chain(body, T(0, -3.3, 0), RX(Math.sin(time * 0.8 - 0.9) * 0.35)), chain(T(...PORTAL), RX(0), S(Math.max(0.001, smooth(open)))));
    bones[BONES.portal] = spin(bones[BONES.portal], time * 0.5);
    gfx.draw({
      center: cam, span, time, bones, hero: [hero.x, 0, hero.z], heroLit: glowAt([hero.x, hero.y, hero.z]), sword: [...hero.lamp, 1.25],
      cloth: [0, 0, 0, 0], pulse: [...from, Math.max(0, pulse)], particles: fx.data, particleCount: n,
    });
  }
  const spin = (m, a) => { const c = Math.cos(a), s = Math.sin(a), o = new Float32Array(m); for (let i = 0; i < 3; i++) { o[i] = m[i] * c + m[4 + i] * s; o[4 + i] = m[4 + i] * c - m[i] * s; } return o; };
  return {
    gfx, step, hero, pearls, action: 'Импульс', hint: 'Соберите жемчуг и откройте портал в храме.', zoom: v => { goal = span = v; },
    status: () => found() === pearls.length ? 'Портал в храме открыт' : `Жемчуг: ${found()} из ${pearls.length}`,
  };
}
