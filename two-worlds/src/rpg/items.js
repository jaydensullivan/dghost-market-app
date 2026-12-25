// Вещи: создание, цена, кузница. Функции меняют только состояние s, картинкой не занимаются.
import { STATS, WEAPONS, OFFHANDS, SLOTS, EPITHETS, WEAPON_ATK, ARMOR_DEF, UNIQUES, EFFECTS, NAMES } from './data.js';
import { DROP, ITEM, FORGE, RAISE, REROLL, AWAKE, LUCK } from './balance.js';

const rnd = () => Math.random(), pick = a => a[Math.floor(rnd() * a.length)];
export const cells = slot => slot === 'ring' ? ['ring1', 'ring2'] : [slot]; // куда вещь можно надеть

export function rarity(rank, luck = 0) { // от самой редкой к обычной; удача поднимает шансы, но не гарантирует
  let r = rnd(); for (let i = DROP.length - 1; i > 0; i--) { const p = DROP[i][rank] * (i > 2 ? 1 + luck * LUCK.rarity : 1); if (r < p) return i; r -= p; } return 0;
}
const base = (slot, type, rank) => slot === 'weapon' ? WEAPON_ATK[rank] * WEAPONS[type].atk : slot === 'off' && OFFHANDS[type].atk ? WEAPON_ATK[rank] * OFFHANDS[type].atk : ARMOR_DEF[rank] * (slot === 'off' ? OFFHANDS[type].def : SLOTS[slot].def ?? 0);
const value = it => Math.round(base(it.slot, it.type, it.rank) * (1 + it.rar * ITEM.rarMul));
function bonus(it) { const bon = {}, n = Math.min(5, it.rar) + (SLOTS[it.slot].def || it.slot === 'weapon' || it.slot === 'off' ? 0 : 1); for (let i = 0; i < n; i++) { const k = pick(Object.keys(STATS)); bon[k] = (bon[k] ?? 0) + Math.max(1, Math.round((ITEM.bonBase + it.rank * ITEM.bonRank) * (0.8 + rnd() * 0.5) * (it.rar > 4 ? 1.25 : 1))); } return bon; }

export function make(s, rank, luck = 0, want = {}) {
  const slot = want.slot ?? pick(Object.entries(SLOTS).flatMap(([k, q]) => Array(q.drop).fill(k))), type = want.type ?? Math.floor(rnd() * (slot === 'weapon' ? WEAPONS.length : slot === 'off' ? OFFHANDS.length : 1));
  const it = { id: s.id++, slot, type, rar: want.rar ?? rarity(rank, luck), rank, up: 0, val: 0, bon: {}, fx: [], aw: false, uq: null, name: '' };
  it.val = value(it); it.bon = bonus(it); if (it.rar > 3 || slot === 'relic') it.fx = [pick(Object.keys(EFFECTS))]; if (it.rar > 5) it.fx.push(pick(Object.keys(EFFECTS).filter(k => k !== it.fx[0])));
  it.name = `${slot === 'weapon' ? WEAPONS[type].name : slot === 'off' ? OFFHANDS[type].name : pick(NAMES[slot])} ${pick(EPITHETS[rank])}`; return it;
}
export function unique(s, key) { const u = UNIQUES[key], it = make(s, u.rank, 0, u); return { ...it, name: u.name, bon: { ...u.bon }, fx: [...u.fx], uq: key }; }

export const worth = it => Math.round((12 + it.rank * 22) * (1 + it.rar * 0.9) * (1 + it.up * 0.4));
export const oreOf = it => 1 + it.rar * 2 + it.rank + Math.floor(it.up / 3);
export const cost = {
  up: it => ({ gold: Math.round((FORGE.gold + it.rank * FORGE.goldRank) * (1 + it.rar * FORGE.goldRar) * (1 + it.up) ** FORGE.pow), ore: it.up >= FORGE.safe ? FORGE.ore * (it.up - FORGE.safe + 1) : 0 }),
  raise: it => ({ gold: RAISE.gold * (it.rank + 1) ** 2, ore: RAISE.ore * (it.rank + 1) }), roll: it => ({ gold: 0, ore: REROLL.ore + REROLL.rar * it.rar }), wake: it => ({ gold: AWAKE.gold * (it.rank + 1), ore: AWAKE.ore }),
};
export const chance = it => it.up < FORGE.safe ? 1 : 1 - FORGE.fail * (it.up - FORGE.safe + 1); // удача заточки выше +10
export const can = {
  up: (s, it) => it.up < (it.aw ? FORGE.max : FORGE.safe), raise: (s, it) => it.rank < s.rank, roll: (s, it) => !it.uq && Object.keys(it.bon).length > 0, wake: (s, it) => !it.aw && it.up >= FORGE.safe,
};
// Работа кузнеца. Возвращает 'ok', 'fail' (заточка не удалась, вещь цела) или null — нельзя или не хватает
export function work(s, it, kind) {
  if (!it || !can[kind]?.(s, it)) return null; const c = cost[kind](it); if (s.gold < c.gold || s.ore < c.ore) return null; s.gold -= c.gold; s.ore -= c.ore;
  if (kind === 'up') { if (rnd() < chance(it)) { it.up++; return 'ok'; } it.up = Math.max(FORGE.safe, it.up - 1); return 'fail'; }
  if (kind === 'raise') { const k = it.val && base(it.slot, it.type, it.rank) ? it.val / base(it.slot, it.type, it.rank) : 0, grow = (ITEM.bonBase + (it.rank + 1) * ITEM.bonRank) / (ITEM.bonBase + it.rank * ITEM.bonRank); it.rank++; it.val = Math.round(base(it.slot, it.type, it.rank) * k); for (const b in it.bon) it.bon[b] = Math.round(it.bon[b] * grow); }
  if (kind === 'roll') it.bon = bonus(it);
  if (kind === 'wake') { it.aw = true; if (it.fx.length < 3) it.fx.push(pick(Object.keys(EFFECTS).filter(k => !it.fx.includes(k)))); }
  return 'ok';
}
