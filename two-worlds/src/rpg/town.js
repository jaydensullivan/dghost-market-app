// Лавки города: кузнец, торговец, алхимик. Меняет только состояние s; всё покупается за игровое золото, и товар виден заранее. Цены — в balance.js (TOWN).
import { SLOTS, TONICS, WEAPONS, OFFHANDS, NAMES } from './data.js';
import { TOWN as T } from './balance.js';
import * as items from './items.js';
import { dayOf, turn, discount } from './guilds.js';

const cut = (s, v) => Math.max(1, Math.round(v * (1 - discount(s))));
export const price = {
  gear: (s, it) => cut(s, items.worth(it) * T.gear), potion: s => cut(s, T.potion + s.rank * T.potionRank), herb: s => cut(s, T.herb + s.rank * T.herbRank), ore: s => cut(s, (T.ore + s.rank * T.oreRank) * T.orePack),
  craft: (s, tier) => { const q = T.craft[tier], k = (s.rank + 1) ** 1.5; return { gold: cut(s, q.gold * k), ore: q.ore + q.oreRank * s.rank, cores: q.cores }; },
  brew: s => ({ herb: T.brewHerb, gold: cut(s, T.brew + s.rank * T.brewRank) }), tonic: s => ({ herb: T.tonicHerb, gold: cut(s, T.tonic + s.rank * T.tonicRank) }), strong: () => ({ herb: T.tonicHerb, cores: 1 }), essence: () => ({ herb: T.essHerb, ore: T.essOre }),
};
export const enough = (s, c) => Object.entries(c).every(([k, v]) => s[k] >= v);
const pay = (s, c) => { if (!enough(s, c)) return false; for (const k in c) s[k] -= c[k]; return true; };

// Прилавок кузнеца: обновляется раз в день и с новым рангом
export function stock(s, day = dayOf()) {
  const q = s.stock, t = turn(q.day, day); if (t === 'back') q.day = day; if (t !== 'new' && q.rank === s.rank) return q.items;
  q.day = Math.max(day, t === 'new' ? day : q.day); q.rank = s.rank; const slots = ['weapon', 'weapon', 'armor', ...['off', 'helm', 'gloves', 'boots', 'ring', 'amulet'].sort(() => Math.random() - 0.5).slice(0, 3)];
  q.items = slots.map((slot, i) => items.make(s, s.rank, 0, { slot, rar: i % 3 === 0 ? 2 : 1 })); return q.items;
}
export function buy(s, id, max) { const it = s.stock.items.find(i => i.id === id); if (!it || s.inv.length >= max || !pay(s, { gold: price.gear(s, it) })) return null; s.stock.items = s.stock.items.filter(i => i !== it); return it; }

export const types = slot => slot === 'weapon' ? WEAPONS.map(w => w.name) : slot === 'off' ? OFFHANDS.map(w => w.name) : [NAMES[slot][0]];
export function craft(s, slot, type, tier, max) { if (!(slot in SLOTS) || slot === 'relic' || !T.craft[tier] || !(type >= 0 && type < types(slot).length) || s.inv.length >= max || !pay(s, price.craft(s, tier))) return null; return items.make(s, s.rank, 0, { slot, type, rar: T.craft[tier].rar }); }

export function goods(s, k, maxPotions) { // торговец
  if (k === 'potion') { if (s.potions >= maxPotions || !pay(s, { gold: price.potion(s) })) return false; s.potions++; return true; }
  if (k === 'herb') { if (!pay(s, { gold: price.herb(s) })) return false; s.herb++; return true; } if (k === 'ore') { if (!pay(s, { gold: price.ore(s) })) return false; s.ore += T.orePack; return true; } return false;
}
export function brew(s, k, maxPotions) { // алхимик
  if (k === 'potion') { if (s.potions >= maxPotions || !pay(s, price.brew(s))) return false; s.potions++; s.count.brew++; return true; }
  if (k === 'essence') { if (!s.skills.call || !pay(s, price.essence(s))) return false; s.ess += T.ess; s.count.brew++; return true; }
  if (!(k in TONICS) || TONICS[k].call && !s.skills.call) return false; const on = s.tonics[k]; if (!on && Object.keys(s.tonics).length >= T.tonics || on && on.n >= T.tonicRuns) return false; if (!pay(s, price.tonic(s))) return false; s.tonics[k] = { n: T.tonicRuns, x: on?.x ?? 1 }; s.count.brew++; return true;
}
export function strengthen(s, k) { const t = s.tonics[k]; if (!t || t.x > 1 || !pay(s, price.strong(s))) return false; t.x = 2; return true; }
export function wear(s) { for (const k in s.tonics) if (--s.tonics[k].n <= 0) delete s.tonics[k]; } // один портал позади
