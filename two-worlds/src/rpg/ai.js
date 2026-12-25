// Поведение обычных врагов. Каждый профиль решает, куда идти и чем бить; сам удар выполняет game.js.
// Возвращает { f, s, k, act }: шаг вперёд и вбок, множитель скорости, название удара (если пора бить).
import { MOODS } from './data.js';
import { AI } from './balance.js';

const R = () => Math.random();
const reach = u => u.K.range - 0.6;
const flee = u => { if (!u.fled && u.hp < u.max * AI.flee) { u.fled = true; u.away = 1.4; } return u.away > 0; };

const PROFILE = {
  brute: (g, u, q) => ({ f: q.gap > 0.35 ? 1 : 0, k: u.hp < u.max * AI.fury ? 1.35 : 1, act: q.gap < reach(u) && 'arc' }), // раненый звереет
  // Кружит, бросается и отскакивает; раненый убегает перевести дух; на замах героя шарахается вбок
  swift(g, u, q) {
    if (flee(u)) return { f: -1, k: 1.1 }; const h = g.hero, near = g.units.filter(v => v !== u && v.kind === u.kind && v.hp > 0 && v.side === 'foe').length;
    if (q.tg === h && h.slash?.heavy && !h.struck && q.gap < 2.6 && !u.dodged) { u.dodged = true; if (R() < AI.sidestep) { u.kx += Math.cos(u.yaw) * 7 * u.turn; u.kz -= Math.sin(u.yaw) * 7 * u.turn; } } if (!h.slash) u.dodged = false;
    if (u.cd > 0.3) return { f: q.gap < 1.7 ? -0.6 : q.gap > 3 ? 0.8 : 0, s: u.turn * 0.8, k: near ? 1.1 : 1 };
    return { f: 1, k: near ? 1.15 : 1, act: q.gap < reach(u) + 0.7 && 'lunge' };
  },
  ranged(g, u, q) { // держит дистанцию; призрак исчезает, когда его прижали
    if (u.K.blink && q.gap < 1.9 && (u.blink ?? 0) <= 0) { for (let i = 0; i < 8; i++) { const a = R() * 6.28, x = q.tg.x + Math.sin(a) * 4.5, z = q.tg.z + Math.cos(a) * 4.5; if (g.map.open(x, z) && (!u.room || g.map.roomAt(x, z) === u.room)) { u.x = x; u.z = z; u.fade = 0.9; u.pale = 0.5; u.blink = 6; u.cd = Math.max(u.cd, 0.7); break; } } }
    return { f: q.gap > 4.5 ? 1 : q.gap < 2.6 ? -0.8 : 0, s: q.gap < 5 ? u.turn * 0.35 : 0, act: q.gap < reach(u) && 'shot' };
  },
  caller(g, u, q) { const mine = g.units.filter(v => v.lead === u && v.hp > 0).length; if (u.room && u.cd <= 0 && !mine && (u.calls ?? 0) < AI.calls) return { f: 0, act: 'summon' }; return PROFILE.ranged(g, u, q); },
  // Идёт за щитом: спереди лёгкие удары почти не проходят. Щит пробивает сильный удар или парирование
  guard(g, u, q) { u.shield = u.cd > 0.15 ? 1 : 0; return { f: q.gap > 0.35 ? 1 : 0, s: q.gap < 2 ? u.turn * 0.25 : 0, k: u.shield ? 0.75 : 1.1, act: q.gap < reach(u) && 'arc' }; },
  blast: (g, u, q) => ({ f: q.gap > 0.5 ? 1 : 0, act: q.gap < 2.2 && (R() < 0.5 ? 'burst' : q.gap < reach(u) && 'arc') }), // бьёт по земле вокруг себя
  ambush(g, u, q) { if (u.sprung === undefined) { u.sprung = true; u.cd = 0; } return u.cd > 0.5 && q.gap < 2 ? { f: -0.7, s: u.turn * 0.5 } : { f: 1, act: q.gap < reach(u) + 1 && 'lunge' }; },
};
PROFILE.runner = (g, u, q) => { u.expire ??= AI.runner; return { f: -1, s: u.turn * 0.9 }; }; // убегает и через время исчезает
export const plan = (g, u, q) => { const p = PROFILE[u.K.ai](g, u, q); return { f: 0, s: 0, k: 1, act: false, ...p }; };
export const hidden = u => u.K.ai === 'ambush' && u.state === 'idle';

// Особенность элитного врага
export const mood = () => { const k = Object.keys(MOODS); return k[Math.floor(R() * k.length)]; };
export function live(g, u, dt) {
  u.away = Math.max(0, (u.away ?? 0) - dt); u.blink = (u.blink ?? 0) - dt; u.pale = Math.max(0, (u.pale ?? 0) - dt); if (u.state === 'idle') return;
  if (u.mood === 'ward') { u.wt = (u.wt ?? AI.wardEvery - 2) + dt; if (u.wt > AI.wardEvery) u.wt = 0; u.ward = u.wt < AI.wardTime; }
  if (u.mood === 'mend') { u.calm = (u.calm ?? 0) + dt; if (u.calm > AI.mendWait && u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * AI.mend * dt); }
  if (u.mood === 'horde' && !u.split && u.hp < u.max / 2) { u.split = true; for (const o of [-1.4, 1.4]) { const [x, z] = u.room ? g.map.clampTo(u.room, u.x + o, u.z) : [u.x + o, u.z]; if (!g.map.open(x, z)) continue; const v = g.spawn(u.kind, Math.max(1, u.lvl - 2), x, z, { room: u.room, rank: u.rank }); v.adds = true; v.state = 'chase'; v.lead = u; } }
}
// Сколько урона пройдёт через щит, защиту и особенность. how: heavy, magic, answer
export function soften(g, u, dmg, how) {
  u.calm = 0; if (u.ward) return 0; let k = 1 - (u.K.def ?? 0); if (u.mood === 'stone') k *= AI.stone;
  if (u.shield && !u.stun && !how.by) { const a = Math.atan2(g.hero.x - u.x, g.hero.z - u.z) - u.yaw; if (Math.cos(a) > 0.2) { if (how.heavy && !how.magic || how.answer) { u.shield = 0; u.stun = Math.max(u.stun, AI.broken); u.state = 'chase'; u.wind = 0; g.ui.flash('Щит пробит'); g.sound.parry(); } else k *= how.magic ? 0.6 : AI.shield; } }
  return dmg * k;
}
