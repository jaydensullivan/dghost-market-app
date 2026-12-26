// Содержимое подземелья: кто где стоит, ловушки, бочки, двери с ключом, алтари, испытания, красный портал и оценка прохождения.
import { ROW } from '../glyphs.js';
import { BOSSES, DUNGEONS, RANK_LEVEL, SHRINES, OMENS } from './data.js';
import { FOES } from './data.js';
import { FOE_ATK, DUNGEON as D, RED, GRADE, TRIAL_TIME, TALE } from './balance.js';
import * as events from './events.js';
import * as tale from './tale.js';

const R = () => Math.random(), hyp = Math.hypot, pick = a => a[Math.floor(R() * a.length)];
export const bossOf = (rank, red) => red ? 6 + Math.floor(rank / 2) : rank;
const SRC = q => ({ x: q.x, z: q.z, yaw: 0, side: 'foe', trap: true });

export function begin(g, rank, trial, red, extra = {}) { // новое прохождение
  const time = trial ? TRIAL_TIME : D.time + rank * D.timeRank + (red ? RED.time : 0);
  g.run = { rank, trial, red, breath: g.S.d.last > 0, t: time, max: time, kills: 0, slain: 0, total: 0, raised: 0, secrets: 0, xp: 0, gold: 0, bonus: 0, items: [], done: false, hurt: 0, boss: null, key: false, seals: 0, omen: null, mod: { atk: 1, def: 1, gold: 1, xp: 1 }, hard: red ? RED.hard : null, drank: 0, fight: null, event: extra.event ?? null, slot: extra.slot ?? null, story: !!extra.story, arena: extra.arena ?? null };
  if (extra.event && !red) events.prepare(g.run); if (extra.arena) g.run.hard = TALE[extra.arena.id];
  g.props = { traps: [], urns: [], altars: [] };
}

