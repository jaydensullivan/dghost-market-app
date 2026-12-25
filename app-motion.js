// Единый моушн мини-аппа: появление экранов, подсветка нижнего меню,
// окна снизу (выезд + свайп вниз) и выключатель «Меньше анимаций».
// Скорости и кривая — в app.css (--m-t1/--m-t2/--m-t3, --m-ease).
// Двигаем только transform/opacity, чтобы не тормозило на слабых Android.

// «Меньше анимаций»: класс dg-calm на <html> ставится ещё в <head>
// (index.html), чтобы первый экран не мигнул анимацией.
function dgMotionCalm(){
return document.documentElement.classList.contains('dg-calm')
|| !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// Перезапуск CSS-анимации: снять класс, дать браузеру кадр, вернуть.
function dgReplay(el, cls){
if (!el) return;
el.classList.remove(cls);
void el.offsetWidth;
if (!dgMotionCalm()) el.classList.add(cls);
}

// ---------- экраны ----------
// Вкладки нижнего меню — появляются со сдвигом вверх. Экраны «вглубь»
// выезжают справа; возврат с них на вкладку — слева.
const DG_SCREEN_EL = {
shop: 'screenShop', profile: 'screenProfile', admin: 'screenAdmin', auctions: 'screenAuctions',
deals: 'screenDeals', buyRequests: 'screenBuyRequests', support: 'screenSupport', lots: 'screenLots',
pro: 'screenPro', topup: 'screenTopup', timer: 'screenTimer', gifts: 'screenGifts'
};
// Подарки и Пополнения — корни своих миров (вход в них — раскрытие карточки
// на HOME, app-spaces.js), поэтому не «вглубь».
const DG_PUSH_SCREENS = ['buyRequests', 'support', 'pro', 'auctions', 'timer'];
let dgPrevScreen = null;
let dgPrevNavBtn = null;

function dgMotionScreen(name){
const prev = dgPrevScreen;
dgPrevScreen = name;
dgNavPill();
// Вход в мир с HOME: переход — раскрытие карточки (app-spaces.js), экран
// сам не въезжает; карточки списка поднимаются по очереди, как везде.
if (window.dgWorldEnter){
dgPrevNavBtn = document.querySelector('#bottomNav .nav-btn.active');
(DG_ARM_ON_SCREEN[name] || []).forEach(id => dgCascadeNow(id, 160));
return;
}
(DG_ARM_ON_SCREEN[name] || []).forEach(dgArm);
if (prev === null){ dgPrevNavBtn = document.querySelector('#bottomNav .nav-btn.active'); return; }
if (prev === name) return;
const el = document.getElementById(DG_SCREEN_EL[name]);
if (!el) return;
let cls = 'dg-in-up';
if (DG_PUSH_SCREENS.includes(name)) cls = 'dg-in-right';
else if (DG_PUSH_SCREENS.includes(prev)) cls = 'dg-in-left';
['dg-in-up', 'dg-in-right', 'dg-in-left'].forEach(c => el.classList.remove(c));
dgReplay(el, cls);
// Иконка выбранной вкладки слегка подпрыгивает (если вкладка сменилась).
const btn = document.querySelector('#bottomNav .nav-btn.active');
if (btn && btn !== dgPrevNavBtn) dgReplay(btn, 'dg-hop');
dgPrevNavBtn = btn;
}

// ---------- нижнее меню: подсветка переезжает под активную вкладку ----------
function dgNavPill(){
const nav = document.getElementById('bottomNav');
if (!nav) return;
let pill = document.getElementById('navPill');
if (!pill){
pill = document.createElement('span');
pill.id = 'navPill';
pill.className = 'nav-pill';
pill.setAttribute('aria-hidden', 'true');
nav.insertBefore(pill, nav.firstChild);
}
const btn = nav.querySelector('.nav-btn.active');
if (!btn || !btn.offsetWidth){ pill.style.opacity = '0'; return; }
pill.style.opacity = '';
pill.style.width = btn.offsetWidth + 'px';
pill.style.transform = 'translateX(' + btn.offsetLeft + 'px)';
}
window.addEventListener('resize', () => requestAnimationFrame(dgNavPill));

// ---------- окна снизу: свайп вниз закрывает ----------
// Тянуть можно только за верхнюю полоску окна (первые 44 px), когда оно
// не прокручено: так не мешаем прокрутке, полям ввода и 3D внутри.
// Закрываем тем же крестиком, что и пользователь, — вся логика закрытия
// остаётся у самого окна.
(function dgSheetSwipe(){
const SHEETS = '.edit-overlay.show > .edit-sheet, .buy-overlay.show > .buy-sheet';
let sheet = null, y0 = 0, dy = 0;
document.addEventListener('touchstart', (e) => {
const s = e.target.closest && e.target.closest(SHEETS);
if (!s || s.scrollTop > 0 || dgMotionCalm()) return;
if (!s.querySelector('.buy-close-btn, .inv-close')) return;
const t = e.touches[0];
if (t.clientY - s.getBoundingClientRect().top > 44) return;
if (e.target.closest('input, textarea, select, canvas')) return;
sheet = s; y0 = t.clientY; dy = 0;
sheet.classList.add('dg-dragging');
}, { passive: true });
document.addEventListener('touchmove', (e) => {
if (!sheet) return;
dy = Math.max(0, e.touches[0].clientY - y0);
sheet.style.transform = 'translateY(' + dy + 'px)';
}, { passive: true });
function end(){
if (!sheet) return;
const s = sheet;
sheet = null;
s.classList.remove('dg-dragging');
if (dy > 90){
const close = s.querySelector('.buy-close-btn, .inv-close');
s.style.transform = '';
if (close) close.click();
if (typeof haptic === 'function') haptic('light');
} else {
s.style.transform = '';
}
}
document.addEventListener('touchend', end);
document.addEventListener('touchcancel', end);
})();

// ---------- списки: карточки появляются по очереди ----------
// Только при первом показе (вход на экран, смена раздела), а не на каждую
// букву в поиске. Первые 14 карточек; остальные — сразу, без ожидания.
// Один ритм для всех списков: 0,5 с на карточку, следующая — через 50 мс.
function dgCascade(items, delay){
items.slice(0, 12).forEach((el, i) => {
el.style.setProperty('--dg-i', i);
el.style.setProperty('--dg-d0', (delay || 0) + 'ms');
el.classList.remove('dg-rise');
void el.offsetWidth;
el.classList.add('dg-rise');
// Снимаем класс по таймеру, а не по animationend: внутри (полоски сделки)
// свои анимации, им нужно доиграть.
setTimeout(() => { el.classList.remove('dg-rise'); el.style.removeProperty('--dg-i'); el.style.removeProperty('--dg-d0'); }, (delay || 0) + i * 50 + 1500);
});
}
const dgCascadeArmed = {};
const dgListSelector = {};
function dgArm(id){ dgCascadeArmed[id] = true; }
// Список уже на экране (из памяти) — поднимаем его карточки сразу; пустой —
// взводим, и каскад сыграет, когда список придёт с сервера.
function dgCascadeNow(id, delay){
const box = document.getElementById(id);
const items = box && dgListSelector[id] ? [...box.querySelectorAll(dgListSelector[id])] : [];
if (!items.length){ dgArm(id); return; }
dgCascadeArmed[id] = false;
// Свежий ответ сервера может тут же заменить карточки — новые тоже поднимаем.
dgCascadeUntil[id] = Date.now() + 900;
if (!dgMotionCalm()) dgCascade(items, delay);
}
const dgCascadeUntil = {};
function dgWatchList(id, selector){
const box = document.getElementById(id);
if (!box) return;
dgListSelector[id] = selector;
dgArm(id);
new MutationObserver(() => {
const replaced = Date.now() < (dgCascadeUntil[id] || 0);
if (!dgCascadeArmed[id] && !replaced) return;
const items = [...box.querySelectorAll(selector)];
if (!items.length || (replaced && items.every(el => el.classList.contains('dg-rise')))) return;
dgCascadeArmed[id] = false;
if (!dgMotionCalm()) dgCascade(items);
}).observe(box, { childList: true, subtree: true });
}
dgWatchList('skinsList', '.skin-card');
dgWatchList('gtGrid', '.gt-tile, .gt-svc');
dgWatchList('gtOffers', '[data-gt-offer]');
dgWatchList('dealsList', '.deal-card');
dgWatchList('gtOrdersList', '.gt-order');
dgWatchList('gfGrid', '.gf-card');

// Взводим каскад заново: вход на экран, смена раздела каталога, открытие игры.
const DG_ARM_ON_SCREEN = { shop: ['skinsList'], topup: ['gtGrid'], deals: ['dealsList', 'gtOrdersList'], gifts: ['gfGrid'] };
document.addEventListener('click', (e) => {
if (e.target.closest('[data-gt-type], [data-gt-genre]')) dgArm('gtGrid');
if (e.target.closest('[data-gt-slug], [data-gt-region]')) dgArm('gtOffers');
}, true);

// ---------- ♡ и ★: «бьётся» и разбрасывает искры ----------
function dgSparks(host, color){
if (dgMotionCalm() || !host) return;
for (let k = 0; k < 7; k++){
const sp = document.createElement('i');
sp.className = 'dg-spark';
const a = k / 7 * Math.PI * 2;
sp.style.setProperty('--x', Math.round(Math.cos(a) * 20) + 'px');
sp.style.setProperty('--y', Math.round(Math.sin(a) * 20) + 'px');
if (color) sp.style.background = color;
host.appendChild(sp);
setTimeout(() => sp.remove(), 560);
}
}
document.addEventListener('click', (e) => {
const fav = e.target.closest('.skin-fav, .gt-fav-btn');
if (fav){
dgReplay(fav, 'dg-beat');
dgSparks(fav, fav.classList.contains('gt-fav-btn') ? '#fbbf24' : '#ff2bd6');
return;
}
const offer = e.target.closest('[data-gt-offer]');
if (offer) dgReplay(offer, 'dg-pop');
}, true);

// ---------- деньги: цифры прокручиваются, рост вспыхивает зелёным ----------
// el.dataset.dgMoney хранит прошлое значение; первый показ — сразу, без счёта.
// prev — прошлое значение, если элемент его ещё не знает (цена аукциона).
// После прокрутки в элементе остаётся обычный текст.
function dgSetMoney(el, value, prev){
if (!el) return;
const to = Number(value) || 0;
if ((el.dataset.dgMoney === undefined || el.dataset.dgMoney === '') && prev !== undefined) el.dataset.dgMoney = String(Number(prev) || 0);
const had = el.dataset.dgMoney !== undefined && el.dataset.dgMoney !== '';
const from = had ? Number(el.dataset.dgMoney) : to;
el.dataset.dgMoney = String(to);
// То же значение пришло ещё раз, пока цифры крутятся, — не обрываем.
if (had && from === to && el.dgMoneyTimer) return;
clearTimeout(el.dgMoneyTimer);
el.dgMoneyTimer = 0;
el.removeAttribute('aria-label');
if (!had || from === to || dgMotionCalm() || typeof el.animate !== 'function'){ el.textContent = formatCoins(to); return; }
if (to > from){ el.classList.remove('dg-money-up'); void el.offsetWidth; el.classList.add('dg-money-up'); }
dgRollText(el, formatCoins(from), formatCoins(to), to > from ? 1 : -1);
}
function dgRollText(el, was, now, dir){
const digit = c => c >= '0' && c <= '9';
const ms = 750;
el.textContent = '';
el.setAttribute('aria-label', now);
let started = false;
for (let i = 0; i < now.length; i++){
const c = now[i], old = was[was.length - now.length + i];
if (!digit(c) || (!started && c === old)){ el.appendChild(document.createTextNode(c)); continue; }
started = true;
// Путь от старой цифры к новой: вверх при росте, вниз при падении.
const path = [];
let d = digit(old || '') ? Number(old) : 0;
while (d !== Number(c)){ path.push(d); d = (d + dir + 10) % 10; }
path.push(d);
if (path.length === 1){ el.appendChild(document.createTextNode(c)); continue; }
if (dir < 0) path.reverse();
const cell = document.createElement('span'), col = document.createElement('span');
cell.className = 'dg-odo';
cell.dataset.d = c;
col.className = 'dg-odo-col';
col.innerHTML = path.map(n => `<i>${n}</i>`).join('');
cell.innerHTML = `<b>${c}</b>`;
cell.appendChild(col);
el.appendChild(cell);
const far = `translateY(${-(path.length - 1) / path.length * 100}%)`;
col.animate([{ transform: dir > 0 ? 'none' : far }, { transform: dir > 0 ? far : 'none' }],
{ duration: ms, delay: (now.length - i) * 18, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'both' });
}
el.dgMoneyTimer = setTimeout(() => { el.dgMoneyTimer = 0; el.textContent = now; el.removeAttribute('aria-label'); }, ms + now.length * 18 + 40);
}

// ---------- ошибка: встряска кнопки, по которой только что нажали ----------
let dgLastTap = null, dgLastTapAt = 0;
document.addEventListener('click', (e) => {
const b = e.target.closest && e.target.closest('button, .steam-link-btn, .welcome-btn');
if (b){ dgLastTap = b; dgLastTapAt = Date.now(); }
}, true);
function dgShake(el){ dgReplay(el, 'dg-shake'); }
// Зовётся из haptic('error'): ошибка пришла в ответ на нажатие — трясём кнопку.
function dgShakeLast(){
if (dgLastTap && Date.now() - dgLastTapAt < 8000 && dgLastTap.isConnected && dgLastTap.offsetParent) dgShake(dgLastTap);
}

// ---------- успех: галочка рисуется + фиолетовое конфетти ----------
let dgSuccessTimer = 0;
function dgSuccess(title, sub){
let box = document.getElementById('dgSuccess');
if (!box){
box = document.createElement('div');
box.id = 'dgSuccess';
box.className = 'dg-success';
box.setAttribute('role', 'status');
box.innerHTML = '<div class="dg-success-box">' + (typeof shadyPic === 'function' ? '<div class="dg-success-shady">' + shadyPic('deal') + '</div>' : '') + '<svg class="dg-success-ring" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="38" transform="rotate(-90 42 42)"/><path d="M26 43l11 11 21-23"/></svg><div class="dg-success-title"></div><div class="dg-success-sub"></div></div>';
box.addEventListener('click', () => dgSuccessHide());
document.body.appendChild(box);
}
box.querySelector('.dg-success-title').textContent = title || '';
box.querySelector('.dg-success-sub').textContent = sub || '';
box.classList.remove('on');
void box.offsetWidth;
box.classList.add('on');
if (typeof haptic === 'function') haptic('success');
if (!dgMotionCalm()){
const cols = ['#7B2CFF', '#C4169F', '#A855F7', '#ff2bd6', '#c081fa'];
for (let k = 0; k < 36; k++){
const p = document.createElement('i');
p.className = 'dg-conf';
p.style.left = (Math.random() * 100) + '%';
p.style.background = cols[k % cols.length];
p.style.setProperty('--x', Math.round(Math.random() * 120 - 60) + 'px');
p.style.setProperty('--r', Math.round(Math.random() * 720 - 360) + 'deg');
p.style.animationDelay = (Math.random() * 0.25).toFixed(2) + 's';
box.appendChild(p);
setTimeout(() => p.remove(), 1900);
}
}
clearTimeout(dgSuccessTimer);
dgSuccessTimer = setTimeout(dgSuccessHide, 1700);
}
function dgSuccessHide(){
const box = document.getElementById('dgSuccess');
if (box) box.classList.remove('on');
clearTimeout(dgSuccessTimer);
}

// ---------- код из 6 цифр: клетки поверх поля ----------
// Поле <input data-otp> остаётся на месте и с тем же ID: оно лежит прозрачным
// поверх клеток и принимает ввод, вставку и автоподстановку кода с телефона.
// Код страницы читает и очищает input.value как раньше — клетки следуют за ним.
// data-otp-submit — селектор кнопки, которую нажать на последней цифре.
// Состояния проверки — dgOtpState(input, 'verifying' | 'error' | 'ok' | '').
function dgOtpEnhance(input){
if (!input || input.dataset.otpReady) return;
input.dataset.otpReady = '1';
const n = Number(input.getAttribute('maxlength')) || 6;
// maxlength обрезал бы вставку «482 917» до «482 91» — длину держит обработчик ввода
input.dataset.otpLen = n;
input.removeAttribute('maxlength');
const box = document.createElement('div');
box.className = 'dg-otp';
const cells = document.createElement('div');
cells.className = 'dg-otp-cells';
cells.setAttribute('aria-hidden', 'true');
const list = [];
for (let i = 0; i < n; i++){
const c = document.createElement('div');
c.className = 'dg-otp-cell';
c.style.setProperty('--i', i);
c.style.setProperty('--to-c', ((n - 1) / 2 - i) * 54 + 'px');
c.appendChild(document.createElement('span'));
cells.appendChild(c);
list.push(c);
if (n === 6 && i === 2){
const mid = document.createElement('div');
mid.className = 'dg-otp-mid';
cells.appendChild(mid);
}
}
const done = document.createElement('div');
done.className = 'dg-otp-done';
done.setAttribute('aria-hidden', 'true');
done.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span></span>';
input.parentNode.insertBefore(box, input);
box.appendChild(cells);
box.appendChild(input);
box.appendChild(done);
input.classList.add('dg-otp-input');
input.setAttribute('autocomplete', 'one-time-code');
input.setAttribute('inputmode', 'numeric');
box.hidden = input.hidden;

const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
let armed = true;   // поле пустое и ещё не раскрывалось — раскрыть, когда появится на экране
let shown = '';
function render(){
const v = proto.get.call(input);
const focused = document.activeElement === input;
const busy = box.classList.contains('is-verifying') || box.classList.contains('is-ok');
list.forEach((c, i) => {
const d = v[i] || '';
const s = c.firstChild;
if (s.textContent !== d){
s.textContent = d;
if (d && i >= shown.length){
// Вставили код целиком — цифры появляются одна за другой.
s.style.animationDelay = (i - shown.length) * 45 + 'ms';
dgReplay(s, 'dg-otp-pop');
}
}
c.classList.toggle('filled', !!d);
c.classList.toggle('active', focused && !busy && i === Math.min(v.length, n - 1));
});
shown = v;
}
// Код страницы пишет input.value напрямую (очистка при открытии окна) — клетки обновляются сами.
Object.defineProperty(input, 'value', {
configurable: true,
get(){ return proto.get.call(this); },
set(v){
proto.set.call(this, v);
if (!v){ armed = true; dgOtpState(input, ''); }
render();
}
});
function split(){
if (!armed) return;
armed = false;
dgOtpAutoPaste(input, n);
if (dgMotionCalm()) return;
box.classList.add('is-closed');
void box.offsetWidth;
box.classList.remove('is-closed');
}
if ('IntersectionObserver' in window){
new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) split(); }).observe(box);
}
// «Вставить код» из буфера — только где браузер умеет читать буфер.
const paste = dgOtpPasteButton(input, n);
if (paste){ paste.hidden = input.hidden; box.after(paste); }
// Поле прячут атрибутом hidden (вход по почте) — прятать и клетки.
new MutationObserver(() => { box.hidden = input.hidden; if (paste) paste.hidden = input.hidden; }).observe(input, { attributes: true, attributeFilter: ['hidden'] });

