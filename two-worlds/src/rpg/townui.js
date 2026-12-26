// Экраны города: гильдия, доска, кузнец, торговец, алхимик и раздел «Гильдии». Только разметка и нажатия; правила — town.js и guilds.js.
import { RANKS, RANK_COLOR, RARITY, SLOTS, STATS, GUILDS, TONICS, SHOPS, WEAPONS } from './data.js';
import { TOWN, GUILD } from './balance.js';
import * as G from './guilds.js';
import * as T from './town.js';
import { talks } from './taleui.js';

const N = v => Math.max(0, Math.round(v)).toLocaleString('ru-RU'), NAMES = { gold: () => 'зол.', ore: () => 'руды', herb: n => n % 10 === 1 && n % 100 !== 11 ? 'трава' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'травы' : 'трав', cores: n => n === 1 ? 'ядро' : n < 5 ? 'ядра' : 'ядер', ess: () => 'эссенции' }, off = v => v ? '' : 'disabled';
const list = q => Object.entries(q).filter(([, v]) => v).map(([k, v]) => `${N(v)} ${NAMES[k](v)}`).join(', ');
const row = (a, b, right = '', cls = '') => `<div class="row ${cls}"><div><b>${a}</b>${b ? `<small>${b}</small>` : ''}</div>${right}</div>`, btn = (a, v, n, on = true) => `<button class="wide" data-do="${a}" data-v="${v}" ${off(on)}>${n}</button>`;
const bar = (v, m) => `<i class="bar xp"><i style="width:${Math.min(100, v / m * 100).toFixed(1)}%"></i></i>`;

const contract = (ui, c, taken, here) => { const s = ui.S.s, g = GUILDS[c.guild], full = s.work.active.length >= GUILD.active;
  return `<section class="card ${taken && c.ready ? 'on' : ''}" style="border-color:${g.col}"><h2>${c.text}</h2><p class="hint"><span style="color:${g.col}">${g.sym} ${g.name}</span>${c.big ? ', особое поручение недели' : ''}</p><p>${N(c.gold)} золота, ${N(G.xpOf(c, s.lvl))} EXP, репутация +${c.rep}, трав: ${c.herb}${c.cores ? `, ядер: ${c.cores}` : ''}</p>${taken ? `${bar(c.have, c.need)}<p class="${c.ready ? 'ok' : ''}">${N(c.have)} из ${N(c.need)}</p><div class="acts">${c.ready ? `<button data-do="claim" data-v="${c.id}" ${off(here)}>${here ? 'Сдать' : 'Сдать можно в городе'}</button>` : ''}<button data-do="abandon" data-v="${c.id}">${ui.leave === c.id ? 'Точно отказаться?' : 'Отказаться'}</button></div>` : btn('accept', c.id, full ? `Занято: ${GUILD.active} из ${GUILD.active}` : 'Взять', !full)}</section>`; };
const mine = (ui, here) => { const a = G.active(ui.S.s); return `<h3>Взятые контракты: ${a.length} из ${GUILD.active}</h3>${a.map(c => contract(ui, c, true, here)).join('') || '<p class="hint">Пока ни одного. Предложения — у гильдии и на доске.</p>'}`; };
const week = ui => { const s = ui.S.s, r = G.weekReward(s), n = { kill: 'Победить монстров', clear: 'Закрыть порталы', contract: 'Сдать контракты' }; return `<h3>Задание недели</h3>${G.weekly(s).map(q => row(n[q.key], '', `<strong class="${q.have >= q.need ? 'ok' : ''}">${q.have} из ${q.need}</strong>`)).join('')}<p class="hint">${s.work.paid ? 'Выполнено. Новое — в понедельник.' : `Награда: опыт на целый уровень, ${N(r.gold)} золота, ядер: ${r.cores}, трав: ${r.herb}`}</p>`; };