export function fill(g, map) {
  const run = g.run, { rank, trial, red } = run, L = RANK_LEVEL[rank] + (red ? RED.lvl : 0), foes = events.pool(run, DUNGEONS[rank].foes), solo = trial || run.arena, foe = !solo && !red && !run.event && tale.nemesis(g.S.s, rank);
  if (!solo && !red && !run.event && R() < D.omen) { run.omen = pick(Object.keys(OMENS)); const o = OMENS[run.omen]; Object.assign(run.mod, o.mod); if (o.hard) run.hard = o.hard; }
  run.trapDmg = (11 + 3.1 * L) * FOE_ATK[rank] * D.trap * (red ? RED.hard.atk : 1);
  const horde = run.omen === 'horde' && pick(map.rooms.filter(r => r.type === 'fight'));
  map.rooms.forEach((r, i) => {
    const add = (k, grade, dl = 0) => { const u = g.spawn(k, L + dl + Math.floor(R() * 2), ...map.spot(r), { grade, room: r, rank }); run.total++; return u; }, any = () => pick(foes);
    if (r.type === 'fight') for (let k = 0; k < 3 + Math.min(2, Math.floor(i / 2)) + (rank > 2 ? 1 : 0) + (r === horde ? 3 : 0); k++) add(any(), 0, Math.floor(i / 2));
    if (r === horde) g.chests.push({ x: r.x, z: r.z - r.hh + 1, lid: 0, open: false, guard: r, rich: true });
    if (r.type === 'elite') { const u = foe && !run.foe ? g.place({ ...FOES[foe.kind], name: foe.name, named: true }, foe.kind, L + 1, ...map.spot(r), { grade: 1, room: r, rank }) : add(any(), 1, 1); if (foe && !run.foe) { run.foe = foe.id; run.total++; u.nem = foe.id; u.max = u.hp = Math.round(u.max * TALE.foeHp); } u.bearer = true; run.seals++; add(any(), 0, 1); add(any(), 0, 1); g.chests.push({ x: r.x, z: r.z - r.hh + 1, lid: 0, open: false, guard: r }); }
    if (r.type === 'boss') { const n = run.arena?.boss ?? (run.event === 'world' ? events.guest(rank) : bossOf(rank, red)), u = g.place(BOSSES[n], 'boss' + n, L + 3, r.x, r.z - 1.5, { grade: 2, room: r, rank }); u.yaw = 0; run.boss = u; }
    if (r.type === 'treasure') g.chests.push({ x: r.x, z: r.z - 1, lid: 0, open: false, mimic: rank > 0 && R() < D.mimic });
    if (r.type === 'secret' || r.type === 'vault') g.chests.push({ x: r.x, z: r.z - 1, lid: 0, open: false, rich: true });
    if (r.type === 'rare') for (const o of [-1.6, 0, 1.6]) g.chests.push({ x: r.x + o, z: r.z - 1, lid: 0, open: false, rich: !o });
    if (r.type === 'shrine') g.props.altars.push({ x: r.x, z: r.z - 0.8, room: r, kind: pick(Object.keys(SHRINES)) });
    if (r.type === 'trial') g.props.altars.push({ x: r.x, z: r.z - 0.8, room: r, kind: 'trial', wave: 0 });
    if (solo || !['fight', 'elite'].includes(r.type)) { if (!solo && r.type !== 'boss' && r.type !== 'start') urns(g, r, 2); return; }
    urns(g, r, 1 + Math.floor(R() * 3)); for (let k = Math.floor(R() * (D.traps + rank * D.trapsRank)); k > 0; k--) trap(g, r, pick(rank > 0 ? ['spikes', 'spikes', 'flame', 'dart'] : ['spikes']));
  });
  if (run.event) events.fill(g, map); if (run.omen === 'golden') { const r = pick(map.rooms.filter(q => q.type === 'fight')); g.spawn('golden', L, ...map.spot(r), { room: r, rank }); }
}
function urns(g, r, n) { for (let i = 0; i < n; i++) { const a = R() < 0.5 ? -1 : 1, x = r.x + a * (r.hw - 0.7), z = r.z + (R() * 2 - 1) * (r.hh - 1); if (g.map.open(x, z) && Math.abs(z - r.z) > 1.7) g.props.urns.push({ x, z, boom: R() < D.boom }); } } // у прохода не ставим
function trap(g, r, k) {
  if (k === 'dart') { const z = r.z + (R() * 2 - 1) * (r.hh - 1.5); g.props.traps.push({ k, x: r.x - r.hw + 0.3, z, room: r, t: R() * 2 }); return; } // стреляет вдоль комнаты
  const [x, z] = g.map.spot(r, 1.4); if (g.props.traps.every(q => hyp(q.x - x, q.z - z) > 2)) g.props.traps.push({ k, x, z, r: k === 'flame' ? 1 : 0.9, s: 0, t: R() * 2, room: r });
}

