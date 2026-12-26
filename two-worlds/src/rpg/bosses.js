// Боссы: фазы и приёмы. Кто что умеет — в data.js (BOSSES), числа — в balance.js (BOSS).
// Приём: wind — что видно во время замаха, go — сам удар, slow — во сколько раз дольше замах, far — можно начинать издалека.
import { ROW } from '../glyphs.js';
import { BOSSES, DUNGEONS, FOES, TOTEMS, RANK_RGB } from './data.js';
import { BOSS } from './balance.js';

const R = () => Math.random(), hyp = Math.hypot;
export const phase = u => u.K.phases[u.phase ?? 0];
export const seals = (g, u) => g.units.filter(v => v.lead === u && v.K.still && v.hp > 0);
const circle = (g, u, x, z, r, dur, k, o = {}) => { const q = { side: 'foe', act: 'slam', x, z, r, t: 0, dur, dmg: u.atk * k, own: u, ...o }; g.zones.push(q); return q; };
const clamp = (g, u, x, z) => u.room ? g.map.clampTo(u.room, x, z) : [x, z];
const add = (g, u, K, kind, x, z, o = {}) => { const v = g.place(K, kind, Math.max(1, u.lvl - 3), ...clamp(g, u, x, z), { room: u.room, rank: u.rank }); Object.assign(v, { state: 'chase', adds: true, lead: u }, o); return v; };
const puff = (g, x, z, col, n = 50) => { for (let i = 0; i < n; i++) g.fx.add([x + (R() - 0.5), R() * 1.8, z + (R() - 0.5)], [(R() - 0.5) * 2, R() * 2, (R() - 0.5) * 2], 0.4 + R() * 0.5, ROW.rune, col, 0.14); };
const totems = (g, u, kind, n) => { for (let i = 0; i < n; i++) { const [x, z] = g.map.spot(u.room, 1.8), v = add(g, u, TOTEMS[kind], kind, x, z); v.hp = v.max = Math.max(1, Math.round(u.max * TOTEMS[kind].part)); puff(g, x, z, TOTEMS[kind].col); } };

