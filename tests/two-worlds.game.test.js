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
run('класс выбирается один раз и только после своей главы', ({ make, DATA, upto }) => {
  const { state: S, log } = make(); assert.equal(S.choose('mage'), false); upto(S.s, 'class'); S.s.lvl = 10; S.check();
  assert.ok(log.some(q => q[0] === 'notify' && q[1] === 'class')); assert.equal(S.choosing, true); assert.equal(S.learn('cls'), false); assert.equal(S.choose('бог'), false);
  const mag = S.d.mag; assert.equal(S.choose('mage'), true); assert.ok(Math.abs(S.d.mag / mag - 1.2) < 0.01); assert.equal(S.s.skills.cls, 1); assert.equal(S.choose('knight'), false); assert.equal(S.skill('cls').name, DATA.CLASSES.mage.skill.name);
});
run('Повелитель теней приходит по сюжету и дополняет класс', ({ make, upto }) => {
  const { state: S } = make(); upto(S.s, 'lord'); const { squad, army } = S.d; S.check(); assert.equal(S.s.lord, false); S.s.count.extract = 12; S.check(); assert.equal(S.s.lord, true); assert.equal(S.d.squad, squad + 2); assert.ok(S.d.army > army);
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
run('600 карт, красные тоже: до каждой комнаты можно дойти, закрыты только тайники, хранилище и страж за печатью', ({ dungeonMap, path, seed }) => {
  for (let i = 0; i < 600; i++) {
    seed(i); const m = dungeonMap(i % 6, false, i % 5 === 0); assert.equal(m.rooms.filter(r => r.type === 'boss').length, 1); assert.equal(m.rooms[0].type, 'start');
    for (const r of m.rooms) { const free = path(m, m.start, [r.x, r.z]), all = path(m, m.start, [r.x, r.z], true); assert.ok(all, `карта ${i}: ${r.type}`); assert.equal(!!free, !['secret', 'vault'].includes(r.type) && !(m.red && r.type === 'boss'), `карта ${i}: ${r.type}`); }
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
// ---------- боссы и подземелья 2.0 ----------
const lair = (n, red = false, arena = null) => ({ make, hero, DATA }) => { const { game: g, state: S } = make(hero(DATA.RANK_LEVEL[n] + 2, n)); if (arena) g.start(arena.rank, false, false, { arena }); else g.start(n, false, red); const b = g.run.boss; g.units = [b]; g.props.traps = []; [g.hero.x, g.hero.z] = [b.room.x, b.room.z + 3]; b.state = 'chase'; S.s.hp = S.d.hp = 1e9; S.d.crit = 0; return { g, S, b }; };
const calm = u => { u.cd = 99; u.state = 'chase'; };
run('боссы: у каждого не меньше трёх фаз, свой набор приёмов, все приёмы существуют', ({ DATA, bosses }) => {
  assert.equal(DATA.BOSSES.length, 11); const sets = new Set(), ends = new Set(['burst', 'spiral', 'column']);
  DATA.BOSSES.forEach((b, i) => { assert.ok(b.phases.length >= (i === 5 || i === 10 ? 4 : 3), b.name); assert.ok(ends.has(b.end)); b.phases.forEach((p, j) => { assert.equal(p.moves.every(m => m in bosses.MOVES), true, b.name); if (j) { assert.ok(p.at < b.phases[j - 1].at); assert.ok(p.name && p.text); } }); sets.add(JSON.stringify(b.phases.map(p => p.moves))); }); assert.equal(sets.size, 11);
});
run('фазу нельзя проскочить одним ударом: переход, краткая неуязвимость, новая фаза', t => {
  for (const [n, red] of [[0], [1], [2], [3], [4], [5], [0, true], [2, true], [4, true]]) {
    const { g, b } = lair(n, red)(t), seen = [0]; let guard = 0;
    while (b.hp > 0 && guard++ < 400) { calm(b); for (const v of g.foes()) if (v !== b) g.strike(v, 1e12, { magic: true }); g.strike(b, 1e12, { heavy: true }); if (b.hp > 0) { step(g, 0.1); if (b.phase && !seen.includes(b.phase)) { seen.push(b.phase); const was = b.hp; assert.ok(b.ward, b.K.name); g.strike(b, 1e12); assert.equal(b.hp, was); } } }
    assert.equal(b.hp, 0, b.K.name); assert.deepEqual(seen, b.K.phases.map((_, i) => i), b.K.name); assert.equal(g.run.done, true); assert.equal(g.foes().filter(f => f.adds).length, 0);
  }
});
run('каждый приём каждого босса отрабатывает без сбоев и заканчивается', t => {
  t.DATA.BOSSES.forEach((B, n) => { const red = n > 5, { g, S, b } = (n > 8 ? lair(5, false, { id: n > 9 ? 'truth' : 'throne', boss: n, rank: 5 }) : lair(red ? (n - 6) * 2 : n, red))(t); assert.equal(b.K, B);
    B.phases.forEach((p, i) => { for (const m of new Set(p.moves)) { g.units = [b]; g.zones = []; g.shots = []; Object.assign(b, { phase: i, ward: false, sealed: false, turnT: 0, hp: b.max * p.at * 0.95, state: 'chase', stun: 0, open: 0, cd: 0, chain: undefined, move: p.moves.indexOf(m), spray: null, dash: 0, after: 0 }); [g.hero.x, g.hero.z] = [b.x, b.z + b.r + 0.6]; S.s.hp = 1e9;
      step(g, 0.1); assert.equal(b.act, m, `${B.name}: ${m}`); let end = false, hit = false; for (let k = 0; k < 300 && !end; k++) { step(g, 1 / 30); if (b.state === 'hit' || b.state === 'dive') hit = true; if (hit && b.state === 'chase' && !b.chain) end = true; assert.ok([b.x, b.z, b.hp, S.s.hp].every(Number.isFinite)); } assert.ok(end, `${B.name}: ${m} не закончился`); assert.ok(g.map.roomAt(b.x, b.z) === b.room); } }); });
});
run('зоны: кольцо не бьёт в середине, прилив не бьёт в светлом круге, метка замирает перед ударом', t => {
  const { zones, BAL } = t, { inside } = zones; assert.equal(inside({ x: 0, z: 0, r: 5, r0: 2 }, 1, 0), false); assert.equal(inside({ x: 0, z: 0, r: 5, r0: 2 }, 3, 0), true); const room = { x: 0, z: 0, hw: 7, hh: 6 }, q = { safe: [[2, 2, 1.5]], room }; assert.equal(inside(q, 2, 2), false); assert.equal(inside(q, -3, 0), true); assert.equal(inside(q, 30, 0), false);
  const { g, S, b } = lair(4)(t); calm(b); for (const [x, hit] of [[0, false], [3, true]]) { g.zones = [{ side: 'foe', act: 'tide', x: 0, z: 0, r: 9, room: b.room, safe: [[g.hero.x + x, g.hero.z, 1.5]], t: 0, dur: 0.5, dmg: 50 }]; const was = S.s.hp; g.iframe = 0; step(g, 0.6); assert.equal(S.s.hp < was, hit); }
  g.zones = [{ side: 'foe', act: 'mark', x: 0, z: 0, r: 1.7, t: 0, dur: 1.2, dmg: 50, follow: true }]; const z = g.zones[0], x0 = g.hero.x; step(g, 1.2 - BAL.ZONE.lock - 0.1); assert.ok(Math.abs(z.x - g.hero.x) < 0.1); g.hero.x = x0 - 3; step(g, 0.2); const fixed = z.x; g.hero.x = x0 + 1; step(g, 0.1); assert.equal(z.x, fixed);
});
run('барабан лечит вождя, пока цел; печати Первого Охотника открывают его, когда разбиты', t => {
  { const { g, b } = lair(2)(t); b.hp = b.max * 0.66; step(g, 0.1); const drum = g.foes().find(f => f.kind === 'drum'); assert.ok(drum); step(g, 1.2); b.hp = b.max * 0.5; calm(b); step(g, 2); assert.ok(b.hp > b.max * 0.5); g.strike(drum, 1e12); const was = b.hp; calm(b); step(g, 1); assert.ok(b.hp <= was); }
  const { g, b } = lair(5)(t); b.phase = 2; b.hp = b.max * 0.2; step(g, 0.1); assert.equal(g.foes().filter(f => f.kind === 'seal').length, 3); step(g, 2); g.foes().filter(f => f !== b && f.kind !== 'seal').forEach(f => g.strike(f, 1e12)); const was = b.hp; g.strike(b, 1e12); assert.equal(b.hp, was); for (const f of g.foes()) if (f.kind === 'seal') g.strike(f, 1e12); step(g, 0.1); assert.ok(b.open > 3); g.strike(b, 1e12); assert.equal(b.hp, 0);
});
run('щит Рыцаря Пепла: спереди слабо, сзади полностью, сильный удар пробивает', t => {
  const { g, b } = lair(3)(t); b.phase = 1; b.hp = b.max * 0.6; b.shield = 1; const hit = (back, how = {}) => { b.ward = false; b.open = 0; b.yaw = back ? Math.PI : 0; [g.hero.x, g.hero.z] = [b.x, b.z + 2]; const was = b.hp; g.strike(b, 100, how); return was - b.hp; };
  assert.ok(hit(false) < hit(true) * 0.6); assert.ok(b.shield); hit(false, { heavy: true }); assert.equal(b.shield, 0); assert.ok(b.open > 1);
});
run('ловушки: шипы щёлкают заранее, бьют героя и врагов, взводятся снова', ({ make, hero, BAL }) => {
  const { game: g, state: S } = make(hero(20, 2)); g.start(2); S.s.hp = S.d.hp = 1e6; const r = g.map.rooms.find(q => q.type === 'fight'); g.units = []; g.props.traps = [{ k: 'spikes', x: r.x, z: r.z, r: 0.9, s: 0, t: 0, room: r }]; [g.hero.x, g.hero.z] = [r.x, r.z]; const u = g.spawn('orc', 20, r.x + 0.5, r.z + 0.3, { room: r, rank: 2 }); u.stun = 99; const was = S.s.hp, foe = u.hp;
  step(g, BAL.DUNGEON.spikes[0] - 0.1); assert.equal(S.s.hp, was); step(g, 0.3); assert.ok(S.s.hp < was); assert.ok(u.hp < foe); const hp = S.s.hp; g.hero.x = r.x + 3; g.units = []; step(g, 6); assert.ok(S.s.hp >= hp);
  g.props.traps = [{ k: 'dart', x: r.x - r.hw + 0.3, z: r.z, room: r, t: 0.1 }]; [g.hero.x, g.hero.z] = [r.x - r.hw + 2.5, r.z]; const b4 = S.s.hp; step(g, 1); assert.ok(S.s.hp < b4);
});
run('ключ даёт элитный враг, дверь хранилища открывается один раз и только с ключом', ({ make, hero, seed }) => {
  let g, S; for (let i = 0; i < 40; i++) { seed(i); ({ game: g, state: S } = make(hero(10, 1))); g.start(1); if (g.map.doors.some(d => d.kind === 'lock')) break; } S.s.hp = S.d.hp = 1e9; const d = g.map.doors.find(q => q.kind === 'lock'), p = d.room.from; g.props.traps = []; g.units = g.units.filter(u => u.bearer);
  [g.hero.x, g.hero.z] = [d.x + Math.sign(p.x - d.x) * (d.side ? 1.2 : 0), d.z + Math.sign(p.z - d.z) * (d.side ? 0 : 1.2)]; g.slashHit(); step(g, 0.1); assert.ok(d.hp > 0); const e = g.units[0]; e.mood = 'haste'; g.strike(e, 1e9); assert.equal(g.run.key, true); step(g, 0.1); assert.deepEqual([d.hp, g.run.key], [0, false]);
});
run('бочки: золото один раз, красная взрывается и ранит врагов', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(20, 2)); g.start(2); g.units = []; g.props.traps = []; const h = g.hero; g.props.urns = [{ x: h.x + 1, z: h.z, boom: false }]; const gold = S.s.gold; g.slashHit(); assert.ok(S.s.gold > gold); assert.equal(g.props.urns.length, 0); const now = S.s.gold; g.slashHit(); assert.equal(S.s.gold, now);
  const u = g.spawn('orc', 20, h.x + 2.5, h.z, { rank: 2 }); u.stun = 9; g.props.urns = [{ x: h.x + 1.5, z: h.z, boom: true }]; h.yaw = -Math.PI / 2; const hp = u.hp, mine = S.s.hp; g.slashHit(); step(g, 0.7); assert.ok(u.hp < hp); assert.equal(S.s.hp, mine);
});
run('алтари: жертва берёт здоровье и действует до конца захода, источник лечит, каждый — один раз', ({ make, hero, DATA }) => {
  for (const kind of Object.keys(DATA.SHRINES)) { const { game: g, state: S } = make(hero(20, 2)); g.start(2); g.units = []; g.run.mod = { atk: 1, def: 1, gold: 1, xp: 1 }; g.props.altars = [{ x: g.hero.x, z: g.hero.z, kind, room: g.map.rooms[0] }]; const q = DATA.SHRINES[kind], hp = S.s.hp = q.heal ? 5 : S.d.hp; step(g, 0.02); assert.equal(g.action.id, 'altar'); g.use(); assert.equal(q.heal ? S.s.hp === S.d.hp : S.s.hp < hp && S.s.hp > hp * 0.7, true); for (const k in q.mod) assert.equal(g.run.mod[k], q.mod[k]); const was = S.s.hp; g.use(); assert.equal(S.s.hp, was); g.toYard(); g.start(2); assert.equal(g.props.altars.some(a => a.used), false); }
  const { game: g, state: S } = make(hero(20, 2)); g.start(2); g.props.altars = [{ x: g.hero.x, z: g.hero.z, kind: 'fury' }]; S.s.hp = 3; g.use(); assert.equal(S.s.hp, 3); assert.equal(g.run.mod.atk <= 1.0001, true);
});
run('особое испытание: две волны и сундук; не успел — враги исчезают', ({ make, hero, BAL }) => {
  for (const win of [true, false]) { const { game: g, state: S } = make(hero(20, 2)); g.start(2); S.s.hp = S.d.hp = 1e9; const r = g.map.rooms.find(q => q.type === 'fight'); g.units = []; g.props.traps = []; g.chests = []; [g.hero.x, g.hero.z] = [r.x, r.z]; g.props.altars = [{ x: r.x, z: r.z, room: r, kind: 'trial', wave: 0 }]; g.use(); const mine = () => g.foes().filter(f => f.altar); assert.equal(mine().length, 3);
    if (win) { for (let k = 0; k < 2; k++) { for (const u of mine()) { u.mood = 'haste'; g.strike(u, 1e9); } step(g, 0.1); } assert.equal(g.chests.length, 1); assert.equal(g.chests[0].rich, true); } else { S.d.atk = 0; g.props.altars[0].t = 0.1; step(g, 0.3); assert.equal(mine().length, 0); assert.equal(g.chests.length, 0); } g.use(); assert.equal(mine().length, 0); }
});
run('мимик и золотой падальщик: награда за победу, теней не оставляют', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(20, 2)); g.start(2); g.units = []; g.chests = [{ x: g.hero.x, z: g.hero.z, lid: 0, open: false, mimic: true }]; step(g, 0.05); assert.equal(g.chests.length, 0); const m = g.foes().find(f => f.kind === 'mimic'); assert.ok(m); const items = g.run.items.length; g.strike(m, 1e9); assert.equal(g.run.items.length, items + 2); assert.ok(m.corpse < 0.1);
  const u = g.spawn('golden', 20, g.hero.x + 1, g.hero.z, { rank: 2 }); u.state = 'chase'; const gold = S.s.gold; g.strike(u, 1e9); assert.ok(S.s.gold > gold + 300); const v = g.spawn('golden', 20, g.hero.x + 1, g.hero.z, { rank: 2 }); v.state = 'chase'; const now = S.s.gold; g.hero.x -= 1; S.s.hp = S.d.hp = 1e9; step(g, 27); assert.ok(!g.units.includes(v)); assert.equal(S.s.gold, now);
});
run('красный портал: появляется после четвёртого портала, не выпускает до снятия печатей, победа его закрывает', ({ make, hero, rooms, State, upto }) => {
  const { game: g, state: S } = make(hero(20, 2)); upto(S.s, 'ash'); for (let i = 0; i < 3; i++) S.cleared(2); assert.equal(S.s.red, null); S.cleared(2); assert.equal(S.s.red, 2); S.save(); assert.equal(new State(() => {}).s.red, 2);
  g.start(2, false, true); const run = g.run; assert.equal(run.boss.K.name, 'Багровый Палач'); assert.ok(run.seals >= 2); assert.equal(rooms.trapped(run), true); const seal = g.map.doors.find(d => d.kind === 'seal'); assert.ok(seal.hp > 0); for (const u of g.foes().filter(f => f.bearer)) { u.mood = 'haste'; g.strike(u, 1e9); } assert.equal(seal.hp, 0); assert.equal(rooms.trapped(run), false);
  const items = run.items.length; for (let i = 0; i < 60 && run.boss.hp > 0; i++) { run.boss.state = 'chase'; run.boss.cd = 9; g.strike(run.boss, 1e12, { heavy: true }); S.s.hp = S.d.hp; step(g, 0.1); } assert.equal(run.done, true); assert.equal(S.s.red, null); assert.equal(S.s.count.red, 1); assert.ok(run.items.length >= items + 4); assert.ok(S.s.titles.includes('red'));
});
run('поражение в красном портале забирает половину добычи захода и ничего кроме', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(20, 2)); S.s.red = 2; S.s.gold = 1000; const before = S.s.inv.map(i => i.id), lvl = S.s.lvl; g.start(2, false, true); S.s.gold += 400; g.run.gold = 400; for (let i = 0; i < 4; i++) g.loot(2); g.hurt(1e9, 0, 0); assert.equal(S.s.gold, 1200); assert.ok(before.every(id => S.item(id))); assert.ok(S.s.inv.length >= before.length + 2); step(g, 3); assert.deepEqual([g.run, S.s.red, S.s.lvl], [null, 2, lvl]);
});
run('оценка: от S до D, премия и рекорд — один раз', ({ make, hero, rooms }) => {
  const run = o => rooms.score({ t: 300, max: 400, hurt: 0, slain: 10, total: 10, ...o }, 100); assert.equal(run({}), 'S'); assert.equal(run({ t: 0, hurt: 1000, slain: 0 }), 'D'); assert.ok(run({ hurt: 150 }) > 'A' || run({ hurt: 150 }) === 'A');
  const { game: g, state: S, log } = make(hero(10, 1)); g.start(1); S.check(); Object.assign(g.run, { done: true, gold: 1000, slain: 99, total: 1 }); const gold = S.s.gold; g.toYard(); assert.equal(S.s.gold, gold + 500); assert.equal(S.s.best[1], 5); assert.equal(log.filter(q => q[0] === 'result').length, 1); g.toYard(); assert.equal(S.s.gold, gold + 500); g.start(1); g.toYard(); assert.equal(log.filter(q => q[0] === 'result').length, 1);
});
run('старое сохранение без оценок и красного портала открывается, чужие значения отбрасываются', ({ State, storage }) => {
  storage(); const a = new State(() => {}); a.s.lvl = 9; a.s.rank = 1; delete a.s.best; delete a.s.red; delete a.s.count.red; a.save(); const b = new State(() => {}).s; assert.deepEqual([b.lvl, b.best, b.red, b.count.red], [9, [0, 0, 0, 0, 0, 0], null, 0]); a.s.best = [9, -2, 'x']; a.s.red = 4; a.save(); const c = new State(() => {}).s; assert.deepEqual([c.best, c.red], [[5, 0, 0, 0, 0, 0], null]);
});
run('тень хозяина красного портала сохраняется и встаёт в строй', ({ make, hero, State, DATA }) => {
  const { game: g, state: S } = make(hero(20, 2)); const t = S.addShadow({ kind: 'boss7', lvl: 20, K: DATA.BOSSES[7] }, 2); assert.equal(t.boss, 7); S.s.squad = [t.id]; S.save(); assert.equal(new State(() => {}).s.shadows.find(q => q.boss === 7).name, 'Багровый Палач'); g.summon(); assert.equal(g.allies()[0].K.name, 'Багровый Палач'); step(g, 1);
});
run('автоигрок проходит красные порталы всех рангов', ({ storage, make, hero, play, seed, DATA }) => {
  for (let rank = 0; rank < 6; rank++) { storage(); seed(300 + rank); const { game: g, state: S } = make(hero(DATA.RANK_LEVEL[rank] + 5, rank, { shades: rank && 2 + rank })); S.s.red = rank; g.start(rank, false, true); assert.equal(play(g).end, 'clear', `ранг ${rank}`); assert.equal(S.s.red, null); }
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
run('тень растёт, сама не возвышается и не обгоняет героя больше чем на 5', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(12)); const t = S.addShadow(foe(g), 0); S.shadowXp(t, 1e7); assert.deepEqual([t.lvl, t.grade], [17, 0]);
  const n = S.s.shadows.length; S.dissolve(t.id); S.dissolve(t.id); assert.equal(S.s.shadows.length, n - 1); assert.equal(S.s.squad.length, 0);
});

