// Мировые события: что идёт сейчас по местным часам, как начинается и чем кончается. Других игроков и сервера нет. Числа — в balance.js (EVENT).
import { EVENTS, DUNGEONS, FOES, BOSSES, RANK_LEVEL, RANKS } from './data.js';
import { EVENT as E } from './balance.js';
import { dayOf, turn } from './guilds.js';
import * as tale from './tale.js';

const R = () => Math.random(), hyp = Math.hypot, pick = a => a[Math.floor(R() * a.length)];
export const slotOf = (d = new Date()) => dayOf(d) * (24 / E.hours) + Math.floor(d.getHours() / E.hours);
const mix = n => { let h = Math.imul(n ^ 0x9e3779b9, 2654435761); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };

export function roll(s, slot = slotOf()) { const t = turn(s.ev.slot, slot, 1); if (t === 'new') s.ev = { slot, done: false, told: false }; else if (t === 'back') s.ev = { slot, done: true, told: true }; } // часы назад: событие этого часа уже не считается
// Событие сейчас: { id, …, story } или null. Сюжетный разлом открыт, пока глава его ждёт
export function now(s, d = new Date()) {
  const rift = tale.current(s) === 'rift'; if (rift) return { id: 'rift', ...EVENTS.rift, story: true, left: null }; roll(s, slotOf(d)); if (s.ev.done || tale.chapter(s) < E.from) return null;
  const n = mix(s.ev.slot), list = Object.keys(EVENTS).filter(k => s.rank >= EVENTS[k].rank && !(k === 'rift' && !s.told.includes('rift')) && !(k === 'red' && s.red !== null)); if (n % 100 < E.quiet || !list.length) return null;
  const id = list[(n >>> 8) % list.length], left = (E.hours - d.getHours() % E.hours) * 60 - d.getMinutes(); return { id, ...EVENTS[id], left };
}
export const reward = (s, id) => { const k = EVENTS[id].k; return { gold: Math.round((E.gold + E.goldRank * s.rank) * k), ore: Math.round((E.ore + E.oreRank * s.rank) * k), herb: 3 + EVENTS[id].cores, cores: EVENTS[id].cores }; };

export function begin(g, id) { // вход; что за событие идёт, проверяем заново
  const s = g.S.s, e = now(s); if (g.busy || e?.id !== id) return false; const slot = s.ev.slot;
  if (id === 'red') { s.red = s.rank; g.start(s.rank, false, true, { event: id, slot }); return true; }
  if (id === 'invasion' || id === 'city') { g.travel(id === 'city'); g.raid = { id, slot, rank: s.rank, wave: 0, waves: E.waves, wait: 1.5 }; if (id === 'city') for (const [x, z] of E.barriers) { const w = g.place(E.barrier, 'barrier', s.lvl, x, z, { side: 'ward' }); w.max = w.hp = Math.round(g.S.d.hp * E.barrierHp); } g.ui.banner(e.name.toUpperCase(), id === 'city' ? 'Сохраните хотя бы один барьер' : `Волн: ${E.waves}`, 'danger'); g.sound.roar(); return true; }
  g.start(s.rank, false, false, { event: id, slot, story: !!e.story }); return true;
}

export function tick(g, dt) { // волны во дворе и в городе
  const q = g.raid; if (!q || g.dead) return; if (g.foes().some(f => !f.dummy)) return; if (q.id === 'city' && q.wave && !g.wards().length) return lose(g);
  if (q.wave >= q.waves) { g.raid = null; g.units = g.units.filter(u => u.side !== 'ward'); win(g, q.id, q.slot); return; } if ((q.wait -= dt) > 0) return; q.wave++; q.wait = 2.5;
  const pool = DUNGEONS[q.rank].foes.filter(k => !['caller', 'ambush'].includes(FOES[k].ai)), n = E.wave + (q.rank > 2 ? 1 : 0); for (let i = 0; i < n; i++) { let x = 0, z = 0; for (let k = 0; k < 60; k++) { x = -14 + R() * 28; z = -2 + R() * 11; if (g.map.open(x, z) && hyp(x - g.hero.x, z - g.hero.z) > 4) break; } [x, z] = g.map.move(x, z, x, z); const u = g.spawn(pick(pool), RANK_LEVEL[q.rank] + q.wave, x, z, { rank: q.rank, grade: q.wave === q.waves && !i ? 1 : 0 }); u.state = 'chase'; u.cd = 1; }
  if (q.wave > 1) g.ui.flash(`Волна ${q.wave} из ${q.waves}`); g.sound.roar();
}
export function lose(g) { g.raid = null; g.units = g.units.filter(u => u.side !== 'ward' && (u.side !== 'foe' || u.dummy)); g.ui.banner('БАРЬЕРЫ ПАЛИ', 'Гильдия отбила улицы сама. Можно попробовать снова, пока событие идёт', 'danger'); }

