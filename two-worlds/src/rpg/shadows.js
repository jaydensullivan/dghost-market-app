// Правила теней: извлечение, показатели, развитие, эволюция. Меняет только состояние s; бой теней — в army.js, числа — в balance.js (SHADOW).
import { FOES, BOSSES, DUNGEONS, GRADES, SHADE_SKILLS, SHADE_LORE, SHADE_NAMES, ATTACKS } from './data.js';
import { SHADOW as A } from './balance.js';

const R = () => Math.random();
export const body = t => t.boss !== null && t.boss !== undefined ? BOSSES[t.boss] && { ...BOSSES[t.boss], scale: BOSSES[t.boss].scale * 0.68, range: 2.1, boss: false } : FOES[t.kind];
export const skillOf = t => SHADE_SKILLS[t.boss !== null && t.boss !== undefined ? 'boss' + t.boss : t.kind] ?? SHADE_SKILLS.goblin;
export const xpNeed = t => 40 + t.lvl * 30;
export const home = t => { // откуда родом тень старого сохранения
  if (t.boss !== null && t.boss !== undefined) return t.boss < 6 ? t.boss : 2 * (t.boss - 6) + 1; return Math.max(0, DUNGEONS.findIndex(D => D.foes.includes(t.kind)));
};

// Шанс извлечь: ранг врага, восприятие (в d.extract), уровень навыка, разница уровней. Страж покоряется всегда
export function chance(foe, d, skill, lvl) {
  if (foe.K.noShadow) return 0; if (foe.K.boss) return 1;
  return Math.min(A.max, Math.max(A.min, (foe.grade ? A.elite : A.common) + d.extract + skill * A.perSkill - (foe.rank ?? 0) * A.perRank - Math.max(0, foe.lvl - lvl) * A.perLvl));
}
function rarity(foe, luck) { if (foe.K.boss) return R() < 0.15 + luck ? 4 : 3; let n = foe.grade ? 1 : 0; for (const p of A.rarUp) if (R() < p + luck * 0.5 && n < 4) n++; else break; return n; }
export function born(s, foe, grade, luck = 0, red = false) { // новая тень
  const boss = foe.K.boss ? BOSSES.indexOf(foe.K) : null, base = foe.K.name, t = { id: s.id++, kind: foe.kind, boss, name: foe.grade === 1 && !foe.K.named ? `${base} ${SHADE_NAMES[Math.floor(R() * SHADE_NAMES.length)]}` : base, grade, lvl: Math.max(1, Math.round(foe.lvl * 0.7)), xp: 0, rar: rarity(foe, luck), rank: 0, kills: 0, wins: 0, at: s.lvl, red };
  t.rank = foe.rank ?? home(t); return t;
}

// Показатели. d — показатели героя: тень бьёт долей его силы
export function traits(t, d, heroLvl, K = body(t)) {
  const g = t.grade, extra = 1 + (t.rar ?? 0) * A.rar + (t.rank ?? 0) * A.rank;
  return {
    hp: Math.round((110 + 24 * t.lvl) * K.hp * A.hp[g] * extra * d.armyHp), atk: d.atk * 0.34 * K.atk * A.atk[g] * (0.7 + t.lvl / Math.max(1, heroLvl) * 0.5) * extra * d.army,
    def: Math.min(A.defMax, (K.def ?? 0) + A.def[g]), speed: K.speed * 1.35 * (1 + g * A.speed), type: ATTACKS[K.shot ? 'shot' : K.lunge ? 'lunge' : 'arc'],
  };
}
export const might = (t, d, lvl) => { const q = traits(t, d, lvl); return Math.round(q.atk * 4 + q.hp / (1 - q.def) * 0.35); };

// Эволюция: только по условиям и только по решению игрока
export function needs(s, t) {
  const g = t.grade + 1; if (g >= GRADES.length) return null;
  return [['Уровень', t.lvl, A.lvl[g]], ['Эссенция теней', s.ess, A.ess[g]], ['Ядра стражей', s.cores, A.core[g]], ['Победы этой тени', t.kills, A.kills[g]], ['Стражи, побеждённые вместе', t.wins, A.wins[g]]].filter(q => q[2] > 0);
}
export const ready = (s, t) => { const q = needs(s, t); return !!q && q.every(([, have, want]) => have >= want); };
export function evolve(s, t) {
  if (!ready(s, t)) return false; const g = ++t.grade; s.ess -= A.ess[g]; s.cores -= A.core[g]; s.count.evolve++;
  if (t.rank < 5) t.rank++; if (g === 2 && t.name === body(t).name) t.name += ' ' + SHADE_NAMES[Math.floor(R() * SHADE_NAMES.length)]; return true;
}

export function grow(t, xp, cap, up) { t.xp += xp; while (t.xp >= xpNeed(t) && t.lvl < cap) { t.xp -= xpNeed(t); t.lvl++; up?.(); } if (t.lvl >= cap) t.xp = Math.min(t.xp, xpNeed(t)); }
export const trainCost = t => A.train + Math.floor(t.lvl / 5);
export function train(s, t) { const c = trainCost(t); if (s.ess < c || t.lvl >= s.lvl + A.ahead) return false; s.ess -= c; grow(t, xpNeed(t) - t.xp, s.lvl + A.ahead); return true; }
export const melt = t => 2 + t.grade * 6 + (t.rar ?? 0) * 3 + Math.floor(t.lvl / 5); // эссенция за растворение

export const origin = t => { const place = t.red ? 'в красном портале' : `в портале «${DUNGEONS[home(t)]?.name}»`; return `${SHADE_LORE[t.boss !== null && t.boss !== undefined ? 'boss' + t.boss : t.kind] ?? ''} ${t.at ? `Пал ${place}, когда вы были ${t.at} уровня.` : `Пал ${place}.`}`.trim(); };
