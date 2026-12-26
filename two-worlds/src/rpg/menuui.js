// Заглавный экран и настройки. Сами значения и их проверка — options.js, сложность — balance.js.
import { RANKS } from './data.js';
import { DIFF } from './balance.js';
import { SOUNDS, LOUD, setOption } from './options.js';
import { MODES } from '../quality.js';

const $ = id => document.getElementById(id);
const pick = (key, now, list) => `<div class="chips">${list.map(([v, name]) => `<button data-do="opt" data-v="${key}:${v}" aria-pressed="${String(now) === String(v)}">${name}</button>`).join('')}</div>`;
const flip = (key, on, name, hint = '') => `<div class="row"><div>${name}${hint ? `<small>${hint}</small>` : ''}</div><button class="wide" data-do="opt" data-v="${key}:${!on}" aria-pressed="${on}">${on ? 'Вкл' : 'Выкл'}</button></div>`;

export function settings(ui) {
  const s = ui.S.s, o = s.opt, muted = ui.act.muted();
  return `<h3>Звук</h3><div class="row"><div>Весь звук</div><button class="wide" data-do="mute" aria-pressed="${!muted}">${muted ? 'Выкл' : 'Вкл'}</button></div>
    ${Object.entries(SOUNDS).map(([k, name]) => `<label class="vol"><span>${name}</span><output>${o[k]}</output><input type="range" min="0" max="${LOUD}" step="1" value="${o[k]}" data-opt="${k}" aria-label="${name}"></label>`).join('')}
    <p class="hint">Не слышно на iPhone? Проверьте переключатель беззвучного режима.</p>
    <h3>Сложность</h3>${pick('hard', o.hard, DIFF.map((d, i) => [i, d.name]))}<p class="hint">${DIFF[o.hard].text} Меняется со следующего портала.</p>
    <h3>Картинка</h3>${pick('gfx', o.gfx, Object.entries(MODES))}<p class="hint">${o.gfx === 'auto' ? `Игра сама снижает чёткость, если телефон не успевает. Сейчас: ${ui.act.level().toLowerCase()}.` : 'Чёткость закреплена.'}</p>
    ${flip('fps', o.fps === 60, '60 кадров в секунду', 'Выключите, чтобы телефон меньше грелся: будет 30').replace(/fps:(true|false)/, `fps:${o.fps === 60 ? 30 : 60}`)}
    ${flip('shake', o.shake, 'Тряска экрана')}
    <h3>Управление</h3>${flip('big', o.big, 'Крупные кнопки')}${flip('left', o.left, 'Для левши', 'Кнопки боя слева')}${ui.act.canBuzz() ? flip('buzz', o.buzz, 'Вибрация') : ''}`;
}
export function change(ui, key, value) { if (!setOption(ui.S.s.opt, key, value)) return false; ui.act.apply(key); return true; }

// Заглавный экран поверх живого двора
export function title(ui) {
  const s = ui.S.s, fresh = !s.awake;
  $('title').innerHTML = `<h1>Два мира<small>Пробуждение</small></h1><nav>${fresh ? '<button class="main" data-go="play">Начать</button>' : `<button class="main" data-go="play">Продолжить<small>Ранг ${RANKS[s.rank]}, уровень ${s.lvl}</small></button>
    <button data-go="hero">Профиль</button><button data-go="gate">Подземелья</button><button data-go="book">Коллекция</button><button data-go="honours">Достижения</button>`}<button data-go="opt">Настройки</button>${fresh ? (ui.S.backup ? '<button data-go="back">Вернуть прошлое сохранение</button>' : '') : `<button class="quiet" data-go="new">${ui.anew ? 'Точно начать с нуля? Прошлое можно будет вернуть' : 'Новая игра'}</button>`}</nav>`;
  $('title').hidden = false; document.body.classList.add('titled');
}
export function choose(ui, go) {
  const leave = () => { $('title').hidden = true; document.body.classList.remove('titled'); ui.anew = false; };
  if (go === 'new') { if (!ui.anew) { ui.anew = true; title(ui); return; } leave(); ui.S.reset(); ui.act.reload(true); return; }
  if (go === 'back') { if (ui.S.restore()) { ui.act.reload(); title(ui); } return; }
  leave(); if (go === 'play') { ui.act.begin(); return; }
  if (go === 'opt') { ui.sub = 'opt'; ui.from = true; ui.show('more'); } else if (go === 'book' || go === 'honours') { ui.page = go; ui.show('quest'); ui.from = true; } else { ui.show(go); ui.from = true; }
}