export const MOVES = {
  arc: {},
  slam: { slow: 1.35, wind: (g, u) => circle(g, u, u.x, u.z, 2.9 + u.scale * 0.5, u.windT, 1.5), go: (g, u) => { u.after = 1.7; } },
  charge: { slow: 1.15, far: true, go: (g, u) => { u.dash = 12; u.hitT = 0.6; u.after = 1.5; } },
  rain: { slow: 1.1, far: true, wind(g, u) { const h = g.hero; for (let i = 0; i < 5 + (u.phase ?? 0); i++) { const p = i ? [h.x + (R() - 0.5) * 7, h.z + (R() - 0.5) * 7] : [h.x, h.z]; circle(g, u, p[0], p[1], 1.5, u.windT + 0.35, 1.1, { t: -i * 0.12, fire: true, act: 'rain' }); } } },
  fan: { slow: 1.1, far: true, go(g, u, fire) { const n = u.rage ? 11 : 7; for (let i = 0; i < n; i++) fire(u.yaw + (i - (n - 1) / 2) * 0.24, 6.4, RANK_RGB[u.rank], 0.36); } },
  summon: { slow: 1.2, far: true, go(g, u) { if (g.units.filter(v => v.lead === u && v.hp > 0).length >= BOSS.adds) return; const pool = DUNGEONS[u.rank].foes; for (const o of [-2.4, 2.4]) { const k = pool[Math.floor(R() * pool.length)]; add(g, u, FOES[k], k, u.x + o, u.z + 1); } g.sound.shadow(); } },
  // Костяной страж: полоса шипов вперёд; кольцо, в котором безопасно только вплотную
  spikes: { slow: 1.15, far: true, wind(g, u) { const a = Math.atan2(g.hero.x - u.x, g.hero.z - u.z); u.yaw = a; for (let i = 0; i < 7; i++) circle(g, u, u.x + Math.sin(a) * (1 + i * 1.15), u.z + Math.cos(a) * (1 + i * 1.15), 0.85, u.windT + i * 0.06, 1.2, { act: 'spikes', fire: true, col: [0.95, 0.92, 0.8] }); }, go: (g, u) => { u.hitT = 0.6; u.after = 0.9; } },
  ring: { slow: 1.7, far: true, wind: (g, u) => circle(g, u, u.x, u.z, 6.5, u.windT, 1.4, { r0: 2.3 + u.r, act: 'ring' }), go: (g, u) => { u.after = 1.3; } },
  // Серый Клык: три броска подряд, открыт только после последнего
  hunt: { slow: 1.1, far: true, go(g, u) { u.dash = 13; u.hitT = 0.45; u.chain = (u.chain ?? 3) - 1; if (u.chain <= 0) { u.chain = undefined; u.after = 1.9; } } },
  // Гром-Ург: барабан лечит и ускоряет его, пока не разбит; земля расходится волнами
  drum: { slow: 1.2, far: true, go(g, u) { if (!seals(g, u).length) { totems(g, u, 'drum', 1); g.ui.flash('Боевой барабан лечит вождя. Разбейте его'); g.sound.roar(); } } },
  quake: { slow: 1.3, far: true, wind(g, u) { for (let i = 0; i < 3; i++) circle(g, u, u.x, u.z, u.r + 2.2 * (i + 1), u.windT + i * 0.5, 1.15, { r0: i ? u.r + 2.2 * i : 0, act: 'quake' }); }, go: (g, u) => { u.hitT = 1.1; u.after = 1.5; } },
  // Рыцарь Пепла: угли остаются гореть; вихрь искр
  embers: { slow: 1.15, far: true, wind(g, u) { const h = g.hero; for (let i = 0; i < 4; i++) { const p = i ? [h.x + (R() - 0.5) * 8, h.z + (R() - 0.5) * 8] : [h.x, h.z]; circle(g, u, ...clamp(g, u, ...p), 1.4, u.windT + 0.3, 1, { act: 'rain', fire: true, leave: BOSS.burn }); } } },
  spiral: { slow: 1.4, far: true, go: (g, u) => { u.hitT = 1.5; u.spray = { t: 0, a: u.yaw }; u.after = 1.5; } },
  // Змей: уходит под землю и бьёт из-под ног; прилив — спасают только островки
  dive: { slow: 1, far: true, go: (g, u) => { u.state = 'dive'; u.st = 0; u.spot = null; } },
  tide: { slow: 2.6, far: true, wind(g, u) { const h = g.hero, a = R() * 6.28, near = clamp(g, u, h.x + Math.sin(a) * 2.4, h.z + Math.cos(a) * 2.4); g.zones.push({ side: 'foe', act: 'tide', x: u.x, z: u.z, r: 9, room: u.room, safe: [[...near, 1.5], [...g.map.spot(u.room), 1.5], [...g.map.spot(u.room), 1.5]], t: 0, dur: u.windT, dmg: u.atk * 1.5, own: u, col: [0.4, 0.9, 1] }); g.ui.flash('Встаньте в светлый круг'); }, go: (g, u) => { u.after = 1.4; } },
  // Первый Охотник: шаг за спину; эхо поверженных стражей
  blink: { slow: 0.7, far: true, go(g, u) { const h = g.hero, a = h.yaw + Math.PI, [x, z] = clamp(g, u, h.x + Math.sin(a) * (u.r + 0.9), h.z + Math.cos(a) * (u.r + 0.9)); puff(g, u.x, u.z, [0.5, 0.32, 1]); if (g.map.open(x, z)) { u.x = x; u.z = z; } puff(g, u.x, u.z, [0.5, 0.32, 1]); u.yaw = Math.atan2(h.x - u.x, h.z - u.z); u.state = 'wind'; u.st = 0; u.act = 'arc'; u.windT = BOSS.blinkWind; g.sound.shadow(); } },
  echo: { slow: 1.3, far: true, go(g, u) { if (g.units.some(v => v.lead === u && v.echo && v.hp > 0)) return; const i = Math.floor(R() * 5), k = [i, (i + 1 + Math.floor(R() * 4)) % 5]; k.forEach((n, j) => { const B = BOSSES[n]; add(g, u, { ...B, name: `Эхо: ${B.name}`, boss: false, ai: 'brute', scale: B.scale * 0.6, range: 2, hp: 1.6, atk: 0.9, noShadow: true }, 'echo', u.x + (j ? 2.6 : -2.6), u.z + 1, { echo: true }); }); g.sound.shadow(); } },
  // Красные порталы: метка палача ведёт героя до последнего мига; отражения безликого короля
  mark: { slow: 1.6, far: true, wind: (g, u) => circle(g, u, g.hero.x, g.hero.z, 1.7, u.windT, 1.7, { act: 'mark', follow: true, col: [1, 0.15, 0.2] }), go: (g, u) => { u.after = 1.2; } },
  mirror: { slow: 1.1, far: true, go(g, u) { if (g.units.filter(v => v.echo && v.hp > 0).length) return; const [a, b] = [u.x, u.z], pts = [0, 1, 2].map(i => clamp(g, u, u.room.x + Math.sin(i * 2.1 + 1) * 4, u.room.z + Math.cos(i * 2.1 + 1) * 3.5)); [u.x, u.z] = pts[0]; [[a, b], pts[1], pts[2]].forEach(p => { const v = add(g, u, { ...u.K, boss: false, ai: 'ranged', shot: [1, 0.4, 0.6], range: 8, atk: 0.45, noShadow: true }, 'mirror', ...p, { echo: true }); v.hp = v.max = Math.max(1, Math.round(u.max * 0.015)); puff(g, p[0], p[1], [1, 0.3, 0.5]); }); g.ui.flash('Отражения бьют слабее и гаснут от одного удара'); g.sound.shadow(); } },
  // Истинная Система отдаёт приказ: кто не послушался к концу замаха — получает удар
  command: { slow: 3, far: true, wind(g, u) { const rule = R() < 0.5 ? 'stay' : 'move'; g.zones.push({ side: 'foe', act: 'command', rule, hero: g.hero, x: u.x, z: u.z, r: 9, room: u.room, t: 0, dur: Math.max(1.5, u.windT), dmg: u.atk * 1.3, own: u, col: rule === 'stay' ? [1, 0.35, 0.3] : [0.35, 0.9, 1] }); g.ui.banner(rule === 'stay' ? 'СТОЯТЬ' : 'ИДТИ', rule === 'stay' ? 'Не двигайтесь, пока приказ не исчезнет' : 'Двигайтесь, пока приказ не исчезнет', 'order'); }, go: (g, u) => { u.after = 1.2; } },
  brood: { slow: 1.2, far: true, go(g, u) { const mine = g.units.filter(v => v.lead === u && v.hp > 0).length; for (let i = 0; i < Math.min(2, BOSS.adds - mine); i++) add(g, u, FOES.slime, 'slime', u.x + (i ? 1.8 : -1.8), u.z + 1.2); g.sound.shadow(); } },
};