const SCREEN = {
  guild(ui) {
    const S = ui.S, s = S.s, up = S.rankUp(), g = ui.act.game(), busy = g.busy, stat = (n, q) => row(n, '', `<strong class="${q[0] >= q[1] ? 'ok' : ''}">${q[0]} из ${q[1]}</strong>`);
    return `<h3>Регистрация ранга</h3><section class="card on"><h2>Охотник ранга <span style="color:${RANK_COLOR[s.rank]}">${RANKS[s.rank]}</span></h2>${up ? `${stat(`Уровень для ранга ${RANKS[s.rank + 1]}`, up.lvl)}${stat(`Порталы ранга ${RANKS[s.rank]}`, up.clears)}${btn('trial', '', up.ready ? 'Пройти испытание' : 'Условия ещё не выполнены', up.ready && !busy)}` : '<p>Выше ранга нет.</p>'}</section>
    ${mine(ui, true)}<h3>Новые контракты</h3>${G.offers(s).filter(c => !c.big).map(c => contract(ui, c)).join('') || '<p class="hint">На сегодня всё. Новые — завтра.</p>'}
    <h3>Рейтинг охотников</h3><p class="hint">Жители этого города и вы среди них, по боевой мощи.</p>${G.rating(S.power()).map(q => row(`${q.place}. ${q.me ? 'Вы' : q.name}`, '', `<span style="color:${RANK_COLOR[q.me ? s.rank : q.rank]}">${RANKS[q.me ? s.rank : q.rank]}</span><strong>${N(q.might)}</strong>`, q.me ? 'me' : '')).join('')}`;
  },
  board(ui) {
    const S = ui.S, s = S.s, d = s.daily, r = S.dailyReward(), line = (n, a, b) => row(n, '', `<strong class="${a >= b ? 'ok' : ''}">${Math.min(a, b)} из ${b}</strong>`);
    return `<h3>Сегодня</h3>${line('Победить монстров', d.kill, 10)}${line('Закрыть подземелье', d.clear, 1)}${line('Улучшить характеристику', d.stat, 1)}<p class="hint">${d.done ? 'Выполнено. Новое — завтра.' : `Награда: ${N(r.xp)} EXP, ${N(r.gold)} золота`}</p>${week(ui)}
    ${mine(ui, true)}<h3>Особые поручения</h3>${G.offers(s).filter(c => c.big).map(c => contract(ui, c)).join('') || '<p class="hint">На этой неделе всё взято.</p>'}<h3>Контракты дня</h3>${G.offers(s).filter(c => !c.big).map(c => contract(ui, c)).join('') || '<p class="hint">На сегодня всё. Новые — завтра.</p>'}`;
  },
  smith(ui) {
    const S = ui.S, s = S.s, c = ui.make, full = s.inv.length >= 60, chip = (a, v, n, on) => `<button data-do="${a}" data-v="${v}" aria-pressed="${on}">${n}</button>`, slots = Object.entries(SLOTS).filter(([k]) => k !== 'relic'), kinds = T.types(c.slot);
    const goods = S.stock().map(i => { const p = T.price.gear(s, i), diff = S.better(i), col = RARITY[i.rar][1], bon = Object.entries(i.bon).map(([k, v]) => `${STATS[k][0].toLowerCase()} +${v}`).join(', '); return `<section class="card" style="border-color:${col}"><h2 style="color:${col}">${i.name.replace(/[<>&]/g, '')}</h2><p class="hint">${SLOTS[i.slot].name}, ранг ${RANKS[i.rank]}, ${RARITY[i.rar][0].toLowerCase()}${i.slot === 'weapon' ? `, ${WEAPONS[i.type].hint}` : ''}</p><p>${[i.val && `${i.slot === 'weapon' || i.slot === 'off' && i.type === 1 ? 'урон' : 'защита'} ${N(i.val)}`, bon].filter(Boolean).join(', ')}</p><p class="${diff > 0 ? 'ok' : 'less'}">Боевая мощь: ${diff > 0 ? '+' : diff < 0 ? '−' : ''}${N(Math.abs(diff))}</p>${btn('gear', i.id, full ? 'Сумка полна' : `Купить: ${N(p)} зол.`, !full && s.gold >= p)}</section>`; }).join('');
    return `<h3>Прилавок</h3><p class="hint">Обновляется каждый день и с новым рангом.</p>${goods || '<p>Сегодня всё раскупили. Приходите завтра.</p>'}
    <h3>Сковать на заказ</h3><div class="chips">${slots.map(([k, q]) => chip('mslot', k, q.name, c.slot === k)).join('')}</div>${kinds.length > 1 ? `<div class="chips">${kinds.map((n, i) => chip('mtype', i, n, c.type === i)).join('')}</div>` : ''}<div class="acts">${[['rare', 'Редкая'], ['epic', 'Эпическая']].map(([k, n]) => { const p = T.price.craft(s, k); return `<button data-do="craft" data-v="${k}" ${off(!full && T.enough(s, p))}>${n}, ранг ${RANKS[s.rank]}: ${list(p)}</button>`; }).join('')}</div><p class="hint">Вид, ранг и редкость — какие выбрали. Бонусы характеристик у каждой вещи свои.</p>
    <h3>Улучшить и разобрать</h3><p class="hint">Нажмите на вещь. То же доступно в разделе «Вещи».</p>${[...s.inv].sort((a, b) => S.on(b.id) - S.on(a.id) || b.rar - a.rar).map(i => ui.thing(i)).join('') || '<p>В сумке пусто.</p>'}`;
  },
  trade(ui) {
    const S = ui.S, s = S.s, p = T.price, junk = s.inv.filter(i => i.rar < 2 && !S.on(i.id)), sale = s.inv.filter(i => !S.on(i.id) && !i.uq).sort((a, b) => a.rar - b.rar || a.rank - b.rank);
    return `${G.discount(s) ? `<p class="ok">Скидка Торгового Дома: ${Math.round(G.discount(s) * 100)}%</p>` : ''}<h3>Купить</h3>${row(`Зелье лечения: ${s.potions} из 5`, 'Восстанавливает 45% здоровья', btn('goods', 'potion', `${N(p.potion(s))} зол.`, s.potions < 5 && s.gold >= p.potion(s)))}${row(`Лунная трава: ${N(s.herb)}`, 'Нужна алхимику. Бывает и в сундуках', btn('goods', 'herb', `${N(p.herb(s))} зол.`, s.gold >= p.herb(s)))}${row(`Руда: ${N(s.ore)}`, `Мешок: ${TOWN.orePack}`, btn('goods', 'ore', `${N(p.ore(s))} зол.`, s.gold >= p.ore(s)))}
    <h3>Продать</h3>${junk.length ? btn('junk', '', `Обычные и необычные разом: +${N(junk.reduce((v, i) => v + S.worth(i), 0))} зол.`) : ''}${sale.map(i => row(`<span style="color:${RARITY[i.rar][1]}">${i.name.replace(/[<>&]/g, '')}${i.up ? ` +${i.up}` : ''}</span>`, `${SLOTS[i.slot].name}, ранг ${RANKS[i.rank]}`, btn('sell', i.id, `+${N(S.worth(i))}`))).join('') || '<p class="hint">Продавать нечего: надетое и уникальное торговец не берёт.</p>'}`;
  },
  brew(ui) {
    const S = ui.S, s = S.s, p = T.price, on = Object.entries(s.tonics), free = on.length < TOWN.tonics;
    return `<p>Лунной травы: <b>${N(s.herb)}</b>. Продаёт торговец, бывает в сундуках.</p><h3>Сварить</h3>${row(`Зелье лечения: ${s.potions} из 5`, list(p.brew(s)), btn('brew', 'potion', 'Сварить', s.potions < 5 && T.enough(s, p.brew(s))))}${row(`Эссенция теней +${TOWN.ess}`, s.skills.call ? list(p.essence(s)) : 'Откроется вместе с «Извлечением»', btn('brew', 'essence', 'Выгнать', !!s.skills.call && T.enough(s, p.essence(s))))}
    <h3>Настои: ${on.length} из ${TOWN.tonics}</h3><p class="hint">Действуют ${TOWN.tonicRuns} портала подряд, счёт идёт при выходе. Усиленный действует в ${String(TOWN.strong).replace('.', ',')} раза сильнее.</p>${Object.entries(TONICS).filter(([, q]) => !q.call || s.skills.call).map(([k, q]) => { const t = s.tonics[k], full = t && t.n >= TOWN.tonicRuns, c = p.tonic(s), x = p.strong(s); return `<section class="card ${t ? 'on' : ''}"><h2>${q.name}</h2><p>${q.text}</p>${t ? `<p class="ok">Действует, порталов осталось: ${t.n}${t.x > 1 ? '. Усилен' : ''}</p>` : ''}<div class="acts"><button data-do="brew" data-v="${k}" ${off(!full && (t || free) && T.enough(s, c))}>${t ? 'Продлить' : 'Выпить'}: ${list(c)}</button>${t && t.x < 2 ? `<button data-do="strong" data-v="${k}" ${off(T.enough(s, x))}>Усилить: ${list(x)}</button>` : ''}</div></section>`; }).join('')}`;
  },
};
export const shop = ui => { const q = SHOPS[ui.place]; return `<h2>${q.name}</h2><p class="hint">${q.who ? `${q.who}: ` : ''}«${q.says}»</p>${talks(ui)}${SCREEN[ui.place](ui)}`; };

