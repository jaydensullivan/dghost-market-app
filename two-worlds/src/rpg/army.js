// Тени в бою: приказы, выбор цели и собственные навыки. Правила развития — в shadows.js.
import { ROW } from '../glyphs.js';
import { ORDERS } from './data.js';
import { SHADOW as A } from './balance.js';
import { skillOf, traits } from './shadows.js';

const R = () => Math.random(), hyp = Math.hypot;
export const HUES = [[0.5, 0.32, 1], [0.42, 0.45, 1], [0.75, 0.3, 1], [1, 0.45, 0.75], [1, 0.75, 0.35]]; // цвет растёт вместе со ступенью
const ring = (g, x, z, r, col, n = 60) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = r * 2.6; g.fx.add([x, 0.2 + R() * 0.7, z], [Math.sin(a) * v, R(), Math.cos(a) * v], 0.4 + R() * 0.2, ROW.rune, col, 0.15, { drag: 2.5 }); } };

// Эволюция: руны свиваются вокруг тени, потом волна. Меню закрыли — показываем
export function bloom(g, dt) {
  const b = g.bloom, u = g.allies().find(a => a.shadow?.id === b.id); if (!u) { if ((b.wait = (b.wait ?? 0) + dt) > 3) g.bloom = null; return; } const col = HUES[u.shadow.grade] ?? HUES[0]; b.t += dt;
  for (let i = 0; i < 5; i++) { const a = b.t * 9 + i * 1.257, r = 1.3 * (1 - b.t / 1.7) + 0.35; g.fx.add([u.x + Math.cos(a) * r, 0.1 + b.t * 1.2, u.z + Math.sin(a) * r], [0, 1, 0], 0.6, ROW.rune, col, 0.17); }
  if (b.t > 1.3) { ring(g, u.x, u.z, 3, col, 130); u.flash = 1; g.sound.magic('storm'); g.bloom = null; }
}

// --- Приказы ---
export function command(g, k) {
  const s = g.S.s; if (!(k in ORDERS) || !s.squad.length || g.run?.trial || g.dead) return false; const was = s.order; s.order = k;
  if (k === 'hold') g.post = [g.hero.x, g.hero.z];
  if (k === 'back') { stash(g); for (const a of g.allies()) if (!a.spirit) ring(g, a.x, a.z, 0.6, HUES[0], 24); g.units = g.units.filter(u => u.side !== 'ally' || u.spirit); } else if (was === 'back') g.summon(true);
  for (const a of g.allies()) a.pick = 0; g.ui.flash(`Приказ: ${ORDERS[k].name}`); g.sound.shadow(); return true;
}
// Здоровье уходящих теней запоминаем: отзыв и возврат не лечат мгновенно
export function stash(g) { for (const a of g.allies()) if (!a.spirit) g.rest.set(a.shadow.id, { k: a.hp / a.max, t: g.time }); }
export function wounded(g, id) { const q = g.rest.get(id); g.rest.delete(id); return q ? Math.min(1, q.k + (g.time - q.t) * A.heal) : 1; }

export function target(g, u) {
  const h = g.hero, o = u.spirit ? 'free' : g.S.s.order, d = (a, x, z) => hyp(a.x - x, a.z - z); if (o === 'follow') return null;
  const pool = g.foes().filter(f => !f.dummy && (f.state !== 'idle' || d(f, h.x, h.z) < 5)), best = (list, x, z, max, bias = () => 0) => { let r = null, bd = max; for (const f of list) { const l = d(f, x, z); if (l < max && l + bias(f) < bd) { bd = l + bias(f); r = f; } } return r; };
  if (o === 'focus') return g.mark && g.mark.hp > 0 && pool.includes(g.mark) && d(g.mark, h.x, h.z) < 12 ? g.mark : best(pool, h.x, h.z, 9);
  if (o === 'guard') return best(pool, h.x, h.z, 4.5, f => f.target === h ? -4 : 0);
  if (o === 'hold' && g.post) return best(pool, ...g.post, 5);
  return best(pool, u.x, u.z, 9);
}
export const anchor = (g, u) => g.S.s.order === 'hold' && g.post && !u.spirit ? { x: g.post[0], z: g.post[1], stay: true } : g.hero;