// Что случается один раз при входе в фазу
const ENTER = {
  pack: (g, u) => MOVES.summon.go(g, u),
  drum: (g, u) => MOVES.drum.go(g, u),
  wall(g, u) { u.shield = 1; },
  seals(g, u) { totems(g, u, 'seal', 3); u.sealed = true; g.ui.flash('Разбейте три печати: пока они целы, он неуязвим'); },
  split(g, u) { u.scale *= 0.84; u.r *= 0.84; for (let i = 0; i < 3; i++) add(g, u, FOES.slime, 'slime', u.x + Math.sin(i * 2.1) * 2, u.z + Math.cos(i * 2.1) * 2); },
  mirror: (g, u) => MOVES.mirror.go(g, u),
};

function next(g, u) {
  u.phase = (u.phase ?? 0) + 1; const P = phase(u); Object.assign(u, { turnT: BOSS.turn, stun: 0, open: 0, state: 'chase', wind: 0, hit: 0, dash: 0, after: 0, chain: undefined, spray: null, move: 0, cd: 0.5, rage: u.phase >= 2 });
  g.zones = g.zones.filter(q => q.own !== u); g.ui.banner(P.name.toUpperCase(), P.text, 'boss'); g.sound.roar(); if (!g.calm) g.shake = 0.25; puff(g, u.x, u.z, u.K.col, 120);
  const h = g.hero, dx = h.x - u.x, dz = h.z - u.z, l = hyp(dx, dz) || 1; if (l < 4) { g.vel[0] += dx / l * 9; g.vel[1] += dz / l * 9; } // волна отталкивает, но не ранит
  ENTER[P.enter]?.(g, u);
}