const ripe = (S, t, BAL) => { const A = BAL.SHADOW, g = t.grade + 1; S.s.lvl = Math.max(S.s.lvl, 60); t.lvl = A.lvl[g]; S.s.ess = A.ess[g]; S.s.cores = A.core[g]; t.kills = A.kills[g]; t.wins = A.wins[g]; };
run('эволюция: нужны все условия сразу, цена списывается один раз, ступеней пять', ({ make, hero, shadows, BAL, DATA }) => {
  const { game: g, state: S } = make(hero(20, 2)), t = S.addShadow(foe(g), 0); assert.equal(DATA.GRADES.length, 5);
  for (let k = 1; k < 5; k++) { ripe(S, t, BAL); const list = shadows.needs(S.s, t); for (const [obj, key] of [[t, 'lvl'], [S.s, 'ess'], [S.s, 'cores'], [t, 'kills'], [t, 'wins']]) { if (!obj[key]) continue; obj[key]--; assert.equal(S.evolve(t.id), false, `${k} ${key}`); obj[key]++; } assert.ok(list.length >= 2); const was = shadows.traits(t, S.d, S.s.lvl); assert.equal(S.evolve(t.id), true); assert.deepEqual([t.grade, S.s.ess, S.s.cores], [k, 0, 0]); const now = shadows.traits(t, S.d, S.s.lvl); assert.ok(now.hp > was.hp && now.atk > was.atk && now.def > was.def && now.speed > was.speed); assert.equal(S.evolve(t.id), false); }
  assert.equal(shadows.needs(S.s, t), null); assert.equal(S.s.count.evolve, 4); assert.ok(S.s.titles.includes('legion')); assert.ok(t.rank <= 5);
});
run('извлечение: шанс зависит от ранга, уровня, навыка и восприятия; особых не подчинить', ({ make, hero, shadows, DATA }) => {
  const { state: S } = make(hero(20, 2)), f = (o = {}) => ({ K: DATA.FOES.orc, grade: 0, rank: 1, lvl: 20, ...o }), c = (o, d = S.d, l = 1) => shadows.chance(f(o), d, l, 20);
  assert.ok(c({ rank: 5 }) < c({})); assert.ok(c({ lvl: 30 }) < c({})); assert.ok(c({ grade: 1 }) < c({})); assert.ok(c({}, S.d, 4) > c({})); assert.ok(c({}, { ...S.d, extract: 0.3 }) > c({})); assert.ok(c({ lvl: 900 }) > 0 && c({}, { ...S.d, extract: 9 }) < 1);
  for (const K of [DATA.FOES.mimic, DATA.FOES.golden, DATA.BOSSES[5], DATA.BOSSES[6]]) assert.equal(c({ K }), 0); assert.equal(c({ K: DATA.BOSSES[0] }), 1);
});
run('неудачное извлечение оставляет эссенцию, элитного можно попробовать дважды', ({ make, hero, BAL }) => {
  const { game: g, state: S } = make(hero(20, 2)); S.s.shadows = []; S.s.squad = []; S.d.extract = -9; const real = Math.random, u = g.spawn('goblin', 20, g.hero.x + 1, g.hero.z, { rank: 2, grade: 1 }); u.mood = 'haste'; g.strike(u, 1e9); const e = S.s.ess; Math.random = () => 0.999; g.call(1); assert.equal(S.s.ess, e + BAL.SHADOW.failEss); assert.ok(u.corpse > 1); g.call(1); assert.ok(u.corpse < 0.1); assert.equal(S.s.ess, e + 2); g.call(1); assert.equal(S.s.ess, e + 2); Math.random = real; assert.equal(S.s.shadows.length, 0);
});
run('развитие за эссенцию, растворение, хранилище больше отряда и растёт от навыка', ({ make, hero, shadows, BAL }) => {
  const { game: g, state: S } = make(hero(20, 2)), t = S.addShadow(foe(g), 0), lvl = t.lvl; S.s.ess = 0; assert.equal(S.train(t.id), false); S.s.ess = 100; assert.equal(S.train(t.id), true); assert.equal(t.lvl, lvl + 1); assert.ok(S.s.ess < 100); t.lvl = S.s.lvl + BAL.SHADOW.ahead; assert.equal(S.train(t.id), false);
  const e = S.s.ess, m = shadows.melt(t); S.dissolve(t.id); assert.equal(S.s.ess, e + m); const n = S.d.store; assert.ok(n > S.d.squad); S.s.skills.store = 5; S.refresh(); assert.equal(S.d.store, n + 20);
});
run('командир: только со ступени «Командир» и только из отряда, усиливает всех', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(20, 2)), t = S.addShadow(foe(g), 1); assert.equal(S.lead(t.id), false); t.grade = 2; const was = S.d.army; assert.equal(S.lead(t.id), true); assert.ok(S.d.army > was); S.toggleSquad(t.id); assert.equal(S.s.chief, null); assert.equal(S.d.army, was); assert.equal(S.lead(t.id), false);
});
const troop = ({ make, hero, DATA }, kinds, lvl = 20, grade = 1) => { const { game: g, state: S } = make(hero(lvl, 2)); S.s.shadows = []; S.s.squad = []; S.d.squad = 8; const list = kinds.map(k => { const b = k.startsWith('boss'), t = S.addShadow({ kind: k, lvl: lvl * 1.4, K: b ? DATA.BOSSES[+k.slice(4)] : DATA.FOES[k] }, grade); if (!S.s.squad.includes(t.id)) S.s.squad.push(t.id); return t; }); g.start(2); g.props.traps = []; const r = g.map.rooms.find(q => q.type === 'boss'); g.units = g.units.filter(u => u.side === 'ally'); g.run.boss = null; [g.hero.x, g.hero.z] = [r.x, r.z]; for (const a of g.allies()) { a.x = r.x + 1; a.z = r.z; } S.s.hp = S.d.hp = 1e9; const enemy = (x, z, kind = 'orc') => { const u = g.spawn(kind, 20, r.x + x, r.z + z, { room: r, rank: 2 }); u.max = u.hp = 1e7; u.state = 'chase'; u.stun = 99; return u; }; return { g, S, r, list, enemy }; };
run('приказы: каждый меняет поведение отряда', t => {
  const { g, S, r, enemy } = troop(t, ['wolf', 'orc']), a = g.allies()[0], near = enemy(2, 0), far = enemy(-5, 3); const aim = k => { g.command(k); assert.equal(S.s.order, k); for (const u of g.allies()) { u.state = 'chase'; u.pick = 0; } step(g, 0.05); return g.allies().map(u => u.target); };
  assert.ok(aim('free').every(Boolean)); g.strike(far, 1); assert.ok(aim('focus').every(q => q === far)); near.target = g.hero; assert.ok(aim('guard').every(q => q === near)); assert.ok(aim('follow').every(q => q === null));
  g.command('hold'); const post = [...g.post]; near.hp = far.hp = 0; near.gone = far.gone = true; g.hero.x = r.x - 5; step(g, 3); assert.ok(Math.hypot(a.x - post[0], a.z - post[1]) < 3); g.command('follow'); step(g, 3); assert.ok(Math.hypot(a.x - g.hero.x, a.z - g.hero.z) < 3); assert.equal(g.command('нет'), false);
});
run('отступление прячет отряд и не лечит мгновенно; погибшие не возвращаются раньше срока', t => {
  const { g, S } = troop(t, ['wolf', 'orc']), [a, b] = g.allies(), id = a.shadow.id; a.hp = a.max * 0.2; g.give({ x: 0, z: 0, yaw: 0, side: 'foe' }, b, 1e9); g.command('back'); assert.equal(g.allies().length, 0); step(g, 1); g.command('free'); assert.equal(g.allies().length, 1); const c = g.allies()[0]; assert.equal(c.shadow.id, id); assert.ok(c.hp < c.max * 0.35 && c.hp > c.max * 0.15); g.command('back'); step(g, 13); assert.equal(g.allies().length, 0); g.command('free'); assert.equal(g.allies().length, 2); assert.ok(S.s.squad.length === 2);
});
run('у каждой тени есть навык и история, навыки срабатывают без сбоев', t => {
  const { DATA, shadows, army } = t, kinds = [...new Set(DATA.DUNGEONS.flatMap(D => D.foes)), ...DATA.BOSSES.map((b, i) => b.noShadow ? null : 'boss' + i).filter(Boolean)]; assert.ok(kinds.length >= 17);
  for (const k of kinds) { t.storage(); const { g, S, list, enemy } = troop(t, [k], 20, 2), q = shadows.skillOf(list[0]); assert.ok(DATA.SHADE_SKILLS[k], k); assert.ok(DATA.SHADE_LORE[k], k); assert.ok(shadows.origin(list[0]).length > 30); const u = g.allies()[0], e = enemy(2, 0); S.s.hp = S.d.hp * 0.5; u.sk = 0; let cast = false; for (let i = 0; i < 240 && !cast; i++) { step(g, 1 / 30); if (u.sk > 2) cast = true; } assert.ok(cast, `${k}: ${q.name}`); step(g, 1); assert.ok([u.x, u.z, e.hp].every(Number.isFinite)); }
  assert.ok(army.guarded({ trait: { def: 0.2 }, tough: 1 }) < army.guarded({ trait: { def: 0.2 } }));
});
run('армия не побеждает стража за стоящего героя', t => {
  const { BAL } = t; for (const [lvl, rank] of [[20, 2], [52, 5]]) { t.storage(); const { g, S } = troop(t, ['boss1', 'boss2', 'boss3', 'golem', 'orc', 'demon', 'wolf', 'knight'], lvl, rank > 3 ? 4 : 2); g.start(rank); const b = g.run.boss; g.units = g.units.filter(u => u === b || u.side === 'ally'); g.props.traps = []; [g.hero.x, g.hero.z] = [b.room.x, b.room.z + 3]; for (const a of g.allies()) { a.x = b.room.x + 1; a.z = b.room.z + 2; } b.state = 'chase'; let time = 0; for (; time < 60 && b.hp > 0 && g.run; time += 0.5) { S.s.hp = S.d.hp; step(g, 0.5); } assert.ok(b.hp > b.max * 0.3, `ранг ${rank}: осталось ${b.hp / b.max}`); } assert.ok(BAL.SHADOW.lazyHit < 1);
});
run('в испытании ранга приказы не вызывают теней', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(20, 2)); S.addShadow(foe(g), 0); g.start(2, true); assert.equal(g.command('back'), false); assert.equal(g.command('free'), false); assert.equal(g.allies().length, 0);
});

