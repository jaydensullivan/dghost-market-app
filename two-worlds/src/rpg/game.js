// Правила мира: бой, существа, тени, подземелья. Считает отдельно (tick) и рисует отдельно (draw).
import { Builder } from '../builder.js';
import { ROW } from '../glyphs.js';
import { CAM } from '../camera.js';
import { Hero } from '../hero.js';
import { Particles, MAX } from '../particles.js';
import { Renderer } from '../render.js';
import { inPuddle } from '../world.js';
import { clamp, mix } from '../math.js';
import { cityMap, PEOPLE, FOUNTAIN, WALKERS, walker, ARCH, ROAD } from '../city.js';
import * as guilds from './guilds.js';
import * as town from './town.js';
import * as events from './events.js';
import * as tale from './tale.js';
import { yardMap, dungeonMap, GATE } from './maps.js';
import { buildModels, pose } from './models.js';
import { SHOPS, EVENTS, FOES, BOSSES, MOODS, OMENS, DUNGEONS, RANKS, RANK_LEVEL, RANK_RGB } from './data.js';
import { FOE_HP, FOE_ATK, BOSS_HP, CAPS, FIGHT, AI, RED, SHADOW, TOWN, TALE, EVENT, DIFF, FIRST } from './balance.js';
import { castClass, arrow } from './classes.js';
import * as fight from './combat.js';
import * as ai from './ai.js';
import * as bosses from './bosses.js';
import * as zones from './zones.js';
import * as rooms from './rooms.js';
import * as army from './army.js';
import * as shadows from './shadows.js';

const R = () => Math.random(), hyp = Math.hypot, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, SH = [0.5, 0.32, 1];
const GRADE = [{ hp: 1, atk: 1, xp: 1, sc: 1 }, { hp: 4, atk: 1.4, xp: 4, sc: 1.28 }, { hp: 30, atk: 1.7, xp: 14, sc: 1 }];
const CH = i => (i + 0.5) / 8;

class Unit {
  constructor(K, kind, lvl, x, z, { grade = 0, side = 'foe', room = null, rank = 0 } = {}) {
    const g = GRADE[grade];
    Object.assign(this, { K, kind, lvl, x, z, y: 0, grade, side, room, rank, yaw: R() * 6.28, scale: K.scale * g.sc, t: R() * 9, step: 0, run: 0, wind: 0, hit: 0, down: 0, state: 'idle', st: 0, cd: 0.6 + R(), stun: 0, open: 0, flash: 0, bleed: 0, poise: 0, kx: 0, kz: 0, move: 0, fade: 0 });
    this.r = (K.boss ? 0.42 : 0.34) * this.scale; const foe = side === 'foe'; this.max = Math.round((66 + 24 * lvl) * K.hp * g.hp * (foe ? K.boss ? BOSS_HP[rank] : FOE_HP[rank] : 1)); this.atk = (11 + 3.1 * lvl) * K.atk * g.atk * (foe ? FOE_ATK[rank] : 1); this.hp = this.max;
    this.turn = R() < 0.5 ? 1 : -1; if (foe && grade === 1) { this.mood = ai.mood(); if (this.mood === 'haste') this.quick = AI.haste; }
    if (K.model === 'serpent') this.trail = Array.from({ length: 13 }, (_, i) => [x, z - i * 0.5]);
  }
}

export class Game {
  constructor({ canvas, sound, calm, state, ui, feel = () => {} }) {
    Object.assign(this, { S: state, ui, sound, calm, feel, bloom: null, hero: new Hero(0, 0), fx: new Particles(), units: [], shots: [], zones: [], texts: [], chests: [], time: 0, span: 24, goal: 7.2, stop: 0, slow: 0, shake: 0, freeze: 0, cds: {}, dodge: { t: 0, cd: 0, dx: 0, dz: 0 }, iframe: 0, sharp: 0, vel: [0, 0], cam: [0, 0.9, 0], buff: 0, drink: 0, dead: 0, blade: null, quiet: 9, action: null });
    this.hero.beat = FIGHT.beat; fight.reset(this); this.map = yardMap(); const b = new Builder(this.map.lightAt); this.map.build(b); this.yardPack = b.pack();
    this.canvas = canvas; this.pack = this.yardPack; this.renew();
    this.enter(this.map);
  }
  // Видеокарта может сбросить сцену (телефон свернул игру): загружаем в неё всё заново
  renew() { const q = this.gfx?.quality ?? 1; this.gfx = new Renderer(this.canvas, this.pack, 700, { skirt: 2, mode: this.map.mode, models: buildModels() }); this.gfx.quality = q; }
  // --- Смена карт ---
  enter(map) {
    Object.assign(this, { map, units: [], shots: [], zones: [], texts: [], chests: [], props: null, run: null, raid: null, exit: null, freeze: 0, slow: 0, dead: 0, action: null, shield: null, later: [], rest: new Map(), mark: null, post: null, rally: 0, lazy: 0 }); if (this.S.s.order === 'hold') this.S.s.order = 'guard';
    [this.hero.x, this.hero.z] = map.start; this.vel = [0, 0]; this.cam = [map.start[0], 0.9, map.start[1]]; this.hero.lag = [0, 0]; this.hero.slash = null; this.fx.list = []; this.blade = null; this.hero.gesture(null); fight.reset(this);
    if (map.dummies) for (const [x, z] of map.dummies) { const d = new Unit({ name: 'Чучело', model: 'dummy', hp: 1, atk: 0, scale: 1, speed: 0 }, 'dummy', 1, x, z); d.dummy = true; d.max = d.hp = 1e9; d.r = 0.35; this.units.push(d); }
    this.summon();
  }
  get busy() { return !!this.run || this.siege != null || !!this.raid || !!this.dead; } // занят боем: ни в портал, ни в город
  wards() { return this.units.filter(u => u.side === 'ward' && u.hp > 0); } // барьеры города
  toYard() {
    this.leaving = !!this.run; const report = rooms.finish(this); if (this.run && !this.run.trial) town.wear(this.S.s); if (this.S.s.breach !== null) this.base = 'yard'; // прорыв бывает только во дворе
    this.settle(this.base === 'city'); this.air(); if (this.leaving) this.sound.portal(); this.leaving = false; this.S.refresh(); this.S.s.hp = this.S.d.hp; this.S.s.mp = this.S.d.mp;
    const br = this.S.s.breach; if (br !== null) this.breach(br); this.S.save(); if (report) this.ui.result(report);
  }
  // Двор или город: в портал и обратно — откуда вышли
  settle(city) {
    if (city && !this.cityPack) { const m = cityMap(), b = new Builder(m.lightAt); m.build(b); this.cityPack = b.pack(); }
    this.map = city ? cityMap() : yardMap(); this.pack = city ? this.cityPack : this.yardPack; this.gfx.setWorld(this.pack, 0); this.enter(this.map);
  }
  // Сложность из настроек и поблажка в самом первом портале
  ease() { const m = this.run.mod, s = this.S.s; for (const k in DIFF[s.opt.hard].mod) m[k] *= DIFF[s.opt.hard].mod[k]; if (!s.count.clear && this.run.rank === 0 && !this.run.trial) for (const k in FIRST) m[k] *= FIRST[k]; }
  // Музыка и фон по месту; накал — по бою вокруг
  air() { this.sound.ambient(this.map.city ? 'city' : 'night'); }
  mood() { const b = this.run?.boss; return b && b.hp > 0 && b.state !== 'idle' ? Math.min(3, 1 + (b.phase ?? 0)) : this.foes().some(f => !f.dummy && f.state !== 'idle' && !ai.hidden(f)) ? 1 : 0; }
  travel(city) { // пешком из двора в город и обратно
    if (this.busy) return false; const was = this.base; this.base = city ? 'city' : 'yard'; this.settle(city); this.air(); if (!city && was === 'city') { [this.hero.x, this.hero.z] = [3, 7]; this.cam = [3, 0.9, 7]; }
    if (city) this.ui.banner('ГОРОД ОХОТНИКОВ', 'Здесь безопасно'); this.S.daily(); this.S.save(); return true;
  }
  breach(rank) {
    const kinds = DUNGEONS[rank].foes; this.siege = rank;
    const left = this.S.s.siege; for (let i = 7 - left; i < 7; i++) { let x, z; do { x = -9 + R() * 21; z = -1.8 + R() * 6; } while (!this.map.open(x, z) || hyp(x - this.hero.x, z - this.hero.z) < 4); const u = this.spawn(kinds[i % kinds.length], RANK_LEVEL[rank] + 1, x, z, { grade: i === 6 ? 1 : 0, rank }); u.state = 'chase'; }
    this.ui.banner('ПРОРЫВ', `Монстры ранга ${RANKS[rank]} во дворе. Отбейте их`, 'danger'); this.sound.roar();
  }
  // trial — испытание ранга: одна комната, страж, время и ни одной тени рядом; red — красный портал
  start(rank, trial = false, red = false, extra = {}) { // extra — событие или сюжетный бой
    const hall = extra.arena || extra.event === 'world', map = dungeonMap(rank, trial || !!hall, red, red ? null : hall ? { name: extra.arena ? tale.step(extra.arena.id).name : 'Логово чужого стража', floor: [0.5, 0.46, 0.66], wall: [0.5, 0.42, 0.7], torch: [0.7, 0.6, 1] } : events.look(extra.event)), b = new Builder(map.lightAt); map.build(b); this.pack = b.pack(); this.gfx.setWorld(this.pack, 2); this.enter(map); this.sound.portal(); this.sound.ambient('dungeon', { rank, red }); this.siege = null;
    if (trial) this.units = []; rooms.begin(this, rank, trial, red, extra); rooms.fill(this, map); this.ease(); const D = DUNGEONS[rank], omen = OMENS[this.run.omen];
    if (red && !this.S.s.count.red) this.ui.system('Красный портал', ['Вход закрылся за вашей спиной.', 'Выйти можно, только сняв печати: их держат элитные враги.', 'Поражение отнимет половину золота и находок этого захода. Остальное останется с вами.', 'На стене кто-то выцарапал: «Он тоже был один».'], 'Идти вперёд');
    if (!this.S.s.tips) { this.S.s.tips = 1; this.ui.system('Как драться', ['«Блок» перед самым ударом отражает его: враг оглушён, ваш ответ сильнее.', 'Красный знак над врагом — блок не поможет, уходите рывком.', 'Два лёгких удара и сильный — завершающий. Удар сразу после рывка сильнее.', 'Рывок и блок тратят выносливость.'], 'Понятно'); }
    this.ui.banner(this.run.arena || this.run.event && !red ? map.name.toUpperCase() : trial ? 'ИСПЫТАНИЕ' : red ? 'КРАСНЫЙ ПОРТАЛ' : `ПОРТАЛ ${RANKS[rank]}`, trial ? `Ранг ${RANKS[rank + 1]}: вы и страж один на один` : red ? 'Снимите печати' : this.run.event ? 'Мировое событие' : this.run.arena ? BOSSES[this.run.arena.boss].name : D.name, 'info'); if (this.run.foe) this.ui.toast(`Здесь ждёт ${tale.nemesis(this.S.s, rank)?.name}`, '#ffb4c8'); if (this.run.event && !red) this.ui.toast(EVENTS[this.run.event].text, '#ffd98a'); if (omen) this.ui.toast(`${omen.name}. ${omen.text}`, '#ffd98a'); this.sound.system();
  }
  spawn(kind, lvl, x, z, o) { return this.place(FOES[kind], kind, lvl, x, z, o); }
  place(K, kind, lvl, x, z, o) { const u = new Unit(K, kind, lvl, x, z, o), hard = this.run?.hard; if (hard) { u.max = u.hp = Math.round(u.max * hard.hp); u.atk *= hard.atk; } this.units.push(u); return u; }
  summon(keep = false) { // выставляет отряд рядом с героем; keep — раны и гибель остаются
    if (keep) army.stash(this); else { this.rest.clear(); this.later = []; } const s = this.S.s, gone = new Set(this.later.map(q => q.id)); this.units = this.units.filter(u => u.side !== 'ally' || keep && u.spirit); if (s.order === 'back') return;
    s.squad.forEach((id, i) => { const t = this.S.shade(id); if (!t || gone.has(id)) return; const u = this.addAlly(t, i); if (u) u.hp = Math.max(1, Math.round(u.max * army.wounded(this, id))); });
  }
  addAlly(t, i = 0) {
    const K = shadows.body(t); if (!K) return null;
    const a = i * 2.4 + 2, u = new Unit(K, t.kind, t.lvl, this.hero.x + Math.sin(a) * 1.3, this.hero.z + Math.cos(a) * 1.3, { side: 'ally' });
    u.shadow = t; u.scale = K.scale * (t.boss === null ? SHADOW.scale[t.grade] : 1 + (t.grade - 2) * 0.1); u.trait = shadows.traits(t, this.S.d, this.S.s.lvl, K); u.max = u.hp = u.trait.hp; u.fade = 1; this.units.push(u); return u;
  }
  command(k) { return army.command(this, k); }