// --- Ход времени ---
export function tick(g, dt) {
  const h = g.hero, run = g.run; if (!run) return;
  for (const q of g.props.traps) {
    if (hyp(q.x - h.x, q.z - h.z) > 16) continue; q.t -= dt; const on = v => hyp(v.x - q.x, v.z - q.z) < q.r + 0.1;
    const bite = act => { for (const v of [h, ...g.allies()]) if ((v !== h || !g.dead) && on(v)) g.give(SRC(q), v, run.trapDmg, act); for (const f of g.foes()) if (!f.K.boss && on(f)) g.strike(f, run.trapDmg * D.trapFoe, { by: SRC(q) }); };
    if (q.k === 'spikes') { // ждёт шага героя, щёлкает и только потом бьёт
      if (q.s === 0) { if (on(h) && !g.dead) { q.s = 1; q.t = D.spikes[0]; g.sound.system(); } } else if (q.t <= 0) { q.s = (q.s + 1) % 4; q.t = D.spikes[q.s - 1] ?? 0; if (q.s === 2) { bite('trap'); g.sound.trap(); } }
    } else if (q.k === 'flame') { if (q.t <= 0) { q.s = (q.s + 1) % 3; q.t = D.flame[q.s]; q.hit = 0; } if (q.s === 2 && (q.hit -= dt) <= 0) { q.hit = 0.5; bite('trap'); } }
    else if (q.t <= 0) { const near = g.map.roomAt(h.x, h.z) === q.room && !g.run.done; q.t = D.dart; if (near) g.shots.push({ side: 'foe', x: q.x, z: q.z, y: 0.95, vx: 6, vz: 0, life: 2.4, dmg: run.trapDmg, r: 0.3, hits: new Set(), col: [1, 0.8, 0.4], own: SRC(q) }); }
  }
  for (const d of g.map.doors) if (d.kind === 'lock' && d.hp > 0 && hyp(d.x - h.x, d.z - h.z) < 2) { if (!run.key) { g.ui.flash('Заперто. Ключ у элитного врага'); continue; } d.hp = 0; run.key = false; g.ui.toast('Дверь открыта', '#ffd98a'); g.sound.door(); }
    else if (d.kind === 'seal' && d.hp > 0 && hyp(d.x - h.x, d.z - h.z) < 2) g.ui.flash(`Печать держат элитные враги. Осталось: ${run.seals}`);
  for (const a of g.props.altars) if (a.wave) { a.t -= dt; const left = g.foes().some(f => f.altar === a); if (!left) { if (a.wave < 2) wave(g, a); else { a.wave = 0; a.used = true; g.chests.push({ x: a.x, z: a.z + 1.6, lid: 0, open: false, rich: true }); g.ui.banner('ИСПЫТАНИЕ ПРОЙДЕНО', 'Награда ждёт у алтаря', 'up'); g.sound.level(); } } else if (a.t <= 0) { a.wave = 0; a.used = true; for (const f of g.foes()) if (f.altar === a) { f.hp = 0; f.state = 'dead'; f.st = 0; f.corpse = 0.01; } g.ui.banner('ВРЕМЯ ВЫШЛО', 'Алтарь погас. Идите дальше', 'danger'); } }
}
function wave(g, a) { const { rank } = g.run, n = 3 + (rank > 2 ? 1 : 0), pool = DUNGEONS[rank].foes; a.wave++; for (let i = 0; i < n; i++) { const u = g.spawn(pick(pool), RANK_LEVEL[rank] + 1, ...g.map.spot(a.room, 0.9), { room: a.room, rank, grade: a.wave === 2 && !i ? 1 : 0 }); u.altar = a; u.state = 'chase'; u.cd = 1; } g.ui.flash(`Волна ${a.wave} из 2`); g.sound.roar(); }

// --- Действия у алтарей ---
export function action(g) {
  const h = g.hero, a = g.props?.altars.find(q => !q.used && !q.wave && hyp(q.x - h.x, q.z - h.z) < 1.9); if (!a || g.dead) return null;
  if (a.kind === 'trial') return { id: 'altar', a, text: 'Испытание', hint: `Две волны врагов за ${D.trialTime} секунд. Награда — богатый сундук` }; const q = SHRINES[a.kind]; return { id: 'altar', a, text: q.name, hint: q.text };
}
export function use(g) {
  const a = action(g)?.a, s = g.S.s, d = g.S.d; if (!a) return;
  if (a.kind === 'trial') { a.t = D.trialTime; wave(g, a); return; }
  const q = SHRINES[a.kind]; if (q.cost && s.hp <= d.hp * q.cost + 1) { g.ui.flash('Слишком мало здоровья для жертвы'); return; }
  a.used = true; if (q.cost) s.hp -= Math.round(d.hp * q.cost); if (q.heal) { s.hp = d.hp; s.mp = d.mp; } for (const k in q.mod) g.run.mod[k] *= q.mod[k];
  g.ui.toast(q.done, '#aef3e6'); g.sound.level(); for (let i = 0; i < 80; i++) g.fx.add([g.hero.x + (R() - 0.5), R(), g.hero.z + (R() - 0.5)], [0, 1 + R() * 2, 0], 0.8 + R() * 0.5, ROW.rune, q.col, 0.15);
}

