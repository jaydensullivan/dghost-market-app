// Проверка сохранения: из чужого или повреждённого текста берём только то, что похоже на правду.
// Лишние поля пропадают, числа приводятся к допустимым, повторы вещей и теней отбрасываются.
import { FOES, BOSSES, NODES, MAX_SKILL, STATS, STORY, TITLES, RARITY, WEAPONS, OFFHANDS, SLOTS, CELLS, CLASSES, EFFECTS, UNIQUES, GRADES, ORDERS } from './data.js';
import { home } from './shadows.js';
import { FORGE } from './balance.js';

export const LIMITS = { lvl: 999, stat: 9999, inv: 60, shadows: 44, squad: 8, up: FORGE.max, potions: 5, pearls: 10, siege: 7 };
const BIG = 1e12;
const int = (v, a = 0, b = BIG, d = a) => Number.isFinite(v) ? Math.min(b, Math.max(a, Math.floor(v))) : d;
const word = v => typeof v === 'string' ? v.replace(/[<>]/g, '').slice(0, 60) : '';
const list = v => Array.isArray(v) ? v : [], obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const uniq = (a, key = q => q) => { const seen = new Set(); return a.filter(q => !seen.has(key(q)) && seen.add(key(q))); };
const table = (src, keys, b = BIG, a = 0) => Object.fromEntries(keys.map(k => [k, int(src[k], a, b)]));

export const VERSION = 2;
// v1 → v2: одно кольцо стало двумя местами, в сюжет добавились главы «Неизвестный класс» (3) и «Наследие теней» (7).
// Номер главы сдвигаем так, чтобы ни одна уже полученная награда не выдалась второй раз.
const CHAPTER = [0, 1, 2, 3, 5, 6, 8, 9, 10];
export function migrate(o) {
  if (o.v === VERSION) return o; const eq = obj(o.eq), story = int(o.story, 0, CHAPTER.length - 1);
  return { ...o, v: VERSION, eq: { ...eq, ring1: eq.ring ?? null }, story: CHAPTER[story], lord: CHAPTER[story] > 7 };
}
export function parse(text) {
  const o = JSON.parse(text);
  if ((o?.v !== 1 && o?.v !== VERSION) || !(o.lvl >= 1) || !Array.isArray(o.inv) || !Array.isArray(o.shadows)) throw new Error('bad save');
  return o;
}

export function clean(o, fresh) {
  const f = fresh(), last = RARITY.length - 1;
  const inv = uniq(list(o.inv).map(obj).filter(i => i.slot in SLOTS && int(i.id) > 0).map(i => ({
    id: int(i.id), slot: i.slot, type: int(i.type, 0, i.slot === 'weapon' ? WEAPONS.length - 1 : i.slot === 'off' ? OFFHANDS.length - 1 : 0), rar: int(i.rar, 0, last), rank: int(i.rank, 0, 5), up: int(i.up, 0, LIMITS.up), val: int(i.val, 0, 1e6),
    bon: Object.fromEntries(Object.keys(STATS).filter(k => int(obj(i.bon)[k]) > 0).map(k => [k, int(i.bon[k], 0, LIMITS.stat)])), name: word(i.name) || 'Вещь',
    fx: uniq(list(i.fx)).filter(k => k in EFFECTS).slice(0, 4), aw: !!i.aw, uq: i.uq in UNIQUES ? i.uq : null,
  })), i => i.id).slice(0, LIMITS.inv);
  const shadows = uniq(list(o.shadows).map(obj).filter(t => int(t.id) > 0 && (t.boss === null || t.boss === undefined ? t.kind in FOES : BOSSES[t.boss] && !BOSSES[t.boss].noShadow)).map(t => ({
    id: int(t.id), kind: word(t.kind), boss: t.boss ?? null, name: word(t.name) || 'Тень', grade: int(t.grade, 0, GRADES.length - 1), lvl: int(t.lvl, 1, LIMITS.lvl), xp: int(t.xp),
    rar: int(t.rar, 0, 4, Number.isInteger(t.boss) ? 3 : t.grade === 1 ? 1 : 0), rank: int(t.rank, 0, 5, home({ kind: t.kind, boss: t.boss ?? null })), kills: int(t.kills), wins: int(t.wins), at: int(t.at, 0, LIMITS.lvl), red: !!t.red,
  })), t => t.id).slice(0, LIMITS.shadows);
  const eq = Object.fromEntries(Object.keys(CELLS).map(k => [k, inv.find(i => i.id === obj(o.eq)[k] && i.slot === k.replace(/\d/, ''))?.id ?? null])); if (eq.ring1 === eq.ring2) eq.ring2 = null;
  const skills = {}; for (const k of Object.keys(NODES)) { const l = int(obj(o.skills)[k], 0, MAX_SKILL); if (l) skills[k] = l; } skills.wave ??= 1;
  const titles = uniq(list(o.titles)).filter(id => TITLES.some(t => t.id === id)), d = obj(o.daily), rank = int(o.rank, 0, 5), story = int(o.story, 0, STORY.length), cls = o.cls in CLASSES && story > 3 ? o.cls : null; if (!cls) delete skills.cls; else skills.cls ??= 1;
  return {
    v: VERSION, cls, lord: !!o.lord && story > 7, ore: int(o.ore), uniq: uniq(list(o.uniq)).filter(k => k in UNIQUES), mute: !!o.mute, tips: int(o.tips, 0, 99), awake: !!o.awake, lvl: int(o.lvl, 1, LIMITS.lvl), xp: int(o.xp), pts: int(o.pts), sp: int(o.sp), stats: table(obj(o.stats), Object.keys(STATS), LIMITS.stat, 10),
    hp: int(o.hp, 1), mp: int(o.mp), gold: int(o.gold), potions: int(o.potions, 0, LIMITS.potions), inv, eq, skills, shadows, squad: uniq(list(o.squad)).filter(id => shadows.some(t => t.id === id)).slice(0, LIMITS.squad), order: o.order in ORDERS ? o.order : o.hold ? 'guard' : 'free', chief: shadows.some(t => t.id === o.chief && t.grade > 1) && list(o.squad).includes(o.chief) ? o.chief : null, ess: int(o.ess), cores: int(o.cores),
    rank, cleared: f.cleared.map((_, i) => int(list(o.cleared)[i])), best: f.best.map((_, i) => int(list(o.best)[i], 0, 5)), red: Number.isInteger(o.red) && o.red >= 0 && o.red <= rank ? o.red : null, story,
    daily: typeof d.date === 'string' ? { date: word(d.date), kill: int(d.kill), clear: int(d.clear), stat: int(d.stat), done: !!d.done } : null,
    titles, title: titles.includes(o.title) ? o.title : null, count: table(obj(o.count), Object.keys(f.count)), pearls: uniq(list(o.pearls)).filter(i => Number.isInteger(i) && i >= 0 && i < LIMITS.pearls),
    breach: Number.isInteger(o.breach) && o.breach >= 0 && o.breach <= rank ? o.breach : null, siege: int(o.siege, 1, LIMITS.siege, LIMITS.siege),
    id: 1 + Math.max(int(o.id) - 1, ...inv.map(i => i.id), ...shadows.map(t => t.id), 0),
  };
}