  // --- Урон ---
  foes() { return this.units.filter(u => u.side === 'foe' && u.hp > 0); }
  allies() { return this.units.filter(u => u.side === 'ally' && u.hp > 0); }
  text(x, y, z, str, col, size = 0.26) { this.texts.push({ x: x + (R() - 0.5) * 0.4, y, z, str: String(str), col, size, t: 0 }); if (this.texts.length > 40) this.texts.shift(); }
  strike(u, base, { kx = 0, kz = 0, stun = 0, by = null, crit = 0, heavy = false, magic = false, answer = false } = {}) {
    if (u.hp <= 0) return; const d = this.S.d; let dmg = base * (0.9 + R() * 0.2), c = false;
    if (!by) { dmg *= this.run?.mod.atk ?? 1; c = answer || this.sharp > 0 || R() < d.crit + crit; if (c) { dmg *= d.critMul; this.crit = this.time; } if (u.open > 0) dmg *= 2; if (!magic && R() < d.bleed) u.bleed = 4; }
    if (!u.dummy && u.side === 'foe') { dmg = (u.K.boss ? bosses : ai).soften(this, u, dmg, { by, heavy, magic, answer }); if (!dmg) { this.text(u.x, 1.5 * u.scale + 0.4, u.z, '0', [0.5, 0.7, 0.8], 0.22); return; } }
    dmg = Math.max(1, Math.round(dmg)); u.flash = 0.8; u.jolt = u.K.boss ? 0.3 : u.K.still ? 0 : 1;
    if (!by && d.vamp && !u.dummy) this.S.s.hp = Math.min(d.hp, this.S.s.hp + Math.min(dmg * d.vamp, d.hp * CAPS.vampHit));
    if (!by) { this.quiet = this.lazy = 0; if (!u.dummy) this.mark = u; } else if (u.K.boss) dmg = Math.max(1, Math.round(dmg * army.lazy(this, by)));
    if (u.dummy) { u.tilt = 0.45; }
    else { u.hp -= dmg; u.poise += heavy ? 3 : 1; if (u.state === 'idle') this.wake(u); }
    const k = u.K.boss ? 0.12 : 1; u.kx += kx * k; u.kz += kz * k;
    if (stun && !u.K.boss) u.stun = Math.max(u.stun, stun); else if (u.poise >= (u.K.boss ? 1e9 : u.grade ? 9 : 4)) { u.poise = 0; u.stun = Math.max(u.stun, 0.45); if (u.state === 'wind') { u.state = 'chase'; u.wind = 0; } }
    this.text(u.x, 1.5 * u.scale + 0.4, u.z, dmg + (c ? '!' : ''), by ? [0.75, 0.6, 1] : c ? [1, 0.82, 0.25] : [1, 0.96, 0.92], c ? 0.38 : by ? 0.2 : 0.27);
    for (let i = 0; i < (heavy ? 12 : 6); i++) this.fx.spark([u.x + (R() - 0.5) * 0.4, 0.6 + R() * 0.8 * u.scale, u.z + (R() - 0.5) * 0.4], 1.6);
    if (u.hp <= 0 && !u.dummy) this.kill(u, by);
  }
  wake(u) { u.state = 'chase'; for (const v of this.units) if (v.side === 'foe' && v.room && v.room === u.room && v.state === 'idle' && !ai.hidden(v)) v.state = 'chase';
    if (u.mood && !u.named) { u.named = true; this.ui.toast(`${MOODS[u.mood].name}: ${u.K.name}. ${MOODS[u.mood].text[0].toUpperCase()}${MOODS[u.mood].text.slice(1)}`, '#ff9c8a'); } }
  hurt(dmg, x, z, by = null, act = '') { // act — чем ударили: от этого зависит, поможет ли блок
    if (this.dead || this.freeze > 0) return false; const s = this.S.s, d = this.S.d;
    if (this.iframe > 0) { if (this.dodge.t > 0 && !this.dodge.perfect) { this.dodge.perfect = true; this.st = Math.min(d.st, this.st + FIGHT.perfectBack); this.slow = 0.7; this.sharp = 2.5; s.count.perfect++; this.ui.flash('Точное уклонение: следующие удары критические'); this.sound.magic(); this.S.check(); } return false; }
    const met = fight.meet(this, by, act); if (met === 'parry') return false; if (met) dmg *= 1 - FIGHT.block;
    dmg = Math.max(1, Math.round(dmg * (0.9 + R() * 0.2) * 100 / (100 + d.def) * (1 - d.ward) * (this.run?.mod.def ?? 1)));
    if (by && d.thorn && by.hp > 0) this.strike(by, dmg * d.thorn, { magic: true });
    if (this.shield) { const soak = Math.min(this.shield.hp, dmg); this.shield.hp -= soak; dmg -= soak; if (this.shield.hp <= 0) this.shield = null; if (!dmg) { this.iframe = 0.2; this.sound.swing(); return true; } }
    s.hp -= dmg; this.iframe = 0.35; this.quiet = 0; if (this.run) this.run.hurt += dmg;
    this.text(this.hero.x, 2, this.hero.z, '-' + dmg, [1, 0.35, 0.3], 0.3); if (!this.calm) this.shake = 0.14; this.sound.hurt(); this.ui.pain(); this.feel('hurt'); this.hero.gesture('hurt');
    const l = hyp(this.hero.x - x, this.hero.z - z) || 1; this.vel[0] += (this.hero.x - x) / l * 3; this.vel[1] += (this.hero.z - z) / l * 3;
    if (s.hp <= 0 && this.run?.breath) { this.run.breath = false; s.hp = Math.round(d.hp * d.last); this.iframe = 1.5; this.ui.banner('ВТОРОЕ ДЫХАНИЕ', 'Смерть отступила. Раз за портал', 'danger'); this.sound.level(); }
    if (s.hp <= 0) { s.hp = 0; this.dead = 2.2; this.hero.gesture('fall'); s.count.die++; const red = this.run?.red && !this.run.done ? rooms.defeat(this) : null; this.lost = red ? red.gold : this.run?.trial || this.run?.red ? 0 : Math.round(s.gold * 0.1); if (!red) s.gold -= this.lost; this.hero.slash = null; this.ui.banner('ПОРАЖЕНИЕ', this.run?.trial ? 'Испытание можно пройти снова' : `Система вернёт вас назад. Потеряно золота: ${this.lost}${red?.items ? `, вещей: ${red.items}` : ''}`, 'order'); }
    return true;
  }
  kill(u, by) {
    const S = this.S, s = S.s, g = GRADE[u.grade]; u.hp = 0; u.state = 'dead'; u.st = 0; u.wind = u.hit = 0; u.bleed = 0;
    const can = s.skills.call && !u.K.noShadow && !u.adds && !this.run?.trial; u.corpse = can ? (u.K.boss ? 60 : 11) : 0.01;
    const xp = Math.round((10 + u.lvl * 6) * g.xp * (u.adds ? 0.3 : 1) * S.d.xp * (this.run?.mod.xp ?? 1) * (this.run?.red ? RED.xp : 1)), gold = Math.round((3 + u.lvl * 1.3) * g.xp * (0.7 + R() * 0.6) * (u.adds ? 0.3 : 1) * S.d.gold * (this.run?.mod.gold ?? 1)); s.gold += gold; s.count.kill++; s.daily.kill++; if (u.grade === 1) s.count.elite++; tale.record(s, u.nem ?? u.kind); if ((u.rank ?? 0) > s.rank && u.beyond) S.secret('beyond'); if (this.run) { this.run.kills++; this.run.xp += xp; this.run.gold += gold; }
    if (S.d.reap) s.hp = Math.min(S.d.hp, s.hp + S.d.hp * S.d.reap);
    for (let i = 0; i < 26; i++) this.fx.add([u.x + (R() - 0.5) * 0.5, 0.3 + R() * u.scale, u.z + (R() - 0.5) * 0.5], [(R() - 0.5) * 2, 0.6 + R() * 1.6, (R() - 0.5) * 2], 0.7 + R() * 0.8, ROW.rune, RANK_RGB[u.rank ?? 0], 0.12, { glow: 0.9 });
    if (u.mood === 'blast') this.zones.push({ side: 'foe', act: 'burst', x: u.x, z: u.z, r: AI.blastR, t: 0, dur: 0.9, dmg: u.atk * AI.blast, fire: true });
    // остались только спрятавшиеся — выходят сами, иначе комнату не зачистить
    if (u.room) { const left = this.foes().filter(f => f.room === u.room && f !== u); if (left.length && left.every(ai.hidden)) for (const f of left) f.state = 'chase'; }
    if (u.room && !u.K.boss && !u.adds && u.room.type !== 'boss' && !this.foes().some(f => f.room === u.room)) this.ui.toast('Комната зачищена', '#aef3e6');
    this.sound.die(u.K.model, !!u.grade); S.gain(xp); if (by?.shadow && !by.spirit) by.shadow.kills++; for (const a of this.allies()) if (!a.spirit) S.shadowXp(a.shadow, xp * (by === a ? 0.25 : 0.08));
    if (u.grade === 1 && R() < 0.55 + S.d.luck) this.loot(u.rank); if (u.grade === 1) { s.ore += 1 + (u.rank ?? 0); if (s.skills.call) s.ess += SHADOW.eliteEss + (u.rank ?? 0); } if (R() < 0.05 && s.potions < 5) { s.potions++; this.ui.toast('Найдено зелье'); }
    rooms.slain(this, u); if (u.K.boss) this.bossDown(u);
    if (this.siege != null && !this.raid) { s.siege = Math.max(1, s.siege - 1); S.save(); } // убитые не возвращаются после перезапуска
    if (this.siege !== null && this.siege !== undefined && !this.foes().some(f => !f.dummy)) { const r = this.siege; this.siege = null; s.breach = null; s.siege = 7; s.count.broke++; const p = 150 * (r + 1); s.gold += p; this.ui.banner('ПРОРЫВ ОТБИТ', `+${p} золота`, 'up'); }
    S.check();
  }
  loot(rank, luck = 0) { const it = this.S.makeItem(rank, luck); this.S.take(it); this.run?.items.push(it); this.ui.loot(it); this.sound.loot(it.rar); }
  bossDown(u) {
    const S = this.S, s = S.s, run = this.run; this.stop = 0.12; this.slow = 1.4; if (!this.calm) this.shake = 0.3; this.sound.roar(); this.sound.die(u.K.model, true); this.sound.ambient('dungeon', { rank: this.run?.rank, red: this.run?.red }); this.hero.gesture('win'); this.feel('big'); bosses.farewell(this, u);
    for (const f of this.foes()) if (f.adds) { f.hp = 0; f.state = 'dead'; f.corpse = 0.01; f.st = 0; }
    if (!run) return; run.done = true; this.feats(u); run.hp = S.d.hp; const extra = Math.round((run.t / run.max) * run.xp * 0.25); run.bonus = extra; S.gain(extra);
    if (run.trial) { this.exit = { x: u.room.x, z: u.room.z + 2.5, t: 0 }; this.zones = []; S.passed(run.rank); return; }
    if (run.red) { for (let i = 0; i < RED.loot; i++) this.loot(run.rank, RED.luck); s.ore += (3 + run.rank * 2) * (RED.ore - 1); if (!s.count.red) this.ui.system('Записка у трона', ['«Красные порталы открывает не мир.', 'Их открывает тот, кто ищет себе замену».', 'Подпись стёрта.'], 'Запомнить'); }
    s.ore += 3 + run.rank * 2; this.loot(run.rank, 0.18); if (run.rank > 1) this.loot(run.rank, 0.05); this.zones = [];
    this.exit = { x: u.room.x, z: u.room.z + 2.5, t: 0 };
    if (!s.skills.call) { s.skills.call = 1; u.corpse = 1e9; this.ui.system('Способность получена', ['Вы победили того, кто был сильнее вас.', 'Система признала вас достойным.', 'Новый навык: «Извлечение»', 'Подойдите к поверженному стражу и нажмите «Тени».']); this.sound.level(); }
    if (run.event && run.event !== 'hunt') events.win(this, run.event, run.slot, run.story); if (run.arena || run.event === 'world') { S.check(); S.save(); return; }
    s.cores += run.red ? SHADOW.redCore : SHADOW.bossCore; s.ess += SHADOW.bossEss + SHADOW.bossEssRank * run.rank; for (const a of this.allies()) if (!a.spirit) a.shadow.wins++; if (u.K.noShadow) this.ui.toast('Эту тень не подчинить', '#c9a6ff');
    S.cleared(run.rank, run.red);
  }

