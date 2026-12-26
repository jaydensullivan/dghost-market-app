// Стенд: настоящая логика игры «Два мира» без экрана. Видеокарта, звук и интерфейс — заглушки.
const gl = new Proxy({}, { get: (_, k) => k === 'getProgramParameter' ? () => 1 : k === 'getShaderParameter' ? () => true : k === 'getActiveUniform' ? () => ({ name: 'u' }) : typeof k === 'string' && k === k.toUpperCase() ? 1 : () => ({}) });
const canvas = () => ({ width: 0, height: 0, clientWidth: 390, clientHeight: 720, getContext: t => t === 'webgl2' ? gl : new Proxy({}, { get: () => () => {}, set: () => true }) });
globalThis.document = { createElement: canvas };
globalThis.devicePixelRatio = 1;
globalThis.location ??= { hash: '' };
export function storage(data = {}) { return globalThis.localStorage = { data, getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, removeItem: k => { delete data[k]; } }; }
storage();

const src = new URL('../../two-worlds/src/', import.meta.url).href;
export const { State } = await import(src + 'rpg/state.js');
export const { Game } = await import(src + 'rpg/game.js');
export const { dungeonMap } = await import(src + 'rpg/maps.js');
export const DATA = await import(src + 'rpg/data.js');
export const items = await import(src + 'rpg/items.js');
const { hidden } = await import(src + 'rpg/ai.js');
export const zones = await import(src + 'rpg/zones.js');
const { inside } = zones;
export const rooms = await import(src + 'rpg/rooms.js');
export const shadows = await import(src + 'rpg/shadows.js');
export const army = await import(src + 'rpg/army.js');
export const guilds = await import(src + 'rpg/guilds.js');
export const town = await import(src + 'rpg/town.js');
export const townui = await import(src + 'rpg/townui.js');
export const city = await import(src + 'city.js');
export const tale = await import(src + 'rpg/tale.js');
export const story = await import(src + 'rpg/story.js');
export const events = await import(src + 'rpg/events.js');
export const taleui = await import(src + 'rpg/taleui.js').catch(e => { throw e; });
export const bosses = await import(src + 'rpg/bosses.js');
const { UNPARRY: NO } = await import(src + 'rpg/combat.js');
export const BAL = await import(src + 'rpg/balance.js');
export { src };

