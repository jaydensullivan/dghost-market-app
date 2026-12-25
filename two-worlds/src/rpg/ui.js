// Экран Системы: полоски, кнопки, меню, уведомления, миникарта.
import { RANKS, RANK_COLOR, RANK_LEVEL, STATS, SKILLS, PASSIVES, MAX_SKILL, RARITY, WEAPONS, GRADES, DUNGEONS, BOSSES, STORY, TITLES } from './data.js';

const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), N = v => Math.max(0, Math.ceil(v)).toLocaleString('ru-RU');
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, SLOT = { weapon: 'Оружие', armor: 'Броня', ring: 'Артефакт' };
const TABS = [['hero', 'Герой'], ['bag', 'Вещи'], ['skill', 'Навыки'], ['army', 'Тени'], ['quest', 'Задания'], ['gate', 'Порталы'], ['more', 'Ещё']];
const bar = (v, m, c) => `<i class="bar ${c}"><i style="width:${Math.min(100, Math.max(0, v / m * 100)).toFixed(1)}%"></i></i>`;

export class UI {
  constructor(state, act) {
    this.S = state; this.act = act; this.tab = 'hero'; this.open = false; this.queue = []; this.last = {};
    $('tabs').innerHTML = TABS.map(([k, n]) => `<button data-tab="${k}">${n}</button>`).join('');
    $('tabs').addEventListener('click', e => { const k = e.target.dataset?.tab; if (k) this.show(k); });
    $('body').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.do(b.dataset.do, b.dataset.v); });
    $('close').addEventListener('click', () => this.hide()); $('sys').addEventListener('click', () => this.show(this.tab)); $('sysok').addEventListener('click', () => this.nextSystem());
    $('hud').addEventListener('click', () => this.show('hero'));
  }
  get paused() { return this.open || !$('system').hidden; }
  show(tab) { this.tab = tab; this.open = true; $('menu').hidden = false; this.render(); $('body').scrollTop = 0; }
  hide() { this.open = false; $('menu').hidden = true; this.S.save(); }
  toggle() { if (this.open) this.hide(); else this.show(this.tab); }

  // Уведомления
  toast(text, color = '') { const p = document.createElement('p'); p.textContent = text; if (color) p.style.color = color; $('log').append(p); while ($('log').children.length > 4) $('log').firstChild.remove(); setTimeout(() => p.remove(), 3800); }
  loot(it) { this.toast(`${RARITY[it.rar][0]}: ${it.name}`, RARITY[it.rar][1]); }
  flash(text) { if (this.ft === text && performance.now() - this.fa < 1500) return; this.ft = text; this.fa = performance.now(); this.toast(text, '#ffcf8a'); }
  banner(a, b) { $('banner').innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`; $('banner').classList.remove('on'); void $('banner').offsetWidth; $('banner').classList.add('on'); }
  pain() { $('pain').classList.remove('on'); void $('pain').offsetWidth; $('pain').classList.add('on'); }
  system(title, lines, button = 'Принять', then) { this.queue.push({ title, lines, button, then }); if ($('system').hidden) this.nextSystem(true); }
  nextSystem(first) { if (!first) { const q = this.queue.shift(); q?.then?.(); } const q = this.queue[0]; $('system').hidden = !q; if (q) { $('sysbox').innerHTML = `<h2>${esc(q.title)}</h2>${q.lines.map(l => `<p>${esc(l)}</p>`).join('')}`; $('sysok').textContent = q.button; $('sysok').focus({ preventScroll: true }); } }
  notify(kind, v) {
    if (kind === 'level') { this.banner(`УРОВЕНЬ ${v}`, 'Здоровье и мана восстановлены. +5 очков, +1 навык'); this.act.sound.level(); }
    else if (kind === 'rank') this.system('Повышение ранга', [`Гильдия признала вас охотником ранга ${v}.`, 'Открыт новый портал. Место в отряде теней: +1.'], 'Дальше');
    else { this.toast(v, kind === 'quest' ? '#aef3e6' : ''); this.act.sound.system(); }
  }

  // Полоски и кнопки, обновляются только при изменениях
  set(id, v, f) { if (this.last[id] !== v) { this.last[id] = v; f($(id), v); } }
  frame(g) {
    const s = this.S.s, d = this.S.d, html = (e, v) => { e.innerHTML = v; }, text = (e, v) => { e.textContent = v; };
    this.set('hud', `<b style="color:${RANK_COLOR[s.rank]}">${RANKS[s.rank]}</b><div><span>Ур. ${s.lvl}${s.pts + s.sp ? ' <em>+</em>' : ''}</span><span>${N(s.hp)} / ${N(d.hp)}</span>${bar(s.hp, d.hp, 'hp')}${bar(s.mp, d.mp, 'mp')}${bar(s.xp, this.S.need(), 'xp')}</div>`, html);
    const r = g.run, st = STORY[s.story]; let goal = '';
    if (r) goal = r.done ? 'Портал закрыт. Выход открыт' : `Прорыв через ${clock(r.t)}`; else if (g.siege != null) goal = `Врагов во дворе: ${g.foes().filter(f => !f.dummy).length}`; else if (st) { const [a, b] = st.goal(s); goal = `${st.name}: ${a} из ${b}`; }
    this.set('status', goal, text); this.set('status2', r && !r.done && r.t < 60, (_, v) => $('status').classList.toggle('hot', v));
    const b = r?.boss, on = b && b.hp > 0 && b.state !== 'idle';
    this.set('boss', on ? `<span>${esc(b.K.name)}${b.open > 0 ? ' · уязвим' : ''}</span>${bar(b.hp, b.max, 'hp')}` : '', (e, v) => { e.innerHTML = v; e.hidden = !v; });
    for (const k in SKILLS) { const q = SKILLS[k], has = !!s.skills[k], cd = Math.ceil(g.cds[k] ?? 0); this.set('s_' + k, `${has}|${cd}|${s.mp >= q.mp}`, e => { e.hidden = !has; e.querySelector('u').textContent = cd > 0 ? cd : ''; e.classList.toggle('dim', cd > 0 || s.mp < q.mp); }); }
    this.set('potion', `${s.potions}|${Math.ceil(g.drink)}`, e => { e.querySelector('span').textContent = `Зелье ${s.potions}`; e.classList.toggle('dim', !s.potions || g.drink > 0); });
    this.set('do', g.action?.text ?? '', (e, v) => { e.textContent = v; e.hidden = !v; });
    this.mt = (this.mt ?? 0) + 1; if (this.mt % 12 === 0 || this.last.map !== g.map) { this.last.map = g.map; this.minimap(g); }
  }
  minimap(g) {
    const c = $('mini'), m = g.map; c.hidden = !m.bounds; if (!m.bounds) return; const x = c.getContext('2d'), [x0, z0, w, l] = m.bounds, k = Math.min(c.width / w, c.height / l), ox = (c.width - w * k) / 2, oz = (c.height - l * k) / 2, X = a => ox + (a - x0) * k, Z = a => oz + (a - z0) * k;
    x.clearRect(0, 0, c.width, c.height); x.lineWidth = 2;
    for (const r of m.rooms) { const known = r.seen || r.from?.seen && r.type !== 'secret'; if (!known) continue; if (r.from?.seen || r.seen && r.from) { x.strokeStyle = '#6f68a8'; x.beginPath(); x.moveTo(X(r.x), Z(r.z)); x.lineTo(X(r.from.x), Z(r.from.z)); x.stroke(); } }
    for (const r of m.rooms) { if (!r.seen && !(r.from?.seen && r.type !== 'secret')) continue; x.fillStyle = r.seen ? '#4b4674' : '#23213a'; x.fillRect(X(r.x - r.hw), Z(r.z - r.hh), r.hw * 2 * k, r.hh * 2 * k); if (r.type === 'boss') { x.fillStyle = '#ff5d5d'; x.fillRect(X(r.x) - 4, Z(r.z) - 4, 8, 8); } }
    x.fillStyle = '#ffcf8a'; x.beginPath(); x.arc(X(g.hero.x), Z(g.hero.z), 5, 0, 7); x.fill();
  }
  result(r) { this.system('Подземелье закрыто', [`Время до прорыва: ${clock(r.t)}`, `Побеждено: ${r.kills}. Опыт: ${N(r.xp + r.bonus)}. Золото: ${N(r.gold)}`, r.hurt === 0 ? 'Ни одной раны. Безупречно.' : `Получено урона: ${N(r.hurt)}`, ...r.items.map(i => `${RARITY[i.rar][0]}: ${i.name}`)], 'Во двор'); }

  // Меню
  do(a, v) {
    const S = this.S, s = S.s, id = Number(v);
    if (a === 'stat') S.addStat(v); if (a === 'learn') { S.learn(v); } if (a === 'equip') S.equip(id); if (a === 'sell') S.sell(id); if (a === 'forge') S.forge(id); if (a === 'potion') S.buyPotion();
    if (a === 'junk') for (const i of [...s.inv]) if (i.rar < 2) S.sell(i.id);
    if (a === 'squad') { S.toggleSquad(id); this.act.summon(); } if (a === 'dissolve') { S.dissolve(id); this.act.summon(); } if (a === 'hold') s.hold = !s.hold;
    if (a === 'title') s.title = v; if (a === 'go') { this.hide(); this.act.go(id); return; } if (a === 'reef') { this.hide(); this.act.reef(); return; } if (a === 'retreat') { this.hide(); this.act.retreat(); return; }
    if (a === 'code') { const t = $('code'); t.value = S.export(); t.select(); navigator.clipboard?.writeText(t.value).then(() => this.toast('Код скопирован'), () => this.toast('Выделен, скопируйте вручную')); return; }
    if (a === 'load') { const ok = S.import($('code').value); this.toast(ok ? 'Прогресс загружен' : 'Код не подошёл', ok ? '' : '#ff9c8a'); if (ok) { this.hide(); this.act.reload(); } return; }
    if (a === 'wipe') { if (!this.sure) { this.sure = true; this.render(); return; } this.sure = false; S.reset(); this.hide(); this.act.reload(true); return; }
    if (a === 'back') { const ok = S.restore(); this.toast(ok ? 'Прошлое сохранение возвращено' : 'Прошлого сохранения нет'); if (ok) { this.hide(); this.act.reload(); } return; }
    if (a === 'mute') this.act.mute();
    S.save(); this.render();
  }
  render() {
    for (const b of $('tabs').children) b.setAttribute('aria-current', b.dataset.tab === this.tab);
    $('purse').textContent = `${N(this.S.s.gold)} золота`; $('body').innerHTML = this[this.tab](); if (this.tab !== 'more') this.sure = false;
  }
  hero() {
    const S = this.S, s = S.s, d = S.d, t = TITLES.find(q => q.id === s.title);
    return `<section class="card top"><b class="rank" style="color:${RANK_COLOR[s.rank]}">${RANKS[s.rank]}</b><div><h2>${t ? esc(t.name) : 'Неизвестный охотник'}</h2><p>Уровень ${s.lvl}. Боевая мощь: ${N(S.power())}</p><p>HP ${N(s.hp)} / ${N(d.hp)}</p>${bar(s.hp, d.hp, 'hp')}<p>MP ${N(s.mp)} / ${N(d.mp)}</p>${bar(s.mp, d.mp, 'mp')}<p>Опыт ${N(s.xp)} / ${N(S.need())}</p>${bar(s.xp, S.need(), 'xp')}</div></section>
    <h3>Характеристики${s.pts ? `: свободно ${s.pts}` : ''}</h3>${Object.entries(STATS).map(([k, [n, h]]) => `<div class="row"><div><b>${n}</b><small>${h}</small></div><strong>${S.stat(k)}</strong><button data-do="stat" data-v="${k}" ${s.pts ? '' : 'disabled'} aria-label="Улучшить: ${n}">+</button></div>`).join('')}
    <h3>В бою</h3><dl><dt>Урон</dt><dd>${N(d.atk)}</dd><dt>Урон навыков</dt><dd>${N(d.mag)}</dd><dt>Защита</dt><dd>${N(d.def)}</dd><dt>Шанс крита</dt><dd>${Math.round(d.crit * 100)}%</dd></dl>`;
  }
  bag() {
    const S = this.S, s = S.s, on = Object.values(s.eq), list = [...s.inv].sort((a, b) => on.includes(b.id) - on.includes(a.id) || b.rank - a.rank || b.rar - a.rar);
    return `<div class="row"><div><b>Зелья: ${s.potions} из 5</b><small>Восстанавливает 45% здоровья</small></div><button class="wide" data-do="potion" ${s.potions >= 5 || s.gold < S.potionCost() ? 'disabled' : ''}>Купить за ${S.potionCost()}</button></div>
    ${list.some(i => i.rar < 2 && !on.includes(i.id)) ? '<button class="wide" data-do="junk">Продать обычные и необычные</button>' : ''}
    ${list.map(i => { const w = on.includes(i.id), up = 1 + i.up * 0.1, cost = S.upCost(i); return `<section class="card" style="border-color:${RARITY[i.rar][1]}"><h2 style="color:${RARITY[i.rar][1]}">${esc(i.name)}${i.up ? ` +${Number(i.up)}` : ''}</h2><p>${SLOT[i.slot]}, ранг ${RANKS[i.rank]}, ${RARITY[i.rar][0].toLowerCase()}${w ? '. <b>Надето</b>' : ''}</p><p>${[i.slot === 'weapon' ? `урон ${N(i.val * up)}, ${['обычная скорость', 'быстрый', 'медленный'][i.type]}` : i.slot === 'armor' ? `защита ${N(i.val * up)}` : '', ...Object.entries(i.bon).filter(([k]) => STATS[k]).map(([k, v]) => `${STATS[k][0].toLowerCase()} +${Math.round(v * up)}`)].filter(Boolean).join(', ')}</p><div class="acts"><button data-do="equip" data-v="${i.id}">${w ? 'Снять' : 'Надеть'}</button><button data-do="forge" data-v="${i.id}" ${i.up >= 10 || s.gold < cost ? 'disabled' : ''}>${i.up >= 10 ? 'Предел' : `Улучшить за ${N(cost)}`}</button>${w ? '' : `<button data-do="sell" data-v="${i.id}">Продать за ${N(S.worth(i))}</button>`}</div></section>`; }).join('') || '<p>Пока пусто. Вещи выпадают из сундуков, элитных врагов и боссов.</p>'}`;
  }
  skill() {
    const s = this.S.s, one = (k, q) => { const l = s.skills[k] ?? 0, lock = q.locked && !l ? 'Откроется после первого босса' : s.lvl < q.lvl ? `Нужен уровень ${q.lvl}` : ''; return `<div class="row"><div><b>${q.name}</b> <span class="pips">${'#'.repeat(l)}${'.'.repeat(MAX_SKILL - l)}</span><small>${q.text}${q.mp ? `. Мана ${q.mp}, перезарядка ${q.cd} с` : ''}</small>${lock ? `<small class="lock">${lock}</small>` : ''}</div><button data-do="learn" data-v="${k}" ${s.sp && !lock && l < MAX_SKILL ? '' : 'disabled'} aria-label="${l ? 'Улучшить' : 'Изучить'}: ${q.name}">+</button></div>`; };
    return `<h3>Активные: очков ${s.sp}</h3>${Object.entries(SKILLS).map(([k, q]) => one(k, q)).join('')}<h3>Пассивные</h3>${Object.entries(PASSIVES).map(([k, q]) => one(k, q)).join('')}`;
  }
  army() {
    const S = this.S, s = S.s; if (!s.skills.call) return '<p>Эта сила ещё спит. Победите стража первого портала.</p>';
    const list = [...s.shadows].sort((a, b) => s.squad.includes(b.id) - s.squad.includes(a.id) || b.grade - a.grade || b.lvl - a.lvl);
    return `<div class="row"><div><b>В отряде ${s.squad.length} из ${S.d.squad}</b><small>${s.hold ? 'Держатся рядом с вами' : 'Нападают на всех вокруг'}</small></div><button class="wide" data-do="hold">${s.hold ? 'Нападать' : 'Держаться рядом'}</button></div>
    ${list.map(t => { const on = s.squad.includes(t.id); return `<section class="card ${on ? 'on' : ''}"><h2>${esc(t.name)}</h2><p>${GRADES[t.grade] ?? ''}, уровень ${Number(t.lvl)}${on ? '. <b>В отряде</b>' : ''}</p>${bar(t.xp, 40 + t.lvl * 30, 'xp')}<div class="acts"><button data-do="squad" data-v="${t.id}" ${!on && s.squad.length >= S.d.squad ? 'disabled' : ''}>${on ? 'Отозвать' : 'В отряд'}</button><button data-do="dissolve" data-v="${t.id}">Растворить</button></div></section>`; }).join('') || '<p>Теней нет. Победите врага, подойдите к нему и нажмите «Тени».</p>'}<p class="hint">Растворённая тень отдаёт опыт теням в отряде. Каждые 15 уровней тень возвышается.</p>`;
  }
  quest() {
    const S = this.S, s = S.s, q = STORY[s.story], d = s.daily, r = S.dailyReward(), line = (n, a, b) => `<div class="row"><div><b>${n}</b></div><strong class="${a >= b ? 'ok' : ''}">${Math.min(a, b)} из ${b}</strong></div>`;
    return `<h3>История</h3>${q ? `<section class="card on"><h2>${q.name}</h2><p>${q.text}</p><p>Награда: ${N(q.xp)} EXP, ${N(q.gold)} золота</p></section>` : '<section class="card on"><h2>Две половины</h2><p>Первый Охотник пал. Книга снова цела, и последнюю строку в ней пишете вы.</p></section>'}
    <h3>Сегодня: стань сильнее</h3>${line('Победить монстров', d.kill, 10)}${line('Закрыть подземелье', d.clear, 1)}${line('Улучшить характеристику', d.stat, 1)}<p>${d.done ? 'Выполнено. Новое задание завтра.' : `Награда: ${N(r.xp)} EXP, ${N(r.gold)} золота`}</p>
    <h3>Титулы: ${s.titles.length} из ${TITLES.length}</h3><p class="hint">Бонусы всех полученных титулов складываются.</p>${TITLES.map(t => { const on = s.titles.includes(t.id); return `<div class="row ${on ? '' : 'off'}"><div><b>${t.name}</b><small>${t.how}. ${Object.entries(t.bonus).map(([k, v]) => `${STATS[k][0]} +${v}`).join(', ')}</small></div>${on ? `<button class="wide" data-do="title" data-v="${t.id}" ${s.title === t.id ? 'disabled' : ''}>${s.title === t.id ? 'Выбран' : 'Носить'}</button>` : ''}</div>`; }).join('')}`;
  }
  gate() {
    const S = this.S, s = S.s, g = this.act.game(); if (g.run) return `<section class="card on"><h2>${g.map.name}</h2><p>Вы внутри портала ранга ${RANKS[g.run.rank]}. До прорыва ${clock(g.run.t)}.</p><button class="wide" data-do="retreat">${g.run.done ? 'Вернуться во двор' : 'Отступить'}</button></section>`;
    if (g.siege != null) return '<p>Сначала отбейте прорыв во дворе.</p>';
    return `${DUNGEONS.map((D, r) => { const ok = r <= s.rank; return `<section class="card ${ok ? '' : 'off'}" style="border-color:${ok ? RANK_COLOR[r] : ''}"><h2><b style="color:${RANK_COLOR[r]}">${RANKS[r]}</b> ${D.name}</h2><p>${ok ? `Уровень ${RANK_LEVEL[r]}+, вам ${S.advice(r)}. Страж: ${BOSSES[r].name}. Закрыт раз: ${s.cleared[r]}` : `Откроется, когда закроете портал ранга ${RANKS[r - 1]}`}</p>${ok ? `<button class="wide" data-do="go" data-v="${r}">Войти</button>` : ''}</section>`; }).join('')}
    <section class="card"><h2>Риф</h2><p>Тихое место без врагов. Жемчужин найдено: ${s.pearls.length} из 10. Каждая даёт опыт и золото.</p><button class="wide" data-do="reef">Нырнуть</button></section>`;
  }
  more() {
    return `<h3>Управление</h3><dl><dt>Идти</dt><dd>палец или WASD</dd><dt>Удар</dt><dd>кнопка, J, клик</dd><dt>Сильный удар</dt><dd>K, правый клик</dd><dt>Рывок</dt><dd>пробел, Shift</dd><dt>Навыки</dt><dd>1, 2, 3, 4, 5</dd><dt>Зелье</dt><dd>Q</dd><dt>Действие</dt><dd>E</dd><dt>Меню</dt><dd>I, Tab</dd><dt>Масштаб</dt><dd>два пальца, колесо</dd></dl>
    <p class="hint">Рывок в момент удара врага замедляет время. После рывка или удара о землю босс уязвим и получает двойной урон.</p><button class="wide" data-do="mute">Звук: ${this.act.muted() ? 'выключен' : 'включён'}</button>
    <h3>Сохранение</h3><p>${this.act.cloud()} Код переносит прогресс на другое устройство.</p><textarea id="code" rows="3" aria-label="Код сохранения" placeholder="Вставьте код сюда" spellcheck="false"></textarea><div class="acts"><button data-do="code">Получить код</button><button data-do="load">Загрузить код</button></div>${this.S.backup ? '<button class="wide" data-do="back">Вернуть прошлое сохранение</button> ' : ''}<button class="wide danger" data-do="wipe">${this.sure ? 'Точно стереть весь прогресс?' : 'Начать заново'}</button>`;
  }
}
