'use strict';
// Логика игры «Два мира»: настоящий код two-worlds/src, видеокарта и звук — заглушки (tests/two-worlds/bench.mjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const bench = import('./two-worlds/bench.mjs');
const KEY = 'two-worlds.save.v1';
const run = (name, f) => test(name, async () => { const b = await bench; b.storage(); b.seed(1); await f(b); });
const code = o => btoa(encodeURIComponent(JSON.stringify(o)));
const step = (g, sec, i = {}) => { for (let t = 0; t < sec; t += 1 / 30) g.tick(1 / 30, { x: 0, y: 0, zoom: 1, ...i }); };

// ---------- персонаж ----------
run('уровень: +5 очков, +1 навык, здоровье и мана полные, опыт не теряется', ({ make }) => {
  const { state: S } = make(); S.s.hp = 1; S.s.mp = 1; const need = S.need();
  S.gain(need + 7);
  assert.deepEqual([S.s.lvl, S.s.pts, S.s.sp, S.s.xp], [2, 5, 1, 7]);
  assert.deepEqual([S.s.hp, S.s.mp], [S.d.hp, S.d.mp]);
  S.gain(1e6); assert.equal(S.s.pts, (S.s.lvl - 1) * 5); assert.ok(S.s.xp < S.need());
});
run('характеристики: нельзя потратить больше, чем есть; HP и MP растут', ({ make }) => {
  const { state: S } = make(); S.s.pts = 3; const { hp, mp } = S.d;
  S.addStat('vit', 2); S.addStat('int', 50); S.addStat('int', 1); S.addStat('нет', 1);
  assert.deepEqual([S.s.pts, S.s.stats.vit, S.s.stats.int], [0, 12, 11]); assert.ok(S.d.hp > hp && S.d.mp > mp);
});
run('навыки: нужен уровень и очко, «Извлечение» не купить', ({ make, DATA }) => {
  const { state: S } = make(); S.s.sp = 20;
  assert.equal(S.learn('ult'), false); assert.equal(S.learn('call'), false);
  for (let i = 0; i < 9; i++) S.learn('wave'); assert.equal(S.s.skills.wave, DATA.MAX_SKILL); assert.equal(S.s.sp, 16);
});
run('ранг растёт только за портал своего ранга', ({ make }) => {
  const { state: S } = make(); S.cleared(0); assert.equal(S.s.rank, 1); S.cleared(0); assert.equal(S.s.rank, 1);
});
run('инвентарь не растёт дальше 40, надетое не продаётся', ({ make }) => {
  const { state: S } = make(); for (let i = 0; i < 90; i++) S.take(S.makeItem(i % 6));
  assert.equal(S.s.inv.length, 40); for (const id of Object.values(S.s.eq)) { S.sell(id); assert.ok(S.item(id)); }
  assert.equal(new Set(S.s.inv.map(i => i.id)).size, 40);
});
run('задания и титулы выдаются один раз', ({ make }) => {
  const { state: S } = make(); S.cleared(0); const { gold, story } = S.s; S.check(); S.check(); assert.deepEqual([S.s.gold, S.s.story], [gold, story]);
  Object.assign(S.s.daily, { kill: 10, clear: 1, stat: 1 }); S.check(); const g = S.s.gold; S.check(); assert.equal(S.s.gold, g);
});
run('ежедневное задание обновляется, если игра открыта после полуночи', ({ make }) => {
  const { state: S } = make(); Object.assign(S.s.daily, { date: '2020-1-1', kill: 10, clear: 1, stat: 1, done: true });
  S.check(); assert.equal(S.s.daily.done, false); assert.equal(S.s.daily.kill, 0);
});

