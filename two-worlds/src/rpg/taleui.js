// Экраны сюжета: окно разговора, раздел «Задания», летопись, карточка мирового события. Тексты — story.js, правила — tale.js и events.js.
import { TITLES, STATS, FOES, BOSSES, SHADE_LORE, RANKS } from './data.js';
import { WHO, CHAPTERS, FINALE, SECRETS, NEMESES, LORE } from './story.js';
import * as tale from './tale.js';
import * as events from './events.js';

const $ = id => document.getElementById(id), N = v => Math.max(0, Math.round(v)).toLocaleString('ru-RU');
const NAMES = { gold: ['золотой', 'золотых', 'золотых'], ore: ['руда', 'руды', 'руды'], herb: ['трава', 'травы', 'трав'], cores: ['ядро', 'ядра', 'ядер'], ess: ['эссенция', 'эссенции', 'эссенции'] }, form = (n, f) => f[n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 1 : 2];
export const gifts = q => Object.entries(q).map(([k, v]) => `${N(v)} ${form(v, NAMES[k])}`).join(', ');
const row = (a, b, right = '', cls = '') => `<div class="row ${cls}"><div><b>${a}</b>${b ? `<small>${b}</small>` : ''}</div>${right}</div>`, of = (a, b) => `<strong class="${a >= b ? 'ok' : ''}">${N(a)} из ${N(b)}</strong>`;

// --- Окно разговора: реплики по одной, в конце — выбор, если он есть ---
export class Talk {
  constructor(ui) { this.ui = ui; this.q = null; $('talk').addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) this.pick(Number(b.dataset.say)); else if (e.target.closest('[data-skip]')) this.skip(); else this.next(); }); }
  get open() { return !!this.q; }
  start(title, lines, { ask = null, then = null } = {}) { this.q = { title, lines, ask, then, i: 0, said: null }; this.ui.act.sound.system(); this.show(); }
  next() { const q = this.q; if (!q || this.asking) return; if (q.i < q.lines.length - 1) { q.i++; this.show(); } else this.end(); }
  skip() { const q = this.q; if (!q) return; if (q.ask && q.said === null) { q.i = q.lines.length - 1; this.show(); } else this.end(); }
  get asking() { const q = this.q; return !!q?.ask && q.said === null && q.i === q.lines.length - 1; }
  pick(n) { const q = this.q; if (!this.asking || !q.ask[n]) return; q.said = n; q.lines = [['you', q.ask[n].t], ...q.ask[n].say]; q.i = 0; this.show(); }
  end() { const q = this.q; this.q = null; $('talk').hidden = true; q.then?.(q.said); }
  show() {
    const q = this.q, [who, text] = q.lines[q.i], [name, col] = WHO[who], ask = this.asking; $('talk').hidden = false;
    $('talkbox').innerHTML = `<header><span>${q.title}</span><button data-skip>${ask ? '' : 'Пропустить'}</button></header><p class="${who ? '' : 'narr'}">${name ? `<b style="color:${col}">${name}</b>` : ''}${text}</p>${ask ? q.ask.map((a, i) => `<button class="say" data-say="${i}">${a.t}</button>`).join('') : `<button class="say on" data-next>${q.i < q.lines.length - 1 ? 'Дальше' : 'Закрыть'}</button>`}`;
    if (ask) $('talkbox').querySelector('[data-skip]').remove(); $('talkbox').querySelector('.say')?.focus({ preventScroll: true });
  }
}
// Сцена главы: после неё отмечаем показ и выбор
export function scene(ui, c, again = false) {
  const n = CHAPTERS.indexOf(c) + 1, s = ui.S.s, was = c.ask?.findIndex(a => s.flags[a.flag[0]] === a.flag[1]) ?? -1;
  ui.talk.start(`${n ? `Глава ${n}. ` : ''}${c.name}`, again && was >= 0 ? [...c.lines, ['you', c.ask[was].t], ...c.ask[was].say] : c.lines, { ask: again ? null : c.ask, then: i => { if (again) return; tale.finish(s, c.id, i); ui.S.check(); ui.S.save(); if (n) ui.banner(`ГЛАВА ${n}`, c.name); } });
}
export function speak(ui, id) { const shop = ui.place, t = tale.topics(ui.S.s, shop).find(q => q.id === id); if (!t) return; ui.talk.start(WHO[t.who][0], t.lines, { then: () => { const g = tale.hear(ui.S.s, id); if (g) ui.toast(`${WHO[t.who][0]}: ${gifts(g)}`, '#aef3e6'); ui.S.check(); ui.S.save(); if (ui.open) ui.render(); } }); }
export const talks = ui => { const q = tale.topics(ui.S.s, ui.place); return q.length ? `<h3>Поговорить</h3><div class="acts">${q.map(t => `<button data-do="speak" data-v="${t.id}" class="${t.fresh ? 'fresh' : ''}">${t.q}</button>`).join('')}</div>` : ''; };

