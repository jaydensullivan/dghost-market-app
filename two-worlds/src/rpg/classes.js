// Умения классов. Каждое получает игру g, уровень навыка l и урон; возвращает false, если применить не к кому.
import { ROW } from '../glyphs.js';

const R = () => Math.random(), hyp = Math.hypot;
const near = (g, r) => g.foes().map(f => [f, hyp(f.x - g.hero.x, f.z - g.hero.z) - f.r]).filter(q => q[1] < r).sort((a, b) => a[1] - b[1]).map(q => q[0]);
const ring = (g, col, n, v = 6) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, k = v * (0.5 + R() * 0.6); g.fx.add([g.hero.x, 0.2 + R() * 1.2, g.hero.z], [Math.sin(a) * k, R() * 2, Math.cos(a) * k], 0.4 + R() * 0.4, ROW.rune, col, 0.16, { drag: 2.5 }); } };

const CAST = {
  assassin(g, l, { atk }) {
    const h = g.hero, list = near(g, 7); if (!list.length) return false; const hits = 3 + l;
    for (let i = 0; i < hits; i++) {
      const f = list.filter(q => q.hp > 0)[i % Math.max(1, list.filter(q => q.hp > 0).length)]; if (!f) break; const x0 = h.x, z0 = h.z, a = R() * 6.28, t = [f.x + Math.sin(a) * (f.r + 0.8), f.z + Math.cos(a) * (f.r + 0.8)];
      if (g.map.open(...t)) [h.x, h.z] = t; h.yaw = Math.atan2(f.x - h.x, f.z - h.z); g.strike(f, atk * 1.25, { crit: 0.25 });
      for (let k = 0; k < 26; k++) { const p = k / 26; g.fx.add([x0 + (h.x - x0) * p, 0.7 + R() * 0.7, z0 + (h.z - z0) * p], [0, 0.3, 0], 0.3 + R() * 0.3, ROW.blade, [1, 0.6, 0.7], 0.14); }
    }
    h.start(true); h.struck = true; g.iframe = Math.max(g.iframe, 0.6); return true;
  },
  knight(g, l) { const d = g.S.d; g.shield = { hp: d.hp * (0.24 + 0.06 * l), max: d.hp * (0.24 + 0.06 * l), t: 8 }; for (const f of near(g, 3.6)) g.strike(f, d.atk * 0.8, { stun: 1.2, heavy: true, magic: true }); ring(g, [1, 0.85, 0.45], 150, 5); return true; },
  mage(g, l, { mag }) {
    const list = near(g, 9); if (!list.length) return false;
    for (let i = 0; i < 5 + l; i++) { const f = list[i % list.length], k = i < list.length ? 0.2 : 1.4; g.zones.push({ side: 'hero', x: f.x + (R() - 0.5) * k, z: f.z + (R() - 0.5) * k, r: 1.5, t: -i * 0.1, dur: 0.45, dmg: mag * 1.35, fire: true }); } return true;
  },
  archer(g, l, { atk }) { g.aim(10); g.vel = [0, 0]; const n = 5 + l; for (let i = 0; i < n; i++) arrow(g, g.hero.yaw + (i - (n - 1) / 2) * 0.13, atk * 1.35); g.hero.attack(); return true; },
  summoner(g, l) {
    const s = g.S.s; g.units = g.units.filter(u => !u.spirit); for (let i = 0; i < (l > 2 ? 3 : 2); i++) { const u = g.addAlly({ id: 'spirit' + i, kind: 'wolf', boss: null, name: 'Дух волка', grade: 1, lvl: s.lvl + l * 2, xp: 0 }, i + 5); u.spirit = true; u.expire = 20; } ring(g, [0.5, 1, 0.8], 90, 3); return true;
  },
  reaper(g, l, { mag }) { const list = near(g, 4.6), s = g.S.s, d = g.S.d; if (!list.length) return false; for (const f of list) g.strike(f, mag * 1.9, { heavy: true, magic: true }); const heal = Math.round(d.hp * Math.min(0.3, 0.06 * list.length + 0.02 * l)); s.hp = Math.min(d.hp, s.hp + heal); g.text(g.hero.x, 2.1, g.hero.z, '+' + heal, [0.4, 1, 0.5], 0.32); ring(g, [0.8, 0.2, 0.35], 190); return true; },
};
export function arrow(g, yaw, dmg) { const h = g.hero; g.shots.push({ side: 'hero', x: h.x + Math.sin(yaw) * 0.5, z: h.z + Math.cos(yaw) * 0.5, y: 1, vx: Math.sin(yaw) * 15, vz: Math.cos(yaw) * 15, life: 0.8, dmg, r: 0.45, hits: new Set(), col: [1, 0.9, 0.6] }); }
export const castClass = (g, l, power) => CAST[g.S.s.cls]?.(g, l, power) ?? false;