// --- Удар по обстановке. true — что-то задели ---
export function smash(g, heavy) {
  const h = g.hero, s = g.S.s; let any = false;
  for (const d of g.map.doors ?? []) if (!d.kind && d.hp > 0 && hyp(d.x - h.x, d.z - h.z) < 2.8) { d.hp -= heavy ? 2 : 1; any = true; for (let i = 0; i < 24; i++) g.fx.spark([d.x + (R() - 0.5) * 2, R() * 2, d.z + (R() - 0.5)], 2); if (d.hp <= 0) { s.count.secret++; if (g.run) g.run.secrets++; g.ui.toast('Найдена секретная комната'); g.sound.level(); g.S.check(); } }
  for (const u of g.props?.urns ?? []) if (!u.gone && hyp(u.x - h.x, u.z - h.z) < 2.1) {
    u.gone = any = true; for (let i = 0; i < 26; i++) g.fx.add([u.x, 0.2 + R() * 0.6, u.z], [(R() - 0.5) * 4, R() * 3, (R() - 0.5) * 4], 0.6 + R() * 0.4, ROW.fence, u.boom ? [1, 0.35, 0.2] : [0.7, 0.5, 0.35], 0.12, { g: 7, glow: 0.3 });
    if (u.boom) g.zones.push({ side: 'hero', x: u.x, z: u.z, r: 2.6, t: 0, dur: 0.45, dmg: g.S.d.atk * D.boomDmg, fire: true, col: [1, 0.5, 0.2] });
    else { const v = Math.round((3 + g.run.rank * 8) * (0.7 + R() * 0.6) * g.run.mod.gold); s.gold += v; g.run.gold += v; if (R() < D.urnPotion && s.potions < 5) { s.potions++; g.ui.toast('Найдено зелье'); } }
  }
  if (g.props) g.props.urns = g.props.urns.filter(u => !u.gone); return any;
}
// Мимик притворялся сундуком
export function reveal(g, c) { const u = g.spawn('mimic', RANK_LEVEL[g.run.rank] + 2, c.x, c.z, { room: g.map.roomAt(c.x, c.z), rank: g.run.rank }); u.state = 'chase'; u.cd = 0.8; g.chests = g.chests.filter(q => q !== c); g.ui.banner('МИМИК', 'Сундук был живым', 'danger'); g.sound.roar(); }

export function slain(g, u) { // последствия победы над врагом
  const run = g.run; if (!run) return; if (!u.adds && !u.K.boss && !u.altar && !u.K.prize && u.kind !== 'mimic' && !u.beast && !u.beyond) run.slain++; if (u.beast) { g.loot(run.rank, 0.2); events.win(g, 'hunt', run.slot); }
  if (u.K.prize) { const v = Math.round(u.K.prize * (1 + run.rank) * run.mod.gold); g.S.s.gold += v; run.gold += v; g.ui.toast(`Золотой падальщик: +${v} золота`, '#ffd98a'); g.sound.coin(); }
  if (u.kind === 'mimic') { g.loot(run.rank, 0.3); g.loot(run.rank, 0.1); }
  if (!u.bearer) return; run.seals--;
  if (g.map.doors.some(d => d.kind === 'lock' && d.hp > 0) && !run.key && !run.gave) { run.key = run.gave = true; g.ui.toast('Найден ключ от хранилища', '#ffd98a'); g.sound.coin(); }
  if (run.red && run.seals <= 0) { for (const d of g.map.doors) if (d.kind === 'seal') d.hp = 0; g.ui.banner('ПЕЧАТЬ СНЯТА', 'Путь к стражу и выход открыты', 'up'); g.sound.level(); }
}
export const trapped = run => !!run?.red && run.seals > 0 && !run.done; // из красного портала так просто не уйти