// Награда за событие — один раз за срок
export function win(g, id, slot, story = false) {
  const S = g.S, s = S.s, first = story ? !s.count.rift : s.ev.slot === slot && !s.ev.done; if (!story && s.ev.slot === slot) s.ev.done = true; if (id === 'rift') s.count.rift++; if (!first) { S.check(); return false; }
  s.count.event++; const r = reward(s, id), xp = Math.round(S.need() * E.xp * EVENTS[id].k); for (const k in r) s[k] += r[k]; g.loot(s.rank, E.luck); if (EVENTS[id].cores > 1) g.loot(s.rank, E.luck * 2);
  S.notify('event', { name: EVENTS[id].name, lines: [EVENTS[id].won, `Опыт +${xp}, золото +${r.gold}, руда +${r.ore}`, `Трава +${r.herb}, ядра +${r.cores}`] }); S.gain(xp); S.check(); S.save(); return true;
}

// Портал события: чем он отличается от обычного
export const look = id => id === 'rift' ? { name: 'Разлом между мирами', floor: [0.42, 0.4, 0.7], wall: [0.5, 0.36, 0.8], torch: [0.75, 0.5, 1] } : id === 'cursed' ? { name: 'Проклятая территория', floor: [0.46, 0.56, 0.36], wall: [0.4, 0.5, 0.34], torch: [0.6, 1, 0.35] } : null;
export function prepare(run) { const k = E.run[run.event]; if (!k) return; Object.assign(run.mod, k.mod); run.hard = k.hard; run.t *= k.time ?? 1; run.max = run.t; run.omen = null; }
export function fill(g, map) { // гости события, уже после обычных врагов
  const run = g.run, { rank } = run, room = map.rooms.find(r => r.type === 'elite') ?? map.rooms.find(r => r.type === 'fight');
  if (run.event === 'hunt') { const [k, name] = pick(E.beasts), u = g.place({ ...FOES[k], name, ai: FOES[k].ai === 'ambush' ? 'swift' : FOES[k].ai, noShadow: true, named: true }, k, RANK_LEVEL[rank] + 3, ...map.spot(room), { room, rank, grade: 1 }); u.max = u.hp = Math.round(u.max * E.beastHp); u.scale *= 1.25; u.beast = true; g.ui.toast(`Где-то здесь ${name}`, '#ffd98a'); }
  if (run.event === 'rift') { const up = Math.min(5, rank + 1), u = g.spawn(pick(DUNGEONS[up].foes.filter(k => !['ambush', 'caller'].includes(FOES[k].ai))), RANK_LEVEL[rank] + 4, ...map.spot(room), { room, rank: up, grade: 0 }); u.beyond = true; }
}
export const pool = (run, foes) => run.event === 'rift' ? DUNGEONS.slice(Math.max(0, run.rank - 2), run.rank + 1).flatMap(D => D.foes) : foes;
export const guest = rank => pick([0, 1, 2, 3, 4, 7].filter(i => i !== rank && i < BOSSES.length)); // мировой босс — чужой страж
export const line = e => e.left === null ? 'Открыт, пока вы не войдёте' : `Ещё ${Math.floor(e.left / 60) ? `${Math.floor(e.left / 60)} ч ` : ''}${e.left % 60} мин`;
export const level = (s, e) => `ранг ${RANKS[s.rank]}, ${'●'.repeat(e.hard)}${'○'.repeat(3 - e.hard)}`;
