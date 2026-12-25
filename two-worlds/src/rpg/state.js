// Прогресс игрока: характеристики, опыт, вещи, тени, задания и сохранение.
import { RANKS, RANK_LEVEL, STATS, SKILLS, PASSIVES, MAX_SKILL, WEAPONS, WEAPON_ATK, ARMOR_DEF, EPITHETS, STORY, TITLES } from './data.js';
import { parse, clean, LIMITS } from './save.js';

// На одном телефоне бывает несколько аккаунтов Telegram — у каждого своё сохранение.
const player = () => { try { return JSON.parse(new URLSearchParams(new URLSearchParams(location.hash.slice(1)).get('tgWebAppData') ?? '').get('user')).id; } catch { return null; } };
const KEY = 'two-worlds.save.v1' + (player() ? '.' + player() : ''), rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const fresh = () => ({
  v: 1, awake: false, lvl: 1, xp: 0, pts: 0, sp: 0, stats: { str: 10, agi: 10, vit: 10, int: 10, per: 10 }, hp: 1e9, mp: 1e9, gold: 0, potions: 3,
  inv: [], eq: { weapon: null, armor: null, ring: null }, skills: { wave: 1 }, shadows: [], squad: [], hold: false, rank: 0, cleared: [0, 0, 0, 0, 0, 0],
  story: 0, daily: null, titles: [], title: null, count: { kill: 0, clear: 0, extract: 0, perfect: 0, secret: 0, broke: 0, die: 0 }, pearls: [], breach: null, siege: LIMITS.siege, id: 1,
});

