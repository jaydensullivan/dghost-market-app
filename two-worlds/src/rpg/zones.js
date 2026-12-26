// Опасные места на полу: круги, кольца, «вся комната, кроме островков» и огонь, который остаётся гореть.
// q: x, z, r — круг; r0 — безопасная середина; safe + room — безопасны только островки; follow — ведёт героя до последнего мига;
// leave — сколько секунд после удара горит пол; burn — уже горит; own — чьё (исчезает вместе с хозяином).
import { ROW } from '../glyphs.js';
import { ZONE } from './balance.js';

const R = () => Math.random(), hyp = Math.hypot;
const within = (r, x, z) => Math.abs(x - r.x) <= r.hw && Math.abs(z - r.z) <= r.hh;
export function inside(q, x, z, pad = 0) {
  if (q.rule) return x === q.hero.x && z === q.hero.z && (q.rule === 'stay') === ((q.hero.speed ?? 0) > ZONE.still);
  if (q.safe) return within(q.room, x, z) && !q.safe.some(c => hyp(c[0] - x, c[1] - z) < c[2]);
  const d = hyp(x - q.x, z - q.z); return d < q.r + pad && d >= (q.r0 ?? 0);
}
const spot = q => { // случайная точка внутри
  if (q.safe || q.rule) return [q.room.x + (R() * 2 - 1) * q.room.hw, q.room.z + (R() * 2 - 1) * q.room.hh];
  const a = R() * 6.28, k = q.r0 ?? 0, l = Math.sqrt(k * k + R() * (q.r * q.r - k * k)); return [q.x + Math.sin(a) * l, q.z + Math.cos(a) * l];
};
const hit = (g, q) => { for (const v of g.victims({ side: 'foe' })) if (inside(q, v.x, v.z, 0.15)) g.give({ x: q.x, z: q.z, yaw: 0, side: 'foe' }, v, q.dmg, q.act ?? 'slam'); };

export function tick(g, dt) {
  const born = [];
  for (const q of g.zones) {
    if (q.own && q.own.hp <= 0) { q.over = true; continue; } q.t += dt;
    if (q.follow && q.t < q.dur - ZONE.lock) { q.x = g.hero.x; q.z = g.hero.z; }
    if (q.burn) { q.next = (q.next ?? 0.5) - dt; if (q.next <= 0) { q.next = ZONE.burnEvery; hit(g, q); } if (R() < dt * 22) { const [x, z] = spot(q); g.fx.add([x, 0.1, z], [0, 1.2 + R(), 0], 0.5, ROW.spark, [1, 0.5, 0.2], 0.14); } }
    if (q.t < q.dur) continue; q.over = true; if (q.burn) continue;
    if (q.side === 'hero') { for (const f of g.foes()) if (inside(q, f.x, f.z, f.r)) g.strike(f, q.dmg, { magic: true, heavy: true }); } else hit(g, q);
    for (let i = 0; i < (q.safe ? 160 : 70); i++) { const [x, z] = spot(q); g.fx.add([x, 0.1, z], [0, 1.5 + R() * 3, 0], 0.4 + R() * 0.4, ROW.spark, q.col ?? (q.side === 'hero' ? [0.6, 0.75, 1] : [1, 0.45, 0.2]), 0.16, { g: 5 }); }
    if (q.leave) born.push({ side: 'foe', act: 'burn', burn: true, x: q.x, z: q.z, r: q.r, t: 0, dur: q.leave, dmg: q.dmg * ZONE.burn, own: q.own });
    if (!q.fire && !g.calm) g.shake = 0.25; g.sound.blast();
  }
  g.zones = g.zones.filter(q => !q.over).concat(born);
}

export function draw(g, put) {
  const ring = (x, z, r, n, col) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; put([x + Math.sin(a) * r, 0.05, z + Math.cos(a) * r], ROW.rune, col, 0.16, 1, (i % 8 + 0.5) / 8); } };
  for (const q of g.zones) if (q.t > 0) {
    const k = q.t / q.dur, col = q.side === 'hero' ? [0.4, 0.6 + k * 0.3, 1] : [1, 0.28 + k * 0.3, 0.15];
    if (q.rule) { const go = q.rule === 'move'; for (let x = q.room.x - q.room.hw + 0.5; x < q.room.x + q.room.hw; x++) for (let z = q.room.z - q.room.hh + 0.5; z < q.room.z + q.room.hh; z++) put([x, 0.05, z + (go ? (g.time * 1.6) % 1 - 0.5 : 0)], go ? ROW.blade : ROW.sym, q.col, 0.12 + k * 0.12, 1, go ? 0.5 : 0.79); continue; }
    if (q.burn) { const n = Math.round(q.r * 16); for (let i = 0; i < n; i++) { const a = i * 2.4, l = Math.sqrt((i + 0.5) / n) * q.r, f = 0.5 + 0.5 * Math.sin(g.time * 9 + i * 1.7); put([q.x + Math.sin(a) * l, 0.08 + f * 0.25, q.z + Math.cos(a) * l], ROW.spark, [1, 0.3 + f * 0.3, 0.12], 0.17 * Math.min(1, (q.dur - q.t) * 2), 1, 0.3 + f * 0.5); } continue; }
    if (q.safe) { // островки спасения — голубые, остальной пол краснеет
      for (const [x, z, r] of q.safe) { ring(x, z, r, 34, [0.35, 1, 0.85]); ring(x, z, r * 0.6, 18, [0.25, 0.7, 0.6]); }
      for (let x = q.room.x - q.room.hw + 0.5; x < q.room.x + q.room.hw; x++) for (let z = q.room.z - q.room.hh + 0.5; z < q.room.z + q.room.hh; z++) if (inside(q, x, z)) put([x, 0.05 + k * 0.15, z], ROW.rune, [1, 0.25 + k * 0.3, 0.15], 0.1 + k * 0.14, 1, 0.4); continue;
    }
    ring(q.x, q.z, q.r, Math.round(q.r * 24), col); const r0 = q.r0 ?? 0; if (r0) ring(q.x, q.z, r0, Math.round(r0 * 20), [0.35, 1, 0.85]);
    const f = r0 + (q.r - r0) * k; ring(q.x, q.z, f, Math.round(f * 18), col);
  }
}
