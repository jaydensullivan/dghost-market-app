// Прогресс игрока: характеристики, опыт, вещи, тени, задания и сохранение.
import { RANKS, RANK_LEVEL, STATS, SKILLS, NODES, MAX_SKILL, CLASSES, UNIQUES, CELLS, GRADES, TITLES } from './data.js';
import { XP, LEVEL_UP, RANK_UP, RED, SHADOW, TALE } from './balance.js';
import { derive, stat, might } from './stats.js';
import * as items from './items.js';
import * as shadows from './shadows.js';
import * as guilds from './guilds.js';
import * as town from './town.js';
import * as tale from './tale.js';
import { SECRETS } from './story.js';
import { options } from './options.js';
import { parse, migrate, clean, LIMITS, VERSION } from './save.js';

// На одном телефоне бывает несколько аккаунтов Telegram — у каждого своё сохранение.
const player = () => { try { return JSON.parse(new URLSearchParams(new URLSearchParams(location.hash.slice(1)).get('tgWebAppData') ?? '').get('user')).id; } catch { return null; } };
const WHO = player() ? '.' + player() : '', KEY = 'two-worlds.save.v2' + WHO, OLD = 'two-worlds.save.v1' + WHO; // старое сохранение остаётся нетронутым
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const fresh = () => ({
  v: VERSION, cls: null, lord: false, ore: 0, uniq: [], mute: false, opt: options(), tips: 0, awake: false, lvl: 1, xp: 0, pts: 0, sp: 0, stats: { str: 10, agi: 10, vit: 10, int: 10, per: 10 }, hp: 1e9, mp: 1e9, gold: 0, potions: 3,
  inv: [], eq: Object.fromEntries(Object.keys(CELLS).map(k => [k, null])), skills: { wave: 1 }, shadows: [], squad: [], order: 'free', chief: null, ess: 0, cores: 0, herb: 0, tonics: {}, rep: { scouts: 0, blades: 0, circle: 0, hunt: 0, coin: 0 }, stock: { day: null, rank: 0, items: [] }, work: { day: null, rank: 0, week: null, wrank: 0, done: [], active: [], from: { kill: 0, clear: 0, contract: 0 }, paid: false }, rank: 0, cleared: [0, 0, 0, 0, 0, 0], best: [0, 0, 0, 0, 0, 0], red: null,
  story: 0, told: [], seen: [], heard: [], flags: {}, book: {}, secrets: [], ev: { slot: null, done: false, told: false }, daily: null, titles: [], title: null, count: { kill: 0, clear: 0, extract: 0, perfect: 0, parry: 0, secret: 0, broke: 0, die: 0, red: 0, evolve: 0, elite: 0, chest: 0, cast: 0, forge: 0, earn: 0, fine: 0, contract: 0, brew: 0, event: 0, rift: 0 }, pearls: [], breach: null, siege: LIMITS.siege, id: 1,
});