// --- Навыки ---
const hitAll = (g, u, x, z, r, dmg, o = {}) => { for (const f of g.foes()) if (!f.dummy && hyp(f.x - x, f.z - z) < r + f.r) g.strike(f, dmg, { by: u, ...o }); };
const CAST = {
  burst(g, u, t, k) { ring(g, u.x, u.z, 2.6, [0.7, 0.5, 1], 80); hitAll(g, u, u.x, u.z, 2.6, k * 1.5, { stun: 0.7 }); },
  leap(g, u, t, k) { const x0 = u.x, z0 = u.z, a = Math.atan2(t.x - u.x, t.z - u.z) + 0.6, p = [t.x + Math.sin(a) * (t.r + 0.7), t.z + Math.cos(a) * (t.r + 0.7)]; if (g.map.open(...p)) [u.x, u.z] = p; u.yaw = Math.atan2(t.x - u.x, t.z - u.z); for (let i = 0; i < 30; i++) { const q = i / 30; g.fx.add([x0 + (u.x - x0) * q, 0.5 + R() * 0.6, z0 + (u.z - z0) * q], [0, 0.4, 0], 0.4, ROW.cloth, [0.6, 0.4, 1], 0.13); } g.strike(t, k * 2.2, { by: u }); if (t.hp > 0) t.bleed = Math.max(t.bleed, 3); },
  taunt(g, u) { ring(g, u.x, u.z, 3.5, [1, 0.8, 0.4], 70); for (const f of g.foes()) if (!f.K.boss && !f.K.still && hyp(f.x - u.x, f.z - u.z) < 5) { f.target = u; f.pick = 3; } u.tough = 3; },
  heal(g, u, t, k, pow) { const s = g.S.s, d = g.S.d, v = Math.round(d.hp * A.healHero * pow); if (s.hp < d.hp && !g.dead) { s.hp = Math.min(d.hp, s.hp + v); g.text(g.hero.x, 2.1, g.hero.z, '+' + v, [0.4, 1, 0.5], 0.26); } for (const a of g.allies()) a.hp = Math.min(a.max, a.hp + a.max * A.healSquad * pow); ring(g, u.x, u.z, 3, [0.4, 1, 0.6], 70); },
  volley(g, u, t, k) { const a = Math.atan2(t.x - u.x, t.z - u.z); for (const o of [-0.18, 0, 0.18]) g.shots.push({ side: 'ally', x: u.x, z: u.z, y: 0.95, vx: Math.sin(a + o) * 9, vz: Math.cos(a + o) * 9, life: 1.2, dmg: k * 0.9, r: 0.35, hits: new Set(), col: [0.7, 0.5, 1], own: u }); },
  trip(g, u, t, k) { g.strike(t, k * 1.2, { by: u, stun: 1.4 }); ring(g, t.x, t.z, 0.8, [1, 0.9, 0.4], 30); },
  chill(g, u, t, k) { ring(g, t.x, t.z, 2.2, [0.5, 0.85, 1], 60); hitAll(g, u, t.x, t.z, 2.2, k, { stun: 1 }); },
  rally(g, u) { g.rally = A.rally; ring(g, u.x, u.z, 4, [1, 0.6, 0.25], 120); g.sound.roar(); },
  execute(g, u, t, k) { ring(g, t.x, t.z, 1, [1, 0.2, 0.3], 60); g.strike(t, k * (t.hp < t.max * 0.35 ? 4 : 1.6), { by: u }); },
};
const REACH = { volley: 7, chill: 6, leap: 6, heal: 9, taunt: 4, rally: 8 };
export const power = (g, u) => traits(u.shadow, g.S.d, g.S.s.lvl, u.K).atk * (g.buff > 0 ? 1.5 : 1) * (g.rally > 0 && !u.spirit ? 1 + A.rallyUp : 1);

export function live(g, u, dt) {
  u.tough = Math.max(0, (u.tough ?? 0) - dt); if (u.spirit || u.stun > 0 || u.state !== 'chase' && u.state !== 'idle') return; u.sk = (u.sk ?? 2 + R() * 3) - dt; if (g.S.s.order === 'follow') { u.hp = Math.min(u.max, u.hp + u.max * A.heal * dt); return; }
  const t = u.target, q = skillOf(u.shadow), gr = u.shadow.grade; if (u.sk > 0 || !t || t.hp <= 0 || t.ward) return; if (hyp(t.x - u.x, t.z - u.z) - u.r - t.r > (REACH[q.act] ?? 2)) return;
  if (q.act === 'heal' && g.S.s.hp > g.S.d.hp * 0.85 && g.allies().every(a => a.hp > a.max * 0.7)) return;
  u.sk = q.cd * A.skillCd[gr] * (0.9 + R() * 0.2); u.cast = 0.5; CAST[q.act](g, u, t, power(g, u), A.skill[gr], q); }

// Сколько урона тень получает и сколько наносит стражу, пока герой стоит в стороне
export const guarded = u => (1 - (u.trait?.def ?? 0)) * (u.tough > 0 ? 0.5 : 1);
export const lazy = (g, by) => by?.side === 'ally' && g.lazy > A.lazy ? A.lazyHit : 1;

export function draw(g, u, put) { // пояс рун у командиров, венец у генералов и легенд
  const gr = u.shadow.grade, c = HUES[gr], t = g.time, top = 1.75 * u.scale; if (u.fade > 0.5) return;
  if (gr > 1) for (let i = 0; i < 8 + gr * 3; i++) { const a = t * 1.5 + i / (8 + gr * 3) * 6.283, r = u.r + 0.35; put([u.x + Math.sin(a) * r, 0.08, u.z + Math.cos(a) * r], ROW.rune, c, 0.14, 1, 0.5); }
  if (gr > 2) for (let i = 0; i < 7; i++) { const a = -t + i / 7 * 6.283; put([u.x + Math.sin(a) * 0.24 * u.scale, top + 0.1 + (gr > 3 ? 0.08 * Math.sin(t * 5 + i) : 0), u.z + Math.cos(a) * 0.24 * u.scale], ROW.spark, c, 0.15, 1, 0.6); }
  if (gr > 3) for (let i = 0; i < 8; i++) { const y = (t * 0.6 + i / 8) % 1, a = i * 2.4 + t; put([u.x + Math.sin(a) * 0.4, y * top, u.z + Math.cos(a) * 0.4], ROW.rune, c, 0.12 * (1 - y), 1, 0.7); }
  if (g.S.s.chief === u.shadow.id) for (let i = 0; i < 5; i++) put([u.x, top + 0.35 + i * 0.09, u.z], ROW.blade, [1, 0.85, 0.4], 0.16 - i * 0.015, 1, 0.8);
}