export function guilds(ui) { // раздел меню: видно отовсюду, сдают и берут — в городе
  const s = ui.S.s, here = ui.act.game().map.city, g = ui.act.game();
  return `${g.busy || here ? '' : btn('town', '', 'Пойти в город')}${mine(ui, here)}${week(ui)}<h3>Гильдии</h3>${Object.entries(GUILDS).map(([k, q]) => { const l = G.level(s, k), n = G.nextStep(s, k), gift = n && GUILD.gifts[l + 1]; return `<section class="card" style="border-color:${q.col}"><h2 style="color:${q.col}">${q.sym} ${q.name}</h2><p class="hint">${q.spec}. ${q.text}</p><p>Уровень ${l} из 5. Репутация: ${N(s.rep[k])}${n ? ` из ${N(n)}` : ''}</p>${bar(n ? s.rep[k] - GUILD.steps[l] : 1, n ? n - GUILD.steps[l] : 1)}<p class="hint">За уровень: ${q.perk} ${q.per}${gift ? `. На ${l + 1} уровне: ${list(gift)}${l + 1 === 3 ? ' и титул' : l + 1 === 5 ? ' и уникальный артефакт' : ''}` : ''}</p></section>`; }).join('')}<p class="hint">Репутация растёт за сданные контракты. Гильдии и их люди — жители этого мира, других игроков здесь нет.</p>`;
}

export function act(ui, a, v) { // нажатия; true — обработано
  const S = ui.S, ok = r => { if (r) ui.act.sound.coin(); return true; };
  if (a !== 'abandon') ui.leave = null;
  if (a === 'accept') return ok(S.accept(v)); if (a === 'claim') { if (ui.act.game().map.city) S.claim(v); return true; } if (a === 'abandon') { if (ui.leave !== v) ui.leave = v; else { ui.leave = null; S.abandon(v); } return true; }
  if (a === 'gear') { const it = S.buy(Number(v)); if (it) ui.loot(it); return ok(it); } if (a === 'craft') { const it = S.craft(ui.make.slot, ui.make.type, v); if (it) ui.loot(it); return ok(it); }
  if (a === 'mslot') { ui.make = { slot: v, type: 0 }; return true; } if (a === 'mtype') { ui.make.type = Number(v); return true; }
  if (a === 'goods') return ok(S.goods(v)); if (a === 'brew') return ok(S.brew(v)); if (a === 'strong') return ok(S.strengthen(v)); return false;
}