// ---------- бой ----------
const foe = (g, x = 1.2) => { const u = g.spawn('goblin', 1, g.hero.x + x, g.hero.z); u.cd = 99; return u; };
run('удар: урон, крит, смерть и опыт за одного врага — один раз', ({ make }) => {
  const { game: g, state: S } = make(), u = foe(g), xp = S.s.xp;
  g.strike(u, 10); assert.ok(u.max - u.hp >= 9 && u.max - u.hp <= 20);
  g.strike(u, 1e6); const got = S.s.xp + S.s.lvl * 1e6; assert.ok(S.s.xp !== xp || S.s.lvl > 1); assert.equal(S.s.count.kill, 1);
  g.strike(u, 1e6); assert.equal(S.s.count.kill, 1); assert.equal(S.s.xp + S.s.lvl * 1e6, got);
});
run('критический удар сильнее обычного', ({ make }) => {
  const { game: g } = make(), a = foe(g), b = foe(g, 2); a.max = a.hp = b.max = b.hp = 1e6; g.S.d.crit = 0; g.strike(a, 1000); g.sharp = 1; g.strike(b, 1000); assert.ok(1e6 - b.hp > (1e6 - a.hp) * 1.2);
});
run('рывок спасает от удара и даёт точное уклонение', ({ make }) => {
  const { game: g, state: S } = make(); g.roll(1, 0); const hp = S.s.hp;
  assert.equal(g.hurt(50, 0, 0), false); assert.equal(S.s.hp, hp); assert.equal(S.s.count.perfect, 1); assert.ok(g.slow > 0 && g.sharp > 0);
  g.hurt(50, 0, 0); assert.equal(S.s.count.perfect, 1); step(g, 1); assert.equal(g.hurt(50, 0, 0), true); assert.ok(S.s.hp < hp);
});
run('навык без маны и на перезарядке не срабатывает', ({ make }) => {
  const { game: g, state: S } = make(); g.cast('wave'); assert.equal(g.shots.length, 1); g.cast('wave'); assert.equal(g.shots.length, 1);
  g.cds.wave = 0; S.s.mp = 3; g.cast('wave'); assert.equal(g.shots.length, 1); assert.equal(S.s.mp, 3);
});
run('гибель: минус 10% золота, уровень и вещи целы, герой снова во дворе', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(5)); S.s.gold = 1000; const inv = S.s.inv.length; g.start(0); g.hurt(1e9, 0, 0);
  assert.equal(S.s.gold, 900); g.hurt(1e9, 0, 0); assert.equal(S.s.gold, 900); step(g, 3);
  assert.equal(g.run, null); assert.deepEqual([S.s.lvl, S.s.inv.length, S.s.hp], [5, inv, S.d.hp]);
});

// ---------- подземелья ----------
run('300 карт: до каждой комнаты можно дойти, секретная — за треснувшей стеной', ({ dungeonMap, path, seed }) => {
  for (let i = 0; i < 300; i++) {
    seed(i); const m = dungeonMap(i % 6); assert.equal(m.rooms.filter(r => r.type === 'boss').length, 1); assert.equal(m.rooms[0].type, 'start');
    for (const r of m.rooms) { const free = path(m, m.start, [r.x, r.z]), all = path(m, m.start, [r.x, r.z], true); assert.ok(all, `карта ${i}: ${r.type}`); assert.equal(!!free, r.type !== 'secret', `карта ${i}: ${r.type}`); }
  }
});
run('автоигрок проходит все шесть рангов, награда — одна', ({ make, hero, play, seed, DATA }) => {
  for (let rank = 0; rank < 6; rank++) {
    seed(100 + rank); const { game: g, state: S } = make(hero(DATA.RANK_LEVEL[rank] + 2, rank)); g.start(rank);
    const r = play(g, { onTick: q => { assert.ok([q.hero.x, q.hero.z, S.s.hp, S.s.xp, S.s.gold].every(Number.isFinite)); } });
    assert.equal(r.end, 'clear', `ранг ${DATA.RANKS[rank]}`); assert.equal(S.s.cleared[rank], 1); assert.equal(S.s.rank, Math.min(5, rank + 1)); assert.ok(g.exit);
    const gold = S.s.gold; step(g, 2); assert.equal(S.s.cleared[rank], 1); assert.ok(S.s.gold >= gold);
  }
});
run('прорыв: убитые не возвращаются после перезапуска игры', ({ make, State }) => {
  const { game: g, state: S } = make(); g.start(0); g.run.t = 0.01; step(g, 0.1); assert.equal(S.s.breach, 0); const alive = () => g.foes().filter(f => !f.dummy);
  assert.equal(alive().length, 7); for (const u of alive().slice(0, 4)) g.strike(u, 1e9);
  const again = new State(() => {}); assert.deepEqual([again.s.breach, again.s.siege], [0, 3]); g.toYard(); assert.equal(alive().length, 3);
  for (const u of alive()) g.strike(u, 1e9); assert.deepEqual([S.s.breach, S.s.siege, S.s.count.broke], [null, 7, 1]);
});

// ---------- тени ----------
run('извлечение: из одного павшего — одна тень, места ограничены', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(10)); S.s.skills.call = 5; S.d.luck = 9; const u = foe(g); g.strike(u, 1e9);
  g.call(5); assert.equal(S.s.shadows.length, 1); g.call(5); assert.equal(S.s.shadows.length, 1); assert.equal(g.allies().length, 1);
  for (let i = 0; i < 40; i++) S.addShadow(u, 0); assert.equal(S.s.shadows.length, 24); assert.equal(S.s.squad.length, S.d.squad); assert.equal(new Set(S.s.shadows.map(t => t.id)).size, 24);
  S.toggleSquad(S.s.shadows.at(-1).id); assert.equal(S.s.squad.length, S.d.squad);
});
run('тень растёт, возвышается на 15 уровне и не обгоняет героя больше чем на 5', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(12)); const t = S.addShadow(foe(g), 0); S.shadowXp(t, 1e7); assert.deepEqual([t.lvl, t.grade], [17, 1]);
  const n = S.s.shadows.length; S.dissolve(t.id); S.dissolve(t.id); assert.equal(S.s.shadows.length, n - 1); assert.equal(S.s.squad.length, 0);
});