// Повторяемая случайность: сбой теста можно воспроизвести тем же числом
export function seed(n) { Math.random = () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function make(prep) {
  const log = [], ui = new Proxy({}, { get: (_, k) => (...a) => { log.push([k, ...a]); } });
  const state = new State((k, v) => log.push(['notify', k, v])); prep?.(state); state.refresh(); state.s.hp = state.d.hp; state.s.mp = state.d.mp;
  const game = new Game({ canvas: canvas(), sound: new Proxy({}, { get: () => () => {} }), calm: true, state, ui });
  return { state, game, log };
}
// Сюжет пройден до задания id, сцены показаны
export function upto(s, id) { s.told = tale.ORDER.slice(0, tale.ORDER.indexOf(id)); s.seen = story.CHAPTERS.map(c => c.id); s.story = DATA.STORY.findIndex(q => !s.told.includes(q.id)); }
// Герой уровня lvl с обычной сборкой: сила и выносливость, вещи своего ранга, все очки навыков, с ранга C — класс
export function hero(lvl, rank = 0, { cls = Object.keys(DATA.CLASSES)[lvl % 6], shades = 0 } = {}) {
  return st => { const s = st.s, learn = ['iron', 'heavy', 'wave', 'bleed', 'storm', 'hunt', 'guard', 'charm', 'combo', 'wind', 'ult', 'chief', 'reap', 'bond', 'focus', 'last', 'fleet', 'sage', 'step', 'find'];
    s.lvl = lvl; s.rank = rank; s.pts = 0; s.stats.str += Math.floor((lvl - 1) * 2.5); s.stats.vit += Math.floor((lvl - 1) * 2.5); s.awake = true; s.potions = 5; if (rank) { s.skills.call = 1; upto(s, 'class'); }
    if (rank > 1) { upto(s, 'thunder'); st.choose(cls); }
    if (rank || lvl > 3) for (const slot of rank ? ['weapon', 'armor', 'helm', 'gloves', 'boots', 'off', 'ring', 'amulet'] : ['weapon', 'armor']) st.take(items.make(s, rank, 0, { slot, rar: rank ? 1 : 0, type: 0 }));
    s.sp = lvl - 1; for (let n = 0; n < 200 && s.sp; n++) st.learn(learn[n % learn.length]);
    st.refresh(); for (let i = 0; i < shades; i++) { const kind = DATA.DUNGEONS[Math.max(0, rank - 1)].foes[i % 2]; st.addShadow({ kind, lvl: lvl * 1.2, K: DATA.FOES[kind] }, 0); } };
}

// Поиск пути по клеткам карты; ломает треснувшую стену, только если попросили
export function path(map, from, to, thruDoors = false) {
  const key = (x, z) => x + ',' + z, c = ([x, z]) => [Math.floor(x), Math.floor(z)], [sx, sz] = c(from), [tx, tz] = c(to), prev = new Map([[key(sx, sz), null]]), queue = [[sx, sz]];
  const doors = map.doors ?? [], hp = doors.map(d => d.hp); if (thruDoors) doors.forEach(d => { d.hp = 0; });
  let end = null;
  while (queue.length) { const [x, z] = queue.shift(); if (Math.abs(x - tx) + Math.abs(z - tz) <= 1) { end = key(x, z); break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(x + a, z + b); if (!prev.has(k) && map.open(x + a + 0.5, z + b + 0.5)) { prev.set(k, key(x, z)); queue.push([x + a, z + b]); } } }
  doors.forEach((d, i) => { d.hp = hp[i]; });
  if (!end) return null; const out = []; for (let k = end; k; k = prev.get(k)) out.unshift(k.split(',').map(v => +v + 0.5)); return out;
}

// skill — какую долю опасных ударов он замечает (1 — все, человек — около половины).
// Автоигрок: идёт по комнатам, дерётся, уклоняется, пьёт зелья. Возвращает, чем кончился заход.
export function play(game, { max = 900, dt = 1 / 30, onTick, skill = 1 } = {}) {
  const { CAMR, CAMF } = play, h = game.hero, start = game.run; let way = null, goal = null, think = 0, stuck = 0, was = [h.x, h.z];
  for (let t = 0; t < max; t += dt) {
    if (game.run !== start) return { end: game.S.s.breach !== null ? 'timeout' : 'dead', t };
    if (start.done) return { end: 'clear', t };
    const i = { x: 0, y: 0, zoom: 1 }, foe = game.near(9, game.foes().filter(f => f.state !== 'idle')) ?? game.near(3), dx = foe ? foe.x - h.x : 0, dz = foe ? foe.z - h.z : 0, d = foe ? Math.hypot(dx, dz) - foe.r : 99;
    let wx = 0, wz = 0;
    const danger = game.zones.find(q => q.side === 'foe' && (q.burn || q.t > q.dur - (q.safe ? 1.2 : q.r0 ? 0.6 : 0.45)) && inside(q, h.x, h.z, 0.3)) ?? game.units.find(u => u.side === 'foe' && u.state === 'wind' && u.windT - u.st < 0.16 && u.act !== 'summon' && Math.hypot(u.x - h.x, u.z - h.z) < u.r + (u.act === 'charge' || u.act === 'lunge' ? 5 : u.K.range + 0.6));
    if (game.S.s.hp < game.S.d.hp * 0.45) i.potion = true;
    if (danger && danger.saw === undefined) danger.saw = Math.random() < skill; if (danger && danger.st !== undefined) { if (danger.st < (danger.last ?? 9)) danger.saw = Math.random() < skill; danger.last = danger.st; }
    if (danger?.saw && danger.st !== undefined && !NO.has(danger.act) && game.guard.cd <= 0 && game.st > 14 && danger.windT - danger.st < 0.1) i.parry = true;
    else if (danger?.saw && (danger.safe || danger.r0 > 1.5 && danger.act === 'ring')) { const c = danger.safe ? danger.safe.slice().sort((a, b) => Math.hypot(a[0] - h.x, a[1] - h.z) - Math.hypot(b[0] - h.x, b[1] - h.z))[0] : [danger.x, danger.z]; wx = c[0] - h.x; wz = c[1] - h.z; if (Math.hypot(wx, wz) > 1.5) i.dodge = true; } // спасение — внутри круга
    else if (danger?.saw && danger.burn) { wx = h.x - danger.x || 0.1; wz = h.z - danger.z; }
    else if (danger?.saw && game.dodge.cd <= 0) { wx = h.x - danger.x; wz = h.z - danger.z; if (danger.act === 'charge') [wx, wz] = [wz, -wx]; i.dodge = true; }
    else if (foe) { way = null; if (d > 1.3) { const p = path(game.map, [h.x, h.z], [foe.x, foe.z]); const n = p?.[Math.min(p.length - 1, 1)] ?? [foe.x, foe.z]; wx = n[0] - h.x; wz = n[1] - h.z; if (d < 7) i.wave = true; } else { i.attack = true; if (foe.open > 0 || foe.stun > 0) i.heavy = true; i.storm = true; i.ult = true; i.cls = true; } }
    else { think -= dt; if (!way || think <= 0) { think = 1.5; const rest = game.map.rooms.filter(r => ['start', 'fight', 'elite', 'boss'].includes(r.type) && (!r.seen || game.foes().some(f => f.room === r && !hidden(f)))); goal = rest.find(r => r.type !== 'boss') ?? rest[0]; way = goal ? path(game.map, [h.x, h.z], [goal.x, goal.z]) : null; } while (way?.length && Math.hypot(way[0][0] - h.x, way[0][1] - h.z) < 0.5) way.shift(); if (way?.length) { wx = way[0][0] - h.x; wz = way[0][1] - h.z; } }
    const rule = game.zones.find(q => q.rule); if (rule && rule.obey === undefined) rule.obey = Math.random() < (1 + skill) / 2; if (rule?.obey && rule.t > rule.dur * 0.5) { if (rule.rule === 'stay') { wx = wz = 0; i.dodge = false; } else if (Math.hypot(wx, wz) < 0.3 || i.attack) { wx = h.z - game.run.boss.z || 1; wz = game.run.boss.x - h.x; i.attack = i.heavy = false; } }
    const l = Math.hypot(wx, wz); if (l > 0.05) { i.x = (wx * CAMR[0] + wz * CAMR[2]) / l; i.y = (wx * CAMF[0] + wz * CAMF[2]) / l; }
    stuck = Math.hypot(h.x - was[0], h.z - was[1]) < 0.02 && !foe ? stuck + dt : 0; was = [h.x, h.z]; if (stuck > 1) { i.x = Math.random() * 2 - 1; i.y = Math.random() * 2 - 1; way = null; }
    game.tick(dt, i); onTick?.(game);
  }
  return { end: 'stuck', t: max };
}
{ const { CAM } = await import(src + 'camera.js'); play.CAMR = CAM.right; play.CAMF = CAM.fwd; }
