// Экран Системы: полоски, кнопки, меню, уведомления, миникарта.
import { RANKS, RANK_COLOR, RANK_LEVEL, STATS, SKILLS, NODES, BRANCHES, MAX_SKILL, RARITY, WEAPONS, SLOTS, CELLS, EFFECTS, UNIQUES, CLASSES, LORD, GUILDS, GRADES, SHADE_RAR, ORDERS, DUNGEONS, BOSSES, TITLES } from './data.js';
import { power } from './stats.js';
import { FIGHT, RED, SHADOW } from './balance.js';
import * as shades from './shadows.js';
import * as town from './townui.js';
import * as saga from './taleui.js';
import * as tale from './tale.js';
import * as events from './events.js';
import { trapped, bossOf } from './rooms.js';
import { cost, can, chance, oreOf } from './items.js';
import * as menu from './menuui.js';

const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), N = v => Math.max(0, Math.ceil(v)).toLocaleString('ru-RU');
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, P = v => Math.round(v * 100) + '%';
const TABS = [['hero', 'Герой'], ['bag', 'Вещи'], ['skill', 'Навыки'], ['army', 'Тени'], ['quest', 'Задания'], ['guild', 'Гильдии'], ['gate', 'Порталы'], ['more', 'Ещё']];
const bar = (v, m, c) => `<i class="bar ${c}"><i style="width:${Math.min(100, Math.max(0, v / m * 100)).toFixed(1)}%"></i></i>`;

const NEWS = { info: 0, loot: 1, up: 2, danger: 3, boss: 4, order: 5 }; // чем больше, тем важнее; приказ босса показываем сразу, иначе его не успеть выполнить