export class State {
  constructor(notify) { this.notify = notify; this.s = fresh(); this.load(); this.daily(); this.refresh(); this.s.hp = Math.min(this.s.hp, this.d.hp); this.s.mp = Math.min(this.s.mp, this.d.mp); }
  load() {
    let t = null; try { t = localStorage.getItem(KEY); } catch { return; /* хранилище недоступно: играем без сохранения */ }
    if (t) try { this.read(t); } catch { this.keep('.broken', t); /* не читается (повреждено или из новой версии): начинаем заново, но старый текст не теряем */ }
  }
  read(text) { this.s = clean(parse(text), fresh); this.s.xp = Math.min(this.s.xp, this.need() - 1); }
  keep(tail, text) { try { localStorage.setItem(KEY + tail, text); } catch { /* нет места */ } }
  // Прошлое сохранение: откладывается перед «Начать заново» и загрузкой кода
  get backup() { try { return localStorage.getItem(KEY + '.backup'); } catch { return null; } }
  restore() { const t = this.backup; if (!t) return false; const now = JSON.stringify(this.s); try { this.read(t); } catch { return false; } this.keep('.backup', now); this.daily(); this.refresh(); this.save(); return true; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); return true; } catch { return false; } }
  export() { return btoa(encodeURIComponent(JSON.stringify(this.s))); }
  import(code) { const now = JSON.stringify(this.s); try { this.read(decodeURIComponent(atob(code.trim()))); this.keep('.backup', now); this.daily(); this.refresh(); this.save(); return true; } catch { return false; } }
  reset() { this.keep('.backup', JSON.stringify(this.s)); this.s = fresh(); this.daily(); this.refresh(); this.save(); }

  stat(k) {
    let v = this.s.stats[k];
    for (const id of Object.values(this.s.eq)) { const it = id && this.item(id); if (it) v += Math.round((it.bon[k] ?? 0) * (1 + it.up * 0.1)); }
    for (const t of TITLES) if (this.s.titles.includes(t.id)) v += t.bonus[k] ?? 0;
    return v;
  }
  item(id) { return this.s.inv.find(i => i.id === id); }
  worn(slot) { return this.s.eq[slot] ? this.item(this.s.eq[slot]) : null; }
  refresh() { // итоговые показатели
    const s = this.s, q = k => this.stat(k), w = this.worn('weapon'), a = this.worn('armor'), up = it => it ? it.val * (1 + it.up * 0.1) : 0, p = k => s.skills[k] ?? 0;
    const agi = q('agi') - 10, per = q('per'), def = 2 + q('vit') * 0.4 + up(a);
    this.d = {
      atk: 6 + q('str') + up(w), mag: 8 + q('int') * 1.5 + up(w) * 0.6, def, hp: Math.round((40 + q('vit') * 6 + (s.lvl - 1) * 6 + up(a) * 3) * (1 + p('iron') * 0.08)), mp: Math.round(20 + q('int') * 3 + (s.lvl - 1) * 2),
      crit: Math.min(0.75, 0.03 + per * 0.004 + Math.max(0, agi) * 0.002), critMul: 1.6 + p('hunt') * 0.15, speed: 3.5 * Math.min(1.45, 1 + agi * 0.005), rate: (w ? WEAPONS[w.type].rate : 1) * Math.min(1.4, 1 + agi * 0.004),
      bleed: p('bleed') * 0.06, reap: p('reap') * 0.015, luck: per * 0.004, squad: Math.min(8, 2 + s.rank + Math.floor(p('chief') / 2)), army: 1 + p('chief') * 0.06,
    };
    if (s.squad.length > this.d.squad) s.squad = s.squad.slice(0, this.d.squad);
    s.hp = Math.min(s.hp, this.d.hp); s.mp = Math.min(s.mp, this.d.mp);
  }
  power() { const d = this.d; return Math.round(d.atk * 3 + d.mag * 2 + d.hp * 0.5 + d.def * 4); }

  need(l = this.s.lvl) { return Math.round(70 + 85 * l + 3.4 * l * l); }
  gain(xp) {
    const s = this.s; s.xp += Math.round(xp); let up = 0;
    while (s.xp >= this.need()) { s.xp -= this.need(); s.lvl++; s.pts += 5; s.sp++; up++; }
    if (up) { this.refresh(); s.hp = this.d.hp; s.mp = this.d.mp; this.notify('level', s.lvl); for (const k in { ...SKILLS, ...PASSIVES }) { const q = SKILLS[k] ?? PASSIVES[k]; if (!q.locked && q.lvl > s.lvl - up && q.lvl <= s.lvl) this.notify('info', `Доступен навык «${q.name}»`); } }
    return up;
  }
  addStat(k, n = 1) { const s = this.s; n = Math.min(n, s.pts); if (n > 0 && k in STATS) { s.pts -= n; s.stats[k] += n; s.daily.stat = 1; this.refresh(); this.check(); } }
  learn(k) { const s = this.s, q = SKILLS[k] ?? PASSIVES[k], l = s.skills[k] ?? 0; if (s.sp < 1 || l >= MAX_SKILL || s.lvl < q.lvl || (q.locked && !l)) return false; s.sp--; s.skills[k] = l + 1; this.refresh(); return true; }

  makeItem(rank, luck = 0) {
    const r = rnd() - luck - this.d.luck * 0.3, rar = r < 0.01 + rank * 0.006 ? 4 : r < 0.06 + rank * 0.015 ? 3 : r < 0.22 ? 2 : r < 0.55 ? 1 : 0;
    const slot = pick(['weapon', 'weapon', 'armor', 'armor', 'ring']), type = Math.floor(rnd() * WEAPONS.length), mul = 1 + rar * 0.17, bon = {};
    for (let i = 0; i < rar + (slot === 'ring' ? 1 : 0); i++) { const k = pick(Object.keys(STATS)); bon[k] = (bon[k] ?? 0) + Math.round((2 + rank * 2.2) * (0.8 + rnd() * 0.5)); }
    const base = slot === 'weapon' ? WEAPONS[type].name : slot === 'armor' ? pick(['Доспех', 'Плащ', 'Кольчуга']) : pick(['Кольцо', 'Амулет', 'Печать']);
    return { id: this.s.id++, slot, type, rar, rank, up: 0, val: slot === 'weapon' ? Math.round(WEAPON_ATK[rank] * WEAPONS[type].atk * mul) : slot === 'armor' ? Math.round(ARMOR_DEF[rank] * mul) : 0, bon, name: `${base} ${pick(EPITHETS[rank])}` };
  }
  take(it) { const s = this.s; s.inv.push(it); while (s.inv.length > LIMITS.inv) { const j = s.inv.filter(i => !Object.values(s.eq).includes(i.id)).sort((a, b) => this.worth(a) - this.worth(b))[0]; this.sell(j.id); } if (!s.eq[it.slot]) this.equip(it.id); }
  worth(it) { return Math.round((12 + it.rank * 22) * (1 + it.rar * 0.9) * (1 + it.up * 0.4)); }
  equip(id) { const it = this.item(id); if (it) { this.s.eq[it.slot] = this.s.eq[it.slot] === id ? null : id; this.refresh(); } }
  sell(id) { const s = this.s, it = this.item(id); if (!it || Object.values(s.eq).includes(id)) return; s.gold += this.worth(it); s.inv = s.inv.filter(i => i !== it); }
  upCost(it) { return Math.round((40 + it.rank * 70) * (1 + it.rar * 0.4) * (1 + it.up) ** 1.4); }
  forge(id) { const it = this.item(id); if (!it || it.up >= LIMITS.up || this.s.gold < this.upCost(it)) return; this.s.gold -= this.upCost(it); it.up++; this.refresh(); }
  potionCost() { return 25 + this.s.rank * 30; }
  buyPotion() { const s = this.s; if (s.potions < LIMITS.potions && s.gold >= this.potionCost()) { s.gold -= this.potionCost(); s.potions++; } }

  // Тени
  addShadow(foe, grade) {
    const s = this.s; if (s.shadows.length >= LIMITS.shadows) { this.notify('info', 'Тени не помещаются. Растворите лишние в меню'); return null; }
    const t = { id: s.id++, kind: foe.kind, boss: foe.K.boss ? foe.rank : null, name: foe.K.name, grade, lvl: Math.max(1, Math.round(foe.lvl * 0.7)), xp: 0 };
    s.shadows.push(t); s.count.extract++; if (s.squad.length < this.d.squad) s.squad.push(t.id); this.check(); return t;
  }
  shadowXp(t, xp) { t.xp += xp; while (t.xp >= 40 + t.lvl * 30 && t.lvl < this.s.lvl + 5) { t.xp -= 40 + t.lvl * 30; t.lvl++; if (t.lvl % 15 === 0 && t.grade < 2) { t.grade++; this.notify('info', `Тень «${t.name}» возвысилась`); } } }
  toggleSquad(id) { const s = this.s; if (s.squad.includes(id)) s.squad = s.squad.filter(i => i !== id); else if (s.squad.length < this.d.squad) s.squad.push(id); }
  dissolve(id) { const s = this.s, t = s.shadows.find(q => q.id === id); if (!t) return; s.shadows = s.shadows.filter(q => q !== t); s.squad = s.squad.filter(q => q !== id); const team = s.shadows.filter(q => s.squad.includes(q.id)); for (const q of team) this.shadowXp(q, (60 + t.lvl * 40) * (1 + t.grade) / team.length); }

  // Задания
  daily() { const s = this.s; if (s.daily?.date !== today()) s.daily = { date: today(), kill: 0, clear: 0, stat: 0, done: false }; }
  dailyReward() { return { xp: Math.max(500, this.s.lvl * 90), gold: 100 + this.s.rank * 150 }; }
  check() {
    this.daily(); // игра могла остаться открытой после полуночи
    const s = this.s, d = s.daily;
    if (!d.done && d.kill >= 10 && d.clear >= 1 && d.stat >= 1) { d.done = true; const r = this.dailyReward(); s.gold += r.gold; this.notify('quest', `Ежедневное задание выполнено: +${r.xp} EXP, +${r.gold} золота`); this.gain(r.xp); }
    for (let q = STORY[s.story]; q && q.goal(s)[0] >= q.goal(s)[1]; q = STORY[s.story]) { s.story++; s.gold += q.gold; this.notify('quest', `Глава «${q.name}» пройдена: +${q.xp} EXP, +${q.gold} золота`); this.gain(q.xp); }
    for (const t of TITLES) if (!s.titles.includes(t.id) && t.test(s)) { s.titles.push(t.id); s.title = t.id; this.refresh(); this.notify('quest', `Получен титул «${t.name}»`); }
  }
  cleared(rank) {
    const s = this.s; s.cleared[rank]++; s.count.clear++; s.daily.clear++;
    if (rank === s.rank && s.rank < 5) { s.rank++; this.refresh(); this.notify('rank', RANKS[s.rank]); }
    this.check(); this.save();
  }
  advice(rank) { return this.s.lvl >= RANK_LEVEL[rank] + 2 ? 'легко' : this.s.lvl >= RANK_LEVEL[rank] - 1 ? 'по силам' : 'опасно'; }
}