// ---------- город и гильдии ----------
run('контракты: за год у каждой гильдии есть выполнимые, номер всегда даёт одно и то же, чужой номер не подходит', ({ guilds, DATA }) => {
  const seen = new Set(); for (let d = 20000; d < 20365; d++) for (const g in DATA.GUILDS) for (const i of [0, 1]) for (const rank of [0, 3, 5]) { const c = guilds.spec(`d${d}.${g}.${i}`, rank); assert.ok(c && c.need > 0 && c.gold > 0 && c.rep > 0 && !/[#@]/.test(c.text), JSON.stringify(c)); assert.deepEqual(guilds.spec(c.id, rank), c); if (!rank) assert.notEqual(c.key, 'extract'); seen.add(c.key.split(':')[0]); if (i) assert.notEqual(c.text, guilds.spec(`d${d}.${g}.0`, rank).text); }
  assert.ok(seen.size >= 12); for (const bad of ['', 'x1.coin.0', 'd1.никто.0', 'd1.coin.2', 'w5.coin.1', 'd-1.coin.0', 'd1.coin.0 ']) assert.equal(guilds.spec(bad, 0), null, bad);
});
run('контракт: считается с момента взятия, сдаётся один раз, больше четырёх не взять', ({ make, hero, guilds }) => {
  const { state: S } = make(hero(20, 2)), s = S.s; s.count.kill = 500; const list = guilds.offers(s); assert.equal(list.length, 12); for (const c of list.slice(0, 6)) S.accept(c.id); assert.equal(s.work.active.length, 4); assert.equal(S.accept(list[0].id), false);
  const c = guilds.active(s)[0]; assert.equal(c.have, 0); assert.equal(S.claim(c.id), null); const add = n => { if (c.key.startsWith('rank:')) s.cleared[+c.key.slice(5)] += n; else s.count[c.key] += n; }; add(c.need - 1); assert.equal(S.claim(c.id), null); add(1); const gold = s.gold, rep = s.rep[c.guild]; assert.ok(S.claim(c.id)); assert.ok(s.gold >= gold + c.gold); assert.equal(s.rep[c.guild], rep + c.rep); const now = s.gold; assert.equal(S.claim(c.id), null); assert.equal(S.accept(c.id), false); assert.equal(s.gold, now); assert.equal(s.count.contract, 1); assert.equal(guilds.offers(s).some(q => q.id === c.id), false);
  const other = s.work.active[0].id; assert.equal(S.abandon(other), true); assert.equal(guilds.offers(s).some(q => q.id === other), true); assert.equal(S.abandon(other), false);
});
run('календарь: неделя с понедельника; часы назад не дают новых наград и не запирают старые', ({ make, hero, guilds }) => {
  const mon = guilds.dayOf(new Date(2026, 11, 28)); assert.equal(guilds.weekOf(mon), guilds.weekOf(mon - 1) + 1); assert.equal(guilds.weekOf(mon), guilds.weekOf(mon + 6)); assert.deepEqual([guilds.turn(null, 5), guilds.turn(4, 5), guilds.turn(5, 5), guilds.turn(6, 5), guilds.turn(40, 5)], ['new', 'new', 'same', 'same', 'back']);
  const { state: S } = make(hero(20, 2)), s = S.s, day = guilds.dayOf(); s.work.done = [`d${s.work.day}.coin.0`]; guilds.roll(s, day - 1); assert.equal(s.work.done.length, 1); guilds.roll(s, day - 60); assert.equal(s.work.done.length, 1); assert.equal(s.work.day, day - 60); guilds.roll(s, day - 59); assert.equal(s.work.done.length, 0);
  s.daily.done = true; const far = new Date(Date.now() + 40 * 864e5); s.daily.date = `${far.getFullYear()}-${far.getMonth() + 1}-${far.getDate()}`; S.daily(); assert.equal(s.daily.done, true); const old = new Date(Date.now() - 2 * 864e5); s.daily.date = `${old.getFullYear()}-${old.getMonth() + 1}-${old.getDate()}`; S.daily(); assert.equal(s.daily.done, false);
});
run('задание недели платит один раз, новая неделя начинает счёт заново', ({ make, hero, guilds, BAL, story }) => {
  const { state: S } = make(hero(20, 2)), s = S.s; s.told.push(...story.CHAPTERS.flatMap(c => c.side.map((_, i) => `${c.id}.${i}`))); for (const [k, n] of Object.entries(BAL.GUILD.week)) s.count[k] += n; const cores = s.cores; S.check(); assert.equal(s.cores, cores + 2); S.check(); assert.equal(s.cores, cores + 2); guilds.roll(s, s.work.day + 7); assert.equal(s.work.paid, false); assert.ok(guilds.weekly(s).every(q => q.have === 0)); S.check(); assert.equal(s.cores, cores + 2);
});
run('репутация: уровни, подарки один раз, титул и артефакт, бонус к показателям', ({ make, hero, guilds, BAL, DATA }) => {
  const { state: S } = make(hero(20, 2)), s = S.s, atk = S.d.atk; let gifts = 0; for (let i = 0; i < 60; i++) { s.work.active = [{ id: `d${20000 + i}.blades.0`, rank: 0, from: 0 }]; for (const k in s.count) s.count[k] += 500; s.cleared[0] += 9; const c = S.claim(`d${20000 + i}.blades.0`); assert.ok(c); gifts += c.gifts.length; }
  assert.equal(guilds.level(s, 'blades'), 5); assert.equal(gifts, 5); assert.ok(s.titles.includes('g_blades')); assert.equal(s.inv.filter(i => i.uq === 'g_blades').length, 1); assert.ok(S.d.atk > atk * 1.04); assert.equal(guilds.nextStep(s, 'blades'), null); assert.equal(DATA.UNIQUES.g_blades.test({ rep: { blades: BAL.GUILD.steps[5] - 1 } }), false);
});
run('лавки: перепродать с выгодой нельзя ни на одном ранге даже с полной скидкой', ({ make, hero, town, DATA, BAL }) => {
  for (let rank = 0; rank < 6; rank++) { const { state: S } = make(hero(50, rank)), s = S.s; s.rep.coin = 1e6; for (let i = 0; i < 40; i++) { s.stock.day = null; for (const it of S.stock()) assert.ok(town.price.gear(s, it) > S.worth(it) * 2); } for (const tier of ['rare', 'epic']) { const c = town.price.craft(s, tier), it = { rank, rar: BAL.TOWN.craft[tier].rar, up: 0 }; assert.ok(c.gold > S.worth(it), `${rank} ${tier}`); assert.ok(c.ore > 1 + it.rar * 2 + rank); } }
});
run('лавки: без денег и с полной сумкой ничего не продадут, товар уходит с прилавка', ({ make, hero, town }) => {
  const { state: S } = make(hero(20, 2)), s = S.s; s.gold = 0; s.ore = 0; const [a] = S.stock(); assert.equal(S.buy(a.id), null); for (const k of ['potion', 'herb', 'ore']) assert.equal(S.goods(k), false); assert.equal(S.craft('weapon', 0, 'rare'), null); s.gold = 1e7; s.ore = 1e4; s.cores = 9; const n = s.stock.items.length; assert.equal(S.buy(a.id), a); assert.equal(S.buy(a.id), null); assert.equal(s.stock.items.length, n - 1); assert.equal(S.stock().length, n - 1);
  const made = S.craft('off', 1, 'epic'); assert.deepEqual([made.slot, made.type, made.rar, made.rank], ['off', 1, 3, 2]); for (const bad of [['relic', 0, 'rare'], ['weapon', 99, 'rare'], ['weapon', 0, 'uniq'], ['нос', 0, 'rare']]) assert.equal(S.craft(...bad), null); while (s.inv.length < 60) s.inv.push(S.makeItem(0)); const gold = s.gold; assert.equal(S.craft('weapon', 0, 'rare'), null); assert.equal(S.buy(S.stock()[0].id), null); assert.equal(s.gold, gold); s.potions = 5; assert.equal(S.goods('potion'), false); assert.equal(town.goods(s, 'луна', 5), false);
});
run('настои: не больше двух, действуют два портала, усиливаются один раз, испытание не тратит', ({ make, hero, BAL }) => {
  const { game: g, state: S } = make(hero(20, 2)), s = S.s; Object.assign(s, { herb: 100, gold: 1e5, cores: 5 }); const base = S.d.atk; assert.equal(S.brew('power'), true); const one = S.d.atk; assert.ok(one > base * 1.05); assert.equal(S.brew('power'), false); assert.equal(S.brew('wind'), true); assert.equal(S.brew('stone'), false); assert.equal(S.strengthen('power'), true); assert.ok(S.d.atk > one); assert.equal(S.strengthen('power'), false); assert.equal(s.cores, 4);
  g.start(2, true); g.toYard(); assert.equal(s.tonics.power.n, BAL.TOWN.tonicRuns); g.start(0); g.toYard(); assert.equal(s.tonics.power.n, 1); g.start(0); g.toYard(); assert.deepEqual(s.tonics, {}); assert.equal(S.d.atk, base); delete s.skills.call; assert.equal(S.brew('dusk'), false); assert.equal(S.brew('essence'), false); s.potions = 0; assert.equal(S.brew('potion'), true); assert.equal(s.potions, 1);
});
run('город: до каждого жителя, портала и дороги домой можно дойти, врагов нет', ({ make, hero, city, DATA }) => {
  const { game: g } = make(hero(20, 2)); assert.equal(g.travel(true), true); assert.equal(g.map.city, true); assert.equal(g.foes().length, 0); const m = g.map, step1 = 0.25, key = (x, z) => Math.round(x / step1) + ',' + Math.round(z / step1), seen = new Set([key(...m.start)]), q = [m.start]; while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a * step1, nz = z + b * step1, k = key(nx, nz); if (seen.has(k)) continue; const [mx, mz] = m.move(nx, nz, x, z); if (Math.hypot(mx - nx, mz - nz) > 0.05) continue; seen.add(k); q.push([nx, nz]); } }
  const reach = (x, z, r) => [...seen].some(k => { const [i, j] = k.split(',').map(Number); return Math.hypot(i * step1 - x, j * step1 - z) < r; }); for (const p of city.PEOPLE) { assert.ok(p.shop in DATA.SHOPS); assert.ok(reach(p.x, p.z, 1.7), p.shop); } assert.ok(reach(...city.ARCH, 2)); assert.ok(reach(...city.ROAD, 1)); for (const w of city.WALKERS) for (let t = 0; t < 60; t += 0.5) { const p = city.walker(w, t); assert.ok(m.open(p.x, p.z) && [p.x, p.z, p.yaw].every(Number.isFinite)); }
  for (const p of city.PEOPLE) { [g.hero.x, g.hero.z] = [p.x, p.z + 1.4]; step(g, 0.05); assert.equal(g.action?.shop, p.shop); }
});
run('из портала возвращаются туда, откуда вошли; прорыв — во двор; из портала в город не уйти', ({ make, hero }) => {
  const { game: g, state: S } = make(hero(20, 2)); [g.hero.x, g.hero.z] = [3, 8.6]; step(g, 0.05); assert.equal(g.action.id, 'city'); g.travel(true); g.start(0); assert.equal(g.travel(true), false); g.toYard(); assert.equal(g.map.city, true); g.start(1); g.run.t = 0.01; step(g, 0.1); assert.ok(!g.map.city); assert.equal(g.siege, 1); assert.equal(g.travel(true), false); S.s.breach = null; g.siege = null; g.travel(true); g.travel(false); assert.ok(!g.map.city);
});
run('экраны лавок и гильдий рисуются без пустых мест', ({ make, hero, townui, DATA }) => {
  for (const [lvl, rank] of [[1, 0], [30, 3], [60, 5]]) { const { game: g, state: S } = make(hero(lvl, rank)); const ui = { S, act: { game: () => g, sound: { coin() {} } }, make: { slot: 'weapon', type: 0 }, thing: () => '', loot() {} }; for (const c of ['coin', 'hunt']) S.accept(`d${S.s.work.day}.${c}.0`); g.travel(true); for (const place in DATA.SHOPS) { ui.place = place; const html = townui.shop(ui); assert.ok(html.length > 300); assert.ok(!/undefined|NaN|\[object|null/.test(html), place + html.match(/.{40}(undefined|NaN|\[object|null).{40}/)?.[0]); } const html = townui.guilds(ui); assert.ok(!/undefined|NaN|\[object|null/.test(html)); }
});
run('сохранение города: всё возвращается, подделки отбрасываются', ({ make, hero, State }) => {
  const { state: S } = make(hero(20, 2)), s = S.s; Object.assign(s, { herb: 30, gold: 1e5 }); S.stock(); S.brew('power'); S.accept(`d${s.work.day}.coin.0`); s.rep.hunt = 260; S.save(); const was = JSON.parse(JSON.stringify(s)); assert.deepEqual(new State(() => {}).s, was);
  Object.assign(s, { herb: -5, tonics: { power: { n: 99, x: 7 }, wind: { n: 1 }, stone: { n: 1 }, хак: { n: 1 } }, rep: { hunt: -4, coin: 'много' }, stock: { day: 'вчера', items: [{ id: s.inv[0]?.id ?? 1, slot: 'weapon' }, null] } }); s.work = { day: -1, active: [{ id: `d5.coin.0`, rank: 5, from: -100 }, { id: 'd5.coin.0' }, { id: 'взлом' }], done: ['взлом'], from: null, paid: 'да' }; S.save(); const n = new State(() => {}).s; assert.equal(n.herb, 0); assert.deepEqual(n.tonics.power, { n: 2, x: 2 }); assert.equal(Object.keys(n.tonics).length, 2); assert.deepEqual([n.rep.hunt, n.rep.coin], [0, 0]); assert.equal(n.work.active.length, 1); assert.ok(n.work.active[0].rank <= n.rank && n.work.active[0].from >= 0); assert.deepEqual(n.work.done, []);
});

// ---------- сюжет, события, секреты ----------
run('кампания: десять глав, у каждой сцена, задания, дополнительные задания и особый противник', ({ story, tale, DATA }) => {
  assert.equal(story.CHAPTERS.length, 10); const ids = tale.ORDER; assert.equal(new Set(ids).size, ids.length); for (const q of DATA.STORY) assert.ok(ids.includes(q.id), q.id); const boss = new Set();
  for (const c of story.CHAPTERS) { assert.ok(c.lines.length >= 4 && c.main.length && c.side.length >= 2); assert.ok(c.foe in story.NEMESES || DATA.BOSSES[+c.foe.slice(4)]); boss.add(c.foe); for (const id of c.main) { const q = tale.step(id); assert.ok(q.name && q.text && q.xp > 0 && q.gold > 0); } }
  assert.equal(boss.size, 10); const talk = [...story.CHAPTERS, story.FINALE, story.ZERO, ...Object.values(story.TALKS).flatMap(t => t.topics)]; for (const c of talk) for (const [who, text] of [...c.lines, ...(c.ask ?? []).flatMap(a => a.say)]) { assert.ok(who in story.WHO, who); assert.ok(text.length > 1 && !/[<>]/.test(text)); }
  for (const t of Object.values(story.TALKS)) assert.ok(t.shop in DATA.SHOPS); for (const q of Object.values(story.NEMESES)) assert.ok(DATA.FOES[q.kind]);
});
run('сюжет проходится от начала до конца, каждая награда — один раз', ({ make, tale, story, DATA }) => {
  const { state: S, game: g, log } = make(), s = S.s; s.awake = true; const seen = []; const scenes = () => { for (let c = tale.pending(s); c; c = tale.pending(s)) { seen.push(c.id); tale.finish(s, c.id, 0); S.check(); } }; scenes(); assert.deepEqual(seen, ['c1']);
  const act = { wake: () => { s.count.kill = 5; }, first: () => S.cleared(0), raise: () => S.addShadow(foe(g), 0), reg: () => { s.heard.push('edrik.reg'); }, den: () => { s.rank = 1; S.cleared(1); }, class: () => { s.lvl = 12; }, squad: () => { S.d.squad = 5; for (let i = 0; i < 3; i++) S.addShadow(foe(g), 0); }, thunder: () => { s.rank = 2; S.cleared(2); }, red: () => { assert.equal(s.red, 2); S.cleared(2, true); }, ash: () => { s.rank = 3; S.cleared(3); }, lord: () => { s.count.extract = 12; }, throne: () => { assert.equal(tale.arena(s).boss, 9); s.book.boss9 = 1; }, ancient: () => { s.rank = 4; S.cleared(4); }, rift: () => { s.count.rift = 1; }, last: () => { s.rank = 5; S.cleared(5); }, truth: () => { assert.equal(tale.arena(s).boss, 10); s.book.boss10 = 1; } };
  for (const id of tale.ORDER) { assert.equal(tale.current(s), id); act[id](); S.check(); assert.ok(s.told.includes(id), id); scenes(); }
  assert.equal(tale.current(s), null); assert.deepEqual(seen, [...story.CHAPTERS.map(c => c.id), 'end']); assert.equal(s.lord, true); assert.equal(s.flags.end, 0); assert.ok(s.titles.includes('end0') && s.titles.includes('saga')); assert.ok(!s.titles.includes('end1')); assert.equal(s.story, DATA.STORY.length);
  const done = log.filter(q => q[0] === 'notify' && /: выполнено/.test(q[2])); assert.equal(done.length, tale.ORDER.length); const gold = s.gold, told = s.told.length; S.check(); S.check(); assert.deepEqual([s.gold, s.told.length], [gold, told]);
});
run('старое сохранение: пройденные главы остаются, награды не повторяются, сцены ждут в летописи', ({ storage, State, DATA, tale }) => {
  for (let n = 0; n <= 10; n++) { storage(); const a = new State(() => {}).s; Object.assign(a, { lvl: 40, rank: 4, awake: true, story: n, cls: n > 3 ? 'mage' : null, lord: n > 7, cleared: [3, 2, 1, 0, 0, 0] }); for (const k of ['told', 'seen', 'heard', 'flags', 'book', 'secrets', 'ev']) delete a[k]; delete a.count.event; delete a.count.rift; localStorage.setItem(KEY, JSON.stringify(a));
    const got = [], S = new State((k, v) => got.push(v)), s = S.s; assert.deepEqual(s.told, DATA.STORY.slice(0, n).map(q => q.id)); assert.equal(s.cls, a.cls); assert.equal(s.lord, a.lord); assert.equal(s.book.boss0, 3); assert.ok(tale.scenes(s).filter(c => !s.seen.includes(c.id)).length <= 1); const count = () => new Set(s.told).size === s.told.length; S.check(); assert.ok(count()); for (const q of DATA.STORY.slice(0, n)) assert.ok(!got.some(v => String(v).startsWith(q.name + ': выполнено')), q.name); }
});
run('выбор запоминается один раз, повтор сцены его не меняет', ({ make, hero, tale, upto }) => {
  const { state: S } = make(hero(30, 3)), s = S.s; upto(s, 'thunder'); s.seen = s.seen.filter(k => k !== 'c5'); assert.equal(tale.pending(s).id, 'c5'); tale.finish(s, 'c5', 1); assert.equal(s.flags.seek, 0); tale.finish(s, 'c5', 0); assert.equal(s.flags.seek, 0); assert.equal(tale.finish(s, 'c9', 0), null); assert.ok(!s.flags.end);
});
run('разговоры открываются по главам, подарок — один раз', ({ make, hero, tale, story, upto }) => {
  const { state: S } = make(hero(30, 3)), s = S.s; upto(s, 'reg'); assert.ok(tale.topics(s, 'guild').some(t => t.id === 'edrik.reg')); assert.equal(tale.hear(s, 'edrik.sorry'), null); assert.ok(!s.heard.includes('edrik.sorry')); assert.equal(tale.hear(s, 'нет.нет'), null); upto(s, 'last'); const cores = s.cores; assert.deepEqual(tale.hear(s, 'edrik.sorry'), { cores: 2 }); assert.equal(tale.hear(s, 'edrik.sorry'), null); assert.equal(s.cores, cores + 2);
  upto(s, 'reg'); s.count.kill = 9; s.told = s.told.filter(k => k !== 'reg'); tale.hear(s, 'edrik.reg'); S.check(); assert.ok(s.told.includes('reg')); assert.deepEqual(Object.keys(story.TALKS).length, 4);
});
run('особый противник главы ждёт в своём портале, после победы не возвращается', ({ make, hero, tale, upto }) => {
  const { game: g, state: S } = make(hero(30, 3)); upto(S.s, 'ash'); g.start(3); assert.equal(g.run.foe, 'n6'); const u = g.units.find(q => q.nem === 'n6'); assert.equal(u.K.name, 'Сэр Аврен, Последний Щит'); assert.equal(g.units.filter(q => q.nem).length, 1); u.mood = 'haste'; u.shield = 0; g.strike(u, 1e9, { magic: true }); assert.equal(S.s.book.n6, 1); g.toYard(); g.start(3); assert.equal(g.run.foe, undefined); assert.equal(tale.nemesis(S.s, 5), null);
});
run('события: расписание по часам одно и то же, все виды встречаются, до третьей главы тихо', ({ make, hero, events, DATA, upto }) => {
  const { state: S } = make(hero(50, 5)), s = S.s; upto(s, 'last'); const seen = {}, t0 = new Date(2027, 0, 4, 0, 30).getTime(); for (let i = 0; i < 400; i++) { const d = new Date(t0 + i * 3 * 36e5); s.ev = { slot: null, done: false, told: false }; const e = events.now(s, d), again = events.now(s, new Date(d.getTime() + 36e5)); assert.equal(e?.id, again?.id); if (e) { assert.ok(e.left > 0 && e.left <= 180); seen[e.id] = (seen[e.id] ?? 0) + 1; } } assert.deepEqual(Object.keys(seen).sort(), Object.keys(DATA.EVENTS).sort());
  upto(s, 'raise'); assert.equal(events.now(s, new Date(t0)), null); upto(s, 'rift'); assert.equal(events.now(s).id, 'rift'); assert.equal(events.now(s).story, true);
});
const plan = (t, id, rank = 2, lvl = 0) => { const { game: g, state: S, log } = t.make(t.hero(lvl || t.DATA.RANK_LEVEL[rank] + 4, rank, { shades: 3 })), s = S.s; t.upto(s, 'last'); s.told.push('rift'); s.count.rift = 1; for (let k = 0; k < 4000; k++) { s.ev = { slot: null, done: false, told: false }; const d = new Date(2027, 0, 4 + Math.floor(k / 8), k % 8 * 3, 10); if (t.events.now(s, d)?.id === id) { const D = globalThis.Date; globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [d.getTime()])); } static now() { return d.getTime(); } }; return { g, S, s, log, back: () => { globalThis.Date = D; } }; } } throw new Error('нет события ' + id); };
const paid = (S, r) => { const s = S.s; return s.count.event; };
run('событие: награда один раз за срок, провал можно повторить', t => {
  for (const id of ['invasion', 'city']) { t.storage(); const { g, S, s, back } = plan(t, id); try { S.d.crit = 0; assert.equal(g.event('hunt'), false); assert.equal(g.event(id), true); assert.equal(!!g.map.city, id === 'city'); assert.equal(g.busy, true); assert.equal(g.travel(false), false); s.hp = S.d.hp = 1e9; let waves = 0; for (let i = 0; i < 4000 && g.raid; i++) { step(g, 1 / 30); s.hp = 1e9; if (g.raid) waves = Math.max(waves, g.raid.wave); for (const u of g.foes()) if (!u.dummy) { u.mood = 'haste'; g.strike(u, 1e9, { magic: true }); } } assert.equal(waves, 3); assert.equal(g.raid, null); assert.equal(paid(S), 1); assert.equal(g.wards().length, 0); assert.equal(g.event(id), false); assert.equal(t.events.win(g, id, s.ev.slot), false); assert.equal(paid(S), 1); } finally { back(); } }
  t.storage(); const { g, S, s, back } = plan(t, 'city'); try { g.event('city'); step(g, 2); for (const w of g.wards()) g.give({ x: 0, z: 0, yaw: 0, side: 'foe' }, w, 1e12); g.units = g.units.filter(u => u.side !== 'foe'); step(g, 0.2); assert.equal(g.raid, null); assert.equal(paid(S), 0); assert.equal(g.event('city'), true); s.hp = 1; g.iframe = 0; g.hurt(1e9, 0, 0); step(g, 3); assert.equal(g.raid, null); assert.equal(paid(S), 0); assert.equal(g.event('city'), true); } finally { back(); }
});
run('события-порталы: разлом, проклятие, охота, мировой босс, красный — платят один раз', t => {
  for (const id of ['rift', 'cursed', 'hunt', 'world', 'red']) { t.storage(); const { g, S, s, back } = plan(t, id, 3); try { const clear = s.cleared[3]; assert.equal(g.event(id), true); assert.equal(g.run.event, id); s.hp = S.d.hp = 1e9; if (id === 'hunt') { const b = g.units.find(u => u.beast); b.mood = 'haste'; g.strike(b, 1e12, { magic: true }); } else { const b = g.run.boss; for (let i = 0; i < 80 && b.hp > 0; i++) { b.state = 'chase'; b.cd = 9; for (const u of g.foes()) if (u !== b && u.lead === b) g.strike(u, 1e12, { magic: true }); g.strike(b, 1e12, { heavy: true }); s.hp = 1e9; step(g, 0.1); } assert.equal(g.run.done, true, id); } assert.equal(paid(S), 1, id); assert.equal(t.events.win(g, id, s.ev.slot), false); assert.equal(s.cleared[3], clear + (id === 'world' || id === 'hunt' ? 0 : 1)); g.toYard(); if (id !== 'hunt') assert.equal(g.event(id), false); } finally { back(); } }
});
run('часы назад не дают новое событие', ({ make, hero, events, upto }) => {
  const { state: S } = make(hero(30, 3)), s = S.s; upto(s, 'last'); s.ev = { slot: 160000, done: false, told: false }; events.roll(s, 159000); assert.deepEqual([s.ev.slot, s.ev.done], [159000, true]); events.roll(s, 159001); assert.equal(s.ev.done, false); s.ev.done = true; events.roll(s, 159000); assert.equal(s.ev.done, true);
});
run('приказ Системы: бьёт только того, кто не послушался', t => {
  const { g, S, b } = lair(5, false, { id: 'truth', boss: 10, rank: 5 })(t); assert.equal(b.K.name, 'Истинная Система'); calm(b); for (const [rule, go, hit] of [['stay', 0, false], ['stay', 1, true], ['move', 1, false], ['move', 0, true]]) { [g.hero.x, g.hero.z] = [b.room.x, b.room.z + 3]; step(g, 0.8); g.zones = [{ side: 'foe', act: 'command', rule, hero: g.hero, x: 0, z: 0, r: 9, room: b.room, t: 0, dur: 0.7, dmg: 50, col: [1, 1, 1] }]; const was = S.s.hp; g.iframe = 0; for (let i = 0; i < 24; i++) { calm(b); g.tick(1 / 30, { x: go ? (i < 12 ? 1 : -1) : 0, y: 0, zoom: 1 }); } assert.equal(S.s.hp < was, hit, `${rule} ${go}`); }
});
run('сюжетные бои: вход только в своё время, победа засчитывается, портал ранга не прибавляется', ({ make, hero, upto, tale }) => {
  const { game: g, state: S } = make(hero(40, 3)), s = S.s; upto(s, 'ancient'); assert.equal(g.arena(), false); upto(s, 'throne'); assert.equal(g.arena(), true); assert.equal(g.start && g.run.arena.id, 'throne'); const clear = [...s.cleared], b = g.run.boss; for (let i = 0; i < 80 && b.hp > 0; i++) { b.state = 'chase'; b.cd = 9; for (const u of g.foes()) if (u !== b) g.strike(u, 1e12, { magic: true }); g.strike(b, 1e12, { heavy: true }); s.hp = S.d.hp; step(g, 0.1); } assert.deepEqual(s.cleared, clear); assert.ok(s.told.includes('throne')); assert.equal(tale.arena(s), null); g.toYard(); assert.equal(g.arena(), false);
});
run('секреты: каждый находится по условию, награда один раз', ({ make, hero, story, tale, storage, upto }) => {
  const ids = Object.keys(story.SECRETS); assert.equal(ids.length, 8); const { state: S } = make(hero(30, 3)), s = S.s; upto(s, 'last'); for (const id of ids) assert.equal(S.secret(id), true); const snap = [s.cores, s.herb, s.inv.length, s.shadows.length]; for (const id of ids) assert.equal(S.secret(id), false); assert.deepEqual([s.cores, s.herb, s.inv.length, s.shadows.length], snap); assert.ok(s.skills.ghost && s.skills.legion && s.skills.echo); assert.equal(S.secret('нет'), false); assert.ok(tale.scenes(s).some(c => c.id === 'zero')); assert.ok(s.shadows.some(t => t.name === 'Немой Охотник' && t.rar === 4));
  for (const [hurt, drank, want] of [[0, 0, ['scratch', 'dry']], [50, 1, []]]) { storage(); const { game: g, state: Q } = make(hero(20, 2)); g.start(2); const b = g.run.boss; g.units = [b]; g.props.traps = []; [g.hero.x, g.hero.z] = [b.room.x, b.room.z + 3]; Q.s.hp = Q.d.hp = 1e9; step(g, 0.1); assert.ok(g.run.fight); g.run.drank = drank; for (let i = 0; i < 80 && b.hp > 0; i++) { b.state = 'chase'; b.cd = 9; g.iframe = 1; for (const u of g.foes()) if (u !== b) g.strike(u, 1e12, { magic: true }); g.strike(b, 1e12, { heavy: true }); step(g, 0.1); if (hurt) g.run.hurt += hurt; } assert.deepEqual(Q.s.secrets.filter(k => k !== 'silent'), want); }
});
run('сохранение сюжета: возвращается целиком, подделки отбрасываются', ({ make, hero, State, upto }) => {
  const { state: S } = make(hero(30, 3)), s = S.s; upto(s, 'ancient'); s.heard = ['edrik.reg', 'w2']; s.flags = { seek: 1 }; s.book = { slime: 4, n1: 1, boss9: 1 }; s.secrets = ['night']; S.save(); const was = JSON.parse(JSON.stringify(s)); assert.deepEqual(new State(() => {}).s, was);
  Object.assign(s, { told: ['first', 'first', 'взлом', 7], seen: 'да', heard: [null, 'said.half'], flags: { end: 9, seek: 'x' }, book: { slime: -4, бог: 5, orc: 'много' }, secrets: ['night', 'night', '?'], ev: { slot: 1e99 } }); S.save(); const n = new State(() => {}).s; assert.deepEqual([n.told, n.seen, n.heard, n.flags, n.book, n.secrets], [['first'], [], ['said.half'], {}, {}, ['night']]); assert.deepEqual([n.cls, n.lord, n.ev], [null, false, { slot: null, done: false, told: false }]);
});
run('экраны сюжета рисуются без пустых мест', ({ make, hero, taleui, upto, tale }) => {
  for (const id of [...tale.ORDER, null]) { const { game: g, state: S } = make(hero(40, 4)); if (id) upto(S.s, id); else S.s.told = [...tale.ORDER]; const ui = { S, page: 'tasks', place: 'guild', act: { game: () => g } }; for (const page of ['tasks', 'book', 'honours']) { ui.page = page; const h = taleui.quest(ui); assert.ok(h.length > 300 && !/undefined|NaN|\[object|null/.test(h), page + ' ' + id); } for (const h of [taleui.doors(ui), taleui.talks(ui)]) assert.ok(!/undefined|NaN|\[object|null/.test(h)); }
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
  for (const k of ['lvl', 'xp', 'pts', 'sp', 'stats', 'gold', 'potions', 'skills', 'squad', 'rank', 'cleared', 'titles', 'title', 'pearls', 'id']) assert.deepEqual(s[k], o[k], k);
  assert.deepEqual(s.count, { ...o.count, parry: 0, red: 0, evolve: 0, elite: 0, chest: 0, cast: 0, forge: 0, earn: 0, fine: 0, contract: 0, brew: 0, event: 0, rift: 0 });
  for (const [i, t] of o.shadows.entries()) for (const k in t) assert.deepEqual(s.shadows[i][k], t[k], k); assert.equal(s.order, 'guard'); assert.deepEqual([s.shadows[0].rar, s.shadows[0].rank], [0, 1]);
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
  assert.deepEqual(s.skills, { wave: 1, ult: 5 }); assert.deepEqual(s.shadows.map(t => [t.id, t.grade, t.lvl]), [[1, 4, 1]]); assert.deepEqual([s.squad, s.titles, s.pearls, s.cleared, s.count.kill], [[1], ['king'], [1], [0, 0, 0, 0, 0, 0], 0]);
  assert.ok(s.id > 5 && s.xp < S.need()); g.toYard(); step(g, 1);
});
run('перед «Начать заново» и загрузкой кода прошлое сохранение откладывается', ({ make, hero }) => {
  const { state: S } = make(hero(15, 1)); S.reset(); assert.equal(S.s.lvl, 1); assert.equal(S.restore(), true); assert.equal(S.s.lvl, 15); assert.equal(S.restore(), true); assert.equal(S.s.lvl, 1);
});

// --- Этап 8: полировка ---
run('карта по клеткам: все символы на месте, видимое не отсекается', async ({ src, dungeonMap, city, seed }) => {
  const { Builder } = await import(src + 'builder.js'), { visible } = await import(src + 'cull.js'), { CAM } = await import(src + 'camera.js'); seed(4); const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const map of [dungeonMap(1), city.cityMap()]) {
    const b = new Builder(map.lightAt); map.build(b); const p = b.pack(), d = new DataView(p.glyphs); assert.equal(p.cells.reduce((n, c) => n + c.count, 0), p.count); assert.ok(p.cells.every((c, i) => c.from === (i ? p.cells[i - 1].from + p.cells[i - 1].count : 0)));
    for (const mirror of [false, true]) { const c = [map.start[0], 0.9, map.start[1]], zx = 0.28, zy = 0.15, limit = mirror ? p.mirrorCount : p.count, seen = new Uint8Array(p.count); let sum = 0; for (const r of visible(p.cells, c, zx, zy, mirror, limit)) { seen.fill(1, r.from, r.from + r.count); sum += r.count; } assert.ok(sum < p.count * 0.7, 'отсечение работает');
      for (let i = 0; i < limit; i++) { const q = [0, 1, 2].map(k => d.getFloat32(i * 28 + k * 4, true) * (k === 1 && mirror ? -1 : 1) - c[k]); if (Math.abs(dot(q, CAM.right)) * zx < 1 && Math.abs(dot(q, CAM.up)) * zy < 1) assert.equal(seen[i], 1); } }
  }
});
run('чёткость: падает при нехватке, возвращается, а при 30 кадрах от энергосбережения не мылит', async ({ src }) => {
  const { Quality, LEVELS } = await import(src + 'quality.js'), feed = (q, sec, dt) => { for (let t = 0; t < sec; t += typeof dt === 'function' ? dt(q) : dt) q.frame(typeof dt === 'function' ? dt(q) : dt); };
  const q = new Quality(); feed(q, 5, 1 / 60); assert.equal(q.level, 0); feed(q, 8, z => z.level < 2 ? 0.033 : 0.0167); assert.equal(q.level, 2, 'остановилась, где хватает'); feed(q, 60, 1 / 60); assert.ok(q.level < 2, 'стало легче — вернулась');
  const eco = new Quality(); feed(eco, 60, 1 / 30); assert.equal(eco.level, 0, 'режим энергосбережения'); feed(eco, 60, 1 / 30); assert.equal(eco.level, 0);
  const weak = new Quality(); feed(weak, 30, z => 0.07 * LEVELS[z.level].scale); assert.equal(weak.level, LEVELS.length - 1); const half = new Quality('auto', 30); feed(half, 20, 1 / 30); assert.equal(half.level, 0); const fix = new Quality('low'); feed(fix, 20, 1 / 60); assert.equal(fix.level, LEVELS.length - 1); assert.equal(fix.frame(5), false);
});
run('настройки: хранятся, старое сохранение получает обычные, мусор отбрасывается, «Новая игра» их не стирает', async ({ src, storage, State }) => {
  const { options, cleanOptions, setOption } = await import(src + 'rpg/options.js'); storage(); const S = new State(() => {}); assert.deepEqual(S.s.opt, options());
  assert.ok(setOption(S.s.opt, 'music', '3')); assert.ok(setOption(S.s.opt, 'left', 'true')); assert.ok(setOption(S.s.opt, 'hard', '2')); assert.ok(setOption(S.s.opt, 'gfx', 'low')); for (const [k, v] of [['music', '99'], ['gfx', 'ultra'], ['hard', '7'], ['нет', '1'], ['fps', '45'], ['fight', 'x']]) assert.equal(setOption(S.s.opt, k, v), false); S.save();
  const T = new State(() => {}); assert.equal(T.s.opt.music, 3); assert.equal(T.s.opt.left, true); T.reset(); assert.equal(T.s.opt.gfx, 'low'); assert.equal(T.s.lvl, 1); const old = JSON.parse(JSON.stringify(T.s)); delete old.opt; T.read(JSON.stringify(old)); assert.deepEqual(T.s.opt, options()); assert.deepEqual(cleanOptions({ music: -1, shake: 'да', fps: null }), options()); assert.deepEqual(cleanOptions(null), options());
});
run('сложность и поблажка первого портала считаются один раз и только внутри портала', ({ make, hero, BAL, storage }) => {
  for (const h of [0, 1, 2]) { storage(); const { game: g, state: S } = make(hero(20, 2)); S.s.opt.hard = h; S.s.count.clear = 5; g.start(2, true); for (const k in g.run.mod) assert.ok(Math.abs(g.run.mod[k] - BAL.DIFF[h].mod[k]) < 1e-9); }
  storage(); const { game: g, state: S } = make(st => { st.s.awake = true; }); g.start(0); assert.ok(g.run.mod.def < 0.5); g.toYard(); S.s.count.clear = 1; g.start(0); assert.ok(g.run.mod.def >= 1);
});
run('новичок проходит первый портал', ({ make, play, seed, storage }) => { let ok = 0; for (let i = 0; i < 8; i++) { storage(); seed(i + 70); const { game: g } = make(st => { st.s.awake = true; }); g.start(0); ok += play(g, { skill: 0.3 }).end === 'clear'; } assert.ok(ok >= 6, `прошёл ${ok} из 8`); });
run('темы: у каждого босса своя, рисунки ровные, частоты слышимые', async ({ src, DATA }) => {
  const M = await import(src + 'music.js'); assert.equal(M.BOSS_THEMES, DATA.BOSSES.length); const all = DATA.BOSSES.map((_, i) => M.theme('boss', { boss: i })); assert.equal(new Set(all.map(t => JSON.stringify(t))).size, all.length);
  for (const t of [...all, ...[0, 1, 2, 3, 4, 5].map(rank => M.theme('dungeon', { rank })), M.theme('dungeon', { red: true }), M.theme('night'), M.theme('city'), M.theme('deep')]) { if (t.bass) assert.equal(t.bass.length, 16); assert.equal(t.lead.length % 16, 0); for (const s of [...(t.bass ?? []), ...t.lead, ...t.pad]) if (s !== null) { const f = M.pitch(t, s + 7); assert.ok(f > 40 && f < 4000); } }
});
run('звук без разрешения браузера молчит, но не падает', async ({ src }) => { const { createSound } = await import(src + 'sound.js'), S = createSound(); for (const k in S) if (typeof S[k] === 'function' && !['start', 'stop'].includes(k)) S[k](k === 'volume' ? 'music' : 1, 1); });
run('музыка следит за боем: покой, драка, фазы стража', ({ make, hero }) => {
  const { game: g } = make(hero(20, 2)); g.start(2); assert.equal(g.mood(), 0); const f = g.foes().find(u => !u.K.boss); f.kind = 'orc'; f.K = { ...f.K, ai: 'brute' }; f.state = 'chase'; assert.equal(g.mood(), 1); const b = g.run.boss; b.state = 'chase'; assert.equal(g.mood(), 1); b.phase = 2; assert.equal(g.mood(), 3); b.hp = 0; assert.equal(g.mood(), 1);
});
run('жесты героя: проходят сами, упавший лежит, новая карта поднимает; тень встаёт из пола', ({ make, hero }) => {
  const { game: g } = make(hero(20, 2, { shades: 2 })), h = g.hero, fine = () => h.bones.every(m => m.every(Number.isFinite)); for (const id of ['hurt', 'cast', 'call', 'win']) { h.gesture(id); step(g, 0.1); assert.ok(fine()); step(g, 2.6); assert.equal(h.sign, null); }
  h.gesture('fall'); step(g, 1.2); assert.equal(h.sign.id, 'fall'); assert.ok(h.bones[3][13] < 1, 'голова у земли'); h.gesture('hurt'); assert.equal(h.sign.id, 'fall'); g.travel(true); assert.equal(h.sign, null);
  g.summon(); const a = g.allies()[0]; step(g, 0.05); assert.ok(a.y < -0.3); step(g, 1); assert.ok(Math.abs(a.y) < 1e-9); g.bloom = { id: a.shadow.id, t: 0 }; step(g, 1.6); assert.equal(g.bloom, null);
});
run('экономная картинка: искр меньше', async ({ src }) => { const { Particles } = await import(src + 'particles.js'), n = thin => { const p = new Particles(); p.thin = thin; for (let i = 0; i < 9000; i++) p.spark([0, 1, 0]); return p.list.length; }; assert.equal(n(1), 3200); assert.ok(n(0.35) <= 1121); });
