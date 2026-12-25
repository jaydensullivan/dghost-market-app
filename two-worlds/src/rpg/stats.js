// Единственное место, где из характеристик, вещей, навыков, класса и титулов получаются боевые показатели.
import { SHADOW, TOWN, HERO as H, CAPS, LUCK, ITEM, FIGHT } from './balance.js';
import { level } from './guilds.js';
import { STATS, WEAPONS, OFFHANDS, TITLES, CLASSES, LORD, EFFECTS, NODES, GUILDS, TONICS } from './data.js';

const cap = (v, k) => Math.min(CAPS[k], Math.max(0, v));
export const power = it => it ? (1 + it.up * ITEM.upStep) * (it.aw ? 1 + ITEM.awake : 1) : 0; // во сколько раз вещь сильнее неулучшенной
export const worn = s => Object.values(s.eq).map(id => id && s.inv.find(i => i.id === id)).filter(Boolean);

export function stat(s, k, items = worn(s)) {
  let v = s.stats[k];
  for (const it of items) v += Math.round((it.bon[k] ?? 0) * power(it));
  for (const t of TITLES) if (s.titles.includes(t.id)) v += t.bonus[k] ?? 0;
  return v;
}

// Сумма всех мелких прибавок: узлы дерева × уровень, класс, особые эффекты вещей
function bonuses(s, items) {
  const m = {}, add = (o, n = 1) => { for (const k in o) m[k] = (m[k] ?? 0) + o[k] * n; };
  for (const k in s.skills) if (NODES[k]?.mod) add(NODES[k].mod, s.skills[k]);
  if (s.cls) add(CLASSES[s.cls].mod); if (s.lord) add(LORD.mod);
  for (const it of items) for (const f of it.fx) if (EFFECTS[f]) add(EFFECTS[f].mod);
  for (const k in GUILDS) add(GUILDS[k].mod, level(s, k)); for (const k in s.tonics) add(TONICS[k].mod, s.tonics[k].x > 1 ? TOWN.strong : 1);
  return m;
}

export function derive(s) {
  const items = worn(s), q = Object.fromEntries(Object.keys(STATS).map(k => [k, stat(s, k, items)])), m = bonuses(s, items), g = k => m[k] ?? 0;
  const weapon = items.find(i => i.slot === 'weapon'), W = WEAPONS[weapon?.type ?? 0], wa = weapon ? weapon.val * power(weapon) : 0; let armor = 0, blade = 0;
  for (const it of items) { if (it.slot === 'off' && OFFHANDS[it.type].atk) blade += it.val * power(it); else if (it.slot !== 'weapon') armor += it.val * power(it); }
  const agi = Math.max(0, q.agi - 10), lvl = s.lvl - 1, luck = cap(q.per * LUCK.perPer, 'luck');
  return {
    atk: (H.atk + q.str + wa + blade) * (1 + g('atk')), mag: (H.mag + q.int * H.magPerInt + wa * (weapon ? W.mag ?? 0.6 : 0)) * (1 + g('mag')), def: (H.def + q.vit * H.defPerVit + armor) * (1 + g('def')),
    hp: Math.round((H.hp + q.vit * H.hpPerVit + lvl * H.hpPerLvl + armor * H.hpPerArmor) * (1 + g('hp'))), mp: Math.round((H.mp + q.int * H.mpPerInt + lvl * H.mpPerLvl) * (1 + g('mp'))),
    crit: Math.min(H.critMax, H.crit + q.per * H.critPerPer + agi * H.critPerAgi + g('crit')), critMul: H.critMul + g('critMul'),
    speed: H.speed * Math.min(H.speedMax, 1 + agi * H.speedPerAgi) * (1 + g('speed')), rate: (weapon ? W.rate : 1) * Math.min(H.rateMax, 1 + agi * H.ratePerAgi), reach: weapon ? W.reach ?? 1 : 1,
    st: Math.round(Math.min(FIGHT.stMax, FIGHT.st + Math.max(0, q.vit - 10) * FIGHT.stPerVit)), stRegen: FIGHT.stRegen * (1 + g('stRegen')), riposte: 1 + g('riposte'), heavy: 1 + g('heavy'), combo: 1 + g('combo'), bleed: cap(g('bleed'), 'bleed'), reap: g('reap'), vamp: cap(g('vamp'), 'vamp'), thorn: cap(g('thorn'), 'thorn'), ward: cap(g('ward'), 'ward'), last: g('last'),
    cdr: cap(g('cdr'), 'cdr'), save: cap(g('save'), 'save'), regen: H.mpRegen * (1 + g('regen')), dodge: 1 - cap(g('dodge'), 'dodge'), xp: 1 + g('xp'), gold: 1 + g('gold'),
    luck, itemLuck: cap(q.per * LUCK.item, 'itemLuck') + g('itemLuck'), extract: luck * 0.5 + cap(g('extract'), 'extract'),
    squad: Math.min(H.squadMax, H.squad + s.rank + Math.floor(g('squad'))), store: SHADOW.store + g('store'), army: 1 + g('army') + SHADOW.chief[s.squad.includes(s.chief) ? s.shadows.find(t => t.id === s.chief)?.grade ?? 0 : 0], armyHp: 1 + g('armyHp'),
  };
}
export const might = d => Math.round(d.atk * 3 + d.mag * 2 + d.hp * 0.5 + d.def * 4);