  feats(u) { // секреты боя со стражем
    const run = this.run, S = this.S, s = S.s, f = run.fight; if (!f || !u.K.boss) return; const own = run.rank === s.rank;
    if (own && run.hurt === f.hurt) S.secret('scratch'); if (own && run.rank > 0 && !run.trial && !run.arena && !run.drank) S.secret('dry'); if (u.kind === 'boss1' && this.time - f.time < TALE.silent) S.secret('silent'); if (s.count.parry - f.parry >= TALE.mirrors) S.secret('mirror');
  }

  // --- Действия героя ---
  near(range, foes = this.foes().filter(f => !ai.hidden(f))) { let best = null, bd = range; for (const f of foes) { const d = hyp(f.x - this.hero.x, f.z - this.hero.z) - f.r - (f.dummy ? -1.2 : 0); if (d < bd) { bd = d; best = f; } } return best; }
  aim(range = 3.4) { const f = this.near(range); if (f) { this.hero.yaw = Math.atan2(f.x - this.hero.x, f.z - this.hero.z); const d = hyp(f.x - this.hero.x, f.z - this.hero.z) - f.r; if (d > 1.1) { this.vel[0] += Math.sin(this.hero.yaw) * Math.min(7, d * 4); this.vel[1] += Math.cos(this.hero.yaw) * Math.min(7, d * 4); } } return f; }
  slashHit() {
    const h = this.hero, s = h.slash, heavy = s?.heavy, reach = (heavy ? 2.5 : s?.spin ? 2.1 : 1.95) * this.S.d.reach, { k, answer } = fight.swing(this, s), fx = Math.sin(h.yaw), fz = Math.cos(h.yaw); let any = 0;
    if (heavy && this.S.s.cls === 'archer') arrow(this, h.yaw, this.S.d.atk * 1.5);
    for (const f of this.foes()) { const dx = f.x - h.x, dz = f.z - h.z, l = hyp(dx, dz) || 0.01; if (l - f.r > reach || (!s?.spin && (dx * fx + dz * fz) / l < 0.05)) continue; any++; this.strike(f, this.S.d.atk * k, { kx: dx / l * (heavy ? 7 : 3), kz: dz / l * (heavy ? 7 : 3), heavy, answer }); }
    if (any) fight.landed(this, any, answer); if (s?.finish) for (let i = 0; i < 90; i++) { const a = R() * 6.28, v = 4 + R() * 4; this.fx.add([h.x, 0.5 + R() * 0.8, h.z], [Math.sin(a) * v, 0.4, Math.cos(a) * v], 0.35 + R() * 0.2, ROW.blade, [1, 0.8, 0.4], 0.16, { drag: 3 }); }
    if (rooms.smash(this, heavy)) any = true;
    if (any) { this.stop = heavy ? 0.09 : 0.045; if (!this.calm) this.shake = heavy ? 0.14 : 0.06; this.sound.hit(heavy, this.crit === this.time); if (heavy || this.crit === this.time) this.feel(heavy ? 'hit' : 'tap'); this.S.s.mp = Math.min(this.S.d.mp, this.S.s.mp + 1.2); }
  }
  cast(id) {
    const S = this.S, s = S.s, q = S.skill(id), l = s.skills[id]; if (!l || this.dead) return; if ((this.cds[id] ?? 0) > 0) return; const mp = q.mp * (1 - S.d.save); if (id === 'call' && this.run?.trial) { this.ui.flash('В испытании тени молчат'); return; } if (s.mp < mp) { this.ui.flash('Не хватает маны'); return; }
    const h = this.hero, pow = 1 + 0.2 * (l - 1), mag = S.d.mag * pow; let ok = true;
    if (id === 'wave') { this.aim(9); this.vel = [0, 0]; h.attack(); h.combo = 0; this.shots.push({ side: 'hero', x: h.x, z: h.z, y: 1, vx: Math.sin(h.yaw) * 13, vz: Math.cos(h.yaw) * 13, life: 0.75, dmg: mag * 1.9, r: 1, wave: true, hits: new Set(), col: [0.6, 0.75, 1] }); }
    if (id === 'storm') { for (const f of this.foes()) { const dx = f.x - h.x, dz = f.z - h.z, d = hyp(dx, dz) || 0.01; if (d - f.r < 4.3) this.strike(f, mag * 2.2, { kx: dx / d * 9, kz: dz / d * 9, stun: 1, magic: true, heavy: true }); } for (let i = 0; i < 230; i++) { const a = R() * 6.28, v = 5 + R() * 7; this.fx.add([h.x, 0.2 + R() * 1.2, h.z], [Math.sin(a) * v, R() * 2, Math.cos(a) * v], 0.45 + R() * 0.4, ROW.rune, R() < 0.5 ? [0.5, 0.8, 1] : [0.8, 0.6, 1], 0.17, { drag: 2.5 }); } if (!this.calm) this.shake = 0.2; this.iframe = 0.3; }
    if (id === 'step') { const f = this.near(9), x0 = h.x, z0 = h.z; if (f) { const a = f.yaw + Math.PI, t = [f.x + Math.sin(a) * (f.r + 0.9), f.z + Math.cos(a) * (f.r + 0.9)]; if (this.map.open(...t)) [h.x, h.z] = t; else { const l2 = hyp(f.x - h.x, f.z - h.z) || 1, k = Math.max(0, l2 - f.r - 0.8) / l2; [h.x, h.z] = this.map.move(h.x + (f.x - h.x) * k, h.z + (f.z - h.z) * k, h.x, h.z); } h.yaw = Math.atan2(f.x - h.x, f.z - h.z); this.strike(f, S.d.atk * 2.3 * pow, { stun: 1.6, crit: 0.35, heavy: true }); h.start(true); h.struck = true; } else for (let i = 0; i < 16; i++) [h.x, h.z] = this.map.move(h.x + Math.sin(h.yaw) * 0.27, h.z + Math.cos(h.yaw) * 0.27, h.x, h.z); this.iframe = 0.45; for (let i = 0; i < 90; i++) { const k = i / 90; this.fx.add([mix(x0, h.x, k) + (R() - 0.5) * 0.4, R() * 1.7, mix(z0, h.z, k) + (R() - 0.5) * 0.4], [0, 0.5, 0], 0.35 + R() * 0.4, ROW.cloth, SH, 0.13); } }
    if (id === 'call') ok = this.call(l);
    if (id === 'cls') { ok = castClass(this, l, { atk: S.d.atk * pow, mag }); if (!ok) this.ui.flash('Рядом нет врагов'); }
    if (id === 'ult') { const list = this.foes().filter(f => hyp(f.x - h.x, f.z - h.z) < 10); if (!list.length) { this.ui.flash('Рядом нет врагов'); return; } this.freeze = 1.5; this.ultHits = { n: 16, t: 0, list, dmg: (S.d.atk * 0.9 + mag * 0.5) * pow }; this.ui.banner('КОНЕЦ НОЧИ', ''); }
    if (!ok) return; s.mp -= mp; s.count.cast++; this.cds[id] = q.cd * (1 - 0.04 * (l - 1)) * (1 - S.d.cdr); if (id === 'call') this.sound.shadow(); else this.sound.magic(id); this.hero.gesture(id === 'call' || id === 'ult' ? 'call' : 'cast');
  }
  call(l) {
    const h = this.hero, S = this.S, dead = this.units.filter(u => u.side === 'foe' && u.hp <= 0 && u.corpse > 0.1 && !u.taken && hyp(u.x - h.x, u.z - h.z) < 5);
    const purple = (x, z, n) => { for (let i = 0; i < n; i++) this.fx.add([x + (R() - 0.5), R() * 0.4, z + (R() - 0.5)], [(R() - 0.5) * 0.7, 1 + R() * 2.2, (R() - 0.5) * 0.7], 0.8 + R(), ROW.rune, SH, 0.16, { drag: 0.6 }); };
    if (dead.length) {
      let got = 0, lost = 0; for (const u of dead.slice(0, 3 + l)) { u.taken = true; purple(u.x, u.z, 60); const p = shadows.chance(u, S.d, l, S.s.lvl); if (R() > p) { if (u.grade && !u.tried) { u.tried = true; u.taken = false; u.corpse = Math.max(u.corpse, 8); this.ui.toast(`${u.K.name} сопротивляется, шанс ${Math.round(p * 100)}%. Можно попробовать ещё раз`, '#c9a6ff'); lost--; } else u.corpse = 0.01; lost++; S.s.ess += SHADOW.failEss; continue; } const t = S.addShadow(u, u.grade, !!this.run?.red); u.corpse = 0.01; if (t) { got++; if (this.run) this.run.raised++; if (S.s.squad.includes(t.id) && S.s.order !== 'back') { const a = this.addAlly(t); a.x = u.x; a.z = u.z; } this.ui.toast(`Тень извлечена: ${t.name}`); if (u.K.boss) this.ui.banner('ВОССТАНЬ ИЗ ТЬМЫ', `${t.name} теперь служит вам`, 'loot'); } }
      if (lost) this.ui.toast(`${lost > 1 ? `Тени ускользнули: ${lost}` : 'Тень ускользнула'}. Осталась эссенция`, '#c9a6ff'); S.save(); return true;
    }
    const s = S.s; if (!s.squad.length) { this.ui.flash('Рядом нет павших'); return false; }
    if (s.order === 'back') s.order = 'free'; this.summon(); this.buff = 8 + l; for (const a of this.allies()) purple(a.x, a.z, 24); this.ui.flash('Отряд усилен'); return true;
  }
  roll(x, z) {
    if (this.dodge.cd > 0 || this.dead || !fight.spend(this, FIGHT.dodgeCost)) return; const h = this.hero; this.dash = 0.24 + FIGHT.rushTime; this.guard.t = 0; let dx = x, dz = z; if (hyp(dx, dz) < 0.2) { dx = Math.sin(h.yaw); dz = Math.cos(h.yaw); }
    const l = hyp(dx, dz); this.dodge = { t: 0.24, cd: 0.75 * this.S.d.dodge, dx: dx / l, dz: dz / l, perfect: false }; h.slash = null; h.yaw = Math.atan2(dx, dz); this.iframe = 0.32; this.sound.swing();
  }
  potion() { const s = this.S.s; if (this.drink > 0 || s.potions < 1 || this.dead || s.hp >= this.S.d.hp) return; s.potions--; if (this.run) this.run.drank++; this.drink = 4; s.hp = Math.min(this.S.d.hp, s.hp + this.S.d.hp * 0.45); this.text(this.hero.x, 2.1, this.hero.z, '+' + Math.round(this.S.d.hp * 0.45), [0.4, 1, 0.5], 0.34); this.sound.coin(); }