// --- Раздел «Задания» ---
const quests = ui => {
  const S = ui.S, s = S.s, id = tale.current(s), n = tale.chapter(s), c = CHAPTERS[n - 1], d = s.daily, r = S.dailyReward(), line = (t, a, b) => row(t, '', of(Math.min(a, b), b)); if (!id) return `<section class="card on"><h2>${FINALE.name}</h2><p>Кампания пройдена. Книга цела, и последнюю строку в ней написали вы.</p></section>${daily()}`;
  const q = tale.step(id), left = c.main.filter(k => !s.told.includes(k)), rw = tale.sideReward(n);
  function daily() { return `<h3>Сегодня: стань сильнее</h3>${line('Победить монстров', d.kill, 10)}${line('Закрыть подземелье', d.clear, 1)}${line('Улучшить характеристику', d.stat, 1)}<p class="hint">${d.done ? 'Выполнено. Новое задание завтра.' : `Награда: ${N(r.xp)} EXP, ${N(r.gold)} золота`}. Недельное — на доске и в «Гильдиях».</p>`; }
  return `<h3>Глава ${n} из ${CHAPTERS.length}. ${c.name}</h3><section class="card on"><h2>${q.name}</h2><p>${q.text}</p>${row('Выполнено', '', of(...tale.goal(s, id)))}<p class="hint">Награда: ${N(q.xp)} EXP, ${N(q.gold)} золота${left.length > 1 ? `. Потом: «${tale.step(left[1]).name}»` : ''}</p></section>
  <h3>Дополнительно</h3>${tale.sides(s, c).map(k => row(k.text, NEMESES[c.foe] && k.id.endsWith('.0') ? `Ждёт в портале ранга ${RANKS[NEMESES[c.foe].rank]}` : '', k.done ? '<strong class="ok">готово</strong>' : of(k.have, k.need))).join('')}<p class="hint">За каждое: ${gifts(rw)}. Можно выполнить и в следующих главах.</p>${daily()}`;
};
const book = ui => {
  const s = ui.S.s, unknown = '<b>???</b>', list = (part, name, lore, note) => tale.BOOK[part].map(k => s.book[k] ? row(name(k), lore(k), `<strong>${N(s.book[k])}</strong>`) : `<div class="row off"><div>${unknown}<small>${note(k)}</small></div></div>`).join(''), b = k => BOSSES[+k.slice(4)];
  const head = (n, part) => `<h3>${n}: ${tale.known(s, part)} из ${tale.BOOK[part].length}</h3>`, open = tale.scenes(s);
  return `<h3>Главы</h3><div class="acts">${open.map((c, i) => `<button data-do="replay" data-v="${c.id}" class="${s.seen.includes(c.id) ? '' : 'fresh'}">${i < CHAPTERS.length ? `${i + 1}. ` : ''}${c.name}</button>`).join('')}</div>
  <h3>Секреты: ${s.secrets.length} из ${Object.keys(SECRETS).length}</h3>${Object.entries(SECRETS).map(([k, q]) => s.secrets.includes(k) ? row(q.name, `${q.how}. ${q.gift}`, '<strong class="ok">найден</strong>') : `<div class="row off"><div>${unknown}<small>Откроется, когда случится</small></div></div>`).join('')}
  ${head('Особые противники', 'rare')}${list('rare', k => NEMESES[k].name, k => NEMESES[k].lore, k => `Портал ранга ${RANKS[NEMESES[k].rank]}`)}
  ${head('Стражи и хозяева', 'bosses')}${list('bosses', k => b(k).name, k => SHADE_LORE[k] ?? LORE[k] ?? '', k => +k.slice(4) < 6 ? `Портал ранга ${RANKS[+k.slice(4)]}` : +k.slice(4) < 9 ? 'Красный портал' : 'Сюжет')}
  ${head('Враги', 'foes')}${list('foes', k => FOES[k].name, k => SHADE_LORE[k] ?? LORE[k] ?? '', () => 'Ещё не встречался')}`;
};
const honours = ui => { const s = ui.S.s; return `<h3>Достижения: ${s.titles.length} из ${TITLES.length}</h3><p class="hint">За каждое — титул. Бонусы всех полученных титулов складываются.</p>${TITLES.map(t => { const on = s.titles.includes(t.id), veil = t.secret && !on; return `<div class="row ${on ? '' : 'off'}"><div><b>${veil ? '???' : t.name}</b><small>${veil ? 'Скрытое достижение' : `${t.how}. ${Object.entries(t.bonus).map(([k, v]) => `${STATS[k][0]} +${v}`).join(', ')}`}</small></div>${on ? `<button class="wide" data-do="title" data-v="${t.id}" ${s.title === t.id ? 'disabled' : ''}>${s.title === t.id ? 'Выбран' : 'Носить'}</button>` : ''}</div>`; }).join('')}`; };
export const quest = ui => `<div class="chips">${[['tasks', 'Задания'], ['book', 'Летопись'], ['honours', 'Достижения']].map(([k, n]) => `<button data-do="page" data-v="${k}" aria-pressed="${ui.page === k}">${n}</button>`).join('')}</div>${{ tasks: quests, book, honours }[ui.page](ui)}`;

// --- Карточки в «Порталах» ---
export function doors(ui) {
  const s = ui.S.s, a = tale.arena(s), e = events.now(s), q = a && tale.step(tale.current(s)), r = e && events.reward(s, e.id);
  return `${a ? `<section class="card on" style="border-color:#b58cff"><h2 style="color:#cdb6ff">${q.name}</h2><p>${q.text}</p><p class="hint">${BOSSES[a.boss].name}, ранг ${RANKS[a.rank]}. Тени идут с вами. При поражении можно вернуться.</p><button class="wide" data-do="arena">Войти</button></section>` : ''}${e ? `<section class="card on" style="border-color:#ffb44d"><h2 style="color:#ffcf8a">${e.name}</h2><p>${e.text}</p><p class="hint">Мировое событие, ${events.level(s, e)}. ${events.line(e)}. Награда: ${gifts(r)}, опыт и вещь.</p><button class="wide" data-do="event" data-v="${e.id}">${['invasion', 'city'].includes(e.id) ? 'Выйти навстречу' : 'Войти'}</button></section>` : tale.chapter(s) >= 3 ? '<p class="hint">Мировых событий сейчас нет. Они меняются каждые три часа по вашим часам.</p>' : ''}`;
}