export class UI {
  constructor(state, act) {
    this.S = state; this.act = act; this.tab = 'hero'; this.open = false; this.queue = []; this.last = {}; this.filter = 'all'; this.item = null; this.want = null; this.sort = 'power'; this.shade = null; this.versus = null; this.melt = null; this.place = null; this.page = 'tasks'; this.talk = new saga.Talk(this); this.leave = null; this.make = { slot: 'weapon', type: 0 }; this.tint();
    $('tabs').innerHTML = TABS.map(([k, n]) => `<button data-tab="${k}">${n}</button>`).join('');
    $('tabs').addEventListener('click', e => { const k = e.target.dataset?.tab; if (k) this.show(k); });
    $('body').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.do(b.dataset.do, b.dataset.v); });
    $('close').addEventListener('click', () => this.close()); $('sys').addEventListener('click', () => this.show(this.tab)); $('sysok').addEventListener('click', () => this.nextSystem());
    $('orders').addEventListener('click', e => { const b = e.target.closest('[data-order]'); if (b) { this.act.order(b.dataset.order); this.orders(false); } });
    $('hud').innerHTML = '<b></b><div><span></span><span></span><i class="bar hp"><i></i></i><i class="bar sh" hidden><i></i></i><i class="bar mp"><i></i></i><i class="bar st"><i></i></i><i class="bar xp"><i></i></i><small></small></div>'; this.h = { rank: $('hud').querySelector('b'), lvl: $('hud').querySelectorAll('span')[0], hp: $('hud').querySelectorAll('span')[1], gold: $('hud').querySelector('small'), bars: Object.fromEntries(['hp', 'sh', 'mp', 'st', 'xp'].map(k => [k, $('hud').querySelector('.' + k)])) };
    $('boss').innerHTML = '<span></span><i class="bar hp"><i></i></i>'; this.h.boss = $('boss').querySelector('span'); this.h.bars.boss = $('boss').querySelector('.bar');
    $('hud').addEventListener('click', () => this.show('hero')); this.sub = 'opt'; this.news = []; this.shown = null;
    $('title').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) menu.choose(this, b.dataset.go); });
    $('body').addEventListener('input', e => { const k = e.target.dataset?.opt; if (!k) return; menu.change(this, k, e.target.value); e.target.parentNode.querySelector('output').textContent = e.target.value; });
    $('body').addEventListener('change', e => { if (e.target.dataset?.opt) { this.act.sample(e.target.dataset.opt); this.S.save(); } });
  }
  get paused() { return this.open || !$('title').hidden || !$('system').hidden || this.talk.open; }
  // Ждущая сцена сюжета и весть о мировом событии: только когда вокруг спокойно и ничего не открыто
  story(g) { if (this.paused || !g.calmNow) return; const s = this.S.s, c = tale.pending(s); if (c) { saga.scene(this, c); return; } if (g.busy) return; const e = events.now(s); if (e && !e.story && !s.ev.told) { s.ev.told = true; this.toast(`Мировое событие: ${e.name}. Подробнее — «Порталы»`, '#ffcf8a'); this.act.sound.system(); } }
  show(tab) { this.tab = tab; this.open = true; $('menu').hidden = false; this.render(); $('body').scrollTop = 0; }
  visit(place) { this.place = place; this.item = null; this.show('shop'); } // лавка: экран вне вкладок, открывается только у её хозяина
  shop() { return town.shop(this); }
  guild() { return town.guilds(this); }
  hide() { this.open = false; if (this.tab === 'shop') this.tab = 'hero'; $('menu').hidden = true; this.S.save(); this.from = false; }
  close() { const back = this.from; this.hide(); if (back && !this.act.game().run) this.title(); } // открыли с заглавного экрана — вернёмся в него
  title() { menu.title(this); }
  toggle() { if (this.open) this.close(); else this.show(this.tab); }

  // Приказы теням: кнопка открывает список, клавиша T переключает по кругу
  orders(on = $('orders').hidden) { const o = this.S.s.order; $('orders').innerHTML = on ? Object.entries(ORDERS).map(([k, q]) => `<button data-order="${k}" aria-pressed="${k === o}">${q.name}</button>`).join('') : ''; $('orders').hidden = !on; }
  cycle() { const k = Object.keys(ORDERS); this.act.order(k[(k.indexOf(this.S.s.order) + 1) % k.length]); this.orders(false); }

  tint() { document.documentElement.style.setProperty('--rank', RANK_COLOR[this.S.s.rank]); } // цвет окон Системы — по рангу
  // Уведомления
  toast(text, color = '') { const same = [...$('log').children].find(q => q.dataset.t === text); if (same) { same.dataset.n = 1 + Number(same.dataset.n || 1); same.textContent = `${text} ×${same.dataset.n}`; return; } const p = document.createElement('p'); p.dataset.t = p.textContent = text; if (color) p.style.color = color; $('log').append(p); while ($('log').children.length > 4) $('log').firstChild.remove(); setTimeout(() => p.remove(), 3800); }
  loot(it) { this.toast(`${RARITY[it.rar][0]}: ${it.name}`, RARITY[it.rar][1]); }
  flash(text) { if (this.ft === text && performance.now() - this.fa < 1500) return; this.ft = text; this.fa = performance.now(); this.toast(text, '#ffcf8a'); }
  // Крупные вести Системы: по очереди, важные вперёд. kind — цвет и приоритет
  banner(a, b, kind = 'info') {
    const q = { a, b, kind }; if (!this.shown) { this.present(q); return; } if (NEWS[kind] > NEWS[this.shown.kind] || kind === 'order') { clearTimeout(this.bt); this.present(q); return; }
    this.news.push(q); this.news.sort((x, y) => NEWS[y.kind] - NEWS[x.kind]); this.news.length = Math.min(3, this.news.length); if (!this.hurry) { this.hurry = true; clearTimeout(this.bt); this.bt = setTimeout(() => this.nextNews(), Math.max(0, 1300 - (performance.now() - this.since))); }
  }
  present(q) { const e = $('banner'); this.shown = q; this.since = performance.now(); this.hurry = this.news.length > 0; e.innerHTML = `<b>${esc(q.a)}</b><span>${esc(q.b)}</span>`; e.className = q.kind; void e.offsetWidth; e.classList.add('on'); this.bt = setTimeout(() => this.nextNews(), this.hurry ? 1300 : 2600); }
  nextNews() { this.shown = null; const q = this.news.shift(); if (q) this.present(q); else $('banner').className = ''; }
  pain() { $('pain').classList.remove('on'); void $('pain').offsetWidth; $('pain').classList.add('on'); }
  system(title, lines, button = 'Принять', then, big = '') { this.queue.push({ title, lines, button, then, big }); if ($('system').hidden) this.nextSystem(true); }
  nextSystem(first) { if (!first) { const q = this.queue.shift(); q?.then?.(); } const q = this.queue[0]; $('system').hidden = !q; if (q) { $('sysbox').innerHTML = `${q.big ? `<b class="bigrank">${esc(q.big)}</b>` : ''}<h2>${esc(q.title)}</h2>${q.lines.map(l => `<p>${esc(l)}</p>`).join('')}`; $('sysok').textContent = q.button; $('sysok').focus({ preventScroll: true }); } }
  notify(kind, v) {
    if (kind === 'level') { this.banner(`УРОВЕНЬ ${v}`, 'Здоровье и мана восстановлены. +5 очков, +1 навык', 'up'); this.act.sound.level(); }
    else if (kind === 'rank') { this.tint(); this.act.sound.level(); this.system('Повышение ранга', [`Гильдия признала вас охотником ранга ${RANKS[v]}.`, `Открыт портал «${DUNGEONS[v].name}». Место в отряде теней: +1.`, 'Кузнец может поднять ваши вещи до нового ранга.'], 'Дальше', null, RANKS[v]); }
    else if (kind === 'trial') this.toast(`Доступно испытание на ранг ${v}: откройте «Порталы»`, '#ffcf8a');
    else if (kind === 'evolve') { this.act.sound.level(); this.system('Эволюция тени', [v[0], `Теперь: ${v[1]}`, `Навык «${v[2]}» стал сильнее.`], 'Восстань'); }
    else if (kind === 'red') { this.act.sound.roar(); this.system('Красный портал', ['Портал во дворе налился кровью.', 'Враги сильнее, хозяин другой, награды втрое богаче.', 'Он будет ждать, пока вы не решитесь: раздел «Порталы».'], 'Понятно'); }
    else if (kind === 'event') { this.act.sound.level(); this.system(v.name, v.lines, 'Забрать'); }
    else if (kind === 'secret') { this.act.sound.magic(); this.system('Секрет найден', [`«${v.name}»`, `${v.how}.`, `Награда: ${v.gift}`], 'Запомнить'); }
    else if (kind === 'guild') { this.act.sound.level(); this.system(`${GUILDS[v.guild].name}: уровень ${v.up}`, [GUILDS[v.guild].text, `Бонус вырос: ${GUILDS[v.guild].perk}.`, 'Подарок гильдии уже у вас.'], 'Благодарю'); }
    else if (kind === 'class') this.system('Класс определён?', ['Система открыла шесть путей и ждёт ответа.', 'Выбор делается один раз и навсегда.'], 'Выбрать класс', () => this.show('hero'));
    else if (kind === 'lord') { this.act.sound.shadow(); this.system('Наследие теней', ['Пустой трон признал вас.', 'Вы — Повелитель теней.', ...LORD.perks], 'Принять'); }
    else if (kind === 'unique') { this.act.sound.level(); this.system('Уникальная вещь', [v, 'Такая вещь в мире одна. Она уже в вашей сумке.'], 'Забрать'); }
    else { this.toast(v, kind === 'quest' ? '#aef3e6' : ''); this.act.sound.system(); }
  }

  // Полоски и кнопки, обновляются только при изменениях
  set(id, v, f) { if (this.last[id] !== v) { this.last[id] = v; f($(id), v); } }
  frame(g) {
    const s = this.S.s, d = this.S.d, text = (e, v) => { e.textContent = v; };
    const h = this.h, fill = (k, v, m) => { const p = Math.round(Math.min(1, Math.max(0, v / m)) * 250) / 250; if (this.last['b_' + k] !== p) { this.last['b_' + k] = p; h.bars[k].firstChild.style.transform = `scaleX(${p})`; } }, put = (k, v, f = e => { e.textContent = v; }) => { if (this.last['h_' + k] !== v) { this.last['h_' + k] = v; f(h[k]); } };
    put('rank', s.rank, e => { e.textContent = RANKS[s.rank]; e.style.color = RANK_COLOR[s.rank]; }); put('lvl', `Ур. ${s.lvl}${s.pts + s.sp ? ' +' : ''}`); put('hp', `${N(s.hp)} / ${N(d.hp)}`); put('gold', `${N(s.gold)} зол.`);
    fill('hp', s.hp, d.hp); fill('mp', s.mp, d.mp); fill('st', g.st, d.st); fill('xp', s.xp, this.S.need()); if (g.shield) fill('sh', g.shield.hp, g.shield.max); if (this.last.shield !== !!g.shield) { this.last.shield = !!g.shield; h.bars.sh.hidden = !g.shield; }
    this.set('parry', g.st < FIGHT.parryCost || g.dodge.t > 0, (e, v) => e.classList.toggle('dim', v)); this.set('dodge', g.st < FIGHT.dodgeCost || g.dodge.cd > 0, (e, v) => e.classList.toggle('dim', v)); this.set('chain', g.chain.n > 2 ? `Серия ×${g.chain.n}` : '', text); this.set('atk', g.counter > 0 || g.dash > 0 && g.dodge.t <= 0, (e, v) => e.classList.toggle('hotkey', v));
    const r = g.run, st = tale.current(s); let goal = '';
    if (r) goal = r.done ? (r.trial ? 'Пройдено. Выход открыт' : 'Портал закрыт. Выход открыт') : r.trial ? `Испытание: ${clock(r.t)}` : trapped(r) ? `Печатей: ${r.seals}. Прорыв: ${clock(r.t)}` : r.key ? `Есть ключ. Прорыв: ${clock(r.t)}` : `Прорыв через ${clock(r.t)}`; else if (g.siege != null) goal = `Врагов во дворе: ${g.foes().filter(f => !f.dummy).length}`; else if (g.raid) goal = `Волна ${Math.max(1, g.raid.wave)} из ${g.raid.waves}. Врагов: ${g.foes().filter(f => !f.dummy).length}${g.raid.id === 'city' ? `. Барьеров: ${g.wards().length}` : ''}`; else if (st) { const [a, b] = tale.goal(s, st); goal = `${tale.step(st).name}: ${a} из ${b}`; }
    this.set('status', goal, text); this.set('status2', r && !r.done && r.t < 60, (_, v) => $('status').classList.toggle('hot', v));
    const b = r?.boss, on = b && b.hp > 0 && b.state !== 'idle';
    this.set('boss', !!on, (e, v) => { e.hidden = !v; document.body.classList.toggle('duel', v); }); // в бою с боссом надписи ниже его полоски
    if (on) { put('boss', `${b.K.name}${b.K.phases.map((_, i) => i <= (b.phase ?? 0) ? ' ◆' : ' ◇').join('')}${b.open > 0 ? ' · уязвим' : b.ward ? ' · неуязвим' : ''}`); fill('boss', b.hp, b.max); }
    for (const k in SKILLS) { const q = this.S.skill(k), has = !!s.skills[k], cd = Math.ceil(g.cds[k] ?? 0); this.set('s_' + k, `${has}|${cd}|${s.mp >= q.mp * (1 - d.save)}|${q.short}`, e => { e.hidden = !has; e.querySelector('span').textContent = q.short; e.querySelector('u').textContent = cd > 0 ? cd : ''; e.classList.toggle('dim', cd > 0 || s.mp < q.mp * (1 - d.save)); }); }
    this.set('order', !!s.skills.call && s.squad.length > 0 && !r?.trial, (e, v) => { e.hidden = !v; if (!v) this.orders(false); });
    this.set('potion', `${s.potions}|${Math.ceil(g.drink)}`, e => { e.querySelector('span').textContent = `Зелье ${s.potions}`; e.classList.toggle('dim', !s.potions || g.drink > 0); });
    this.set('do', g.action?.text ?? '', (e, v) => { e.textContent = v; e.hidden = !v; });
    this.mt = (this.mt ?? 0) + 1; if (this.mt % 12 === 0 || this.last.map !== g.map) { this.last.map = g.map; this.minimap(g); }
  }
  minimap(g) {
    const c = $('mini'), m = g.map; c.hidden = !m.bounds; if (!m.bounds) return; const x = c.getContext('2d'), [x0, z0, w, l] = m.bounds, k = Math.min(c.width / w, c.height / l), ox = (c.width - w * k) / 2, oz = (c.height - l * k) / 2, X = a => ox + (a - x0) * k, Z = a => oz + (a - z0) * k;
    x.clearRect(0, 0, c.width, c.height); x.lineWidth = 2;
    for (const r of m.rooms) { const known = r.seen || r.from?.seen && r.type !== 'secret'; if (!known) continue; if (r.from?.seen || r.seen && r.from) { x.strokeStyle = '#6f68a8'; x.beginPath(); x.moveTo(X(r.x), Z(r.z)); x.lineTo(X(r.from.x), Z(r.from.z)); x.stroke(); } }
    for (const r of m.rooms) { if (!r.seen && !(r.from?.seen && r.type !== 'secret')) continue; x.fillStyle = r.seen ? '#4b4674' : '#23213a'; x.fillRect(X(r.x - r.hw), Z(r.z - r.hh), r.hw * 2 * k, r.hh * 2 * k); const mark = { boss: '#ff5d5d', vault: '#ffcf5a', rare: '#ffcf5a', shrine: '#7ff0d0', trial: '#ff9c6a' }[r.type]; if (mark) { x.fillStyle = mark; x.fillRect(X(r.x) - 4, Z(r.z) - 4, 8, 8); } }
    x.fillStyle = '#ffcf8a'; x.beginPath(); x.arc(X(g.hero.x), Z(g.hero.z), 5, 0, 7); x.fill();
  }
  result(r) { this.system(r.red ? 'Красный портал закрыт' : 'Подземелье закрыто', [`Время: ${clock(r.max - r.t)}${r.record ? '. Лучшая оценка на этом ранге' : ''}`, `Побеждено: ${r.kills}. Опыт: ${N(r.xp + r.bonus)}. Золото: ${N(r.gold)}${r.prize ? ` и ${N(r.prize)} за оценку` : ''}`, ...(r.raised ? [`Извлечено теней: ${r.raised}`] : []), r.hurt === 0 ? 'Ни одной раны. Безупречно.' : `Получено урона: ${N(r.hurt)}`, ...r.items.map(i => `${RARITY[i.rar][0]}: ${i.name}`)], 'Дальше', null, r.grade); }

  // Меню
  do(a, v) {
    const S = this.S, s = S.s, id = Number(v); if (town.act(this, a, v)) { S.save(); this.render(); return; } if (a === 'town' || a === 'home') { this.hide(); this.act.town(a === 'town'); return; }
    if (a === 'stat') S.addStat(v); if (a === 'learn') { S.learn(v); } if (a === 'equip') S.equip(id); if (a === 'sell') S.sell(id); if (a === 'open') this.item = this.item === id ? null : id; if (a === 'filter') { this.filter = v; this.item = null; }
    if (['up', 'raise', 'roll', 'wake'].includes(a)) { const res = S.forge(id, a); if (res === 'ok') this.act.sound.coin(); if (res === 'fail') { this.act.sound.hurt(); this.toast('Заточка не удалась: −1. Вещь цела', '#ff9c8a'); } }
    if (a === 'scrap') S.scrap(id); if (a === 'dust') for (const i of [...s.inv]) if (i.rar < 2) S.scrap(i.id);
    if (a === 'pick') { if (this.want !== v) this.want = v; else if (S.choose(v)) { this.want = null; this.act.sound.level(); this.system(`Класс: ${CLASSES[v].name}`, [CLASSES[v].text + '.', `Новое умение: «${CLASSES[v].skill.name}»`, CLASSES[v].skill.text + '.'], 'Принять'); } } if (a === 'trial') { this.hide(); this.act.trial(); return; } if (a === 'potion') S.buyPotion();
    if (a === 'junk') for (const i of [...s.inv]) if (i.rar < 2) S.sell(i.id);
    if (a === 'squad') { S.toggleSquad(id); this.act.summon(); } if (a === 'best') { S.best(); this.act.summon(); } if (a === 'lead') { S.lead(id); this.act.summon(); } if (a === 'train' && S.train(id)) { this.act.sound.coin(); this.act.summon(); } if (a === 'evolve' && S.evolve(id)) { this.act.summon(); this.act.bloom(id); }
    if (a === 'dissolve') { if (this.melt !== id) this.melt = id; else { this.melt = null; if (this.versus === id) this.versus = null; S.dissolve(id); this.act.summon(); } } else this.melt = null; if (a === 'sort') this.sort = v; if (a === 'shade') this.shade = this.shade === id ? null : id; if (a === 'versus') this.versus = this.versus === id ? null : id; if (a === 'order') this.act.order(v);
    if (a === 'speak') { saga.speak(this, v); return; } if (a === 'replay') { const c = tale.scenes(s).find(q => q.id === v); if (c) saga.scene(this, c, s.seen.includes(v)); return; } if (a === 'page') { this.page = v; $('body').scrollTop = 0; } if (a === 'event') { this.hide(); this.act.event(v); return; } if (a === 'arena') { this.hide(); this.act.arena(); return; }
    if (a === 'title') s.title = v; if (a === 'go') { this.hide(); this.act.go(id); return; } if (a === 'reef') { this.hide(); this.act.reef(); return; } if (a === 'red') { this.hide(); this.act.red(); return; } if (a === 'retreat') { this.hide(); this.act.retreat(); return; }
    if (a === 'code') { const t = $('code'); t.value = S.export(); t.select(); navigator.clipboard?.writeText(t.value).then(() => this.toast('Код скопирован'), () => this.toast('Выделен, скопируйте вручную')); return; }
    if (a === 'load') { const ok = S.import($('code').value); this.toast(ok ? 'Прогресс загружен' : 'Код не подошёл', ok ? '' : '#ff9c8a'); if (ok) { this.hide(); this.act.reload(); } return; }
    if (a === 'wipe') { if (!this.sure) { this.sure = true; this.render(); return; } this.sure = false; S.reset(); this.hide(); this.act.reload(true); return; }
    if (a === 'back') { const ok = S.restore(); this.toast(ok ? 'Прошлое сохранение возвращено' : 'Прошлого сохранения нет'); if (ok) { this.hide(); this.act.reload(); } return; }
    if (a === 'mute') this.act.mute(); if (a === 'opt') { const [k, x] = v.split(':'); menu.change(this, k, x); } if (a === 'sub') this.sub = v; if (a === 'front') { this.hide(); this.title(); return; }
    S.save(); this.render();
  }
  render() {
    for (const b of $('tabs').children) b.setAttribute('aria-current', b.dataset.tab === this.tab);
    $('purse').textContent = `${N(this.S.s.gold)} золота, ${N(this.S.s.ore)} руды, ${N(this.S.s.herb)} трав`; $('body').innerHTML = this[this.tab](); if (this.tab !== 'more') this.sure = false; if (this.tab !== 'hero') this.want = null;
  }
  hero() {
    const S = this.S, s = S.s, d = S.d, t = TITLES.find(q => q.id === s.title), C = CLASSES[s.cls], up = S.rankUp(), done = (n, q) => `<div class="row"><div><b>${n}</b></div><strong class="${q[0] >= q[1] ? 'ok' : ''}">${q[0]} из ${q[1]}</strong></div>`;
    const card = (n, x, perks, on = '') => `<section class="card ${on}"><h2>${n}</h2><p>${x}</p><p class="hint">${perks.join('. ')}</p>`;
    const choose = S.choosing ? `<h3>Выберите класс</h3><p class="hint">Один раз и навсегда. От класса зависят бонусы и отдельная кнопка умения.</p>${Object.entries(CLASSES).map(([k, q]) => `${card(q.name, q.text, [...q.perks, `Умение «${q.skill.name}»: ${q.skill.text.toLowerCase()}`], this.want === k ? 'on' : '')}<button class="wide" data-do="pick" data-v="${k}">${this.want === k ? `Точно стать: ${q.name}` : 'Выбрать'}</button></section>`).join('')}` : '';
    return `<section class="card top"><b class="rank" style="color:${RANK_COLOR[s.rank]}">${RANKS[s.rank]}</b><div><h2>${t ? esc(t.name) : 'Неизвестный охотник'}</h2><p>${C ? C.name : 'Класс неизвестен'}${s.lord ? ', Повелитель теней' : ''}</p><p>Уровень ${s.lvl}. Боевая мощь: ${N(S.power())}</p><p>HP ${N(s.hp)} / ${N(d.hp)}</p>${bar(s.hp, d.hp, 'hp')}<p>MP ${N(s.mp)} / ${N(d.mp)}</p>${bar(s.mp, d.mp, 'mp')}<p>Опыт ${N(s.xp)} / ${N(S.need())}</p>${bar(s.xp, S.need(), 'xp')}</div></section>${choose}
    <h3>Характеристики${s.pts ? `: свободно ${s.pts}` : ''}</h3>${Object.entries(STATS).map(([k, [n, h]]) => `<div class="row"><div><b>${n}</b><small>${h}</small></div><strong>${S.stat(k)}</strong><button data-do="stat" data-v="${k}" ${s.pts ? '' : 'disabled'} aria-label="Улучшить: ${n}">+</button></div>`).join('')}
    ${up ? `<h3>Путь к рангу ${RANKS[s.rank + 1]}</h3>${done('Уровень', up.lvl)}${done(`Порталы ранга ${RANKS[s.rank]}`, up.clears)}${up.ready ? `<button class="wide" data-do="trial" ${this.act.game().busy ? 'disabled' : ''}>Пройти испытание</button>` : `<p class="hint">Затем испытание: страж портала один на один, без теней.</p>`}` : ''}
    ${C ? `<h3>Класс</h3>${card(C.name, C.text, C.perks, 'on')}</section>` : ''}${s.lord ? `${card(LORD.name, LORD.text, LORD.perks, 'on')}</section>` : ''}
    <h3>В бою</h3><dl>${[['Урон', N(d.atk)], ['Выносливость', N(d.st)], ['Урон навыков', N(d.mag)], ['Защита', N(d.def)], ['Шанс крита', P(d.crit)], ['Урон крита', '×' + d.critMul.toFixed(2)], ['Скорость', d.speed.toFixed(1)], ['Мана в секунду', (d.mp * d.regen).toFixed(1)], d.vamp && ['Лечение от ударов', P(d.vamp)], d.thorn && ['Шипы', P(d.thorn)], d.ward && ['Меньше урона', P(d.ward)], d.cdr && ['Навыки быстрее', P(d.cdr)], ['Шанс редких вещей', '×' + (1 + d.itemLuck * 6).toFixed(2)]].filter(Boolean).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  }
  // Вещь: строка, а по нажатию — все действия кузнеца
  thing(i) {
    const S = this.S, s = S.s, on = S.on(i.id), k = power(i), c = RARITY[i.rar][1], open = this.item === i.id, diff = on ? 0 : S.better(i), kind = i.slot === 'weapon' ? WEAPONS[i.type].hint : '';
    const lines = [i.val ? `${i.slot === 'weapon' || i.name.startsWith('Дага') || (i.slot === 'off' && i.type === 1) ? 'урон' : 'защита'} ${N(i.val * k)}` : '', kind, ...Object.entries(i.bon).map(([b, v]) => `${STATS[b][0].toLowerCase()} +${Math.round(v * k)}`)].filter(Boolean).join(', ');
    const price = q => [q.gold && `${N(q.gold)} зол.`, q.ore && `${q.ore} руды`].filter(Boolean).join(' и '), act = (a, n) => { if (!can[a](s, i)) return ''; const q = cost[a](i); return `<button data-do="${a}" data-v="${i.id}" ${s.gold < q.gold || s.ore < q.ore ? 'disabled' : ''}>${n}: ${price(q)}</button>`; };
    return `<section class="card thing ${open ? 'on' : ''}" style="border-color:${c}"><button class="line" data-do="open" data-v="${i.id}" aria-expanded="${open}"><span><b style="color:${c}">${esc(i.name)}${i.up ? ` +${Number(i.up)}` : ''}</b><small>${SLOTS[i.slot].name}, ранг ${RANKS[i.rank]}, ${i.uq ? 'уникальный' : RARITY[i.rar][0].toLowerCase()}</small></span><em class="${on ? 'ok' : diff > 0 ? 'ok' : 'less'}">${on ? 'надето' : `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${N(Math.abs(diff))}`}</em></button>${open ? `<p>${lines}</p>${i.fx.map(f => `<p class="fx">${EFFECTS[f].name}: ${EFFECTS[f].text}</p>`).join('')}${i.aw ? '<p class="fx">Пробуждена: +15% ко всему</p>' : ''}
    <div class="acts"><button data-do="equip" data-v="${i.id}">${on ? 'Снять' : 'Надеть'}</button>${act('up', chance(i) < 1 ? `Заточить, удача ${P(chance(i))}` : 'Заточить')}${act('wake', 'Пробудить')}${act('raise', `До ранга ${RANKS[i.rank + 1]}`)}${act('roll', 'Сменить бонусы')}${on || i.uq ? '' : `<button data-do="sell" data-v="${i.id}">Продать: ${N(S.worth(i))}</button><button data-do="scrap" data-v="${i.id}">Разобрать: ${oreOf(i)} руды</button>`}</div>${chance(i) < 1 && can.up(s, i) ? '<p class="hint">При неудаче заточка падает на 1, но не ниже +10. Вещь не ломается.</p>' : ''}` : ''}</section>`;
  }
  bag() {
    const S = this.S, s = S.s, f = this.filter, list = s.inv.filter(i => f === 'all' || i.slot === f).sort((a, b) => S.on(b.id) - S.on(a.id) || b.rar - a.rar || b.rank - a.rank), junk = s.inv.some(i => i.rar < 2 && !S.on(i.id));
    return `<div class="row"><div><b>Зелья: ${s.potions} из 5</b><small>Восстанавливает 45% здоровья</small></div><button class="wide" data-do="potion" ${s.potions >= 5 || s.gold < S.potionCost() ? 'disabled' : ''}>Купить за ${S.potionCost()}</button></div>
    <h3>Надето</h3><div class="worn">${Object.entries(CELLS).map(([c, n]) => { const i = S.item(s.eq[c]); return `<button data-do="filter" data-v="${c.replace(/\d/, '')}" ${i ? `style="border-color:${RARITY[i.rar][1]}"` : ''}><small>${n}</small><span>${i ? esc(i.name.split(' ')[0]) + (i.up ? ` +${i.up}` : '') : 'пусто'}</span></button>`; }).join('')}</div>
    <h3>Сумка: ${s.inv.length} из 60</h3><div class="chips"><button data-do="filter" data-v="all" aria-pressed="${f === 'all'}">Все</button>${Object.entries(SLOTS).filter(([k]) => s.inv.some(i => i.slot === k) || f === k).map(([k, q]) => `<button data-do="filter" data-v="${k}" aria-pressed="${f === k}">${q.name}</button>`).join('')}</div>
    ${junk ? '<div class="acts"><button data-do="junk">Продать обычные и необычные</button><button data-do="dust">Разобрать их на руду</button></div>' : ''}
    ${list.map(i => this.thing(i)).join('') || '<p>Здесь пусто. Вещи выпадают из сундуков, элитных врагов и боссов.</p>'}<p class="hint">Число справа — как изменится боевая мощь, если надеть вещь.</p>
    <h3>Уникальные вещи: ${s.uniq.length} из ${Object.keys(UNIQUES).length}</h3>${Object.entries(UNIQUES).map(([k, q]) => `<div class="row ${s.uniq.includes(k) ? '' : 'off'}"><div><b>${q.name}</b><small>${q.how}</small></div>${s.uniq.includes(k) ? '<strong class="ok">есть</strong>' : ''}</div>`).join('')}`;
  }
  skill() {
    const S = this.S, s = S.s;
    const node = (k, deep) => { const q = S.skill(k), l = s.skills[k] ?? 0, lock = S.locked(k); return `<div class="row node ${lock ? 'off' : ''}" style="--deep:${deep}"><div><b>${q.name}</b> <span class="pips">${'#'.repeat(l)}${'.'.repeat(MAX_SKILL - l)}</span><small>${q.text}${q.mp ? `. Мана ${q.mp}, перезарядка ${q.cd} с` : ' за уровень'}${q.scale ? `, зависит: ${q.scale}` : ''}</small>${lock ? `<small class="lock">${lock}</small>` : ''}</div><button data-do="learn" data-v="${k}" ${s.sp && !lock && l < MAX_SKILL ? '' : 'disabled'} aria-label="${l ? 'Улучшить' : 'Изучить'}: ${q.name}">+</button></div>${Object.keys(NODES).filter(n => NODES[n].req?.[0] === k && NODES[n].branch === q.branch).map(n => node(n, deep + 1)).join('')}`; };
    return `<p>Свободных очков навыков: <b class="pips">${s.sp}</b>. Каждый уровень стоит одно очко.</p>${Object.entries(BRANCHES).map(([b, n]) => `<h3>${n}</h3><div class="tree">${Object.keys(NODES).filter(k => NODES[k].branch === b && !NODES[k].req && (!NODES[k].hidden || s.skills[k])).map(k => node(k, 0)).join('')}</div>`).join('')}`;
  }
  army() {
    const S = this.S, s = S.s; if (!s.skills.call) return '<p>Эта сила ещё спит. Победите стража первого портала.</p>';
    const D = S.d, might = t => shades.might(t, D, s.lvl), by = { power: (a, b) => might(b) - might(a), lvl: (a, b) => b.lvl - a.lvl, grade: (a, b) => b.grade - a.grade || b.rar - a.rar, fresh: (a, b) => b.id - a.id }[this.sort];
    const list = [...s.shadows].sort((a, b) => s.squad.includes(b.id) - s.squad.includes(a.id) || by(a, b)), chips = (q, a, on) => `<div class="chips">${q.map(([k, n]) => `<button data-do="${a}" data-v="${k}" aria-pressed="${on === k}">${n}</button>`).join('')}</div>`;
    return `<div class="row"><div><b>В отряде ${s.squad.length} из ${D.squad}</b><small>Хранится ${s.shadows.length} из ${D.store}. Сила отряда: ${N(s.squad.reduce((v, id) => v + might(S.shade(id)), 0))}</small></div><button class="wide" data-do="best" ${s.shadows.length ? '' : 'disabled'}>Собрать сильнейших</button></div>
    <div class="row"><div><b>Эссенция теней: ${N(s.ess)}</b><small>Элитные враги, стражи, неудачное извлечение, растворение</small></div></div><div class="row"><div><b>Ядра стражей: ${N(s.cores)}</b><small>По одному за портал, три за красный</small></div></div>
    <h3>Приказ</h3>${chips(Object.entries(ORDERS).map(([k, q]) => [k, q.name]), 'order', s.order)}<p class="hint">${ORDERS[s.order].text}. В бою — кнопка «Приказ».</p>
    <h3>Тени</h3>${list.length > 1 ? chips([['power', 'По силе'], ['lvl', 'По уровню'], ['grade', 'По ступени'], ['fresh', 'Новые']], 'sort', this.sort) : ''}
    ${list.map(t => this.ghost(t, might(t))).join('') || '<p>Теней нет. Победите врага, подойдите к нему и нажмите «Тени».</p>'}<p class="hint">Тени растут в бою, но возвышаются только по вашему решению. Если вы не бьёте стража ${SHADOW.lazy} секунд, тени наносят ему впятеро меньше урона.</p>`;
  }
  // Тень: строка, а по нажатию — показатели, навык, развитие и эволюция
  ghost(t, power) {
    const S = this.S, s = S.s, on = s.squad.includes(t.id), open = this.shade === t.id, c = RARITY[t.rar][1], q = shades.traits(t, S.d, s.lvl), sk = shades.skillOf(t), other = this.versus !== t.id && S.shade(this.versus), o = other && shades.traits(other, S.d, s.lvl);
    const diff = (v, w, f) => { if (!o) return ''; const x = v - w; return Math.abs(x) < 1e-6 ? ' <span class="less">=</span>' : ` <span class="${x > 0 ? 'ok' : 'less'}">${x > 0 ? '+' : '−'}${f(Math.abs(x))}</span>`; }, F = v => v.toFixed(1).replace('.', ',');
    const need = open && shades.needs(s, t), cost = shades.trainCost(t), max = t.lvl >= s.lvl + SHADOW.ahead;
    return `<section class="card thing ${on ? 'on' : ''}" style="border-color:${c}"><button class="line" data-do="shade" data-v="${t.id}" aria-expanded="${open}"><span><b style="color:${c}">${esc(t.name)}</b><small>${GRADES[t.grade]}, уровень ${Number(t.lvl)}${on ? ', в отряде' : ''}${s.chief === t.id ? ', командир' : ''}</small></span><em class="${shades.ready(s, t) ? 'ok' : ''}">${shades.ready(s, t) ? 'эволюция' : N(power)}</em></button>${open ? `${bar(t.xp, shades.xpNeed(t), 'xp')}
    <p class="hint">Ранг ${RANKS[t.rank]}, редкость: ${SHADE_RAR[t.rar]}. ${esc(shades.origin(t))}</p><p class="fx">${sk.name}: ${sk.text.toLowerCase()}. Раз в ${Math.round(sk.cd * SHADOW.skillCd[t.grade])} с</p>${o ? `<p class="hint">Сравнение с тенью: ${esc(other.name)}</p>` : ''}
    <dl><dt>Здоровье</dt><dd>${N(q.hp)}${o ? diff(q.hp, o.hp, N) : ''}</dd><dt>Урон</dt><dd>${N(q.atk)}${o ? diff(Math.ceil(q.atk), Math.ceil(o.atk), N) : ''}</dd><dt>Защита</dt><dd>${P(q.def)}${o ? diff(q.def, o.def, P) : ''}</dd><dt>Скорость</dt><dd>${F(q.speed)}${o ? diff(q.speed, o.speed, F) : ''}</dd><dt>Атака</dt><dd>${q.type}</dd><dt>Победы</dt><dd>${N(t.kills)}</dd><dt>Стражи вместе с вами</dt><dd>${N(t.wins)}</dd></dl>
    ${need ? `<h3>До ступени «${GRADES[t.grade + 1]}»</h3>${need.map(([n, a, b]) => `<div class="row"><div>${n}</div><strong class="${a >= b ? 'ok' : ''}">${N(Math.min(a, b))} из ${b}</strong></div>`).join('')}` : '<p class="ok">Высшая ступень</p>'}
    <div class="acts">${need ? `<button data-do="evolve" data-v="${t.id}" ${shades.ready(s, t) ? '' : 'disabled'}>Эволюция</button>` : ''}<button data-do="train" data-v="${t.id}" ${s.ess < cost || max ? 'disabled' : ''}>${max ? `Уровень на пределе: ваш +${SHADOW.ahead}` : `Уровень +1: ${cost} эссенции`}</button><button data-do="squad" data-v="${t.id}" ${!on && s.squad.length >= S.d.squad ? 'disabled' : ''}>${on ? 'Отозвать' : 'В отряд'}</button>${on && t.grade > 1 ? `<button data-do="lead" data-v="${t.id}">${s.chief === t.id ? 'Снять командира' : `Командир: отряд +${P(SHADOW.chief[t.grade])} урона`}</button>` : ''}<button data-do="versus" data-v="${t.id}" aria-pressed="${this.versus === t.id}">${this.versus === t.id ? 'Не сравнивать' : 'Сравнить с другими'}</button><button data-do="dissolve" data-v="${t.id}">${this.melt === t.id ? 'Точно растворить?' : `Растворить: +${shades.melt(t)} эссенции`}</button></div>` : ''}</section>`;
  }
  quest() { return saga.quest(this); }
  gate() {
    const S = this.S, s = S.s, g = this.act.game(); if (g.run) return `<section class="card on"><h2>${g.map.name}</h2><p>Вы внутри портала ранга ${RANKS[g.run.rank]}. До прорыва ${clock(g.run.t)}.</p>${trapped(g.run) ? `<p class="hint">Выход запечатан. Победите элитных врагов: осталось ${g.run.seals}.</p>` : `<button class="wide" data-do="retreat">${g.run.done ? 'Выйти из портала' : 'Отступить'}</button>`}</section>`;
    if (g.busy) return `<p>${g.raid ? 'Идёт мировое событие. Сначала отбейте все волны.' : 'Сначала отбейте прорыв во дворе.'}</p>`;
    const up = S.rankUp();
    const red = s.red === null ? '' : `<section class="card on" style="border-color:#ff3b3b"><h2 style="color:#ff6b6b">Красный портал, ранг ${RANKS[s.red]}</h2><p>Хозяин: ${BOSSES[bossOf(s.red, true)].name}. Враги сильнее, выход закрыт, пока целы печати.</p><p>Опыта в ${String(RED.xp).replace('.', ',')} раза больше, руды втрое, ещё ${RED.loot} вещи с повышенным шансом редких. При поражении теряется половина золота и находок захода.</p><button class="wide" data-do="red">Войти в красный портал</button></section>`;
    const road = `<section class="card"><h2>${g.map.city ? 'Двор' : 'Город охотников'}</h2><p>${g.map.city ? 'Ваш дом: чучела для тренировки и пруд.' : 'Гильдия, кузнец, торговец, алхимик и доска заданий. Пешком — через ворота внизу двора.'}</p><button class="wide" data-do="${g.map.city ? 'home' : 'town'}">${g.map.city ? 'Пойти домой' : 'Пойти в город'}</button></section>`;
    return `${saga.doors(this)}${road}${red}${up?.ready ? `<section class="card on"><h2>Испытание на ранг ${RANKS[s.rank + 1]}</h2><p>${BOSSES[s.rank].name}, один на один, без теней. Поражение ничего не отнимает.</p><button class="wide" data-do="trial">Начать испытание</button></section>` : ''}${DUNGEONS.map((D, r) => { const ok = r <= s.rank; return `<section class="card ${ok ? '' : 'off'}" style="border-color:${ok ? RANK_COLOR[r] : ''}"><h2><b style="color:${RANK_COLOR[r]}">${RANKS[r]}</b> ${D.name}</h2><p>${ok ? `Уровень ${RANK_LEVEL[r]}+, вам ${S.advice(r)}. Страж: ${BOSSES[r].name}. Закрыт раз: ${s.cleared[r]}${s.best[r] ? `. Лучшая оценка: ${' DCBAS'[s.best[r]]}` : ''}` : `Откроется на ранге ${RANKS[r]}`}</p>${ok ? `<button class="wide" data-do="go" data-v="${r}">Войти</button>` : ''}</section>`; }).join('')}
    <section class="card"><h2>Риф</h2><p>Тихое место без врагов. Жемчужин найдено: ${s.pearls.length} из 10. Каждая даёт опыт и золото.</p><button class="wide" data-do="reef">Нырнуть</button></section>`;
  }
  more() {
    const tabs = `<div class="chips">${[['opt', 'Настройки'], ['keys', 'Управление'], ['save', 'Сохранение']].map(([k, n]) => `<button data-do="sub" data-v="${k}" aria-pressed="${this.sub === k}">${n}</button>`).join('')}</div>`;
    if (this.sub === 'opt') return tabs + menu.settings(this) + '<button class="wide" data-do="front">Главное меню</button>';
    if (this.sub === 'keys') return `${tabs}<h3>Управление</h3><dl><dt>Идти</dt><dd>палец или WASD</dd><dt>Удар</dt><dd>кнопка, J, клик</dd><dt>Сильный удар</dt><dd>K, правый клик</dd><dt>Блок</dt><dd>L, C</dd><dt>Рывок</dt><dd>пробел, Shift</dd><dt>Навыки</dt><dd>1, 2, 3, 4, 5</dd><dt>Умение класса</dt><dd>6, F</dd><dt>Зелье</dt><dd>Q</dd><dt>Действие</dt><dd>E</dd><dt>Приказ теням</dt><dd>T</dd><dt>Меню</dt><dd>I, Tab</dd><dt>Масштаб</dt><dd>два пальца, колесо</dd></dl>
    <p class="hint">Блок перед самым ударом отражает его и снаряды, ответ после этого сильнее. Красный x над врагом — блок не поможет. Два лёгких удара и сильный — завершающий; следующий удар, нажатый в конце текущего, бьёт на 15% сильнее. Щит рыцаря пробивает сильный удар. Рывок в момент удара врага замедляет время. После рывка или удара о землю босс уязвим и получает двойной урон. На каждой фазе босс меняет приёмы. Красные круги на полу — опасность, голубые — спасение. Шипы на полу щёлкают перед ударом и ранят врагов тоже. Красная бочка взрывается от удара.</p>`;
    return `${tabs}<h3>Сохранение</h3><p>${this.act.cloud()} Код переносит прогресс на другое устройство.</p><textarea id="code" rows="3" aria-label="Код сохранения" placeholder="Вставьте код сюда" spellcheck="false"></textarea><div class="acts"><button data-do="code">Получить код</button><button data-do="load">Загрузить код</button></div>${this.S.backup ? '<button class="wide" data-do="back">Вернуть прошлое сохранение</button> ' : ''}<button class="wide danger" data-do="wipe">${this.sure ? 'Точно стереть весь прогресс?' : 'Начать заново'}</button>`;
  }
}