input.dgOtpRender = render;
// Вставка «4829 17» или «G-482917» — оставить только цифры.
input.addEventListener('input', () => {
const clean = proto.get.call(input).replace(/\D/g, '').slice(0, n);
if (clean !== proto.get.call(input)) proto.set.call(input, clean);
if (box.classList.contains('is-error')) dgOtpState(input, '');
render();
const sel = input.dataset.otpSubmit;
if (sel && clean.length === n){
let scope = input.parentNode, btn = null;
while (scope && !(btn = scope.querySelector(sel))) scope = scope.parentNode;
if (btn && !btn.disabled) setTimeout(() => { if (proto.get.call(input).length === n) btn.click(); }, 160);
}
});
// Курсор всегда в конце: правка — Backspace с конца, как у клеток.
const toEnd = () => { const l = proto.get.call(input).length; try { input.setSelectionRange(l, l); } catch(e) {} };
input.addEventListener('focus', () => { toEnd(); render(); });
input.addEventListener('click', toEnd);
input.addEventListener('keyup', toEnd);
input.addEventListener('blur', render);
render();
}

// Код в тексте буфера: «482 917», «G-482917», «Ваш код: 482917» — группа цифр,
// разделённых пробелом или дефисом, ровно из n цифр. Длиннее (карта, сумма) — не код.
function dgOtpFind(text, n){
const runs = String(text || '').match(/[0-9](?:[ \u00a0-]?[0-9])*/g) || [];
for (const r of runs){
const d = r.replace(/[^0-9]/g, '');
if (d.length === n) return d;
}
return '';
}
function dgOtpDict(){
return (typeof I18N !== 'undefined' && (I18N[currentLang] || I18N.ru)) || {};
}
// Буфер: сначала браузер (iOS покажет свой пузырь «Вставить»), потом Telegram.
function dgOtpReadClipboard(){
const viaTg = () => new Promise((resolve, reject) => {
const t = window.Telegram && window.Telegram.WebApp;
if (!t || !t.readTextFromClipboard || !t.isVersionAtLeast || !t.isVersionAtLeast('6.4')) return reject(new Error('no_clipboard'));
try { t.readTextFromClipboard(txt => (txt == null ? reject(new Error('no_clipboard')) : resolve(txt))); }
catch(e) { reject(e); }
});
if (navigator.clipboard && navigator.clipboard.readText) return navigator.clipboard.readText().catch(viaTg);
return viaTg();
}
function dgOtpCanRead(){
const t = window.Telegram && window.Telegram.WebApp;
return !!((navigator.clipboard && navigator.clipboard.readText) || (t && t.readTextFromClipboard && t.isVersionAtLeast && t.isVersionAtLeast('6.4')));
}
// Положить код в поле так же, как вставка: клетки по очереди, автоподтверждение.
function dgOtpFill(input, code, submit){
input.value = code;
if (submit) input.dispatchEvent(new Event('input', { bubbles: true }));
}
function dgOtpPasteButton(input, n){
if (!dgOtpCanRead()) return null;
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'dg-otp-paste';
btn.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><rect x="8" y="3.5" width="8" height="4" rx="1.2"/><path d="M8 5.5H6.5A1.5 1.5 0 0 0 5 7v12.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V7a1.5 1.5 0 0 0-1.5-1.5H16"/><path d="M9 13.5l2 2 4-4"/></svg><span data-i18n="otp_paste"></span>';
const label = btn.querySelector('span');
label.textContent = dgOtpDict().otp_paste || '';
let timer = null;
const say = (key) => {
btn.classList.add('is-warn');
label.textContent = dgOtpDict()[key] || '';
clearTimeout(timer);
timer = setTimeout(() => { btn.classList.remove('is-warn'); label.textContent = dgOtpDict().otp_paste || ''; }, key === 'otp_paste_denied' ? 3500 : 2000);
if (typeof haptic === 'function') haptic('warning');
};
btn.addEventListener('click', () => {
if (btn.disabled) return;
btn.disabled = true;
dgOtpReadClipboard().then(text => {
const code = dgOtpFind(text, n);
if (!code) return say('otp_paste_none');
btn.classList.remove('is-warn');
label.textContent = dgOtpDict().otp_paste || '';
dgOtpFill(input, code, true);
}).catch(() => say('otp_paste_denied')).finally(() => { btn.disabled = false; });
});
return btn;
}
// Буфер уже разрешён (Chrome/Android) и в нём ровно код — подставить при открытии,
// без отправки: человек видит код и жмёт «Подтвердить» или «Отменить» в плашке.
// Разрешение сами не спрашиваем.
function dgOtpAutoPaste(input, n){
if (!navigator.permissions || !navigator.clipboard || !navigator.clipboard.readText) return;
navigator.permissions.query({ name: 'clipboard-read' }).then(p => {
if (p.state !== 'granted') return null;
return navigator.clipboard.readText().then(text => {
const raw = String(text || '').trim();
if (!new RegExp('^[0-9]{' + n + '}$').test(raw) || input.value) return;
dgOtpFill(input, raw, false);
const d = dgOtpDict();
if (typeof showToast === 'function') showToast(d.otp_pasted || '', { key: 'otp-paste', duration: 4000, actionLabel: d.otp_paste_undo || '', onAction(){ input.value = ''; input.focus(); } });
});
}).catch(() => {});
}

