// Гильдии, контракты, недельное задание и рейтинг. Меняет только состояние s, картинкой не занимается. Числа — в balance.js (GUILD).
// Контракт хранится как номер, ранг и отметка счётчика при взятии: условия и награда всегда пересчитываются отсюда, поэтому их не подделать и не получить дважды.
import { GUILDS, CONTRACTS, ORDERS_BIG, HUNTERS, RANKS } from './data.js';
import { GUILD as G } from './balance.js';

const KEYS = Object.keys(GUILDS);
// Дни считаем по местному календарю; неделя начинается в понедельник
export const dayOf = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const weekOf = day => Math.floor((day + 3) / 7);
// Новый ли это срок. Часы перевели назад — нового нет, но и ждать «будущего» не заставляем
export function turn(old, now, slack = 1) { if (!Number.isInteger(old) || now > old) return 'new'; return old - now > slack ? 'back' : 'same'; }

const seeded = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9 | 0; const t = Math.imul(h ^ (h >>> 13), 3266489909); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }; };
export const count = (s, key) => key.startsWith('rank:') ? s.cleared[+key.slice(5)] ?? 0 : s.count[key] ?? 0;

// Что за контракт скрывается под номером: d<день>.<гильдия>.<0|1> или w<неделя>.<гильдия>.0
export function spec(id, rank) {
  const m = /^([dw])(\d{1,7})\.([a-z]+)\.([01])$/.exec(id); if (!m || !(m[3] in GUILDS) || !(rank >= 0 && rank <= 5)) return null; const [, kind, num, guild, i] = m, big = kind === 'w', rnd = seeded(`${kind}${num}${guild}`);
  const pool = (big ? ORDERS_BIG : CONTRACTS[guild]).filter(q => rank >= (q.from ?? 0)), a = Math.floor(rnd() * pool.length), q = pool[(a + +i) % pool.length]; if (big && +i) return null;
  const key = q.key === 'rank' ? `rank:${rank}` : q.key, need = q.key === 'earn' ? Math.round(q.need * (rank + 1) ** 1.6 / 10) * 10 : q.need, k = big ? G.big : 1;
  return { id, guild, big, key, need, rank, text: q.text.replace('#', key === 'earn' ? need.toLocaleString('ru-RU') : need).replace('@', RANKS[rank]), gold: Math.round((G.gold + G.goldRank * rank) * k), rep: Math.round(G.rep * (big ? G.bigRep : 1)), herb: big ? 4 : 1, cores: big ? 1 : 0 };
}
export const xpOf = (c, lvl) => Math.round((G.xp + lvl * G.xpLvl) * (c.big ? G.big : 1));

// Новый день и новая неделя: предложения обновляются, взятые контракты остаются
export function roll(s, day = dayOf()) {
  const w = s.work, week = weekOf(day), d = turn(w.day, day), k = turn(w.week, week, 0);
  if (d === 'new') { w.day = day; w.rank = s.rank; w.done = w.done.filter(id => id[0] === 'w'); } else if (d === 'back') w.day = day;
  if (k === 'new') { w.week = week; w.wrank = s.rank; w.done = w.done.filter(id => id[0] === 'd'); w.from = { kill: s.count.kill, clear: s.count.clear, contract: s.count.contract }; w.paid = false; } else if (k === 'back') w.week = week;
}
export function offers(s) {
  const w = s.work, big = [0, 1].map(i => KEYS[(w.week + i * 2) % KEYS.length]).map(g => [`w${w.week}.${g}.0`, w.wrank]), day = KEYS.flatMap(g => [0, 1].map(i => [`d${w.day}.${g}.${i}`, w.rank]));
  return [...big, ...day].filter(([id]) => !w.done.includes(id) && !w.active.some(a => a.id === id)).map(([id, r]) => spec(id, r));
}
export const active = s => s.work.active.map(a => { const c = spec(a.id, a.rank), have = Math.min(c.need, Math.max(0, count(s, c.key) - a.from)); return { ...c, have, ready: have >= c.need }; });
export function accept(s, id) { const c = offers(s).find(q => q.id === id); if (!c || s.work.active.length >= G.active) return false; s.work.active.push({ id, rank: c.rank, from: count(s, c.key) }); return true; }
export function drop(s, id) { const n = s.work.active.length; s.work.active = s.work.active.filter(a => a.id !== id); return s.work.active.length < n; }
export function claim(s, id) { // сдать: контракт уходит из списка раньше, чем выдаётся награда
  const c = active(s).find(q => q.id === id); if (!c?.ready) return null; drop(s, id); s.work.done.push(id); s.count.contract++; const was = level(s, c.guild);
  s.gold += c.gold; s.herb += c.herb; s.cores += c.cores; s.rep[c.guild] += c.rep; const up = level(s, c.guild), gifts = [];
  for (let l = was + 1; l <= up; l++) { const q = G.gifts[l]; for (const k in q) s[k] += q[k]; gifts.push({ l, q }); } return { ...c, up: up > was ? up : 0, gifts };
}

// Репутация
export const level = (s, g) => { let l = 0; while (l + 1 < G.steps.length && s.rep[g] >= G.steps[l + 1]) l++; return l; };
export const nextStep = (s, g) => G.steps[level(s, g) + 1] ?? null;
export const discount = s => level(s, 'coin') * G.discount;

// Задание недели
export const weekly = s => Object.entries(G.week).map(([k, need]) => ({ key: k, need, have: Math.min(need, Math.max(0, s.count[k] - s.work.from[k])) }));
export function payWeek(s) { if (s.work.paid || weekly(s).some(q => q.have < q.need)) return null; s.work.paid = true; const r = weekReward(s); s.gold += r.gold; s.cores += r.cores; s.herb += r.herb; return r; }
export const weekReward = s => ({ gold: 500 + s.rank * 700, cores: 2, herb: 5 });

// Рейтинг охотников города: жители и вы среди них, по боевой мощи
export const rating = might => [...HUNTERS.map(([name, rank, m]) => ({ name, rank, might: m })), { me: true, might }].sort((a, b) => b.might - a.might).map((q, i) => ({ ...q, place: i + 1 }));

export function cleanWork(o, s, int, list, obj) { // проверка сохранения
  const w = obj(o.work), num = v => Number.isInteger(v) && v > 0 && v < 1e6 ? v : null, ok = id => typeof id === 'string' && !!spec(id, 0);
  const act = [...new Map(list(w.active).map(obj).filter(a => ok(a.id)).map(a => [a.id, a])).values()].slice(0, G.active).map(a => { const rank = int(a.rank, 0, s.rank), c = spec(a.id, rank), now = count(s, c.key); return { id: a.id, rank, from: int(a.from, 0, now, now) }; });
  const f = obj(w.from); return { day: num(w.day), rank: int(w.rank, 0, s.rank), week: num(w.week), wrank: int(w.wrank, 0, s.rank), done: [...new Set(list(w.done).filter(ok))].slice(-24), active: act, from: Object.fromEntries(Object.keys(G.week).map(k => [k, int(f[k], 0, s.count[k], s.count[k])])), paid: !!w.paid };
}
