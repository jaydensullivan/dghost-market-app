// Правила мира: бой, существа, тени, подземелья. Считает отдельно (tick) и рисует отдельно (draw).
import { Builder } from '../builder.js';
import { ROW } from '../glyphs.js';
import { CAM } from '../camera.js';
import { Hero } from '../hero.js';
import { Particles, MAX } from '../particles.js';
import { Renderer } from '../render.js';
import { inPuddle } from '../world.js';
import { T, clamp, mix } from '../math.js';
import { yardMap, dungeonMap, GATE } from './maps.js';
import { buildModels, pose } from './models.js';
import { FOES, BOSSES, MOODS, DUNGEONS, RANKS, RANK_LEVEL, RANK_RGB } from './data.js';
import { FOE_HP, FOE_ATK, BOSS_HP, TRIAL_TIME, CAPS, FIGHT, AI } from './balance.js';
import { castClass, arrow } from './classes.js';
import * as fight from './combat.js';
import * as ai from './ai.js';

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
  constructor({ canvas, sound, calm, state, ui }) {
    Object.assign(this, { S: state, ui, sound, calm, hero: new Hero(0, 0), fx: new Particles(), units: [], shots: [], zones: [], texts: [], chests: [], time: 0, span: 24, goal: 7.2, stop: 0, slow: 0, shake: 0, freeze: 0, cds: {}, dodge: { t: 0, cd: 0, dx: 0, dz: 0 }, iframe: 0, sharp: 0, vel: [0, 0], cam: [0, 0.9, 0], buff: 0, drink: 0, dead: 0, blade: null, quiet: 9, action: null });
    this.hero.beat = FIGHT.beat; fight.reset(this); this.map = yardMap(); const b = new Builder(this.map.lightAt); this.map.build(b); this.yardPack = b.pack();
    this.canvas = canvas; this.pack = this.yardPack; this.renew();
    this.enter(this.map);
  }
  // Видеокарта может сбросить сцену (телефон свернул игру): загружаем в неё всё заново
  renew() { const q = this.gfx?.quality ?? 1; this.gfx = new Renderer(this.canvas, this.pack, 700, { skirt: 2, mode: this.map.mode, models: buildModels() }); this.gfx.quality = q; }
  // --- Смена карт ---
  enter(map) {
    Object.assign(this, { map, units: [], shots: [], zones: [], texts: [], chests: [], run: null, exit: null, freeze: 0, slow: 0, dead: 0, action: null, shield: null, later: [] });
    [this.hero.x, this.hero.z] = map.start; this.vel = [0, 0]; this.cam = [map.start[0], 0.9, map.start[1]]; this.hero.lag = [0, 0]; this.hero.slash = null; this.fx.list = []; this.blade = null; fight.reset(this);
    if (map.dummies) for (const [x, z] of map.dummies) { const d = new Unit({ name: 'Чучело', model: 'dummy', hp: 1, atk: 0, scale: 1, speed: 0 }, 'dummy', 1, x, z); d.dummy = true; d.max = d.hp = 1e9; d.r = 0.35; this.units.push(d); }
    this.summon();
  }
  toYard() {
    this.map = yardMap(); this.pack = this.yardPack; this.gfx.setWorld(this.pack, 0); this.enter(this.map); this.sound.ambient('night'); this.S.refresh(); this.S.s.hp = this.S.d.hp; this.S.s.mp = this.S.d.mp;
    const br = this.S.s.breach; if (br !== null) this.breach(br); this.S.save();
  }
  breach(rank) {
    const kinds = DUNGEONS[rank].foes; this.siege = rank;
    const left = this.S.s.siege; for (let i = 7 - left; i < 7; i++) { let x, z; do { x = -9 + R() * 21; z = -1.8 + R() * 6; } while (!this.map.open(x, z) || hyp(x - this.hero.x, z - this.hero.z) < 4); const u = this.spawn(kinds[i % kinds.length], RANK_LEVEL[rank] + 1, x, z, { grade: i === 6 ? 1 : 0, rank }); u.state = 'chase'; }
    this.ui.banner('ПРОРЫВ', `Монстры ранга ${RANKS[rank]} во дворе. Отбейте их`); this.sound.roar();
  }
  // trial — испытание ранга: одна комната, страж, время и ни одной тени рядом
  start(rank, trial = false) {
    const map = dungeonMap(rank, trial), b = new Builder(map.lightAt); map.build(b); this.pack = b.pack(); this.gfx.setWorld(this.pack, 2); this.enter(map); this.sound.ambient('dungeon'); this.siege = null;
    const time = trial ? TRIAL_TIME : 300 + rank * 45; if (trial) this.units = []; this.run = { rank, trial, breath: this.S.d.last > 0, t: time, max: time, kills: 0, xp: 0, gold: 0, items: [], done: false, hurt: 0, boss: null };
    const D = DUNGEONS[rank], L = RANK_LEVEL[rank];
    map.rooms.forEach((r, i) => {
      const add = (k, grade, dl = 0) => this.spawn(k, L + dl + Math.floor(R() * 2), ...map.spot(r), { grade, room: r, rank });
      const any = () => D.foes[Math.floor(R() * D.foes.length)];
      if (r.type === 'fight') for (let k = 0; k < 3 + Math.min(2, Math.floor(i / 2)) + (rank > 2 ? 1 : 0); k++) add(any(), 0, Math.floor(i / 2));
      if (r.type === 'elite') { add(any(), 1, 1); add(any(), 0, 1); add(any(), 0, 1); }
      if (r.type === 'boss') { const u = new Unit(BOSSES[rank], 'boss' + rank, L + 3, r.x, r.z - 1.5, { grade: 2, room: r, rank }); u.yaw = 0; this.units.push(u); this.run.boss = u; }
      if (r.type === 'treasure' || r.type === 'secret') this.chests.push({ x: r.x, z: r.z - 1, lid: 0, open: false, rich: r.type === 'secret', guard: null });
      if (r.type === 'elite') this.chests.push({ x: r.x, z: r.z - r.hh + 1, lid: 0, open: false, guard: r });
    });
    if (!this.S.s.tips) { this.S.s.tips = 1; this.ui.system('Как драться', ['«Блок» перед самым ударом отражает его: враг оглушён, ваш ответ сильнее.', 'Красный знак над врагом — блок не поможет, уходите рывком.', 'Два лёгких удара и сильный — завершающий. Удар сразу после рывка сильнее.', 'Рывок и блок тратят выносливость.'], 'Понятно'); }
    this.ui.banner(trial ? 'ИСПЫТАНИЕ' : `ПОРТАЛ ${RANKS[rank]}`, trial ? `Ранг ${RANKS[rank + 1]}: вы и страж один на один` : D.name); this.sound.system();
  }
  spawn(kind, lvl, x, z, o) { const u = new Unit(FOES[kind], kind, lvl, x, z, o); this.units.push(u); return u; }
  summon() { // выставляет отряд теней рядом с героем
    this.units = this.units.filter(u => u.side !== 'ally'); const s = this.S.s;
    s.squad.forEach((id, i) => { const t = s.shadows.find(q => q.id === id); if (t) this.addAlly(t, i); });
  }
  addAlly(t, i = 0) {
    const K = t.boss !== null ? { ...BOSSES[t.boss], scale: BOSSES[t.boss].scale * 0.68, range: 2.1, boss: false } : FOES[t.kind]; if (!K) return null;
    const a = i * 2.4 + 2, u = new Unit(K, t.kind, t.lvl, this.hero.x + Math.sin(a) * 1.3, this.hero.z + Math.cos(a) * 1.3, { side: 'ally' });
    u.shadow = t; u.scale = K.scale * [1, 1.15, 1][t.grade]; u.max = u.hp = Math.round((110 + 24 * t.lvl) * K.hp * [1, 1.8, 3][t.grade] * this.S.d.armyHp); u.fade = 1; this.units.push(u); return u;
  }

  // --- Урон ---
  foes() { return this.units.filter(u => u.side === 'foe' && u.hp > 0); }
  allies() { return this.units.filter(u => u.side === 'ally' && u.hp > 0); }
  text(x, y, z, str, col, size = 0.26) { this.texts.push({ x: x + (R() - 0.5) * 0.4, y, z, str: String(str), col, size, t: 0 }); if (this.texts.length > 40) this.texts.shift(); }
  strike(u, base, { kx = 0, kz = 0, stun = 0, by = null, crit = 0, heavy = false, magic = false, answer = false } = {}) {
    if (u.hp <= 0) return; const d = this.S.d; let dmg = base * (0.9 + R() * 0.2), c = false;
    if (!by) { c = answer || this.sharp > 0 || R() < d.crit + crit; if (c) dmg *= d.critMul; if (u.open > 0) dmg *= 2; if (!magic && R() < d.bleed) u.bleed = 4; }
    if (!u.dummy && !u.K.boss) { dmg = ai.soften(this, u, dmg, { by, heavy, magic, answer }); if (!dmg) { this.text(u.x, 1.5 * u.scale + 0.4, u.z, '0', [0.5, 0.7, 0.8], 0.22); return; } }
    dmg = Math.max(1, Math.round(dmg)); u.flash = 0.8;
    if (!by && d.vamp && !u.dummy) this.S.s.hp = Math.min(d.hp, this.S.s.hp + Math.min(dmg * d.vamp, d.hp * CAPS.vampHit));
    if (!by) this.quiet = 0;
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
    dmg = Math.max(1, Math.round(dmg * (0.9 + R() * 0.2) * 100 / (100 + d.def) * (1 - d.ward)));
    if (by && d.thorn && by.hp > 0) this.strike(by, dmg * d.thorn, { magic: true });
    if (this.shield) { const soak = Math.min(this.shield.hp, dmg); this.shield.hp -= soak; dmg -= soak; if (this.shield.hp <= 0) this.shield = null; if (!dmg) { this.iframe = 0.2; this.sound.swing(); return true; } }
    s.hp -= dmg; this.iframe = 0.35; this.quiet = 0; if (this.run) this.run.hurt += dmg;
    this.text(this.hero.x, 2, this.hero.z, '-' + dmg, [1, 0.35, 0.3], 0.3); if (!this.calm) this.shake = 0.14; this.sound.hurt(); this.ui.pain();
    const l = hyp(this.hero.x - x, this.hero.z - z) || 1; this.vel[0] += (this.hero.x - x) / l * 3; this.vel[1] += (this.hero.z - z) / l * 3;
    if (s.hp <= 0 && this.run?.breath) { this.run.breath = false; s.hp = Math.round(d.hp * d.last); this.iframe = 1.5; this.ui.banner('ВТОРОЕ ДЫХАНИЕ', 'Смерть отступила. Раз за портал'); this.sound.level(); }
    if (s.hp <= 0) { s.hp = 0; this.dead = 2.2; s.count.die++; this.lost = this.run?.trial ? 0 : Math.round(s.gold * 0.1); s.gold -= this.lost; this.hero.slash = null; this.ui.banner('ПОРАЖЕНИЕ', this.run?.trial ? 'Испытание можно пройти снова' : `Система вернёт вас во двор. Потеряно золота: ${this.lost}`); }
    return true;
  }
  kill(u, by) {
    const S = this.S, s = S.s, g = GRADE[u.grade]; u.hp = 0; u.state = 'dead'; u.st = 0; u.wind = u.hit = 0; u.bleed = 0;
    const can = s.skills.call && !u.K.noShadow && !u.adds && !this.run?.trial; u.corpse = can ? (u.K.boss ? 60 : 11) : 0.01;
    const xp = Math.round((10 + u.lvl * 6) * g.xp * (u.adds ? 0.3 : 1) * S.d.xp), gold = Math.round((3 + u.lvl * 1.3) * g.xp * (0.7 + R() * 0.6) * (u.adds ? 0.3 : 1) * S.d.gold); s.gold += gold; s.count.kill++; s.daily.kill++; if (this.run) { this.run.kills++; this.run.xp += xp; this.run.gold += gold; }
    if (S.d.reap) s.hp = Math.min(S.d.hp, s.hp + S.d.hp * S.d.reap);
    for (let i = 0; i < 26; i++) this.fx.add([u.x + (R() - 0.5) * 0.5, 0.3 + R() * u.scale, u.z + (R() - 0.5) * 0.5], [(R() - 0.5) * 2, 0.6 + R() * 1.6, (R() - 0.5) * 2], 0.7 + R() * 0.8, ROW.rune, RANK_RGB[u.rank ?? 0], 0.12, { glow: 0.9 });
    if (u.mood === 'blast') this.zones.push({ side: 'foe', act: 'burst', x: u.x, z: u.z, r: AI.blastR, t: 0, dur: 0.9, dmg: u.atk * AI.blast, fire: true });
    // остались только спрятавшиеся — выходят сами, иначе комнату не зачистить
    if (u.room) { const left = this.foes().filter(f => f.room === u.room && f !== u); if (left.length && left.every(ai.hidden)) for (const f of left) f.state = 'chase'; }
    if (u.room && !u.K.boss && !u.adds && u.room.type !== 'boss' && !this.foes().some(f => f.room === u.room)) this.ui.toast('Комната зачищена', '#aef3e6');
    this.sound.hit(); S.gain(xp); for (const a of this.allies()) if (!a.spirit) S.shadowXp(a.shadow, xp * (by === a ? 0.25 : 0.08));
    if (u.grade === 1 && R() < 0.55 + S.d.luck) this.loot(u.rank); if (u.grade === 1) s.ore += 1 + (u.rank ?? 0); if (R() < 0.05 && s.potions < 5) { s.potions++; this.ui.toast('Найдено зелье'); }
    if (u.K.boss) this.bossDown(u);
    if (this.siege != null) { s.siege = Math.max(1, s.siege - 1); S.save(); } // убитые не возвращаются после перезапуска
    if (this.siege !== null && this.siege !== undefined && !this.foes().some(f => !f.dummy)) { const r = this.siege; this.siege = null; s.breach = null; s.siege = 7; s.count.broke++; const p = 150 * (r + 1); s.gold += p; this.ui.banner('ПРОРЫВ ОТБИТ', `+${p} золота`); }
    S.check();
  }
  loot(rank, luck = 0) { const it = this.S.makeItem(rank, luck); this.S.take(it); this.run?.items.push(it); this.ui.loot(it); this.sound.coin(); }
  bossDown(u) {
    const S = this.S, s = S.s, run = this.run; this.stop = 0.12; this.slow = 1.4; if (!this.calm) this.shake = 0.3; this.sound.roar();
    for (const f of this.foes()) if (f.adds) { f.hp = 0; f.state = 'dead'; f.corpse = 0.01; f.st = 0; }
    if (!run) return; run.done = true; const extra = Math.round((run.t / run.max) * run.xp * 0.25); run.bonus = extra; S.gain(extra);
    if (run.trial) { this.exit = { x: u.room.x, z: u.room.z + 2.5, t: 0 }; this.zones = []; S.passed(run.rank); return; }
    s.ore += 3 + run.rank * 2; this.loot(run.rank, 0.18); if (run.rank > 1) this.loot(run.rank, 0.05); this.zones = [];
    this.exit = { x: u.room.x, z: u.room.z + 2.5, t: 0 };
    if (!s.skills.call) { s.skills.call = 1; u.corpse = 1e9; this.ui.system('Способность получена', ['Вы победили того, кто был сильнее вас.', 'Система признала вас достойным.', 'Новый навык: «Извлечение»', 'Подойдите к поверженному стражу и нажмите «Тени».']); this.sound.level(); }
    S.cleared(run.rank);
  }

  // --- Действия героя ---
  near(range, foes = this.foes().filter(f => !ai.hidden(f))) { let best = null, bd = range; for (const f of foes) { const d = hyp(f.x - this.hero.x, f.z - this.hero.z) - f.r - (f.dummy ? -1.2 : 0); if (d < bd) { bd = d; best = f; } } return best; }
  aim(range = 3.4) { const f = this.near(range); if (f) { this.hero.yaw = Math.atan2(f.x - this.hero.x, f.z - this.hero.z); const d = hyp(f.x - this.hero.x, f.z - this.hero.z) - f.r; if (d > 1.1) { this.vel[0] += Math.sin(this.hero.yaw) * Math.min(7, d * 4); this.vel[1] += Math.cos(this.hero.yaw) * Math.min(7, d * 4); } } return f; }
  slashHit() {
    const h = this.hero, s = h.slash, heavy = s?.heavy, reach = (heavy ? 2.5 : s?.spin ? 2.1 : 1.95) * this.S.d.reach, { k, answer } = fight.swing(this, s), fx = Math.sin(h.yaw), fz = Math.cos(h.yaw); let any = 0;
    if (heavy && this.S.s.cls === 'archer') arrow(this, h.yaw, this.S.d.atk * 1.5);
    for (const f of this.foes()) { const dx = f.x - h.x, dz = f.z - h.z, l = hyp(dx, dz) || 0.01; if (l - f.r > reach || (!s?.spin && (dx * fx + dz * fz) / l < 0.05)) continue; any++; this.strike(f, this.S.d.atk * k, { kx: dx / l * (heavy ? 7 : 3), kz: dz / l * (heavy ? 7 : 3), heavy, answer }); }
    if (any) fight.landed(this, any, answer); if (s?.finish) for (let i = 0; i < 90; i++) { const a = R() * 6.28, v = 4 + R() * 4; this.fx.add([h.x, 0.5 + R() * 0.8, h.z], [Math.sin(a) * v, 0.4, Math.cos(a) * v], 0.35 + R() * 0.2, ROW.blade, [1, 0.8, 0.4], 0.16, { drag: 3 }); }
    for (const d of this.map.doors ?? []) if (d.hp > 0 && hyp(d.x - h.x, d.z - h.z) < 2.8) { d.hp -= heavy ? 2 : 1; any = true; for (let i = 0; i < 24; i++) this.fx.spark([d.x + (R() - 0.5) * 2, R() * 2, d.z + (R() - 0.5)], 2); if (d.hp <= 0) { this.S.s.count.secret++; this.ui.toast('Найдена секретная комната'); this.sound.level(); this.S.check(); } }
    if (any) { this.stop = heavy ? 0.09 : 0.045; if (!this.calm) this.shake = heavy ? 0.14 : 0.06; this.sound.hit(); this.S.s.mp = Math.min(this.S.d.mp, this.S.s.mp + 1.2); }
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
    if (!ok) return; s.mp -= mp; this.cds[id] = q.cd * (1 - 0.04 * (l - 1)) * (1 - S.d.cdr); this.sound[id === 'call' ? 'shadow' : 'magic']();
  }
  call(l) {
    const h = this.hero, S = this.S, dead = this.units.filter(u => u.side === 'foe' && u.hp <= 0 && u.corpse > 0.1 && !u.taken && hyp(u.x - h.x, u.z - h.z) < 5);
    const purple = (x, z, n) => { for (let i = 0; i < n; i++) this.fx.add([x + (R() - 0.5), R() * 0.4, z + (R() - 0.5)], [(R() - 0.5) * 0.7, 1 + R() * 2.2, (R() - 0.5) * 0.7], 0.8 + R(), ROW.rune, SH, 0.16, { drag: 0.6 }); };
    if (dead.length) {
      let got = 0; for (const u of dead.slice(0, 3 + l)) { u.taken = true; purple(u.x, u.z, 60); const p = u.K.boss ? 1 : (u.grade ? 0.4 : 0.55) + S.d.extract + l * 0.05; if (R() > p) { u.corpse = 0.01; continue; } const t = S.addShadow(u, u.grade); u.corpse = 0.01; if (t) { got++; if (S.s.squad.includes(t.id)) { const a = this.addAlly(t); a.x = u.x; a.z = u.z; } this.ui.toast(`Тень извлечена: ${t.name}`); if (u.K.boss) this.ui.banner('ВОССТАНЬ ИЗ ТЬМЫ', `${t.name} теперь служит вам`); } }
      if (!got) this.ui.flash('Тени ускользнули'); S.save(); return true;
    }
    const s = S.s; if (!s.squad.length) { this.ui.flash('Рядом нет павших'); return false; }
    this.summon(); this.buff = 8 + l; for (const a of this.allies()) purple(a.x, a.z, 24); this.ui.flash('Отряд усилен'); return true;
  }
  roll(x, z) {
    if (this.dodge.cd > 0 || this.dead || !fight.spend(this, FIGHT.dodgeCost)) return; const h = this.hero; this.dash = 0.24 + FIGHT.rushTime; this.guard.t = 0; let dx = x, dz = z; if (hyp(dx, dz) < 0.2) { dx = Math.sin(h.yaw); dz = Math.cos(h.yaw); }
    const l = hyp(dx, dz); this.dodge = { t: 0.24, cd: 0.75 * this.S.d.dodge, dx: dx / l, dz: dz / l, perfect: false }; h.slash = null; h.yaw = Math.atan2(dx, dz); this.iframe = 0.32; this.sound.swing();
  }
  potion() { const s = this.S.s; if (this.drink > 0 || s.potions < 1 || this.dead || s.hp >= this.S.d.hp) return; s.potions--; this.drink = 4; s.hp = Math.min(this.S.d.hp, s.hp + this.S.d.hp * 0.45); this.text(this.hero.x, 2.1, this.hero.z, '+' + Math.round(this.S.d.hp * 0.45), [0.4, 1, 0.5], 0.34); this.sound.coin(); }

  // --- Поведение существ ---
  think(u, dt) {
    u.t += dt; u.flash = Math.max(0, u.flash - dt * 6); u.cd -= dt; u.open = Math.max(0, u.open - dt);
    if (u.state === 'dead') { u.st += dt; u.down = Math.min(1, u.down + dt * 3); u.corpse -= dt; if (u.corpse <= 0) { u.fade += dt * 1.3; if (u.fade >= 1) u.gone = true; } else if (R() < dt * 14 && !u.taken) this.fx.add([u.x + (R() - 0.5), 0.1, u.z + (R() - 0.5)], [0, 0.8, 0], 1, ROW.rune, SH, 0.13); return; }
    if (u.expire && (u.expire -= dt) <= 0) { u.hp = 0; u.state = 'dead'; u.st = 0; u.corpse = 0.01; return; }
    if (u.side === 'ally') u.fade = Math.max(0, u.fade - dt * 1.6);
    if (u.dummy) { u.tilt = (u.tilt ?? 0) * Math.exp(-dt * 5) * Math.cos(dt * 14); return; }
    if (u.bleed > 0) { u.bleed -= dt; u.bt = (u.bt ?? 0) + dt; if (u.bt > 0.5) { u.bt = 0; const d = Math.max(1, Math.round(this.S.d.atk * 0.22)); u.hp -= d; this.text(u.x, 1.4 * u.scale, u.z, d, [1, 0.3, 0.35], 0.19); if (u.hp <= 0) return this.kill(u); } }
    if (u.side === 'foe') ai.live(this, u, dt); if (u.hp <= 0) return;
    let mx = u.kx * dt, mz = u.kz * dt; const damp = Math.exp(-dt * 7); u.kx *= damp; u.kz *= damp;
    const h = this.hero, foe = u.side === 'foe', K = u.K;
    if (u.stun > 0) { u.stun -= dt; u.run = 0; u.wind = 0; if (u.state === 'wind') u.state = 'chase'; return this.shift(u, mx, mz); }
    // Выбор цели
    u.pick = (u.pick ?? 0) - dt;
    if (u.pick <= 0 || (u.target && u.target !== h && u.target.hp <= 0)) {
      u.pick = 0.4; u.target = null; let bd = foe ? (u.state === 'idle' ? 6.5 : 30) : this.S.s.hold ? 4 : 9;
      const pool = foe ? [...(this.dead ? [] : [h]), ...this.allies()] : this.foes().filter(f => !f.dummy && (f.state !== 'idle' || hyp(f.x - h.x, f.z - h.z) < 5));
      for (const c of pool) { const from = foe || !this.S.s.hold ? u : h, d = hyp(c.x - from.x, c.z - from.z) + (foe && c !== h ? 1.5 : 0); if (d < bd) { bd = d; u.target = c; } }
    }
    const tg = u.target;
    if (foe && u.state === 'idle') { const r = this.map.roomAt(h.x, h.z); if (tg && (!u.room || r === u.room) && (!ai.hidden(u) || hyp(tg.x - u.x, tg.z - u.z) < AI.hideFrom)) { this.wake(u); if (K.boss) { this.ui.banner(K.name.toUpperCase(), `Страж портала ранга ${RANKS[u.rank]}`); this.sound.roar(); u.cd = 1.4; } } u.run = 0; return this.shift(u, mx, mz); }
    const spd = K.speed * (u.quick ?? 1) * (u.rage ? 1.25 : 1) * (foe ? 1 : 1.35 * (this.buff > 0 ? 1.2 : 1));
    if (!tg) { // тени идут за героем
      const d = hyp(h.x - u.x, h.z - u.z), rest = 1.5 + u.scale * 0.5; if (!foe && d > 12) { u.x = h.x - 0.8 + R() * 1.6; u.z = h.z + 0.8; u.fade = 1; }
      if (!foe && d > rest) { const v = Math.min(spd * 1.3, d * 1.8); u.yaw = turn(u.yaw, Math.atan2(h.x - u.x, h.z - u.z), 1 - Math.exp(-dt * 8)); mx += Math.sin(u.yaw) * v * dt; mz += Math.cos(u.yaw) * v * dt; u.run = Math.min(1, v / 2.5); } else u.run = 0;
      return this.shift(u, mx, mz);
    }
    const dx = tg.x - u.x, dz = tg.z - u.z, d = hyp(dx, dz) || 0.01, gap = d - u.r - (tg.r ?? 0.3), face = Math.atan2(dx, dz);
    if (K.boss && !u.rage && u.hp < u.max / 2) { u.rage = true; u.cd = 0.4; this.ui.banner('ЯРОСТЬ', K.name + ' становится быстрее'); this.sound.roar(); if (!this.calm) this.shake = 0.2; }
    if (u.state === 'wind') { u.st += dt; const w = u.windT; u.wind = Math.min(1, u.st / w); if (u.st < w * 0.6) u.yaw = turn(u.yaw, face, 1 - Math.exp(-dt * 7)); u.run = 0; if (u.st >= w) this.release(u, tg); return this.shift(u, mx, mz); }
    if (u.state === 'hit') { u.st += dt; u.hit = Math.min(1, u.st / u.hitT); u.wind = Math.max(0, u.wind - dt * 6); if (u.dash) { mx += Math.sin(u.yaw) * u.dash * dt; mz += Math.cos(u.yaw) * u.dash * dt; this.bump(u); } if (u.st >= u.hitT) { u.state = 'chase'; u.hit = 0; if (u.after) { u.open = u.after; u.stun = K.boss ? u.after : 0; u.after = 0; } u.dash = 0; } return this.shift(u, mx, mz); }
    u.yaw = turn(u.yaw, face, 1 - Math.exp(-dt * (K.boss ? 4 : 9)));
    // Обычные враги думают по своему профилю (ai.js); боссы и тени — ниже
    if (foe && !K.boss) {
      const p = ai.plan(this, u, { tg, gap }); if (p.act && u.cd <= 0) { this.windup(u, p.act); return this.shift(u, mx, mz); }
      const v = spd * p.k, a = u.yaw; mx += (Math.sin(a) * p.f + Math.cos(a) * p.s) * v * dt; mz += (Math.cos(a) * p.f - Math.sin(a) * p.s) * v * dt; u.run = mix(u.run, Math.min(1, hyp(p.f, p.s)) * Math.min(1, v / 2.4), 1 - Math.exp(-dt * 9)); return this.shift(u, mx, mz);
    }
    const ready = u.cd <= 0, far = K.boss ? 8 : K.range - 0.6;
    if (ready && gap < far && (!K.boss || gap < K.range || ['charge', 'fan', 'rain', 'summon'].includes(K.moves[u.move % K.moves.length]))) {
      u.state = 'wind'; u.st = 0; u.act = K.boss ? K.moves[u.move++ % K.moves.length] : K.shot ? 'shot' : K.lunge ? 'lunge' : 'arc';
      if (K.moves && !K.boss) u.act = 'arc'; const slowAct = { slam: 1.35, charge: 1.15, rain: 1.1, summon: 1.2, fan: 1.1 }[u.act] ?? 1; u.windT = K.wind * slowAct * (u.rage ? 0.78 : 1) * (foe ? 1 : 0.7);
      if (u.act === 'slam') this.zones.push({ x: u.x, z: u.z, r: 2.9 + u.scale * 0.5, t: 0, dur: u.windT, dmg: u.atk * 1.5, side: 'foe', own: u });
      if (u.act === 'rain') for (let i = 0; i < (u.rage ? 7 : 5); i++) { const p = i ? [h.x + (R() - 0.5) * 7, h.z + (R() - 0.5) * 7] : [h.x, h.z]; this.zones.push({ x: p[0], z: p[1], r: 1.5, t: -i * 0.12, dur: u.windT + 0.35, dmg: u.atk * 1.1, side: 'foe', fire: true, own: u }); }
      return this.shift(u, mx, mz);
    }
    const keep = K.shot ? 4.5 : 0.35, want = gap > keep ? 1 : K.shot && gap < 2.6 ? -0.8 : 0; mx += Math.sin(u.yaw) * spd * want * dt; mz += Math.cos(u.yaw) * spd * want * dt; u.run = mix(u.run, Math.abs(want) * Math.min(1, spd / 2.4), 1 - Math.exp(-dt * 9));
    this.shift(u, mx, mz);
  }
  windup(u, act) { // замах обычного врага
    u.state = 'wind'; u.st = 0; u.act = act; u.shield = 0; u.windT = u.K.wind * ({ burst: 1.4, summon: 1.3 }[act] ?? 1) / (u.quick ?? 1);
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
    t.hp -= dmg * 0.5; t.flash = 0.6; if (t.hp <= 0) { t.state = 'dead'; t.st = 0; t.corpse = 0.01; if (!t.spirit) this.later.push({ id: t.shadow.id, t: 12 }); } return true;
  }
  power(u) { return u.side === 'foe' ? u.atk : this.S.d.atk * 0.34 * u.K.atk * [1, 1.5, 2.3][u.shadow.grade] * (0.7 + u.lvl / Math.max(1, this.S.s.lvl) * 0.5) * this.S.d.army * (this.buff > 0 ? 1.5 : 1); }
  victims(u) { return u.side === 'foe' ? [...(this.dead ? [] : [this.hero]), ...this.allies()] : this.foes().filter(f => !f.dummy); }
  release(u, tg) {
    const p = this.power(u), a = u.act; u.state = 'hit'; u.st = 0; u.hitT = 0.4; u.cd = u.K.cd * (0.8 + R() * 0.5) * (u.rage ? 0.7 : 1) / (u.quick ?? 1); u.dash = 0; u.bumped = new Set(); u.after = 0;
    const fire = (yaw, v, col, r = 0.4) => this.shots.push({ side: u.side, x: u.x + Math.sin(yaw) * u.r, z: u.z + Math.cos(yaw) * u.r, y: 0.95, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, life: 2.2, dmg: p, r, hits: new Set(), col, own: u });
    if (a === 'arc') { const reach = u.K.range - (u.K.boss ? 0 : 0.1); for (const v of this.victims(u)) { const dx = v.x - u.x, dz = v.z - u.z, l = hyp(dx, dz) || 0.01; if (l - u.r - (v.r ?? 0.3) < reach && (dx * Math.sin(u.yaw) + dz * Math.cos(u.yaw)) / l > 0.25) { this.give(u, v, p); if (!u.K.boss) break; } } for (let i = 0; i < 16; i++) { const q = u.yaw + (i / 16 - 0.5) * 2.2, d = u.r + reach * 0.75; this.fx.add([u.x + Math.sin(q) * d, 0.5 * u.scale + R() * 0.4, u.z + Math.cos(q) * d], [0, 0.2, 0], 0.22, ROW.blade, u.side === 'foe' ? [1, 0.55, 0.45] : [0.7, 0.5, 1], 0.12); } }
    if (a === 'lunge') { u.dash = u.K.lunge; u.hitT = 0.32; }
    if (a === 'shot') fire(Math.atan2(tg.x - u.x, tg.z - u.z), 6.2, u.side === 'foe' ? u.K.shot : SH, 0.32);
    if (a === 'charge') { u.dash = 12; u.hitT = 0.6; u.after = 1.5; }
    if (a === 'slam') { u.after = 1.7; }
    if (a === 'burst') u.hitT = 0.7;
    if (a === 'fan') { const n = u.rage ? 11 : 7; for (let i = 0; i < n; i++) fire(u.yaw + (i - (n - 1) / 2) * 0.24, 6.4, RANK_RGB[u.rank], 0.36); }
    if (a === 'summon' && !u.K.boss) { u.calls = (u.calls ?? 0) + 1; const pool = DUNGEONS[u.rank].foes.filter(k => !FOES[k].shot); for (const o of [-1.6, 1.6]) { const [x, z] = this.map.clampTo(u.room, u.x + o, u.z + 0.8), v = this.spawn(pool[Math.floor(R() * pool.length)], Math.max(1, u.lvl - 3), x, z, { room: u.room, rank: u.rank }); v.state = 'chase'; v.adds = true; v.lead = u; v.hp = v.max = Math.round(v.max * 0.6); } this.sound.shadow(); }
    else if (a === 'summon') { const k = DUNGEONS[u.rank].foes; for (let i = 0; i < 2; i++) { const [x, z] = this.map.clampTo(u.room, u.x + (i ? 2.4 : -2.4), u.z + 1); const v = this.spawn(k[Math.floor(R() * k.length)], u.lvl - 3, x, z, { room: u.room, rank: u.rank }); v.state = 'chase'; v.adds = true; } }
  }
  bump(u) { for (const v of this.victims(u)) if (!u.bumped.has(v) && hyp(v.x - u.x, v.z - u.z) < u.r + (v.r ?? 0.3) + 0.35) { u.bumped.add(v); this.give(u, v, this.power(u) * (u.K.boss ? 1.3 : 1)); } }

  // --- Шаг мира ---
  tick(dt, i) {
    const S = this.S, s = S.s, d = S.d, h = this.hero; const real = dt;
    this.goal = clamp(this.goal * i.zoom, 3.2, 23); const bs = this.run?.boss, view = bs && bs.hp > 0 && bs.state !== 'idle' ? Math.max(this.goal, 9.5) : this.goal; // в бою с боссом камера отходит
    this.span *= Math.exp(Math.log(view / this.span) * (1 - Math.exp(-dt * (this.time < 3 ? 1.8 : 8))));
    this.time += dt; this.shake *= Math.exp(-dt * 11); this.slow = Math.max(0, this.slow - dt); this.stop = Math.max(0, this.stop - dt);
    if (this.stop > 0) dt *= 0.08; const heroDt = dt; if (this.slow > 0) dt *= 0.32; if (this.freeze > 0) dt = 0;
    for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - heroDt); this.drink = Math.max(0, this.drink - heroDt); this.iframe -= heroDt; this.sharp -= heroDt; this.buff -= heroDt; this.dodge.cd -= heroDt; this.dodge.t -= heroDt; fight.tick(this, heroDt); h.block = this.guard.t; if (this.shield && (this.shield.t -= heroDt) <= 0) this.shield = null; this.quiet += heroDt;
    s.mp = Math.min(d.mp, s.mp + heroDt * d.mp * d.regen); if (this.quiet > 5 && !this.dead) s.hp = Math.min(d.hp, s.hp + heroDt * d.hp * 0.025);
    if (this.dead) { this.dead -= real; if (this.dead <= 0) { this.dead = 0; this.toYard(); return; } i = { x: 0, y: 0 }; }

    // Герой
    const wx = CAM.right[0] * i.x + CAM.fwd[0] * i.y, wz = CAM.right[2] * i.x + CAM.fwd[2] * i.y; h.rate = d.rate; h.dash = this.dodge.t;
    if (i.dodge) this.roll(wx, wz); if (i.parry) fight.parry(this); if (this.guard.t > 0) { /* в стойке не бьём */ } else if (i.attack && !i.heavy && this.dash > 0 && this.dodge.t <= 0.06 && !h.slash) { this.dash = 0; h.start(false, true); this.aim(4.5); this.vel[0] += Math.sin(h.yaw) * 5; this.vel[1] += Math.cos(h.yaw) * 5; this.sound.swing(); } else if (i.heavy) { if (h.attack(true)) { this.aim(); this.sound.swing(); } } else if (i.attack) { if (h.attack()) { this.aim(); this.sound.swing(); } }
    for (const id of ['wave', 'storm', 'step', 'call', 'ult', 'cls']) if (i[id]) this.cast(id); if (i.potion) this.potion();
    const pace = d.speed * (h.slash ? 0.32 : this.guard.t > 0 ? 0.25 : 1), k = 1 - Math.exp(-heroDt * 14); let vx = wx * pace, vz = wz * pace; this.vel = this.vel.map(v => v * Math.exp(-heroDt * 9));
    if (this.dodge.t > 0) { vx = this.dodge.dx * 11; vz = this.dodge.dz * 11; for (let q = 0; q < 4; q++) this.fx.add([h.x + (R() - 0.5) * 0.3, R() * 1.6, h.z + (R() - 0.5) * 0.3], [0, 0, 0], 0.3, ROW.cloth, [0.6, 0.62, 0.8], 0.09); }
    else if (hyp(vx, vz) > 0.1 && !h.slash) h.yaw = turn(h.yaw, Math.atan2(vx, vz), k);
    [h.x, h.z] = this.map.move(h.x + (vx + this.vel[0]) * heroDt, h.z + (vz + this.vel[1]) * heroDt, h.x, h.z);
    const ev = h.update(Math.max(heroDt, 1e-4), vx, vz); if (ev === 'hit') this.slashHit(); else if (ev === 'swing') { this.aim(); this.sound.swing(); } else if (ev === 'step' && this.map.mode === 0 && inPuddle(h.x, h.z)) { this.fx.splash(h.x, h.z); this.sound.splash(); }
    const [b0, b1] = h.blade; if (h.cutting && this.blade) for (let q = 0; q < 26; q++) { const u = R(), v = 0.3 + 0.7 * R(); this.fx.trail([0, 1, 2].map(n => mix(mix(this.blade[0][n], b0[n], u), mix(this.blade[1][n], b1[n], u), v))); } this.blade = [b0, b1];

    // Завершающий навык
    if (this.freeze > 0) { this.freeze -= real; const q = this.ultHits; q.t -= real; if (q.t <= 0 && q.n-- > 0) { q.t = 0.085; const live = q.list.filter(f => f.hp > 0); if (live.length) { const f = live[Math.floor(R() * live.length)], a = R() * 6.28; for (let j = 0; j < 60; j++) { const p = (j / 60 - 0.5) * 5; this.fx.add([f.x + Math.sin(a) * p, 0.9 + p * 0.25, f.z + Math.cos(a) * p], [0, 0, 0], 0.35, ROW.blade, [0.9, 0.7, 1], 0.17); } for (const g of live) if (hyp(g.x - f.x, g.z - f.z) < 2.6) this.strike(g, q.dmg, { heavy: true, magic: true }); if (!this.calm) this.shake = 0.12; this.sound.swing(); } } }
    if (dt > 0) {
      for (const u of this.units) this.think(u, dt); this.units = this.units.filter(u => !u.gone);
      for (const u of this.units) if (u.hp > 0 && u.side === 'foe' && !u.dummy) { const dx = h.x - u.x, dz = h.z - u.z, l = hyp(dx, dz) || 0.01, m = u.r + 0.32; if (l < m && this.dodge.t <= 0) [h.x, h.z] = this.map.move(u.x + dx / l * m, u.z + dz / l * m, h.x, h.z); }
      this.later = this.later.filter(q => { q.t -= dt; if (q.t > 0) return true; const t = s.shadows.find(o => o.id === q.id); if (t && s.squad.includes(q.id) && !this.units.some(o => o.shadow === t && o.hp > 0)) this.addAlly(t); return false; });
      this.flight(dt);
    }
    this.world(real);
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
    for (const q of this.zones) { if (q.own && q.own.hp <= 0) { q.over = true; continue; } q.t += dt; if (q.t < q.dur) continue; q.over = true; if (q.side === 'hero') { for (const f of this.foes()) if (hyp(f.x - q.x, f.z - q.z) < q.r + f.r) this.strike(f, q.dmg, { magic: true, heavy: true }); } else for (const v of this.victims({ side: 'foe' })) if (hyp(v.x - q.x, v.z - q.z) < q.r + 0.15) this.give({ x: q.x, z: q.z, yaw: 0, side: 'foe' }, v, q.dmg, q.act ?? 'slam'); for (let i = 0; i < 70; i++) { const a = R() * 6.28, l = Math.sqrt(R()) * q.r; this.fx.add([q.x + Math.sin(a) * l, 0.1, q.z + Math.cos(a) * l], [0, 1.5 + R() * 3, 0], 0.4 + R() * 0.4, ROW.spark, q.side === 'hero' ? [0.6, 0.75, 1] : [1, 0.45, 0.2], 0.16, { g: 5 }); } if (!q.fire && !this.calm) this.shake = 0.25; this.sound.hit(); }
    this.zones = this.zones.filter(q => !q.over);
    for (const t of this.texts) t.t += dt; this.texts = this.texts.filter(t => t.t < 0.9);
  }
  world(dt) {
    const h = this.hero, s = this.S.s, run = this.run; this.action = null;
    const room = this.map.roomAt(h.x, h.z); if (room) room.seen = true;
    for (const c of this.chests) { c.lid = Math.min(1, c.lid + (c.open ? dt * 3 : 0)); if (c.open || this.dead || hyp(c.x - h.x, c.z - h.z) > 1.3) continue; if (c.guard && this.foes().some(f => f.room === c.guard)) { this.ui.flash('Сначала победите стражу сундука'); continue; } c.open = true; const g = Math.round((25 + run.rank * 60) * (c.rich ? 3 : 1) * (0.8 + R() * 0.5)); s.gold += g; run.gold += g; this.ui.toast(`Сундук: +${g} золота`); this.loot(run.rank, c.rich ? 0.2 : 0.04); if (c.rich) this.loot(run.rank, 0.1); if (s.potions < 5) s.potions++; }
    if (run) {
      if (!run.done && !this.dead) { run.t -= dt; if (run.t <= 0 && run.trial) { this.ui.banner('ВРЕМЯ ВЫШЛО', 'Испытание можно пройти снова'); this.toYard(); return; } if (run.t <= 0) { s.breach = run.rank; s.siege = 7; this.toYard(); return; } }
      if (this.exit) { this.exit.t += dt; if (hyp(this.exit.x - h.x, this.exit.z - h.z) < 1.9) this.action = { id: 'leave', text: 'Выйти' }; }
    } else if (hyp(GATE[0] - h.x, GATE[1] - h.z) < 2.6 && this.siege == null) this.action = { id: 'gate', text: 'Портал' };
  }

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
      actors.push({ model: u.K.model, bones: pose(u.K.model, u), lit: lit(u.x, u.z), flash: Math.max(0, u.flash), fade: clamp(Math.max(u.fade, hide ? 0.72 : 0, u.pale ?? 0), 0, 1), tint: ally ? [...SH.map(c => c * 1.1), 0.8] : u.hp <= 0 ? [0.35, 0.22, 0.6, 0.5] : u.open > 0 ? [1, 0.85, 0.3, 0.45] : u.shield && !u.stun ? [0.7, 0.8, 1, 0.3] : u.ward ? [0.4, 0.9, 1, 0.75] : u.mood ? [...MOODS[u.mood].tint, 0.35] : u.rage ? [1, 0.3, 0.2, 0.3] : null });
      const top = (u.K.model === 'beast' || u.K.model === 'wolf' ? 1.2 : u.K.model === 'slime' ? 0.95 : 1.75) * u.scale + 0.3;
      if (!ally && u.hp > 0 && !u.dummy && !u.K.boss && u.hp < u.max) for (let i = 0; i < 9; i++) { const o = (i - 4) * 0.085; put([u.x + CAM.right[0] * o, top, u.z + CAM.right[2] * o], ROW.sym, i / 9 < u.hp / u.max ? [1, 0.32, 0.28] : [0.25, 0.14, 0.16], 0.15, 1, CH(3)); }
      if (!ally && u.state === 'wind') { const no = fight.UNPARRY.has(u.act); word(u.x, top + (u.K.boss ? 0.5 : 0.2), u.z, no ? 'x' : '!', no ? [1, 0.2, 0.15] : [1, 0.85, 0.25], u.K.boss ? 0.7 : 0.4); } // жёлтый ! — можно отразить, красный x — нет
      if (u.shield && !u.stun) for (let i = 0; i < 18; i++) { const a = u.yaw + ((i % 6) / 5 - 0.5) * 1.5, y = 0.45 + Math.floor(i / 6) * 0.35; put([u.x + Math.sin(a) * (u.r + 0.32), y * u.scale, u.z + Math.cos(a) * (u.r + 0.32)], ROW.stone, [0.6, 0.75, 1], 0.17, 0.8, 0.7); }
      if (u.stun > 0 && u.hp > 0 && !u.K.boss) for (let i = 0; i < 5; i++) { const q = this.time * 5 + i * 1.26; put([u.x + Math.cos(q) * 0.3, top, u.z + Math.sin(q) * 0.3], ROW.spark, [1, 0.9, 0.4], 0.13, 1, 0.3); }
      if (u.state === 'wind' && u.act === 'charge') for (let i = 0; i < 44; i++) for (const w of [-1, 1]) { const l = i / 44 * 8 * Math.max(0.15, u.wind), a = u.yaw; put([u.x + Math.sin(a) * l + Math.cos(a) * w * u.r * 1.3, 0.05, u.z + Math.cos(a) * l - Math.sin(a) * w * u.r * 1.3], ROW.rune, [1, 0.3, 0.2], 0.16, 1, 0.4); }
    }
    for (const q of this.zones) if (q.t > 0) { const k = q.t / q.dur; for (const [r, m] of [[q.r, Math.round(q.r * 24)], [q.r * k, Math.round(q.r * k * 18)]]) for (let i = 0; i < m; i++) { const a = i / m * 6.283; put([q.x + Math.sin(a) * r, 0.05, q.z + Math.cos(a) * r], ROW.rune, q.side === 'hero' ? [0.4, 0.6 + k * 0.3, 1] : [1, 0.28 + k * 0.3, 0.15], 0.16, 1, (i % 8 + 0.5) / 8); } }
    for (const p of this.shots) { if (p.wave) { const a = Math.atan2(p.vx, p.vz); for (let i = 0; i < 46; i++) { const q = (i / 45 - 0.5) * 2.5, r = 1.25; put([p.x + Math.sin(a + q) * r - Math.sin(a), p.y + (i % 3 - 1) * 0.07, p.z + Math.cos(a + q) * r - Math.cos(a)], ROW.blade, p.col, 0.19 * (1 - Math.abs(q) * 0.4), 1, (i * 0.37) % 1); } } else { for (let i = 0; i < 16; i++) { const y = 1 - i / 8, q = i * 2.4 + this.time * 8, r = Math.sqrt(Math.max(0, 1 - y * y)) * 0.17; put([p.x + Math.cos(q) * r, p.y + y * 0.17, p.z + Math.sin(q) * r], ROW.jelly, p.col, 0.12, 1, 0.6); } } put([p.x, p.y, p.z], ROW.halo, p.col.map(c => c * 0.25), 0.18, 1, 0.5); }
    for (const c of this.chests) { actors.push({ model: 'chest', bones: pose('chest', { ...c, yaw: 0, scale: 1.15, t: 0 }), lit: lit(c.x, c.z), tint: c.rich ? [0.75, 0.55, 1, 0.5] : null }); if (!c.open) put([c.x, 0.5, c.z], ROW.halo, [0.13, 0.1, 0.04], 0.16, 1, 0.5); }
    for (const d of this.map.doors ?? []) if (d.hp > 0) actors.push({ model: 'crack', bones: pose('crack', { x: d.x, z: d.z, yaw: d.side ? Math.PI / 2 : 0, scale: 1, t: 0 }), lit: lit(d.x, d.z) });
    const gate = (x, z, rank, t) => actors.push({ model: 'portal', bones: pose('portal', { x, y: 1.55, z, yaw: 0.25, scale: 1, t }), lit: [1, 1, 1], tint: [...RANK_RGB[rank], 1], fade: clamp(1 - t * 1.2, 0, 1) });
    if (!this.run) gate(...GATE, this.S.s.rank, this.time + 1); if (this.exit) gate(this.exit.x, this.exit.z, this.run.rank, this.exit.t);
    if (this.shield) for (let i = 0; i < 40; i++) { const q = i * 2.4 + this.time * 2, y = i / 40 * 1.9, r = 0.62 * Math.sin((0.15 + i / 40 * 0.7) * Math.PI) + 0.1; put([h.x + Math.cos(q) * r, y, h.z + Math.sin(q) * r], ROW.rune, [1, 0.85, 0.45], 0.13, 1, 0.5); }
    if (this.guard.t > 0) for (let i = 0; i < 26; i++) { const k = i / 25 - 0.5, a = h.yaw + k * 1.7, ok = FIGHT.stance - this.guard.t < FIGHT.window; put([h.x + Math.sin(a) * 0.75, 0.55 + (i % 4) * 0.28, h.z + Math.cos(a) * 0.75], ROW.blade, ok ? [1, 0.95, 0.7] : [0.5, 0.55, 0.75], 0.17, 1, 0.8); }
    if (this.counter > 0) for (let i = 0; i < 10; i++) { const q = -this.time * 6 + i * 0.63; put([h.x + Math.cos(q) * 0.5, 1.1, h.z + Math.sin(q) * 0.5], ROW.blade, [1, 0.95, 0.7], 0.14, 1, 0.6); }
    if (this.sharp > 0) for (let i = 0; i < 12; i++) { const q = this.time * 4 + i * 0.52; put([h.x + Math.cos(q) * 0.55, 0.15, h.z + Math.sin(q) * 0.55], ROW.rune, [1, 0.82, 0.3], 0.14, 1, 0.4); }
    for (const t of this.texts) { const k = t.t / 0.9; word(t.x, t.y + k * 0.8, t.z, t.str, t.col, t.size * (1 + Math.max(0, 0.15 - t.t) * 4), 1 - k ** 3); }
    const far = this.run ? 0 : Math.max(0, this.span - 8) * 0.42, [b0, b1] = h.blade;
    this.gfx.draw({ center: [this.cam[0] + sh[0] + CAM.fwd[0] * far, this.cam[1], this.cam[2] + sh[1] + CAM.fwd[2] * far], span: this.span, time: this.time, actors, hero: [h.x, 0, h.z], heroLit: [1, 1, 1], sword: this.map.mode === 2 ? [h.x, 1.6, h.z, 0.62] : [...b0.map((v, k) => mix(v, b1[k], 0.6)), 0.55 + h.weight * 1.2], cloth: [...h.lag, clamp(h.speed / 3.4, 0, 1), h.phase], particles: fx.data, particleCount: Math.min(MAX, n) });
  }
}
