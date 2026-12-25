'use strict';
// Логика игры «Два мира»: настоящий код two-worlds/src, видеокарта и звук — заглушки (tests/two-worlds/bench.mjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const bench = import('./two-worlds/bench.mjs');
const KEY = 'two-worlds.save.v2', OLD = 'two-worlds.save.v1';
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
run('ранг: порталы и уровень открывают испытание, без испытания ранг не растёт', ({ make }) => {
  const { state: S } = make(); S.cleared(0); assert.equal(S.s.rank, 0); assert.equal(S.passed(0), false); S.s.lvl = 6; assert.equal(S.rankUp().ready, true);
  assert.equal(S.passed(1), false); assert.equal(S.passed(0), true); assert.equal(S.s.rank, 1); assert.equal(S.passed(0), false); assert.equal(S.s.rank, 1); S.s.rank = 5; assert.equal(S.rankUp(), undefined);
});
run('инвентарь не растёт дальше 60, надетое и уникальное не продаётся', ({ make, items }) => {
  const { state: S } = make(); S.take(items.unique(S.s, 'fang')); const u = S.s.inv[0].id; for (let i = 0; i < 160; i++) S.take(S.makeItem(i % 6));
  assert.equal(S.s.inv.length, 60); S.equip(u); if (S.on(u)) S.equip(u); S.sell(u); S.scrap(u); assert.ok(S.item(u));
  for (const id of Object.values(S.s.eq).filter(Boolean)) { S.sell(id); S.scrap(id); assert.ok(S.item(id)); } assert.equal(new Set(S.s.inv.map(i => i.id)).size, 60);
});

// ---------- класс и навыки ----------
run('класс выбирается один раз и только после своей главы', ({ make, DATA }) => {
  const { state: S, log } = make(); assert.equal(S.choose('mage'), false); S.s.story = 3; S.s.lvl = 10; S.check();
  assert.ok(log.some(q => q[0] === 'notify' && q[1] === 'class')); assert.equal(S.choosing, true); assert.equal(S.learn('cls'), false); assert.equal(S.choose('бог'), false);
  const mag = S.d.mag; assert.equal(S.choose('mage'), true); assert.ok(Math.abs(S.d.mag / mag - 1.2) < 0.01); assert.equal(S.s.skills.cls, 1); assert.equal(S.choose('knight'), false); assert.equal(S.skill('cls').name, DATA.CLASSES.mage.skill.name);
});
run('Повелитель теней приходит по сюжету и дополняет класс', ({ make }) => {
  const { state: S } = make(); S.s.story = 7; const { squad, army } = S.d; S.check(); assert.equal(S.s.lord, false); S.s.count.extract = 12; S.check(); assert.equal(S.s.lord, true); assert.equal(S.d.squad, squad + 2); assert.ok(S.d.army > army);
});
run('дерево: у каждого узла есть ветка и достижимое требование', ({ DATA }) => {
  for (const [k, q] of Object.entries(DATA.NODES)) { assert.ok(DATA.BRANCHES[q.branch], k); const seen = new Set([k]); for (let n = q; n.req; n = DATA.NODES[n.req[0]]) { assert.ok(DATA.NODES[n.req[0]] && n.req[1] <= DATA.MAX_SKILL, k); assert.equal(DATA.NODES[n.req[0]].branch, q.branch); assert.ok(!seen.has(n.req[0])); seen.add(n.req[0]); } }
});
run('дерево: узел закрыт, пока не выполнены уровень и предыдущий навык', ({ make }) => {
  const { state: S } = make(); S.s.lvl = 30; S.s.sp = 9; assert.equal(S.learn('guard'), false); assert.match(S.locked('guard'), /Железное тело/); S.learn('iron'); S.learn('iron'); const def = S.d.def; assert.equal(S.learn('guard'), true); assert.ok(S.d.def > def); assert.equal(S.s.sp, 6); assert.equal(S.learn('нет'), false);
});
run('умение каждого класса срабатывает, тратит ману и уходит на перезарядку', ({ storage, make, hero, DATA }) => {
  for (const cls of Object.keys(DATA.CLASSES)) {
    storage(); const { game: g, state: S } = make(hero(20, 2, { cls })); const list = [1, 1.6, 2.2].map(x => { const u = foe(g, x); u.max = u.hp = 1e6; return u; }); S.s.hp = 50; const mp = S.s.mp; g.cast('cls'); assert.ok(S.s.mp < mp, cls); assert.ok(g.cds.cls > 5, cls);
    if (cls === 'knight') { assert.ok(g.shield.hp > 0); const hp = S.s.hp; g.iframe = 0; g.hurt(30, 0, 0); assert.equal(S.s.hp, hp); } if (cls === 'reaper') assert.ok(S.s.hp > 50);
    if (cls === 'summoner') { const n = () => g.allies().filter(u => u.spirit).length; assert.equal(n(), 2); S.s.hp = 1e9; list.forEach(u => { u.gone = true; }); step(g, 21); assert.equal(n(), 0); assert.equal(S.s.shadows.length, 0); } else { step(g, 1.5); assert.ok(list.some(u => u.hp < 1e6), cls); }
  }
});
run('второе дыхание спасает один раз за портал', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(30, 2)); S.s.skills.last = 2; S.refresh(); g.start(2); g.hurt(1e9, 0, 0); assert.equal(g.dead, 0); assert.equal(S.s.hp, Math.round(S.d.hp * 0.2)); g.iframe = 0; g.hurt(1e9, 0, 0); assert.ok(g.dead > 0);
});