export class State {
  constructor(notify) { this.notify = notify; this.s = fresh(); this.load(); this.daily(); this.refresh(); this.s.hp = Math.min(this.s.hp, this.d.hp); this.s.mp = Math.min(this.s.mp, this.d.mp); }
  load() {
    let t = null; try { t = localStorage.getItem(KEY) ?? localStorage.getItem(OLD); } catch { return; /* хранилище недоступно: играем без сохранения */ }
    if (t) try { this.read(t); } catch { this.keep('.broken', t); /* не читается (повреждено или из новой версии): начинаем заново, но старый текст не теряем */ }
  }
  read(text) { const o = parse(text); if (o.v !== VERSION) this.keep('.v1', text); this.s = clean(migrate(o), fresh); this.s.xp = Math.min(this.s.xp, this.need() - 1); }
  keep(tail, text) { try { localStorage.setItem(KEY + tail, text); } catch { /* нет места */ } }
  // Прошлое сохранение: откладывается перед «Начать заново» и загрузкой кода
  get backup() { try { return localStorage.getItem(KEY + '.backup'); } catch { return null; } }
  restore() { const t = this.backup; if (!t) return false; const now = JSON.stringify(this.s); try { this.read(t); } catch { return false; } this.keep('.backup', now); this.daily(); this.refresh(); this.save(); return true; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); return true; } catch { return false; } }
  export() { return btoa(encodeURIComponent(JSON.stringify(this.s))); }
  import(code) { const now = JSON.stringify(this.s); try { this.read(decodeURIComponent(atob(code.trim()))); this.keep('.backup', now); this.daily(); this.refresh(); this.save(); return true; } catch { return false; } }
  reset() { this.keep('.backup', JSON.stringify(this.s)); const { opt, mute } = this.s; this.s = { ...fresh(), opt, mute }; this.daily(); this.refresh(); this.save(); }

  stat(k) { return stat(this.s, k); }
  item(id) { return this.s.inv.find(i => i.id === id); }
  refresh() { // итоговые показатели считает stats.js
    const s = this.s; this.d = derive(s);
    if (s.squad.length > this.d.squad) s.squad = s.squad.slice(0, this.d.squad);
    s.hp = Math.min(s.hp, this.d.hp); s.mp = Math.min(s.mp, this.d.mp);
  }
  power() { return might(this.d); }

  need(l = this.s.lvl) { return Math.round(XP.base + XP.line * l + XP.square * l * l); }
  gain(xp) {
    const s = this.s; s.xp += Math.round(xp); let up = 0;
    while (s.xp >= this.need()) { s.xp -= this.need(); s.lvl++; s.pts += LEVEL_UP.pts; s.sp += LEVEL_UP.sp; up++; }
    if (up) { this.refresh(); s.hp = this.d.hp; s.mp = this.d.mp; this.notify('level', s.lvl); for (const k in NODES) { const q = NODES[k]; if (!q.locked && q.lvl > s.lvl - up && q.lvl <= s.lvl) this.notify('info', `Доступен навык «${q.name}»`); } }
    return up;
  }
  addStat(k, n = 1) { const s = this.s; n = Math.min(n, s.pts); if (n > 0 && k in STATS) { s.pts -= n; s.stats[k] += n; s.daily.stat = 1; this.refresh(); this.check(); } }
  // Навык с учётом класса: у кнопки «Класс» всё своё
  skill(k) { return k === 'cls' && this.s.cls ? { ...SKILLS.cls, ...CLASSES[this.s.cls].skill } : NODES[k]; }
  locked(k) { // почему навык нельзя изучить; пусто — можно
    const s = this.s, q = NODES[k], l = s.skills[k] ?? 0; if (q.locked && !l) return q.locked; if (l) return '';
    if (s.lvl < q.lvl) return `Нужен уровень ${q.lvl}`; if (q.req && (s.skills[q.req[0]] ?? 0) < q.req[1]) return `Нужно: ${NODES[q.req[0]].name}, уровень ${q.req[1]}`; return '';
  }
  learn(k) { const s = this.s; if (!(k in NODES) || s.sp < 1 || (s.skills[k] ?? 0) >= MAX_SKILL || this.locked(k)) return false; s.sp--; s.skills[k] = (s.skills[k] ?? 0) + 1; this.refresh(); return true; }

  // Класс: один раз и навсегда, после главы «Неизвестный класс»
  get choosing() { return !this.s.cls && this.s.told.includes('class'); }
  choose(k) { const s = this.s; if (!this.choosing || !(k in CLASSES)) return false; s.cls = k; s.skills.cls = 1; this.refresh(); s.hp = this.d.hp; s.mp = this.d.mp; this.save(); return true; }

  // Ранг: уровень и закрытые порталы открывают испытание, испытание — следующий ранг
  rankUp() { const s = this.s, q = RANK_UP[s.rank]; return q && { lvl: [Math.min(s.lvl, q.lvl), q.lvl], clears: [Math.min(s.cleared[s.rank], q.clears), q.clears], ready: s.lvl >= q.lvl && s.cleared[s.rank] >= q.clears }; }
  passed(rank) { const s = this.s; if (rank !== s.rank || !this.rankUp()?.ready) return false; s.rank++; this.refresh(); this.notify('rank', s.rank); this.check(); this.save(); return true; }

  // Вещи: правила в items.js
  makeItem(rank, luck = 0) { return items.make(this.s, rank, luck + this.d.itemLuck); }
  take(it) {
    const s = this.s; s.inv.push(it); while (s.inv.length > LIMITS.inv) { const j = s.inv.filter(i => !this.on(i.id) && !i.uq && i !== it).sort((a, b) => this.worth(a) - this.worth(b))[0]; this.sell(j.id); }
    const free = items.cells(it.slot).find(c => !s.eq[c]); if (free) { s.eq[free] = it.id; this.refresh(); }
  }
  on(id) { return Object.values(this.s.eq).includes(id); }
  worth(it) { return items.worth(it); }
  equip(id) { const s = this.s, it = this.item(id); if (!it) return; const has = Object.keys(CELLS).find(c => s.eq[c] === id), c = items.cells(it.slot); if (has) s.eq[has] = null; else s.eq[c.find(q => !s.eq[q]) ?? c.sort((a, b) => this.worth(this.item(s.eq[a])) - this.worth(this.item(s.eq[b])))[0]] = id; this.refresh(); }
  // Насколько изменится боевая мощь, если надеть вещь
  better(it) { const s = this.s, c = items.cells(it.slot), cell = c.find(q => !s.eq[q]) ?? c.sort((a, b) => this.worth(this.item(s.eq[a])) - this.worth(this.item(s.eq[b])))[0]; return might(derive({ ...s, eq: { ...s.eq, [cell]: it.id } })) - this.power(); }
  drop(id) { const s = this.s, it = this.item(id); if (!it || this.on(id) || it.uq) return null; s.inv = s.inv.filter(i => i !== it); return it; }
  sell(id) { const it = this.drop(id); if (it) this.s.gold += this.worth(it); }
  scrap(id) { const it = this.drop(id); if (it) this.s.ore += items.oreOf(it); }
  forge(id, kind = 'up') { const r = items.work(this.s, this.item(id), kind); if (r) { this.s.count.forge++; this.refresh(); this.check(); } return r; }
  potionCost() { return town.price.potion(this.s); }
  buyPotion() { return town.goods(this.s, 'potion', LIMITS.potions); }

  // Город: правила в town.js и guilds.js
  stock() { return town.stock(this.s); }
  buy(id) { const it = town.buy(this.s, id, LIMITS.inv); if (it) { this.take(it); this.save(); } return it; }
  craft(slot, type, tier) { const it = town.craft(this.s, slot, type, tier, LIMITS.inv); if (it) { this.take(it); this.save(); } return it; }
  goods(k) { return town.goods(this.s, k, LIMITS.potions); }
  brew(k) { const ok = town.brew(this.s, k, LIMITS.potions); if (ok) this.refresh(); return ok; }
  strengthen(k) { const ok = town.strengthen(this.s, k); if (ok) this.refresh(); return ok; }
  accept(id) { this.daily(); const ok = guilds.accept(this.s, id); if (ok) this.save(); return ok; }
  abandon(id) { return guilds.drop(this.s, id); }
  claim(id) {
    const c = guilds.claim(this.s, id); if (!c) return null; const xp = guilds.xpOf(c, this.s.lvl); this.refresh(); this.notify('quest', `Контракт сдан: +${xp} EXP, +${c.gold} золота, репутация +${c.rep}`); if (c.up) this.notify('guild', c); this.gain(xp); this.check(); this.save(); return c;
  }

  // Тени
  addShadow(foe, grade, red = false) {
    const s = this.s; if (s.shadows.length >= this.d.store) { this.notify('info', 'Тени не помещаются. Растворите лишние в меню'); return null; }
    const t = shadows.born(s, foe, grade, this.d.luck, red); s.shadows.push(t); s.count.extract++; if (s.squad.length < this.d.squad) s.squad.push(t.id); this.check(); return t;
  }
  shade(id) { return this.s.shadows.find(q => q.id === id); }
  shadowXp(t, xp) { shadows.grow(t, xp, this.s.lvl + SHADOW.ahead, () => { if (t.lvl === SHADOW.lvl[t.grade + 1]) this.notify('info', `Тень «${t.name}» созрела для эволюции: проверьте условия`); }); }
  toggleSquad(id) { const s = this.s; if (s.squad.includes(id)) s.squad = s.squad.filter(i => i !== id); else if (s.squad.length < this.d.squad && this.shade(id)) s.squad.push(id); if (!s.squad.includes(s.chief)) s.chief = null; this.refresh(); }
  best() { const s = this.s; s.squad = [...s.shadows].sort((a, b) => shadows.might(b, this.d, s.lvl) - shadows.might(a, this.d, s.lvl)).slice(0, this.d.squad).map(t => t.id); if (!s.squad.includes(s.chief)) s.chief = null; this.refresh(); }
  lead(id) { const s = this.s, t = this.shade(id); if (!t || t.grade < 2 || !s.squad.includes(id)) return false; s.chief = s.chief === id ? null : id; this.refresh(); return true; }
  train(id) { const t = this.shade(id); return !!t && shadows.train(this.s, t); }
  evolve(id) { const t = this.shade(id); if (!t || !shadows.evolve(this.s, t)) return false; this.refresh(); this.notify('evolve', [t.name, GRADES[t.grade], shadows.skillOf(t).name]); this.check(); this.save(); return true; }
  dissolve(id) { const s = this.s, t = this.shade(id); if (!t) return; s.shadows = s.shadows.filter(q => q !== t); s.squad = s.squad.filter(q => q !== id); if (s.chief === id) s.chief = null; s.ess += shadows.melt(t); const team = s.shadows.filter(q => s.squad.includes(q.id)); for (const q of team) this.shadowXp(q, (60 + t.lvl * 40) * (1 + t.grade) / team.length); this.refresh(); }

  // Задания
  daily() {
    const s = this.s, now = today(), old = s.daily?.date; guilds.roll(s); if (old === now) return; const [y, m, d] = String(old).split('-').map(Number), t = old ? guilds.turn(guilds.dayOf(new Date(y, m - 1, d)), guilds.dayOf()) : 'new';
    if (t === 'new') s.daily = { date: now, kill: 0, clear: 0, stat: 0, done: false }; else if (t === 'back') s.daily.date = now; // часы перевели назад: награду второй раз не даём
  }
  dailyReward() { return { xp: Math.max(500, this.s.lvl * 90), gold: 100 + this.s.rank * 150 }; }
  check() {
    this.daily(); // игра могла остаться открытой после полуночи
    const s = this.s, d = s.daily;
    if (!d.done && d.kill >= 10 && d.clear >= 1 && d.stat >= 1) { d.done = true; const r = this.dailyReward(); s.gold += r.gold; this.notify('quest', `Ежедневное задание выполнено: +${r.xp} EXP, +${r.gold} золота`); this.gain(r.xp); }
    const w = guilds.payWeek(s); if (w) { const xp = this.need(); this.notify('quest', `Задание недели выполнено: +${xp} EXP, +${w.gold} золота, ядра +${w.cores}`); this.gain(xp); }
    if (s.shadows.length >= TALE.shades) this.secret('shades');
    for (const q of tale.advance(s)) { // сюжет: основное задание или дополнительное
      if (q.side) { for (const k in q.reward) s[k] += q.reward[k]; this.notify('quest', `Дополнительно выполнено: ${q.side}. +${q.reward.gold} золота, ядро, трава`); continue; }
      const t = q.step; s.gold += t.gold; this.notify('quest', `${t.name}: выполнено. +${t.xp} EXP, +${t.gold} золота`); this.gain(t.xp); if (t.gives === 'lord') { s.lord = true; this.refresh(); } if (t.gives) this.notify(t.gives);
    }
    if (tale.current(s) === 'red' && !s.count.red && s.red === null) { s.red = s.rank; this.notify('red', s.rank); } // по сюжету красный портал открывается сразу
    for (const t of TITLES) if (!s.titles.includes(t.id) && t.test(s)) { s.titles.push(t.id); s.title = t.id; this.refresh(); this.notify('quest', `Получен титул «${t.name}»`); }
    for (const k in UNIQUES) if (!s.uniq.includes(k) && UNIQUES[k].test(s)) { s.uniq.push(k); this.take(items.unique(s, k)); this.notify('unique', UNIQUES[k].name); }
  }
  // Секрет: награда один раз, условие показываем только теперь
  secret(id) {
    const s = this.s; if (!tale.find(s, id)) return false; const q = SECRETS[id], skill = { scratch: 'ghost', shades: 'legion', mirror: 'echo' }[id]; if (skill) s.skills[skill] = Math.max(1, s.skills[skill] ?? 0);
    if (id === 'dry') s.cores += 3; if (id === 'night') s.herb += 10; if (id === 'listen') for (const g in s.rep) s.rep[g] += 40; if (id === 'beyond') this.take(items.make(s, s.rank, 0, { slot: 'relic', rar: 3 }));
    if (id === 'silent') { const t = s.shadows.length < this.d.store && shadows.born(s, { kind: 'stalker', K: { name: 'Немой Охотник' }, lvl: Math.round(s.lvl / 0.7), grade: 0, rank: Math.min(5, s.rank) }, 1); if (t) { t.rar = 4; s.shadows.push(t); s.count.extract++; } else s.cores += 5; }
    this.refresh(); this.notify('secret', q); this.check(); this.save(); return true;
  }
  cleared(rank, red = false) {
    const s = this.s; s.cleared[rank]++; s.count.clear++; s.daily.clear++;
    if (red) { s.red = null; s.count.red++; } else if (s.red === null && s.count.clear % RED.every === 0) { s.red = s.rank; this.notify('red', s.rank); }
    const up = this.rankUp(); if (rank === s.rank && up?.ready && s.cleared[rank] >= up.clears[1]) this.notify('trial', RANKS[rank + 1]);
    this.check(); this.save();
  }
  advice(rank) { return this.s.lvl >= RANK_LEVEL[rank] + 2 ? 'легко' : this.s.lvl >= RANK_LEVEL[rank] - 1 ? 'по силам' : 'опасно'; }
}