  // --- Поведение существ ---
  think(u, dt) {
    u.t += dt; u.flash = Math.max(0, u.flash - dt * 6); u.jolt = Math.max(0, (u.jolt ?? 0) - dt * 5); u.cd -= dt; u.open = Math.max(0, u.open - dt);
    if (u.state === 'dead') { u.st += dt; u.down = Math.min(1, u.down + dt * 3); u.corpse -= dt; if (u.corpse <= 0) { u.fade += dt * 1.3; if (u.fade >= 1) u.gone = true; } else if (R() < dt * 14 && !u.taken) this.fx.add([u.x + (R() - 0.5), 0.1, u.z + (R() - 0.5)], [0, 0.8, 0], 1, ROW.rune, SH, 0.13); return; }
    if (u.expire && (u.expire -= dt) <= 0) { u.hp = 0; u.state = 'dead'; u.st = 0; u.corpse = 0.01; return; }
    if (u.side === 'ally') { u.fade = Math.max(0, u.fade - dt * 1.6); u.y = -1.1 * u.fade * u.scale; } // тень поднимается из пола
    if (u.dummy) { u.tilt = (u.tilt ?? 0) * Math.exp(-dt * 5) * Math.cos(dt * 14); return; }
    if (u.bleed > 0) { u.bleed -= dt; u.bt = (u.bt ?? 0) + dt; if (u.bt > 0.5) { u.bt = 0; const d = Math.max(1, Math.round(this.S.d.atk * 0.22)); u.hp -= d; this.text(u.x, 1.4 * u.scale, u.z, d, [1, 0.3, 0.35], 0.19); if (u.hp <= 0) return this.kill(u); } }
    if (u.side === 'ward') return; if (u.side === 'foe') ai.live(this, u, dt); else army.live(this, u, dt); if (u.hp <= 0) return; if (u.K.still) return;
    let mx = u.kx * dt, mz = u.kz * dt; const damp = Math.exp(-dt * 7); u.kx *= damp; u.kz *= damp;
    const h = this.hero, foe = u.side === 'foe', K = u.K;
    if (K.boss && foe && bosses.live(this, u, dt)) return this.shift(u, mx, mz);
    if (u.stun > 0) { u.stun -= dt; u.run = 0; u.wind = 0; if (u.state === 'wind') u.state = 'chase'; return this.shift(u, mx, mz); }
    // Выбор цели
    u.pick = (u.pick ?? 0) - dt;
    if (u.pick <= 0 || (u.target && u.target !== h && u.target.hp <= 0)) {
      u.pick = 0.4; u.target = null; if (!foe) u.target = army.target(this, u);
      else { let bd = u.state === 'idle' ? 6.5 : 30; for (const c of [...(this.dead ? [] : [h]), ...this.allies(), ...this.wards()]) { const l = hyp(c.x - u.x, c.z - u.z) + (c !== h ? 1.5 : 0); if (l < bd) { bd = l; u.target = c; } } }
    }
    const tg = u.target;
    if (foe && u.state === 'idle') { const r = this.map.roomAt(h.x, h.z); if (tg && (!u.room || r === u.room) && (!ai.hidden(u) || hyp(tg.x - u.x, tg.z - u.z) < AI.hideFrom)) { this.wake(u); if (K.boss) { if (this.run) this.run.fight = { hurt: this.run.hurt, time: this.time, parry: this.S.s.count.parry }; this.ui.banner(K.name.toUpperCase(), this.run?.arena ? tale.step(this.run.arena.id).name : this.run?.event === 'world' ? 'Мировой босс' : this.run?.red ? 'Хозяин красного портала' : `Страж портала ранга ${RANKS[u.rank]}`, 'boss'); this.sound.roar(); this.sound.ambient('boss', { boss: Number(String(u.kind).replace(/\D/g, '')) || 0 }); u.cd = 1.4; } } u.run = 0; return this.shift(u, mx, mz); }
    const spd = K.speed * (u.quick ?? 1) * (u.rage ? 1.1 : 1) * (foe ? 1 : 1.35 * (1 + (u.shadow?.grade ?? 0) * SHADOW.speed) * (this.buff > 0 ? 1.2 : 1));
    if (!tg) { // тени идут за героем
      const c = foe ? h : army.anchor(this, u), d = hyp(c.x - u.x, c.z - u.z), rest = 1.5 + u.scale * 0.5; if (!foe && d > 12 && !c.stay) { u.x = h.x - 0.8 + R() * 1.6; u.z = h.z + 0.8; u.fade = 1; }
      if (!foe && d > rest) { const v = Math.min(spd * 1.3, d * 1.8); u.yaw = turn(u.yaw, Math.atan2(c.x - u.x, c.z - u.z), 1 - Math.exp(-dt * 8)); mx += Math.sin(u.yaw) * v * dt; mz += Math.cos(u.yaw) * v * dt; u.run = Math.min(1, v / 2.5); } else u.run = 0;
      return this.shift(u, mx, mz);
    }
    const dx = tg.x - u.x, dz = tg.z - u.z, d = hyp(dx, dz) || 0.01, gap = d - u.r - (tg.r ?? 0.3), face = Math.atan2(dx, dz);
    if (u.state === 'wind') { u.st += dt; const w = u.windT; u.wind = Math.min(1, u.st / w); if (u.st < w * 0.6) u.yaw = turn(u.yaw, face, 1 - Math.exp(-dt * 7)); u.run = 0; if (u.st >= w) this.release(u, tg); return this.shift(u, mx, mz); }
    if (u.state === 'hit') { u.st += dt; u.hit = Math.min(1, u.st / u.hitT); u.wind = Math.max(0, u.wind - dt * 6); if (u.dash) { mx += Math.sin(u.yaw) * u.dash * dt; mz += Math.cos(u.yaw) * u.dash * dt; this.bump(u); } if (u.st >= u.hitT) { u.state = 'chase'; u.hit = 0; if (u.after) { u.open = u.after; u.stun = K.boss ? u.after : 0; u.after = 0; } u.dash = 0; } return this.shift(u, mx, mz); }
    u.yaw = turn(u.yaw, face, 1 - Math.exp(-dt * (K.boss ? 4 : 9)));
    // Обычные враги думают по своему профилю (ai.js); боссы и тени — ниже
    if (foe && !K.boss) {
      const p = ai.plan(this, u, { tg, gap }); if (p.act && u.cd <= 0) { this.windup(u, p.act); return this.shift(u, mx, mz); }
      const v = spd * p.k, a = u.yaw; mx += (Math.sin(a) * p.f + Math.cos(a) * p.s) * v * dt; mz += (Math.cos(a) * p.f - Math.sin(a) * p.s) * v * dt; u.run = mix(u.run, Math.min(1, hyp(p.f, p.s)) * Math.min(1, v / 2.4), 1 - Math.exp(-dt * 9)); return this.shift(u, mx, mz);
    }
    if (K.boss) { if (bosses.choose(this, u, gap)) return this.shift(u, mx, mz); }
    else if (u.cd <= 0 && gap < K.range - 0.6) { u.state = 'wind'; u.st = 0; u.act = K.shot ? 'shot' : K.lunge ? 'lunge' : 'arc'; u.windT = K.wind * 0.7; return this.shift(u, mx, mz); }
    const keep = K.shot ? 4.5 : 0.35, want = gap > keep ? 1 : K.shot && gap < 2.6 ? -0.8 : 0; mx += Math.sin(u.yaw) * spd * want * dt; mz += Math.cos(u.yaw) * spd * want * dt; u.run = mix(u.run, Math.abs(want) * Math.min(1, spd / 2.4), 1 - Math.exp(-dt * 9));
    this.shift(u, mx, mz);
  }
  windup(u, act) { // замах обычного врага
    u.state = 'wind'; this.sound.growl(u.K.model); u.st = 0; u.act = act; u.shield = 0; u.windT = u.K.wind * ({ burst: 1.4, summon: 1.3 }[act] ?? 1) / (u.quick ?? 1);
    if (act === 'burst') this.zones.push({ side: 'foe', act, x: u.x, z: u.z, r: AI.burstR + u.scale * 0.3, t: 0, dur: u.windT, dmg: u.atk * 1.25, own: u });
  }
  shift(u, mx, mz) {
    u.step += hyp(mx, mz) * 3.4 / Math.sqrt(u.scale);
    for (const v of this.units) if (v !== u && v.hp > 0 && !v.dummy) { const dx = u.x - v.x, dz = u.z - v.z, l = hyp(dx, dz) || 0.01, m = u.r + v.r + 0.12; if (l < m) { const k = (m - l) * (u.K.boss ? 0.05 : 0.22); mx += dx / l * k; mz += dz / l * k; } }
    if (u.K.boss && u.side === 'foe' && u.room) { const p = this.map.clampTo(u.room, u.x + mx, u.z + mz); [u.x, u.z] = this.map.move(p[0], p[1], u.x, u.z); } else [u.x, u.z] = this.map.move(u.x + mx, u.z + mz, u.x, u.z);
    if (u.trail) { const p = u.trail; p[0] = [u.x, u.z]; const seg = 0.42 * u.scale; for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dz = p[i][1] - p[i - 1][1], l = hyp(dx, dz) || 0.01; p[i] = [p[i - 1][0] + dx / l * seg, p[i - 1][1] + dz / l * seg]; } }
  }
  give(u, t, dmg, act = u.act) { // удар существа по цели
    if (t === this.hero) return this.hurt(dmg, u.x, u.z, u.K ? u : null, act);
    if (t.side === 'foe') { this.strike(t, dmg, { by: u, kx: Math.sin(u.yaw) * 1.5, kz: Math.cos(u.yaw) * 1.5 }); return true; }
    if (t.side === 'ward') { t.hp -= dmg * EVENT.barrierHit; t.flash = 0.6; if (t.hp <= 0) { t.hp = 0; t.state = 'dead'; t.st = 0; t.corpse = 0.01; this.ui.flash(`Барьер разбит. Осталось: ${this.wards().length}`); } return true; }
    t.hp -= dmg * 0.5 * army.guarded(t); t.flash = 0.6; if (t.hp <= 0) { t.state = 'dead'; t.st = 0; t.corpse = 0.01; if (!t.spirit) this.later.push({ id: t.shadow.id, t: SHADOW.back[t.shadow.grade] }); } return true;
  }
  power(u) { return u.side === 'foe' ? u.atk : army.power(this, u); }
  victims(u) { return u.side === 'foe' ? [...(this.dead ? [] : [this.hero]), ...this.allies(), ...this.wards()] : this.foes().filter(f => !f.dummy); }
  release(u, tg) {
    const p = this.power(u), a = u.act; u.state = 'hit'; u.st = 0; u.hitT = 0.4; u.cd = u.K.cd * (0.8 + R() * 0.5) * (u.rage ? 0.7 : 1) / (u.quick ?? 1); u.dash = 0; u.bumped = new Set(); u.after = 0;
    const fire = (yaw, v, col, r = 0.4) => this.shots.push({ side: u.side, x: u.x + Math.sin(yaw) * u.r, z: u.z + Math.cos(yaw) * u.r, y: 0.95, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, life: 2.2, dmg: p, r, hits: new Set(), col, own: u });
    if (a === 'arc') { const reach = u.K.range - (u.K.boss ? 0 : 0.1); for (const v of this.victims(u)) { const dx = v.x - u.x, dz = v.z - u.z, l = hyp(dx, dz) || 0.01; if (l - u.r - (v.r ?? 0.3) < reach && (dx * Math.sin(u.yaw) + dz * Math.cos(u.yaw)) / l > 0.25) { this.give(u, v, p); if (!u.K.boss) break; } } for (let i = 0; i < 16; i++) { const q = u.yaw + (i / 16 - 0.5) * 2.2, d = u.r + reach * 0.75; this.fx.add([u.x + Math.sin(q) * d, 0.5 * u.scale + R() * 0.4, u.z + Math.cos(q) * d], [0, 0.2, 0], 0.22, ROW.blade, u.side === 'foe' ? [1, 0.55, 0.45] : [0.7, 0.5, 1], 0.12); } }
    if (a === 'lunge') { u.dash = u.K.lunge; u.hitT = 0.32; }
    if (a === 'shot') fire(Math.atan2(tg.x - u.x, tg.z - u.z), 6.2, u.side === 'foe' ? u.K.shot : SH, 0.32);
    if (a === 'burst') u.hitT = 0.7;
    if (u.K.boss) { bosses.release(this, u); return; }
    if (a === 'summon') { u.calls = (u.calls ?? 0) + 1; const pool = DUNGEONS[u.rank].foes.filter(k => !FOES[k].shot); for (const o of [-1.6, 1.6]) { const [x, z] = this.map.clampTo(u.room, u.x + o, u.z + 0.8), v = this.spawn(pool[Math.floor(R() * pool.length)], Math.max(1, u.lvl - 3), x, z, { room: u.room, rank: u.rank }); v.state = 'chase'; v.adds = true; v.lead = u; v.hp = v.max = Math.round(v.max * 0.6); } this.sound.shadow(); }
  }
  bump(u) { for (const v of this.victims(u)) if (!u.bumped.has(v) && hyp(v.x - u.x, v.z - u.z) < u.r + (v.r ?? 0.3) + 0.35) { u.bumped.add(v); this.give(u, v, this.power(u) * (u.K.boss ? 1.3 : 1)); } }

  // --- Шаг мира ---
  tick(dt, i) {
    const S = this.S, s = S.s, d = S.d, h = this.hero; const real = dt;
    this.goal = clamp(this.goal * i.zoom, 3.2, 23); const bs = this.run?.boss, view = bs && bs.hp > 0 && bs.state !== 'idle' ? Math.max(this.goal, 9.5) : this.goal; // в бою с боссом камера отходит
    this.span *= Math.exp(Math.log(view / this.span) * (1 - Math.exp(-dt * (this.time < 3 ? 1.8 : 8))));
    this.time += dt; this.shake *= Math.exp(-dt * 11); this.slow = Math.max(0, this.slow - dt); this.stop = Math.max(0, this.stop - dt);
    if (this.stop > 0) dt *= 0.08; const heroDt = dt; if (this.slow > 0) dt *= 0.32; if (this.freeze > 0) dt = 0;
    for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - heroDt); this.drink = Math.max(0, this.drink - heroDt); this.iframe -= heroDt; this.sharp -= heroDt; this.buff -= heroDt; this.rally -= heroDt; this.lazy += heroDt; this.dodge.cd -= heroDt; this.dodge.t -= heroDt; fight.tick(this, heroDt); h.block = this.guard.t; if (this.shield && (this.shield.t -= heroDt) <= 0) this.shield = null; this.quiet += heroDt;
    s.mp = Math.min(d.mp, s.mp + heroDt * d.mp * d.regen); if (this.quiet > 5 && !this.dead) s.hp = Math.min(d.hp, s.hp + heroDt * d.hp * 0.025);
    if (this.dead) { this.dead -= real; if (this.dead <= 0) { this.dead = 0; this.toYard(); return; } i = { x: 0, y: 0 }; }

    // Герой
    const wx = CAM.right[0] * i.x + CAM.fwd[0] * i.y, wz = CAM.right[2] * i.x + CAM.fwd[2] * i.y; h.rate = d.rate; h.dash = this.dodge.t;
    if (i.dodge) this.roll(wx, wz); if (i.parry) fight.parry(this); if (this.guard.t > 0) { /* в стойке не бьём */ } else if (i.attack && !i.heavy && this.dash > 0 && this.dodge.t <= 0.06 && !h.slash) { this.dash = 0; h.start(false, true); this.aim(4.5); this.vel[0] += Math.sin(h.yaw) * 5; this.vel[1] += Math.cos(h.yaw) * 5; this.sound.swing(); } else if (i.heavy) { if (h.attack(true)) { this.aim(); this.sound.swing(true); } } else if (i.attack) { if (h.attack()) { this.aim(); this.sound.swing(); } }
    for (const id of ['wave', 'storm', 'step', 'call', 'ult', 'cls']) if (i[id]) this.cast(id); if (i.potion) this.potion();
    const pace = d.speed * (h.slash ? 0.32 : this.guard.t > 0 ? 0.25 : 1), k = 1 - Math.exp(-heroDt * 14); let vx = wx * pace, vz = wz * pace; this.vel = this.vel.map(v => v * Math.exp(-heroDt * 9));
    if (this.dodge.t > 0) { vx = this.dodge.dx * 11; vz = this.dodge.dz * 11; for (let q = 0; q < 4; q++) this.fx.add([h.x + (R() - 0.5) * 0.3, R() * 1.6, h.z + (R() - 0.5) * 0.3], [0, 0, 0], 0.3, ROW.cloth, [0.6, 0.62, 0.8], 0.09); }
    else if (hyp(vx, vz) > 0.1 && !h.slash) h.yaw = turn(h.yaw, Math.atan2(vx, vz), k);
    [h.x, h.z] = this.map.move(h.x + (vx + this.vel[0]) * heroDt, h.z + (vz + this.vel[1]) * heroDt, h.x, h.z);
    const ev = h.update(Math.max(heroDt, 1e-4), vx, vz); if (ev === 'hit') this.slashHit(); else if (ev === 'swing') { this.aim(); this.sound.swing(); } else if (ev === 'step') { if (this.map.mode === 0 && (this.map.wet ?? inPuddle)(h.x, h.z)) { this.fx.splash(h.x, h.z); this.sound.splash(); } else this.sound.step(); }
    const [b0, b1] = h.blade; if (h.cutting && this.blade) for (let q = 0; q < 26; q++) { const u = R(), v = 0.3 + 0.7 * R(); this.fx.trail([0, 1, 2].map(n => mix(mix(this.blade[0][n], b0[n], u), mix(this.blade[1][n], b1[n], u), v))); } this.blade = [b0, b1];

    // Завершающий навык
    if (this.freeze > 0) { this.freeze -= real; const q = this.ultHits; q.t -= real; if (q.t <= 0 && q.n-- > 0) { q.t = 0.085; const live = q.list.filter(f => f.hp > 0); if (live.length) { const f = live[Math.floor(R() * live.length)], a = R() * 6.28; for (let j = 0; j < 60; j++) { const p = (j / 60 - 0.5) * 5; this.fx.add([f.x + Math.sin(a) * p, 0.9 + p * 0.25, f.z + Math.cos(a) * p], [0, 0, 0], 0.35, ROW.blade, [0.9, 0.7, 1], 0.17); } for (const g of live) if (hyp(g.x - f.x, g.z - f.z) < 2.6) this.strike(g, q.dmg, { heavy: true, magic: true }); if (!this.calm) this.shake = 0.12; this.sound.swing(); } } }
    if (dt > 0) {
      for (const u of this.units) this.think(u, dt); this.units = this.units.filter(u => !u.gone);
      for (const u of this.units) if (u.hp > 0 && u.side === 'foe' && !u.dummy) { const dx = h.x - u.x, dz = h.z - u.z, l = hyp(dx, dz) || 0.01, m = u.r + 0.32; if (l < m && this.dodge.t <= 0) [h.x, h.z] = this.map.move(u.x + dx / l * m, u.z + dz / l * m, h.x, h.z); }
      this.later = this.later.filter(q => { q.t -= dt; if (q.t > 0) return true; const t = s.shadows.find(o => o.id === q.id); if (t && s.squad.includes(q.id) && s.order !== 'back' && !this.units.some(o => o.shadow === t && o.hp > 0)) this.addAlly(t); return false; });
      this.flight(dt);
    }
    this.world(real); if (this.bloom) army.bloom(this, real); if ((this.pulse = (this.pulse ?? 0) + real) > 0.3) { this.pulse = 0; this.sound.heat(this.mood()); }
    this.count = this.fx.update(this.freeze > 0 ? real : dt);
    if ((this.auto = (this.auto ?? 0) + real) > 10) { this.auto = 0; S.save(); }
  }
  flight(dt) {
    const h = this.hero, S = this.S;
    for (const p of this.shots) {
      p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt; if (!this.map.open(p.x, p.z)) p.life = 0;
      const list = p.side === 'foe' ? this.victims({ side: 'foe' }) : this.foes().filter(f => p.side === 'hero' || !f.dummy);
      for (const v of list) if (!p.hits.has(v) && hyp(v.x - p.x, v.z - p.z) < p.r + (v.r ?? 0.3)) { p.hits.add(v); if (p.side === 'hero') this.strike(v, p.dmg, { magic: true, kx: p.vx * 0.3, kz: p.vz * 0.3, heavy: true }); else {
        const was = this.guard.t > 0 && v === h; this.give(p.own, v, p.dmg, 'shot');
        if (was && this.guard.t <= 0 && this.counter > 0) { p.side = 'hero'; p.vx *= -1.6; p.vz *= -1.6; p.life = 1.2; p.dmg = Math.max(p.dmg, S.d.atk) * 1.5; p.col = [1, 0.95, 0.7]; p.hits = new Set(); } else p.life = 0; break; // отражённый снаряд летит обратно
      } }
      if (R() < dt * 40) this.fx.add([p.x, p.y + (R() - 0.5) * 0.3, p.z], [0, 0.2, 0], 0.3, ROW.spark, p.col, 0.11);
    }
    this.shots = this.shots.filter(p => p.life > 0);
    zones.tick(this, dt); rooms.tick(this, dt); events.tick(this, dt);
    for (const t of this.texts) t.t += dt; this.texts = this.texts.filter(t => t.t < 0.9);
  }
  world(dt) {
    const h = this.hero, s = this.S.s, run = this.run; this.action = null;
    const room = this.map.roomAt(h.x, h.z); if (room) room.seen = true;
    for (const c of this.chests) { c.lid = Math.min(1, c.lid + (c.open ? dt * 3 : 0)); if (c.open || this.dead || hyp(c.x - h.x, c.z - h.z) > 1.3) continue; if (c.guard && this.foes().some(f => f.room === c.guard)) { this.ui.flash('Сначала победите стражу сундука'); continue; } if (c.mimic) { rooms.reveal(this, c); continue; } c.open = true; s.count.chest++; s.herb += TOWN.chestHerb * (c.rich ? 2 : 1); const g = Math.round(run.mod.gold * (25 + run.rank * 60) * (c.rich ? 3 : 1) * (0.8 + R() * 0.5)); s.gold += g; run.gold += g; this.ui.toast(`Сундук: +${g} золота, трава +${TOWN.chestHerb * (c.rich ? 2 : 1)}`); this.loot(run.rank, c.rich ? 0.2 : 0.04); if (c.rich) this.loot(run.rank, 0.1); if (s.potions < 5) s.potions++; }
    if (run) {
      if (!run.done && !this.dead) { run.t -= dt; if (run.t <= 0 && run.trial) { this.ui.banner('ВРЕМЯ ВЫШЛО', 'Испытание можно пройти снова', 'danger'); this.toYard(); return; } if (run.t <= 0) { s.breach = run.rank; s.siege = 7; if (run.red) s.red = null; this.toYard(); return; } }
      if (this.exit) { this.exit.t += dt; if (hyp(this.exit.x - h.x, this.exit.z - h.z) < 1.9) this.action = { id: 'leave', text: 'Выйти' }; }
      if (!this.action) { this.action = rooms.action(this); if (this.action && this.hinted !== this.action.a) { this.hinted = this.action.a; this.ui.toast(this.action.hint, '#aef3e6'); } }
    } else if (this.raid) { /* идёт бой: лавки и двери закрыты */ } else if (this.map.city) {
      if (new Date().getHours() === 0 && hyp(FOUNTAIN.x - h.x, FOUNTAIN.z - h.z) < 3) this.S.secret('night'); const near = PEOPLE.map(p => [p, hyp(p.x - h.x, p.z - h.z)]).sort((a, b) => a[1] - b[1])[0]; if (near[1] < 2) this.action = { id: 'shop', shop: near[0].shop, text: SHOPS[near[0].shop].call }; else if (hyp(ARCH[0] - h.x, ARCH[1] - h.z) < 2.6) this.action = { id: 'gate', text: 'Портал' }; else if (hyp(ROAD[0] - h.x, ROAD[1] - h.z) < 1.3) this.action = { id: 'home', text: 'Домой' };
      for (const [i, w] of WALKERS.entries()) { const p = walker(w, this.time); if (hyp(p.x - h.x, p.z - h.z) < 1.4) { if (this.heard !== i) { this.heard = i; this.ui.toast(`«${w.line}»`, '#d8d0f0'); if (!s.heard.includes('w' + i)) s.heard.push('w' + i); if ([0, 1, 2, 3].every(k => s.heard.includes('w' + k))) this.S.secret('listen'); } } else if (this.heard === i && hyp(p.x - h.x, p.z - h.z) > 4) this.heard = null; }
    } else if (this.siege == null) { if (hyp(GATE[0] - h.x, GATE[1] - h.z) < 2.6) this.action = { id: 'gate', text: 'Портал' }; else if (hyp(3 - h.x, 8.6 - h.z) < 1.7) this.action = { id: 'city', text: 'В город' }; }
  }

  use() { rooms.use(this); }
  arena() { const a = tale.arena(this.S.s); if (!a || this.busy) return false; this.start(a.rank, false, false, { arena: { ...a, id: tale.current(this.S.s) } }); return true; }
  event(id) { return events.begin(this, id); }
  // Спокойно ли вокруг: можно показать сцену
  get calmNow() { return !this.dead && !this.raid && this.siege == null && this.quiet > 1.2 && this.freeze <= 0 && !this.zones.length && !this.foes().some(f => !f.dummy && f.state !== 'idle'); }

  // Заставка: мир живёт, время боя стоит
  idle(dt) { this.time += dt; this.span += (this.goal - this.span) * Math.min(1, dt * 1.5); this.hero.update(dt, 0, 0); this.count = this.fx.update(dt); }

  // --- Картинка ---
  draw() {
    const h = this.hero, S = this.S, fx = this.fx, sh = [Math.sin(this.time * 91) * this.shake, Math.cos(this.time * 77) * this.shake]; let n = this.count ?? 0;
    const f = 0.12; this.cam[0] = mix(this.cam[0], h.x, f); this.cam[2] = mix(this.cam[2], h.z, f);
    const lit = (x, z) => { const l = this.map.glow([x, 1, z]); return this.map.mode === 2 ? l.map((c, i) => c * 0.7 + [0.14, 0.13, 0.15][i]) : l; }, seen = this.span * 1.9;
    const put = (p, row, col, size, glow, r) => { n = fx.once(n, p, row, col, size, glow, r); };
    const actors = [{ model: 'hero', hero: true, bones: h.bones, lit: lit(h.x, h.z), flash: this.iframe > 0 && this.dodge.t <= 0 && this.S.s.hp < this.S.d.hp ? 0.25 : 0, fade: this.dead ? clamp(1 - this.dead / 1.6, 0, 1) : 0 }];
    const word = (x, y, z, str, col, size, a = 1) => { const w = size * 0.62, x0 = -(str.length - 1) / 2 * w; [...str].forEach((c, i) => { const q = '01234567'.indexOf(c), m = '89!=+-x.'.indexOf(c), o = x0 + i * w; put([x + CAM.right[0] * o, y, z + CAM.right[2] * o], q < 0 ? ROW.sym : ROW.num, col.map(v => v * a), size, 1, CH(q < 0 ? m : q)); }); };
    for (const u of this.units) {
      if (hyp(u.x - this.cam[0], u.z - this.cam[2]) > seen) continue; const ally = u.side === 'ally', hide = !ally && ai.hidden(u) && u.hp > 0;
      actors.push({ model: u.K.model, bones: pose(u.K.model, u), lit: lit(u.x, u.z), flash: Math.max(0, u.flash), fade: clamp(Math.max(u.fade, hide ? 0.72 : 0, u.pale ?? 0), 0, 1), tint: ally ? [...army.HUES[u.spirit ? 0 : u.shadow.grade].map(c => c * (u.shadow.grade > 1 ? 1.25 : 1.1)), 0.8] : u.hp <= 0 ? [0.35, 0.22, 0.6, 0.5] : u.open > 0 ? [1, 0.85, 0.3, 0.45] : u.shield && !u.stun ? [0.7, 0.8, 1, 0.3] : u.ward ? [0.4, 0.9, 1, 0.75] : u.K.still ? [...u.K.col, u.side === 'ward' ? 0.3 + 0.4 * (1 - u.hp / u.max) : 0.5] : u.echo ? [0.6, 0.35, 1, 0.6] : u.K.gold ? [1, 0.82, 0.25, 0.8] : u.mood ? [...MOODS[u.mood].tint, 0.35] : u.K.boss && (u.phase || this.run?.red) ? [...u.K.col, 0.15 + 0.12 * (u.phase ?? 0)] : null });
      const top = (u.K.model === 'beast' || u.K.model === 'wolf' ? 1.2 : u.K.model === 'slime' ? 0.95 : 1.75) * u.scale + 0.3;
      if (!ally && u.hp > 0 && !u.dummy && !u.K.boss && u.hp < u.max) for (let i = 0; i < 9; i++) { const o = (i - 4) * 0.085; put([u.x + CAM.right[0] * o, top, u.z + CAM.right[2] * o], ROW.sym, i / 9 < u.hp / u.max ? [1, 0.32, 0.28] : [0.25, 0.14, 0.16], 0.15, 1, CH(3)); }
      if (ally && u.hp > 0 && !u.spirit) army.draw(this, u, put);
      if (!ally && u.state === 'wind') { const no = fight.UNPARRY.has(u.act); word(u.x, top + (u.K.boss ? 0.5 : 0.2), u.z, no ? 'x' : '!', no ? [1, 0.2, 0.15] : [1, 0.85, 0.25], u.K.boss ? 0.7 : 0.4); } // жёлтый ! — можно отразить, красный x — нет
      if (u.shield && !u.stun) for (let i = 0; i < 18; i++) { const a = u.yaw + ((i % 6) / 5 - 0.5) * 1.5, y = 0.45 + Math.floor(i / 6) * 0.35; put([u.x + Math.sin(a) * (u.r + 0.32), y * u.scale, u.z + Math.cos(a) * (u.r + 0.32)], ROW.stone, [0.6, 0.75, 1], 0.17, 0.8, 0.7); }
      if (u.stun > 0 && u.hp > 0 && !u.K.boss) for (let i = 0; i < 5; i++) { const q = this.time * 5 + i * 1.26; put([u.x + Math.cos(q) * 0.3, top, u.z + Math.sin(q) * 0.3], ROW.spark, [1, 0.9, 0.4], 0.13, 1, 0.3); }
      if (u.state === 'wind' && (u.act === 'charge' || u.act === 'hunt')) for (let i = 0; i < 44; i++) for (const w of [-1, 1]) { const l = i / 44 * 8 * Math.max(0.15, u.wind), a = u.yaw; put([u.x + Math.sin(a) * l + Math.cos(a) * w * u.r * 1.3, 0.05, u.z + Math.cos(a) * l - Math.sin(a) * w * u.r * 1.3], ROW.rune, [1, 0.3, 0.2], 0.16, 1, 0.4); }
    }
    zones.draw(this, put); rooms.draw(this, put, (model, q, tint) => actors.push({ model, bones: pose(model, { x: q.x, z: q.z, yaw: 0, scale: 1, t: this.time }), lit: lit(q.x, q.z), tint }), seen);
    for (const p of this.shots) { if (p.wave) { const a = Math.atan2(p.vx, p.vz); for (let i = 0; i < 46; i++) { const q = (i / 45 - 0.5) * 2.5, r = 1.25; put([p.x + Math.sin(a + q) * r - Math.sin(a), p.y + (i % 3 - 1) * 0.07, p.z + Math.cos(a + q) * r - Math.cos(a)], ROW.blade, p.col, 0.19 * (1 - Math.abs(q) * 0.4), 1, (i * 0.37) % 1); } } else { for (let i = 0; i < 16; i++) { const y = 1 - i / 8, q = i * 2.4 + this.time * 8, r = Math.sqrt(Math.max(0, 1 - y * y)) * 0.17; put([p.x + Math.cos(q) * r, p.y + y * 0.17, p.z + Math.sin(q) * r], ROW.jelly, p.col, 0.12, 1, 0.6); } } put([p.x, p.y, p.z], ROW.halo, p.col.map(c => c * 0.25), 0.18, 1, 0.5); }
    for (const c of this.chests) { actors.push({ model: 'chest', bones: pose('chest', { ...c, yaw: 0, scale: 1.15, t: 0 }), lit: lit(c.x, c.z), tint: c.rich ? [0.75, 0.55, 1, 0.5] : null }); if (!c.open) put([c.x, 0.5, c.z], ROW.halo, [0.13, 0.1, 0.04], 0.16, 1, 0.5); }
    for (const d of this.map.doors ?? []) if (d.hp > 0) actors.push({ model: 'crack', bones: pose('crack', { x: d.x, z: d.z, yaw: d.side ? Math.PI / 2 : 0, scale: 1, t: 0 }), lit: lit(d.x, d.z), tint: d.kind === 'lock' ? [1, 0.8, 0.3, 0.6] : d.kind === 'seal' ? [1, 0.15, 0.2, 0.75] : null });
    const gate = (x, z, rank, t, col = RANK_RGB[rank]) => actors.push({ model: 'portal', bones: pose('portal', { x, y: 1.55, z, yaw: 0.25, scale: 1, t }), lit: [1, 1, 1], tint: [...col, 1], fade: clamp(1 - t * 1.2, 0, 1) });
    if (this.map.city) { // жители: повёрнуты к герою, когда он рядом
      for (const p of PEOPLE) if (SHOPS[p.shop].model) { const d = hyp(h.x - p.x, h.z - p.z), yaw = d < 4 ? Math.atan2(h.x - p.x, h.z - p.z) : p.yaw; actors.push({ model: SHOPS[p.shop].model, bones: pose(SHOPS[p.shop].model, { x: p.x, z: p.z, yaw, scale: 1, t: this.time + p.x }), lit: lit(p.x, p.z) }); }
      for (const w of WALKERS) { const p = walker(w, this.time); actors.push({ model: w.model, bones: pose(w.model, { ...p, scale: 0.95, t: this.time }), lit: lit(p.x, p.z) }); }
      const done = guilds.active(S.s).some(c => c.ready), up = S.rankUp()?.ready; for (const p of PEOPLE) if ((p.shop === 'guild' && (done || up || tale.current(S.s) === 'reg')) || (p.shop === 'board' && done)) word(p.x, 2.5 + Math.sin(this.time * 3) * 0.08, p.z, '!', [1, 0.85, 0.25], 0.55);
    } else if (!this.busy) for (let i = 0; i < 9; i++) { const k = (this.time * 0.35 + i / 9) % 1; put([3 + (i % 3 - 1) * 0.35, 0.06, 7.2 + k * 2.8], ROW.rune, [1, 0.75, 0.35], 0.17 * Math.sin(k * Math.PI), 1, 0.4); } // дорожка в город
    if (!this.run) gate(...(this.map.city ? [ARCH[0], ARCH[1]] : GATE), this.S.s.rank, this.time + 1, this.S.s.red !== null ? [1, 0.1 + 0.1 * Math.sin(this.time * 4), 0.12] : undefined); if (this.exit) gate(this.exit.x, this.exit.z, this.run.rank, this.exit.t);
    if (this.shield) for (let i = 0; i < 40; i++) { const q = i * 2.4 + this.time * 2, y = i / 40 * 1.9, r = 0.62 * Math.sin((0.15 + i / 40 * 0.7) * Math.PI) + 0.1; put([h.x + Math.cos(q) * r, y, h.z + Math.sin(q) * r], ROW.rune, [1, 0.85, 0.45], 0.13, 1, 0.5); }
    if (this.guard.t > 0) for (let i = 0; i < 26; i++) { const k = i / 25 - 0.5, a = h.yaw + k * 1.7, ok = FIGHT.stance - this.guard.t < FIGHT.window; put([h.x + Math.sin(a) * 0.75, 0.55 + (i % 4) * 0.28, h.z + Math.cos(a) * 0.75], ROW.blade, ok ? [1, 0.95, 0.7] : [0.5, 0.55, 0.75], 0.17, 1, 0.8); }
    if (this.counter > 0) for (let i = 0; i < 10; i++) { const q = -this.time * 6 + i * 0.63; put([h.x + Math.cos(q) * 0.5, 1.1, h.z + Math.sin(q) * 0.5], ROW.blade, [1, 0.95, 0.7], 0.14, 1, 0.6); }
    if (this.sharp > 0) for (let i = 0; i < 12; i++) { const q = this.time * 4 + i * 0.52; put([h.x + Math.cos(q) * 0.55, 0.15, h.z + Math.sin(q) * 0.55], ROW.rune, [1, 0.82, 0.3], 0.14, 1, 0.4); }
    for (const t of this.texts) { const k = t.t / 0.9; word(t.x, t.y + k * 0.8, t.z, t.str, t.col, t.size * (1 + Math.max(0, 0.15 - t.t) * 4), 1 - k ** 3); }
    const far = this.run ? 0 : Math.max(0, this.span - 8) * 0.42, [b0, b1] = h.blade;
    this.gfx.draw({ center: [this.cam[0] + sh[0] + CAM.fwd[0] * far, this.cam[1], this.cam[2] + sh[1] + CAM.fwd[2] * far], span: this.span, time: this.time, actors, hero: [h.x, 0, h.z], heroLit: [1, 1, 1], sword: this.map.mode === 2 ? [h.x, 1.6, h.z, 0.62] : [...b0.map((v, k) => mix(v, b1[k], 0.6)), 0.55 + h.weight * 1.2], cloth: [...h.lag, clamp(h.speed / 3.4, 0, 1), h.phase], particles: fx.data, particleCount: Math.min(MAX, n) });
  }
}