let dgOtpErrTimer = null;
function dgOtpState(input, state){
const box = input && input.closest('.dg-otp');
if (!box) return;
box.classList.remove('is-verifying', 'is-error', 'is-ok');
if (state === 'ok'){
const d = (typeof I18N !== 'undefined' && (I18N[currentLang] || I18N.ru)) || {};
box.querySelector('.dg-otp-done span').textContent = d.otp_verified || '';
}
if (state) box.classList.add('is-' + state);
// Неверный код: тряска, потом клетки очищаются для новой попытки.
if (state === 'error'){
clearTimeout(dgOtpErrTimer);
dgOtpErrTimer = setTimeout(() => {
if (!box.classList.contains('is-error')) return;
box.classList.remove('is-error');
input.value = '';
input.focus();
}, dgMotionCalm() ? 900 : 700);
}
if (input.dgOtpRender) input.dgOtpRender();
}

document.querySelectorAll('input[data-otp]').forEach(dgOtpEnhance);

// ---------- выключатель «Меньше анимаций» в Настройках ----------
(function dgCalmToggle(){
const box = document.getElementById('calmToggle');
if (!box) return;
box.checked = document.documentElement.classList.contains('dg-calm');
box.addEventListener('change', () => {
document.documentElement.classList.toggle('dg-calm', box.checked);
try { localStorage.setItem('dg_calm', box.checked ? '1' : '0'); } catch(e) {}
});
})();

dgMotionScreen(typeof currentTab === 'string' ? currentTab : 'shop');