// ---------- вещи ----------
run('десять мест: два кольца, вещь идёт только на своё место', ({ make, items, DATA }) => {
  const { state: S } = make(); for (const slot of Object.keys(DATA.SLOTS)) S.take(items.make(S.s, 2, 0, { slot })); S.take(items.make(S.s, 2, 0, { slot: 'ring' }));
  assert.equal(Object.values(S.s.eq).filter(Boolean).length, 10); assert.notEqual(S.s.eq.ring1, S.s.eq.ring2); for (const [c, id] of Object.entries(S.s.eq)) assert.equal(S.item(id).slot, c.replace(/\d/, ''));
  const it = items.make(S.s, 5, 0, { slot: 'ring', rar: 5 }); S.take(it); assert.equal(S.on(it.id), false); S.equip(it.id); assert.equal(S.on(it.id), true); assert.equal(Object.values(S.s.eq).filter(Boolean).length, 10); S.equip(it.id); assert.equal(S.on(it.id), false);
});
run('редкость: чем реже вещь, тем ниже шанс; удача помогает, но не ломает', ({ items, seed }) => {
  const roll = (rank, luck) => { seed(5); const n = Array(7).fill(0); for (let i = 0; i < 40000; i++) n[items.rarity(rank, luck)]++; return n.map(v => v / 40000); };
  const a = roll(5, 0), b = roll(5, 0.3); for (let i = 1; i < 7; i++) assert.ok(a[i] < a[i - 1] || i === 1, `${i}`); assert.ok(a[6] > 0 && b[4] > a[4] * 2 && b[4] < 0.2 && b[6] < 0.03); assert.equal(roll(0, 0)[6], 0);
});
run('кузница: цена списывается, выше +10 нужна пробуждённая вещь, неудача вещь не ломает', ({ make, items, seed }) => {
  const { state: S } = make(); const it = items.make(S.s, 0, 0, { slot: 'weapon', type: 0, rar: 2 }); S.take(it); assert.equal(S.forge(it.id), null); S.s.gold = 1e9; for (let i = 0; i < 10; i++) assert.equal(S.forge(it.id), 'ok'); assert.equal(it.up, 10); assert.equal(S.forge(it.id), null);
  assert.equal(S.forge(it.id, 'wake'), null); S.s.ore = 1e6; assert.equal(S.forge(it.id, 'wake'), 'ok'); assert.equal(it.fx.length, 1); assert.equal(S.forge(it.id, 'wake'), null); assert.equal(S.forge(it.id, 'raise'), null);
  S.s.rank = 2; const val = it.val; assert.equal(S.forge(it.id, 'raise'), 'ok'); assert.ok(it.val > val && it.rank === 1); seed(3); const seen = new Set(); for (let i = 0; i < 60; i++) { seen.add(S.forge(it.id)); assert.ok(it.up >= 10 && it.up <= 15); } assert.ok(seen.has('ok') && seen.has('fail')); assert.ok(S.item(it.id));
});
run('уникальная вещь выдаётся один раз за своё условие и не выпадает случайно', ({ make }) => {
  const { state: S } = make(); for (let i = 0; i < 3000; i++) assert.equal(S.makeItem(i % 6, 0.3).uq, null); S.s.cleared[1] = 3; S.check(); S.check(); assert.equal(S.s.inv.filter(i => i.uq === 'fang').length, 1); assert.deepEqual(S.s.uniq, ['fang']);
});
run('разбор вещи даёт руду один раз', ({ make, items }) => {
  const { state: S } = make(); S.take(items.make(S.s, 0, 0, { slot: 'helm' })); const it = items.make(S.s, 3, 0, { slot: 'helm', rar: 3 }); S.take(it); S.scrap(it.id); const ore = S.s.ore; assert.equal(ore, 10); S.scrap(it.id); assert.equal(S.s.ore, ore);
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

// ---------- бой 2.0 ----------
const face = (g, kind, x = 1.3) => { const u = g.spawn(kind, 5, g.hero.x + x, g.hero.z); u.max = u.hp = 1e6; u.state = 'chase'; u.cd = 99; u.yaw = -Math.PI / 2; g.hero.yaw = Math.PI / 2; return u; };
run('выносливость: рывок тратит, без неё рывка нет, потом восстанавливается', ({ make, BAL }) => {
  const { game: g } = make(); g.roll(1, 0); assert.equal(g.st, g.S.d.st - BAL.FIGHT.dodgeCost); g.dodge.cd = 0; g.dodge.t = 0; g.st = 5; g.roll(1, 0); assert.ok(g.dodge.t <= 0); assert.equal(g.st, 5); step(g, 6); assert.equal(g.st, g.S.d.st);
});
run('парирование: урона нет, враг оглушён, контратака сильнее и всегда критическая', ({ make, BAL }) => {
  const { game: g, state: S } = make(), u = face(g, 'goblin'), hp = S.s.hp; S.d.crit = 0; const base = () => { const was = u.hp; g.hero.slash = { heavy: false }; g.chain.n = 0; g.slashHit(); g.hero.slash = null; return was - u.hp; };
  const plain = base(); g.tick(1 / 60, { x: 0, y: 0, zoom: 1, parry: true }); assert.ok(g.guard.t > 0); u.act = 'arc'; assert.equal(g.give(u, g.hero, 50), false); assert.equal(S.s.hp, hp); assert.equal(S.s.count.parry, 1); assert.ok(u.stun >= BAL.FIGHT.stun);
  assert.ok(base() > plain * 1.8); assert.ok(g.counter <= 0); assert.ok(base() < plain * 1.5);
});
run('поздний блок гасит часть урона, а удар по земле и бросок стража не отразить', ({ make, BAL }) => {
  const { game: g, state: S } = make(), u = face(g, 'orc'); S.s.hp = S.d.hp = 1e5; const take = (act, t) => { g.iframe = 0; g.shield = null; g.guard = { t, cd: 0 }; const was = S.s.hp; g.hurt(1000, u.x, u.z, u, act); return was - S.s.hp; };
  const full = take('arc', 0); assert.equal(take('arc', BAL.FIGHT.stance), 0); const late = take('arc', 0.05); assert.ok(late > 0 && late < full * 0.7); for (const act of ['slam', 'charge', 'rain', 'burst']) assert.ok(take(act, BAL.FIGHT.stance) > full * 0.75, act); assert.equal(S.s.count.parry, 1);
});
run('парирование босса открывает его для двойного урона', ({ make, hero }) => {
  const { game: g } = make(hero(5)); g.start(0); const b = g.run.boss; b.state = 'wind'; b.act = 'arc'; g.guard = { t: 0.42, cd: 0 }; g.hurt(10, b.x, b.z, b, 'arc'); assert.ok(b.open > 2 && b.stun > 0 && b.state === 'chase');
});
run('снаряд, отбитый блоком, летит обратно и ранит стрелка', ({ make }) => {
  const { game: g } = make(), u = face(g, 'bones', 3), hp = u.hp; u.stun = 9; g.shots.push({ side: 'foe', x: g.hero.x + 0.6, z: g.hero.z, y: 1, vx: -6, vz: 0, life: 2, dmg: 20, r: 0.4, hits: new Set(), col: [1, 1, 1], own: u }); g.guard = { t: 0.42, cd: 0 }; step(g, 0.9); assert.ok(u.hp < hp);
});
run('серия: сильный после двух лёгких — завершающий, пауза серию обрывает; удар из рывка — свой', ({ make }) => {
  const { game: g } = make(), h = g.hero, press = i => g.tick(1 / 60, { x: 0, y: 0, zoom: 1, ...i }), wait = f => { for (let i = 0; i < 200 && !f(); i++) press({}); };
  press({ attack: true }); wait(() => h.st > h.slash.dur * 0.7); press({ attack: true }); wait(() => h.slash.light === 2 && h.st > h.slash.dur * 0.5); assert.equal(h.slash.exact, true); press({ heavy: true }); wait(() => h.slash?.heavy); assert.equal(h.slash.finish, true);
  wait(() => !h.slash); step(g, 1); press({ attack: true }); wait(() => !h.slash); step(g, 1); press({ heavy: true }); assert.equal(!!h.slash.finish, false); wait(() => !h.slash); step(g, 1); press({ dodge: true, x: 1 }); wait(() => g.dodge.t <= 0); press({ attack: true }); assert.equal(h.slash.rush, true);
});
run('щит рыцаря: спереди лёгкий удар почти не проходит, сильный пробивает', ({ make }) => {
  const { game: g } = make(), hit = (how, side = -1) => { const u = face(g, 'knight'); u.yaw = side * Math.PI / 2; u.shield = 1; g.S.d.crit = 0; const was = u.hp; g.strike(u, 1000, how); const d = was - u.hp; u.gone = true; g.units = g.units.filter(q => q !== u); return [d, u.shield, u.stun]; };
  const [front] = hit({}), [back] = hit({}, 1), [heavy, shield, stun] = hit({ heavy: true }); assert.ok(front < back * 0.4); assert.ok(heavy > back * 0.7); assert.equal(shield, 0); assert.ok(stun > 0);
});
run('у каждого обычного врага есть своё поведение, профилей не меньше семи', ({ DATA }) => {
  const kinds = Object.values(DATA.FOES); assert.ok(kinds.length >= 12); assert.ok(new Set(kinds.map(k => k.ai)).size >= 7); for (const D of DATA.DUNGEONS) assert.ok(D.foes.every(k => DATA.FOES[k]));
});
run('засада: слизень ждёт вблизи, шаман зовёт подмогу не больше двух раз, волк отбегает раненым', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(20, 2)); S.s.hp = S.d.hp = 1e9; g.start(2); const r = g.map.rooms.find(q => q.type === 'fight'); g.units = []; [g.hero.x, g.hero.z] = [r.x - r.hw + 1, r.z];
  const slime = g.spawn('slime', 5, r.x + r.hw - 1, r.z, { room: r, rank: 0 }); step(g, 1); assert.equal(slime.state, 'idle'); assert.equal(g.near(99), null); g.hero.x = slime.x - 2; step(g, 0.6); assert.notEqual(slime.state, 'idle'); g.units = [];
  const sh = g.spawn('shaman', 20, r.x, r.z, { room: r, rank: 2 }); sh.max = sh.hp = 1e9; sh.state = 'chase'; let adds = 0; for (let i = 0; i < 1500; i++) { g.tick(1 / 30, { x: 0, y: 0, zoom: 1 }); for (const u of g.units.filter(q => q.adds && q.hp > 0)) { adds++; g.strike(u, 1e9); } } assert.equal(adds, 4); g.units = [];
  const w = g.spawn('wolf', 5, g.hero.x + 1.5, g.hero.z, { room: r, rank: 1 }); w.state = 'chase'; w.cd = 9; w.hp = w.max * 0.2; const d = () => Math.hypot(w.x - g.hero.x, w.z - g.hero.z), was = d(); step(g, 0.8); assert.ok(d() > was + 0.8);
});
run('последние спрятавшиеся в комнате выходят сами', ({ make, hero }) => {
  const { game: g } = make(hero(20, 2)); g.start(2); const r = g.map.rooms.find(q => q.type === 'fight'); g.units = []; const s1 = g.spawn('slime', 5, r.x, r.z, { room: r, rank: 0 }), w = g.spawn('goblin', 5, r.x + 1, r.z, { room: r, rank: 0 });
  assert.equal(s1.state, 'idle'); w.state = 'chase'; g.strike(w, 1e9); assert.equal(s1.state, 'chase');
});
run('элитный враг: у каждой особенности есть действие', ({ make, DATA }) => {
  const { game: g, state: S } = make(); S.s.hp = S.d.hp = 1e9; S.d.crit = 0; const elite = mood => { const u = g.spawn('goblin', 5, g.hero.x + 2.5, g.hero.z, { grade: 1 }); u.mood = mood; u.state = 'chase'; u.stun = 99; return u; };
  const hurt = u => { const was = u.hp; g.strike(u, 100); return was - u.hp; }; const base = hurt(elite('blast')); assert.ok(hurt(elite('stone')) < base * 0.85); const w = elite('ward'); w.ward = true; assert.equal(hurt(w), 0);
  const m = elite('mend'); m.hp = m.max / 2; step(g, 4); assert.ok(m.hp > m.max / 2); g.units = []; const b = elite('blast'); g.strike(b, 1e9); assert.equal(g.zones.length, 1); const hp = S.s.hp; g.hero.x = b.x; g.iframe = 0; step(g, 1.1); assert.ok(S.s.hp < hp);
  g.units = []; const h = elite('horde'); h.hp = h.max * 0.4; step(g, 0.1); assert.equal(g.units.filter(u => u.adds).length, 2); step(g, 0.5); assert.equal(g.units.filter(u => u.adds).length, 2); assert.equal(Object.keys(DATA.MOODS).length, 6);
});