// Каждый шаг, раньше обычных решений. true — босс занят сменой фазы или под землёй
export function live(g, u, dt) {
  const q = u.K.phases[(u.phase ?? 0) + 1]; if (u.state === 'idle') return false;
  if (u.sealed && !seals(g, u).length) { u.sealed = false; u.stun = BOSS.sealStun; u.open = BOSS.sealOpen; u.state = 'chase'; u.wind = 0; g.zones = g.zones.filter(z => z.own !== u); g.ui.banner('ПЕЧАТИ РАЗБИТЫ', 'Он уязвим', 'boss'); g.sound.parry(); }
  if (q && !(u.turnT > 0) && !u.sealed && u.state !== 'dive' && u.hp <= u.max * q.at + 1) next(g, u);
  u.turnT = Math.max(0, (u.turnT ?? 0) - dt); u.ward = u.turnT > 0 || !!u.sealed || u.state === 'dive';
  if (u.turnT > 0) { u.run = 0; return true; }
  const P = phase(u); u.quick = (P.speed ?? 1) * (seals(g, u).some(v => v.kind === 'drum') ? BOSS.drumSpeed : 1);
  if (seals(g, u).some(v => v.kind === 'drum')) u.hp = Math.min(u.max * P.at, u.hp + u.max * BOSS.drumHeal * dt);
  if (P.enter === 'wall' || u.phase > 0 && u.K.wall) { if (!u.shield && (u.wallT = (u.wallT ?? BOSS.wallBack) - dt) <= 0) { u.shield = 1; u.wallT = undefined; } }
  if (u.spray && u.state === 'hit') { u.spray.t -= dt; if (u.spray.t <= 0) { u.spray.t = 0.11; u.spray.a += 0.5; for (const o of [0, Math.PI]) shot(g, u, u.spray.a + o, 5, u.K.col, 0.34, 0.8); } } else u.spray = null;
  if (u.state === 'dive') {
    u.st += dt; u.pale = 0.95; u.wind = u.hit = 0; const h = g.hero;
    if (u.st < BOSS.dive) { if (R() < dt * 40) g.fx.add([u.x + (R() - 0.5), 0.1, u.z + (R() - 0.5)], [0, 1, 0], 0.5, ROW.stone, [0.5, 0.8, 0.8], 0.14); const k = 1 - Math.exp(-dt * 2.4); [u.x, u.z] = clamp(g, u, u.x + (h.x - u.x) * k, u.z + (h.z - u.z) * k); } else if (!u.spot) { u.spot = clamp(g, u, h.x, h.z); circle(g, u, ...u.spot, 2.2, BOSS.diveWarn, 1.5, { act: 'dive' }); }
    if (u.st >= BOSS.dive + BOSS.diveWarn) { [u.x, u.z] = u.spot; if (u.trail) u.trail = u.trail.map(() => [u.x, u.z]); u.state = 'hit'; u.st = 0; u.hitT = 0.4; u.after = 1.7; u.pale = 0; u.ward = false; } return true;
  }
  return false;
}
const shot = (g, u, yaw, v, col, r = 0.4, k = 1) => g.shots.push({ side: u.side, x: u.x + Math.sin(yaw) * u.r, z: u.z + Math.cos(yaw) * u.r, y: 0.95, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, life: 2.2, dmg: g.power(u) * k, r, hits: new Set(), col, own: u });

export function choose(g, u, gap) { // пора ли бить и чем
  const list = phase(u).moves; let a = u.chain ? 'hunt' : list[u.move % list.length]; if (u.sealed && !MOVES[a].far) a = 'rain'; if (u.cd > 0 || gap > (MOVES[a].far ? 8 : u.K.range)) return false;
  if (!u.chain) u.move++; const M = MOVES[a]; u.state = 'wind'; g.sound.growl(u.K.model, true); u.st = 0; u.act = a; u.windT = Math.max(BOSS.minWind, u.K.wind * (M.slow ?? 1) * (u.rage ? 0.82 : 1)); if (u.chain) u.windT = BOSS.huntWind; M.wind?.(g, u); return true;
}
export function release(g, u) { MOVES[u.act]?.go?.(g, u, (yaw, v, col, r) => shot(g, u, yaw, v, col, r)); if (u.chain) u.cd = 0; }

// Сколько урона дойдёт: неуязвимость, щит спереди и граница фазы (её нельзя проскочить одним ударом)
export function soften(g, u, dmg, how) {
  if (u.ward) return 0;
  if (u.shield && !u.stun && !how.by && u.K.wall) { const a = Math.atan2(g.hero.x - u.x, g.hero.z - u.z) - u.yaw; if (Math.cos(a) > 0.2) { if (how.heavy && !how.magic || how.answer) { u.shield = 0; u.wallT = BOSS.wallBack; u.open = Math.max(u.open, BOSS.wallOpen); u.stun = BOSS.wallOpen * 0.6; u.state = 'chase'; u.wind = 0; g.zones = g.zones.filter(q => q.own !== u); g.ui.flash('Щит пробит'); g.sound.parry(); } else dmg *= BOSS.wall; } }
  const q = u.K.phases[(u.phase ?? 0) + 1]; return q ? Math.min(dmg, Math.max(0, u.hp - u.max * q.at)) : dmg;
}

export function farewell(g, u) { // у каждого своя гибель
  const { col, end } = u.K, n = 260; g.shots = g.shots.filter(p => p.own !== u);
  for (let i = 0; i < n; i++) { const a = i * 0.39, k = i / n; const [p, v] = end === 'column' ? [[Math.sin(a) * 0.7, k * 3, Math.cos(a) * 0.7], [0, 3 + R() * 3, 0]] : end === 'spiral' ? [[Math.sin(a) * k * 4, 0.3 + k, Math.cos(a) * k * 4], [-Math.sin(a) * k * 5, 1 + k * 3, -Math.cos(a) * k * 5]] : [[0, 1, 0], [Math.sin(a) * (3 + R() * 6), R() * 5, Math.cos(a) * (3 + R() * 6)]];
    g.fx.add([u.x + p[0], p[1], u.z + p[2]], v, 0.8 + R(), end === 'burst' ? ROW.stone : ROW.rune, col, 0.19, { drag: 1.5, glow: 0.9, g: end === 'burst' ? 5 : 0 }); }
}
