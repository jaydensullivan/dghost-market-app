// Приёмы героя: выносливость, парирование, контратака, серии ударов. Числа — в balance.js (FIGHT).
import { ROW } from '../glyphs.js';
import { FIGHT as F } from './balance.js';

const R = () => Math.random();
export const UNPARRY = new Set(['slam', 'rain', 'charge', 'summon', 'burst', 'spikes', 'ring', 'hunt', 'drum', 'quake', 'embers', 'spiral', 'dive', 'tide', 'blink', 'echo', 'mark', 'mirror', 'brood', 'command', 'burn', 'trap']); // от этих только уходить

export const reset = g => { g.st = g.S.d.st; g.stWait = 0; g.guard = { t: 0, cd: 0 }; g.counter = 0; g.chain = { n: 0, t: 0 }; g.dash = 0; };
export function spend(g, n) { if (g.st < n) { g.ui.flash('Не хватает выносливости'); return false; } g.st -= n; g.stWait = F.wait; return true; }
export function tick(g, dt) {
  g.stWait -= dt; if (g.stWait <= 0) g.st = Math.min(g.S.d.st, g.st + g.S.d.stRegen * dt);
  g.guard.t -= dt; g.guard.cd -= dt; g.counter -= dt; g.dash -= dt; if (g.chain.n && (g.chain.t -= dt) <= 0) g.chain.n = 0;
}

export function parry(g) {
  if (g.dead || g.guard.cd > 0 || g.dodge.t > 0 || !spend(g, F.parryCost)) return; g.guard = { t: F.stance, cd: F.stance + F.parryCd }; g.hero.slash = null;
  const near = g.near(5); if (near) g.hero.yaw = Math.atan2(near.x - g.hero.x, near.z - g.hero.z); g.sound.swing();
}
const sparks = (g, x, z, n) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = 2 + R() * 5; g.fx.add([x, 0.9 + R() * 0.5, z], [Math.sin(a) * v, R() * 3, Math.cos(a) * v], 0.25 + R() * 0.35, ROW.blade, [1, 0.95, 0.7], 0.15, { drag: 3 }); } };

// Удар пришёлся в стойку. 'parry' — отражён, 'block' — часть урона погашена, null — стойка не помогла
export function meet(g, by, act) {
  if (g.guard.t <= 0) return null; if (UNPARRY.has(act)) return null; const early = F.stance - g.guard.t; if (early > F.window) return 'block';
  const h = g.hero; g.guard = { t: 0, cd: 0.15 }; g.st = Math.min(g.S.d.st, g.st + F.parryBack); g.counter = F.counter; g.slow = Math.max(g.slow, 0.35); g.stop = 0.07; g.iframe = 0.35;
  sparks(g, h.x + Math.sin(h.yaw) * 0.7, h.z + Math.cos(h.yaw) * 0.7, 60); g.sound.parry(); g.feel('hit'); g.ui.flash('Парирование: контратака!'); g.S.s.count.parry++;
  // Отбитый снаряд летит обратно (game.js), а стрелка на расстоянии не оглушает
  if (by && by.hp > 0 && act !== 'shot') { by.shield = 0; by.poise = 0; by.state = 'chase'; by.wind = by.hit = 0; by.dash = 0; if (by.K.boss) { by.open = F.bossOpen; by.stun = F.bossStun; } else by.stun = Math.max(by.stun, F.stun); }
  g.S.check(); return 'parry';
}

// Во сколько раз сильнее текущий удар героя
export function swing(g, s) {
  const d = g.S.d; let k = s?.heavy ? F.heavy * d.heavy : s?.spin ? F.third * d.combo : 1;
  if (s?.finish) k *= F.finish; if (s?.rush) k *= F.rush; if (s?.exact) k *= F.exact; const answer = g.counter > 0; if (answer) k *= F.answer * d.riposte;
  return { k: k * (1 + Math.min(F.chainMax, g.chain.n) * F.chainStep), answer };
}
export function landed(g, hits, answer) { g.chain.n += hits; g.chain.t = F.chainTime; if (answer) g.counter = 0; }