// --- Итог ---
export function score(run, hp) {
  const c = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), p = GRADE.time * c(run.t / run.max * GRADE.pace) + GRADE.hurt * (1 - c(run.hurt / (hp * GRADE.bars))) + GRADE.kill * c(run.total ? run.slain / run.total : 1);
  return GRADE.marks.find(([, min]) => p >= min)[0];
}
export function finish(g) { // считается один раз, при выходе из закрытого портала
  const run = g.run; if (!run?.done || run.trial || run.grade) return null; const s = g.S.s;
  run.grade = score(run, g.S.d.hp); run.prize = Math.round(run.gold * GRADE.gold[run.grade]); s.gold += run.prize; s.count.earn += run.gold + run.prize; if (!run.arena && 'SA'.includes(run.grade)) s.count.fine++;
  const n = 5 - 'SABCD'.indexOf(run.grade); if (!run.arena && !run.event && n > s.best[run.rank]) { s.best[run.rank] = n; run.record = true; } g.S.check(); return run;
}
export function defeat(g) { // поражение в красном портале забирает половину добычи этого захода, но не больше
  const run = g.run, s = g.S.s, gold = Math.min(s.gold, Math.round(run.gold * RED.loss)); s.gold -= gold;
  const loose = run.items.filter(i => s.inv.includes(i) && !g.S.on(i.id) && !i.uq && !i.up), gone = loose.slice(0, Math.floor(run.items.length * RED.loss)); s.inv = s.inv.filter(i => !gone.includes(i)); return { gold, items: gone.length };
}

// --- Картинка ---
export function draw(g, put, prop, seen) {
  const p = g.props; if (!p || !g.run) return; const near = q => hyp(q.x - g.cam[0], q.z - g.cam[2]) < seen;
  for (const u of p.urns) if (near(u)) prop('urn', u, u.boom ? [1, 0.25, 0.15, 0.6] : null);
  for (const a of p.altars) if (near(a)) { const col = a.kind === 'trial' ? [1, 0.5, 0.35] : SHRINES[a.kind].col; prop('altar', a, a.used ? [0.2, 0.2, 0.25, 0.7] : [...col, 0.35]); if (!a.used) for (let i = 0; i < 14; i++) { const q = g.time * 1.4 + i * 0.9, y = (g.time * 0.4 + i / 14) % 1; put([a.x + Math.cos(q) * 0.35, 1 + y * 0.9, a.z + Math.sin(q) * 0.35], ROW.rune, col, 0.15 * (1 - y), 1, 0.5); } }
  for (const t of p.traps) if (near(t)) {
    if (t.k === 'dart') { for (let i = 0; i < 6; i++) put([t.x, 0.7 + i * 0.09, t.z], ROW.stone, t.t < 0.5 && g.map.roomAt(g.hero.x, g.hero.z) === t.room ? [1, 0.6, 0.25] : [0.5, 0.45, 0.4], 0.18, 0.8, 0.8); continue; }
    if (t.k === 'spikes') for (let i = 0; i < 16; i++) { const x = t.x + (i % 4 - 1.5) * 0.45, z = t.z + (Math.floor(i / 4) - 1.5) * 0.45, up = t.s === 2; for (let j = 0; j < (up ? 4 : 1); j++) put([x, 0.05 + j * 0.16, z], up ? ROW.blade : ROW.sym, t.s === 1 ? [1, 0.35, 0.2] : up ? [0.9, 0.92, 1] : [0.62, 0.55, 0.5], 0.17, t.s ? 1 : 0.7, up ? 0.6 : 0.79); }
    else { const on = t.s === 2, warn = t.s === 1; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; put([t.x + Math.sin(a) * t.r, 0.05, t.z + Math.cos(a) * t.r], ROW.rune, on || warn ? [1, 0.45, 0.15] : [0.5, 0.34, 0.26], 0.15, 1, 0.5); } if (on) for (let i = 0; i < 40; i++) { const y = (g.time * 2.2 + i * 0.37) % 1, a = i * 2.4, r = (1 - y * 0.7) * t.r * ((i % 5) / 5); put([t.x + Math.sin(a) * r, y * 1.7, t.z + Math.cos(a) * r], ROW.spark, [1, 0.35 + (1 - y) * 0.45, 0.12], 0.2 * (1 - y * 0.6), 1, 0.7); } }
  }
}