// ---------- сохранение ----------
run('сохранение и код переноса возвращают то же самое', ({ make, hero, State }) => {
  const { state: S, game: g } = make(hero(20, 2)); S.addShadow(foe(g), 1); S.s.gold = 777; S.save(); const was = JSON.stringify(S.s);
  assert.equal(JSON.stringify(new State(() => {}).s), was); const c = S.export(); S.reset(); assert.equal(S.s.lvl, 1); assert.equal(S.import(c), true); assert.equal(JSON.stringify(S.s), was);
});
run('старое сохранение без новых полей читается целиком', ({ make, hero, State, storage }) => {
  const { state: S } = make(hero(9, 1)); const old = JSON.parse(JSON.stringify(S.s)); delete old.siege; storage({ [KEY]: JSON.stringify(old) });
  const T = new State(() => {}); assert.equal(T.s.siege, 7); delete T.s.siege; assert.deepEqual(T.s, old);
});
run('повреждённое сохранение не стирается, а откладывается', ({ State, storage }) => {
  for (const bad of ['{"v":1,"lvl":', '{"v":2,"lvl":40,"inv":[],"shadows":[]}']) { const s = storage({ [KEY]: bad }); const S = new State(() => {}); assert.equal(S.s.lvl, 1); S.save(); assert.equal(s.data[KEY + '.broken'], bad); }
});
run('негодный код не меняет прогресс', ({ make, hero }) => {
  const { state: S } = make(hero(7)); const was = JSON.stringify(S.s); for (const c of ['', 'мусор', code({}), code({ v: 1, lvl: 'x', inv: [], shadows: [] }), code(null)]) assert.equal(S.import(c), false); assert.equal(JSON.stringify(S.s), was);
});
run('подделанный код приводится к допустимому', ({ make }) => {
  const { state: S, game: g } = make(); const item = { id: 5, slot: 'weapon', type: 9, rar: 99, rank: 77, up: 1000, val: -4, bon: { str: -9, bad: 1 }, name: '<b>Меч</b>' };
  assert.equal(S.import(code({ v: 1, lvl: 1e9, xp: 1e15, gold: -5, stats: { str: -100, vit: null }, potions: 99, inv: [item, item, { id: 6, slot: 'нос' }, null], eq: { weapon: 5, armor: 5 }, skills: { ult: 77, hack: 5 },
    shadows: [{ id: 1, kind: 'goblin', boss: null, grade: 9, lvl: -3 }, { id: 1, kind: 'goblin', boss: null }, { id: 2, kind: 'никто', boss: null }, { id: 3, kind: 'boss5', boss: 5 }], squad: [1, 1, 2, 99], rank: 50, cleared: 'да', titles: ['king', 'king', 'бог'], pearls: [1, 1, 500], breach: 9, count: { kill: -1 } })), true);
  const s = S.s; assert.deepEqual([s.lvl, s.gold, s.stats.str, s.stats.vit, s.potions, s.rank, s.breach], [999, 0, 10, 10, 5, 5, null]);
  assert.deepEqual(s.inv, [{ id: 5, slot: 'weapon', type: 2, rar: 4, rank: 5, up: 10, val: 0, bon: {}, name: 'bМеч/b' }]); assert.deepEqual(s.eq, { weapon: 5, armor: null, ring: null });
  assert.deepEqual(s.skills, { wave: 1, ult: 5 }); assert.deepEqual(s.shadows.map(t => [t.id, t.grade, t.lvl]), [[1, 2, 1]]); assert.deepEqual([s.squad, s.titles, s.pearls, s.cleared, s.count.kill], [[1], ['king'], [1], [0, 0, 0, 0, 0, 0], 0]);
  assert.ok(s.id > 5 && s.xp < S.need()); g.toYard(); step(g, 1);
});
run('перед «Начать заново» и загрузкой кода прошлое сохранение откладывается', ({ make, hero }) => {
  const { state: S } = make(hero(15, 1)); S.reset(); assert.equal(S.s.lvl, 1); assert.equal(S.restore(), true); assert.equal(S.s.lvl, 15); assert.equal(S.restore(), true); assert.equal(S.s.lvl, 1);
});