// ---------- подземелья ----------
run('300 карт: до каждой комнаты можно дойти, секретная — за треснувшей стеной', ({ dungeonMap, path, seed }) => {
  for (let i = 0; i < 300; i++) {
    seed(i); const m = dungeonMap(i % 6); assert.equal(m.rooms.filter(r => r.type === 'boss').length, 1); assert.equal(m.rooms[0].type, 'start');
    for (const r of m.rooms) { const free = path(m, m.start, [r.x, r.z]), all = path(m, m.start, [r.x, r.z], true); assert.ok(all, `карта ${i}: ${r.type}`); assert.equal(!!free, r.type !== 'secret', `карта ${i}: ${r.type}`); }
  }
});
run('автоигрок проходит все шесть рангов, награда — одна', ({ storage, make, hero, play, seed, DATA }) => {
  for (let rank = 0; rank < 6; rank++) {
    storage(); seed(100 + rank); const { game: g, state: S } = make(hero(DATA.RANK_LEVEL[rank] + 2, rank, { shades: rank && 2 + rank })); g.start(rank);
    const r = play(g, { onTick: q => { assert.ok([q.hero.x, q.hero.z, S.s.hp, S.s.xp, S.s.gold, S.s.ore].every(Number.isFinite)); } });
    assert.equal(r.end, 'clear', `ранг ${DATA.RANKS[rank]}`); assert.equal(S.s.cleared[rank], 1); assert.equal(S.s.rank, rank); assert.ok(g.exit);
    const gold = S.s.gold; step(g, 2); assert.equal(S.s.cleared[rank], 1); assert.ok(S.s.gold >= gold);
  }
});
run('испытание: без теней и добычи, победа поднимает ранг, поражение и время ничего не отнимают', ({ storage, make, hero, play, seed }) => {
  for (let rank = 0; rank < 5; rank++) {
    storage(); seed(rank); const { game: g, state: S } = make(hero([7, 15, 25, 37, 49][rank], rank, { shades: rank && 3 })); S.s.cleared[rank] = 3; S.s.uniq = ['fang', 'breaker', 'abyss']; g.start(rank, true); assert.equal(g.units.length, 1); g.cast('call'); assert.equal(g.allies().length, 0);
    const inv = S.s.inv.length; assert.equal(play(g).end, 'clear', `ранг ${rank}`); assert.equal(S.s.rank, rank + 1); assert.deepEqual([S.s.cleared[rank], S.s.inv.length], [3, inv]);
  }
  storage(); const { game: g, state: S } = make(hero(7)); S.s.cleared[0] = 1; S.s.gold = 500; g.start(0, true); g.hurt(1e9, 0, 0); step(g, 3); assert.deepEqual([S.s.gold, S.s.rank, g.run], [500, 0, null]); g.start(0, true); g.run.t = 0.01; step(g, 0.1); assert.deepEqual([S.s.breach, g.run, S.s.rank], [null, null, 0]);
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
  const { state: S, game: g } = make(hero(20, 2)); S.addShadow(foe(g), 1); S.s.gold = 777; S.save(); const was = JSON.parse(JSON.stringify(S.s));
  assert.deepEqual(new State(() => {}).s, was); const c = S.export(); S.reset(); assert.equal(S.s.lvl, 1); assert.equal(S.import(c), true); assert.deepEqual(S.s, was);
});
// Настоящий вид сохранения первой версии (этап 1)
const v1 = (o = {}) => ({ v: 1, awake: true, lvl: 22, xp: 40, pts: 3, sp: 2, stats: { str: 60, agi: 10, vit: 50, int: 10, per: 12 }, hp: 300, mp: 40, gold: 900, potions: 2,
  inv: [{ id: 1, slot: 'weapon', type: 2, rar: 3, rank: 2, up: 4, val: 60, bon: { str: 7 }, name: 'Двуручник грома' }, { id: 2, slot: 'ring', type: 0, rar: 1, rank: 1, up: 0, val: 0, bon: { per: 5 }, name: 'Кольцо мха' }], eq: { weapon: 1, armor: null, ring: 2 },
  skills: { wave: 3, call: 1, chief: 1 }, shadows: [{ id: 3, kind: 'wolf', boss: null, name: 'Волк', grade: 0, lvl: 9, xp: 4 }], squad: [3], hold: true, rank: 2, cleared: [3, 2, 0, 0, 0, 0], story: 4, daily: { date: '2026-12-25', kill: 2, clear: 0, stat: 0, done: false }, titles: ['wake'], title: 'wake', count: { kill: 80, clear: 5, extract: 1, perfect: 3, secret: 1, broke: 0, die: 2 }, pearls: [1, 4], breach: null, id: 4, ...o });
run('перенос v1 → v2: весь прогресс на месте, старое сохранение не тронуто', ({ State, storage }) => {
  const text = JSON.stringify(v1()), db = storage({ [OLD]: text }); const S = new State(() => {}), s = S.s, o = v1();
  for (const k of ['lvl', 'xp', 'pts', 'sp', 'stats', 'gold', 'potions', 'skills', 'shadows', 'squad', 'hold', 'rank', 'cleared', 'titles', 'title', 'pearls', 'id']) assert.deepEqual(s[k], o[k], k);
  assert.deepEqual(s.count, { ...o.count, parry: 0 });
  assert.deepEqual([s.v, s.eq.weapon, s.eq.ring1, s.eq.ring2, s.cls, s.lord, s.ore], [2, 1, 2, null, null, false, 0]); assert.equal(s.inv[0].val, 60); S.save(); assert.equal(db.data[OLD], text); assert.equal(new State(() => {}).s.lvl, 22);
});
run('перенос v1 → v2: награды глав не выдаются второй раз, пройденные главы не теряются', ({ State, storage, DATA }) => {
  const was = ['Первый портал', 'Тот, кто поднимает', 'Логово', 'Отряд', 'Гром за стеной', 'Пепел ордена', 'Память Древних', 'Последняя строка'];
  for (let n = 0; n <= 8; n++) { storage({ [OLD]: JSON.stringify(v1({ story: n })) }); const S = new State(() => {}), done = DATA.STORY.slice(0, S.s.story).map(q => q.name); for (const q of was.slice(0, n)) assert.ok(done.includes(q), `${n}: ${q}`); for (const q of was.slice(n)) assert.ok(!done.includes(q), `${n}: ${q}`); assert.equal(S.choosing, n > 3); assert.equal(S.s.lord, n > 5); }
});
run('код переноса из первой версии подходит', ({ make }) => { const { state: S } = make(); assert.equal(S.import(code(v1())), true); assert.deepEqual([S.s.v, S.s.lvl, S.s.eq.ring1], [2, 22, 2]); });
run('повреждённое сохранение не стирается, а откладывается', ({ State, storage }) => {
  for (const bad of ['{"v":2,"lvl":', '{"v":3,"lvl":40,"inv":[],"shadows":[]}']) { const s = storage({ [KEY]: bad }); const S = new State(() => {}); assert.equal(S.s.lvl, 1); S.save(); assert.equal(s.data[KEY + '.broken'], bad); }
});
run('негодный код не меняет прогресс', ({ make, hero }) => {
  const { state: S } = make(hero(7)); const was = JSON.stringify(S.s); for (const c of ['', 'мусор', code({}), code({ v: 1, lvl: 'x', inv: [], shadows: [] }), code(null)]) assert.equal(S.import(c), false); assert.equal(JSON.stringify(S.s), was);
});
run('подделанный код приводится к допустимому', ({ make }) => {
  const { state: S, game: g } = make(); const item = { id: 5, slot: 'weapon', type: 9, rar: 99, rank: 77, up: 1000, val: -4, bon: { str: -9, bad: 1 }, name: '<b>Меч</b>' };
  assert.equal(S.import(code({ v: 1, lvl: 1e9, xp: 1e15, gold: -5, stats: { str: -100, vit: null }, potions: 99, inv: [item, item, { id: 6, slot: 'нос' }, null], eq: { weapon: 5, armor: 5 }, skills: { ult: 77, hack: 5, cls: 5 }, cls: 'mage', lord: true, story: 0,
    shadows: [{ id: 1, kind: 'goblin', boss: null, grade: 9, lvl: -3 }, { id: 1, kind: 'goblin', boss: null }, { id: 2, kind: 'никто', boss: null }, { id: 3, kind: 'boss5', boss: 5 }], squad: [1, 1, 2, 99], rank: 50, cleared: 'да', titles: ['king', 'king', 'бог'], pearls: [1, 1, 500], breach: 9, count: { kill: -1 } })), true);
  const s = S.s; assert.deepEqual([s.lvl, s.gold, s.stats.str, s.stats.vit, s.potions, s.rank, s.breach], [999, 0, 10, 10, 5, 5, null]);
  assert.deepEqual(s.inv, [{ id: 5, slot: 'weapon', type: 4, rar: 6, rank: 5, up: 15, val: 0, bon: {}, name: 'bМеч/b', fx: [], aw: false, uq: null }]); assert.deepEqual(Object.values(s.eq).filter(Boolean), [5]); assert.deepEqual([s.cls, s.lord], [null, false]);
  assert.deepEqual(s.skills, { wave: 1, ult: 5 }); assert.deepEqual(s.shadows.map(t => [t.id, t.grade, t.lvl]), [[1, 2, 1]]); assert.deepEqual([s.squad, s.titles, s.pearls, s.cleared, s.count.kill], [[1], ['king'], [1], [0, 0, 0, 0, 0, 0], 0]);
  assert.ok(s.id > 5 && s.xp < S.need()); g.toYard(); step(g, 1);
});
run('перед «Начать заново» и загрузкой кода прошлое сохранение откладывается', ({ make, hero }) => {
  const { state: S } = make(hero(15, 1)); S.reset(); assert.equal(S.s.lvl, 1); assert.equal(S.restore(), true); assert.equal(S.s.lvl, 15); assert.equal(S.restore(), true); assert.equal(S.s.lvl, 1);
});
