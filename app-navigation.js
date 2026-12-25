// ============================================================
// ВКЛАДКИ (ТАЙМЕР / МАГАЗИН / ПРОФИЛЬ)
// ============================================================

const tabShopBtn = document.getElementById('tabShopBtn');
const tabProfileBtn = document.getElementById('tabProfileBtn');
const screenTimer = document.getElementById('screenTimer');
const screenShop = document.getElementById('screenShop');
const screenProfile = document.getElementById('screenProfile');

let isAdmin = false;
let isOwner = false;
let topupCardEnabled = true;
let directP2pPurchaseEnabled = false;
// Оплата картой на странице банка (эквайринг; бот: payment_methods, kind hosted).
let hostedPayMethods = [];
let sellerKycStatus = 'none';
// Вывод без паспорта — после продаж гарантам («Продать гаранту», /api/me).
let instantCanWithdraw = false;
// Продавец без паспорта (бот: /api/me): что мешает продавать
// (steam_login_required / phone_required / null), сколько ещё можно
// вывести без проверки и лимит цены лота. null — без ограничения.
let sellerIdentityProblem = null;
let kycWithdrawLeft = null;
let kycWithdrawThreshold = null;
let unverifiedLotMax = null;
// Сколько можно потратить с баланса (balance − held) — для кнопки «С баланса».
let myAvailableBalance = 0;
let currentUserTrust = null;

const TRUST_BADGE_ICON = { new: '🌱', verified: '✅', trusted: '⭐' };

function renderTrustBadge(){
const badge = document.getElementById('trustBadge');
const progressEl = document.getElementById('trustProgress');
if (!badge) return;
if (!currentUserTrust){
badge.style.display = 'none';
if (progressEl) progressEl.style.display = 'none';
return;
}
const icon = TRUST_BADGE_ICON[currentUserTrust.level] || '';
badge.textContent = `${icon} ${(I18N[currentLang] || I18N.ru)['trust_level_' + currentUserTrust.level] || currentUserTrust.label_ru}`.trim();
badge.style.display = 'inline-flex';
badge.title = (I18N[currentLang] || I18N.ru).trust_trades_done.replace('{n}', currentUserTrust.completed_trades);
if (progressEl){
const p = currentUserTrust.progress;
if (p && p.trades_needed > 0){
const nextLabel = (I18N[currentLang] || I18N.ru)['trust_level_' + p.next_level] || p.next_label_ru;
progressEl.textContent = (I18N[currentLang] || I18N.ru).trust_progress.replace('{level}', nextLabel).replace('{n}', p.trades_needed);
progressEl.style.display = 'block';
} else {
progressEl.style.display = 'none';
}
}
}
let p2pCardDetails = '';
let withdrawCardEnabled = true;
let adminPermissions = [];
// Миры админки, доступные этому админу (null — все; владелец — всегда все).
let adminWorlds = null;

let adminStatsLiveTimer = null;
let isAuctioneer = false;
let currentUserId = null;
let currentTab = 'shop';

// Окна Telegram (showAlert / showConfirm / showPopup) есть только с
// версии 6.2, и вызов падает, если окно уже открыто. Тогда кнопка
// «ничего не делала» — сообщение просто не появлялось. Поэтому всё
// идёт через showPopupSafe: окно Telegram, а если его нет или оно
// упало — своё окно в мини-аппе (те же стили, что в веб-версии).
function tgPopupSupported(){
if (!tg || !tg.showPopup) return false;
if (window.DG_WEB) return true;
try { return !tg.isVersionAtLeast || tg.isVersionAtLeast('6.2'); } catch (e) { return false; }
}

function inAppPopup(opts, cb){
const dict = (typeof I18N !== 'undefined' && (I18N[typeof currentLang !== 'undefined' ? currentLang : 'ru'] || I18N.ru)) || {};
const wrap = document.createElement('div');
wrap.className = 'dgw-modal';
const box = document.createElement('div');
box.className = 'dgw-modal-box';
if (opts.title){
const h = document.createElement('div');
h.className = 'dgw-modal-title';
h.textContent = opts.title;
box.appendChild(h);
}
const p = document.createElement('div');
p.className = 'dgw-modal-text';
p.textContent = opts.message || '';
box.appendChild(p);
const row = document.createElement('div');
row.className = 'dgw-modal-btns';
const buttons = (opts.buttons && opts.buttons.length) ? opts.buttons : [{ id: 'ok', type: 'ok' }];
buttons.forEach(b => {
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'dgw-btn' + (b.type === 'cancel' || b.type === 'close' ? ' dgw-btn-ghost' : '') + (b.type === 'destructive' ? ' dgw-btn-danger' : '');
btn.textContent = b.text || (b.type === 'cancel' || b.type === 'close' ? (dict.btn_cancel || 'Отмена') : 'OK');
btn.addEventListener('click', () => {
wrap.remove();
if (cb) cb(b.id || '');
});
row.appendChild(btn);
});
box.appendChild(row);
wrap.appendChild(box);
document.body.appendChild(wrap);
}

function showPopupSafe(opts, cb){
if (tgPopupSupported()){
try { tg.showPopup(opts, cb); return; } catch (e) {}
}
inAppPopup(opts, cb);
}

function showAlert(message){
// Веб-версия без входа: вместо «Открой мини-апп через Telegram» —
// сразу окно входа через Telegram (app-web.js).
if (window.DG_WEB && !window.DG_WEB.loggedIn && typeof window.dgWebLogin === 'function'
&& typeof errorMessage === 'function' && message === errorMessage('unauthorized')){
window.dgWebLogin();
return;
}
showPopupSafe({ message: String(message == null ? '' : message).slice(0, 4000) });
}

// Скелетоны загрузки — заглушки той же формы, что и настоящие
// карточки. kind: 'lot' — карточка лота в каталоге (с кнопкой),
// 'inv' — предмет в инвентаре (без кнопки).
function skeletonCardsHtml(count, kind){
const btn = kind === 'lot' ? '<div class="skel-block skel-line tall"></div>' : '';
const one = `<div class="skel-card" aria-hidden="true">
<div class="skel-block skel-photo"></div>
<div class="skel-block skel-line w80"></div>
<div class="skel-block skel-line w35"></div>
${btn}
</div>`;
return one.repeat(count);
}

function skeletonRowsHtml(count){
const one = `<div class="skel-row" aria-hidden="true">
<div class="skel-block skel-dot"></div>
<div class="skel-col">
<div class="skel-block skel-line w80"></div>
<div class="skel-block skel-line w50"></div>
</div>
</div>`;
return one.repeat(count);
}

// ---------- тосты ----------
// Короткое уведомление снизу, которое само исчезает. Для ошибок
// сети вместо модального окна — не блокирует экран. opts:
// type: 'error' | 'success' | 'info', actionLabel + onAction —
// кнопка в тосте (например «Повторить»), duration в мс.
function showToast(message, opts){
opts = opts || {};
let stack = document.getElementById('toastStack');
if (!stack){
stack = document.createElement('div');
stack.id = 'toastStack';
stack.className = 'toast-stack';
document.body.appendChild(stack);
window.addEventListener('resize', dgToastPile);
}
// Тот же повод (opts.key, например переключение вида карточек) — заменяем, а не копим.
if (opts.key) stack.querySelectorAll('.toast').forEach(t => { if (t.dataset.key === opts.key) t.remove(); });
// Не больше трёх одновременно — старые уходят первыми.
while (stack.children.length >= 3) stack.firstChild.remove();

const type = opts.type || 'info';
const icon = type === 'error' ? '⚠️' : type === 'success' ? '✅' : 'ℹ️';
const toast = document.createElement('div');
toast.className = 'toast toast-' + type;
if (opts.key) toast.dataset.key = opts.key;
toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

const iconEl = document.createElement('span');
iconEl.className = 'toast-icon';
iconEl.textContent = icon;
const textEl = document.createElement('span');
textEl.className = 'toast-text';
textEl.textContent = message;
toast.append(iconEl, textEl);

const close = () => {
if (toast.classList.contains('bye')) return;
toast.classList.remove('show');
toast.classList.add('bye');
setTimeout(() => { toast.remove(); dgToastPile(); }, 220);
};

if (opts.actionLabel && opts.onAction){
const btn = document.createElement('button');
btn.className = 'toast-action';
btn.textContent = opts.actionLabel;
btn.addEventListener('click', () => { close(); opts.onAction(); });
toast.appendChild(btn);
}

// Одно уведомление нажатие закрывает, стопку — раскрывает; в раскрытой — закрывает нажатое.
toast.addEventListener('click', (e) => {
if (e.target.closest('.toast-action')) return;
if (stack.children.length > 1 && !stack.classList.contains('open')){ stack.classList.add('open'); dgToastPile(); return; }
close();
});
stack.appendChild(toast);
dgToastPile();
requestAnimationFrame(() => { toast.classList.add('show'); dgToastPile(); });
if (type === 'success' && typeof haptic === 'function') haptic('success');
// Стопку раскрыли — человек читает, не убираем из-под пальца.
const expire = () => { if (stack.classList.contains('open')) setTimeout(expire, 2500); else close(); };
setTimeout(expire, opts.duration || (opts.onAction ? 6000 : 3500));
}

// Стопка уведомлений: новое спереди, старые выглядывают из-за него сверху.
// Раскрытая сама складывается через 6 секунд: иначе висела бы вечно.
let dgToastFold = 0;
function dgToastPile(){
const stack = document.getElementById('toastStack');
if (!stack) return;
const all = [...stack.children].filter(t => !t.classList.contains('bye')).reverse();
if (all.length < 2) stack.classList.remove('open');
const open = stack.classList.contains('open');
clearTimeout(dgToastFold);
if (open) dgToastFold = setTimeout(() => { stack.classList.remove('open'); dgToastPile(); }, 6000);
all.forEach(t => { t.style.height = ''; });
const front = all.length ? all[0].offsetHeight : 0;
let up = 0;
all.forEach((t, k) => {
const behind = k > 0 && !open;
t.classList.toggle('behind', behind);
if (behind) t.style.height = front + 'px';
t.style.setProperty('--ty', (open ? -up : -k * 9) + 'px');
t.style.setProperty('--ts', behind ? String(1 - k * 0.05) : '1');
up += t.offsetHeight + 8;
});
}

// Ошибка запроса одной строкой: текст через friendlyErrorMessage
// (он же даёт вибрацию ошибки), при желании — кнопка «Повторить».
function showErrorToast(err, onRetry){
// Нет ссылки на обмен — это не ошибка, а незаконченная настройка:
// открываем окно привязки вместо тоста.
if (err && /trade_link_required/.test(String(err.message || err))){
if (typeof requireSteamLink === 'function') requireSteamLink();
}
const dict = I18N[currentLang] || I18N.ru;
showToast(friendlyErrorMessage(err), {
type: 'error',
actionLabel: onRetry ? dict.btn_retry : null,
onAction: onRetry || null,
});
}

// Экран ошибки прямо на месте списка — с кнопкой «Повторить».
// onRetry не передан — только текст (например, лимит обновлений).
// ---------- Shady: маскот на пустых экранах, успехе и ошибках ----------
// Позы — shady/shady-<поза>.webp (shady/README.md: какая поза где). Появится
// анимированный вариант позы — впишите его в SHADY_ANIM: на Android и ПК
// покажется анимация (webm с прозрачностью), на iPhone (Safari не умеет
// прозрачный webm) — та же картинка.
const SHADY_ANIM = {
cool: 'shady/animated/shady_finger_guns_sticker.webm',
};
const SHADY_ANIM_OK = (() => {
const ua = navigator.userAgent || '';
const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua));
if (apple) return false;
try { return !!document.createElement('video').canPlayType('video/webm; codecs="vp9"'); } catch (e) { return false; }
})();
function shadyPic(pose, cls){
const img = 'shady/shady-' + pose + '.webp';
const anim = SHADY_ANIM_OK && !document.documentElement.classList.contains('dg-calm') && SHADY_ANIM[pose];
const c = 'shady-pic' + (cls ? ' ' + cls : '');
return anim
? `<video class="${c}" src="${anim}" poster="${img}" autoplay loop muted playsinline aria-hidden="true"></video>`
: `<img class="${c}" src="${img}" alt="" loading="lazy" decoding="async">`;
}
// Пустой список: Shady + текст (+ подпись). size: 'sm' | 'md' | '' — как у skins-empty.
function shadyEmpty(pose, text, sub, size){
return `<div class="skins-empty shady-empty${size ? ' skins-empty-' + size : ''}">${shadyPic(pose)}<b class="shady-empty-t">${text}</b>${sub ? `<small class="shady-empty-s">${sub}</small>` : ''}</div>`;
}
// Поддержка ночью (0–8 по Ташкенту) — Shady спит, днём — за ноутбуком.
function shadySupportPose(){
const h = (new Date().getUTCHours() + 5) % 24;
return h < 8 ? 'sleep' : 'work';
}

function renderErrorState(container, message, onRetry){
const dict = I18N[currentLang] || I18N.ru;
container.innerHTML = '';
const box = document.createElement('div');
box.className = 'error-state';
const icon = document.createElement('div');
icon.className = 'error-state-icon shady-err';
icon.innerHTML = shadyPic('facepalm');
const text = document.createElement('div');
text.textContent = message;
box.append(icon, text);
if (onRetry){
const btn = document.createElement('button');
btn.className = 'retry-btn';
btn.textContent = dict.btn_retry;
btn.addEventListener('click', onRetry);
box.appendChild(btn);
}
container.appendChild(box);
}

function friendlyErrorMessage(err){
// Вызывается каждый раз, когда ошибка показывается пользователю —
// удобная точка для вибрации ошибки (haptic из app-telegram.js).
if (typeof haptic === 'function') haptic('error');
// fetch() кидает TypeError с техническим текстом вроде "Load failed"
// или "Failed to fetch", если запрос вообще не дошёл до сервера
// (обрыв связи и т.п.) — показываем понятную фразу вместо этого.
if (err instanceof TypeError){
return (I18N[currentLang] || I18N.ru).err_no_connection;
}
return err.message || (I18N[currentLang] || I18N.ru).err_something_wrong;
}

function showConfirm(message, onOk){
showPopupSafe({ message: String(message || ''), buttons: [{ id: 'ok', type: 'ok' }, { id: 'cancel', type: 'cancel' }] },
id => { if (id === 'ok') onOk(); });
}

function switchTab(name){
currentTab = name;
document.body.classList.remove('dg-admin-locked');
// По вкладке CSS прячет баланс в шапке вне главной.
document.body.dataset.tab = name;
if (name !== 'admin' && typeof stopAdminStatsLive === 'function'){
stopAdminStatsLive();
}
screenTimer.style.display = name === 'timer' ? '' : 'none';
screenShop.style.display = name === 'shop' ? 'block' : 'none';
screenProfile.style.display = name === 'profile' ? 'block' : 'none';
document.getElementById('screenAdmin').style.display = name === 'admin' ? 'block' : 'none';
document.getElementById('screenAuctions').style.display = name === 'auctions' ? 'block' : 'none';
document.getElementById('screenDeals').style.display = name === 'deals' ? 'block' : 'none';
document.getElementById('screenBuyRequests').style.display = name === 'buyRequests' ? 'block' : 'none';
document.getElementById('screenSupport').style.display = name === 'support' ? 'block' : 'none';
document.getElementById('screenLots').style.display = name === 'lots' ? 'block' : 'none';
document.getElementById('screenPro').style.display = name === 'pro' ? 'block' : 'none';
document.getElementById('screenTopup').style.display = name === 'topup' ? 'block' : 'none';
document.getElementById('screenGifts').style.display = name === 'gifts' ? 'block' : 'none';
// Пополнения игр — часть «Маркета»: внизу подсвечен «Маркет».
tabShopBtn.classList.toggle('active', name === 'shop' || name === 'topup' || name === 'gifts');
// Кабинет PRO — часть профиля: в нижней навигации подсвечен «Профиль».
tabProfileBtn.classList.toggle('active', name === 'profile' || name === 'pro');
document.getElementById('tabDealsBtn').classList.toggle('active', name === 'deals');
document.getElementById('tabLotsBtn').classList.toggle('active', name === 'lots');
// Нижняя навигация видна везде, кроме панели Admin — там своя кнопка «Назад».
document.getElementById('bottomNav').style.display = name === 'admin' ? 'none' : 'flex';
if (typeof dgMotionScreen === 'function') dgMotionScreen(name);
if (name === 'lots' && typeof renderMyLots === 'function'){
renderMyLots();
loadSkins();
}
if (name === 'timer' && typeof loadRaffle === 'function'){
loadRaffle();
}
if (name === 'gifts' && typeof loadGiftsScreen === 'function') loadGiftsScreen();
if (name === 'topup' && typeof loadTopupScreen === 'function'){
loadTopupScreen();
}
if (name === 'shop'){
loadMe();
loadSkins();
} else if (name === 'buyRequests'){
// Экран «Хочу»: «Слежу» (каталог желаний) и «Ищу» (заявки).
loadWishlist();
loadMyBuyRequests();
loadPublicBuyRequests();
} else if (name === 'profile'){
loadProfile();
} else if (name === 'support'){
loadSupportThread();
} else if (name === 'deals'){
loadDeals();
loadTradeOffers();
} else if (name === 'admin'){
if (totp2faStatus.enabled_admin){
// Face ID, если включён на этом телефоне, иначе код (app-faceid.js).
// Пока вход не подтверждён (Face ID, галочка, волна или код), админку не видно:
// иначе она открывалась под системным окном раньше проверки.
const unlocked = () => document.body.classList.remove('dg-admin-locked');
document.body.classList.add('dg-admin-locked');
dgAdminUnlock().then(pass => {
if (pass === null){ unlocked(); switchTab('shop'); return; }
admin2faPass = pass || '';
return ensureAdminScript().then(() => { loadAdminPanel(); unlocked(); });
})
.catch(() => {
unlocked();
showAlert((I18N[currentLang] || I18N.ru).totp_wrong_code);
switchTab('shop');
});
} else {
ensureAdminScript().then(() => loadAdminPanel()).catch(() => showAlert(errorMessage('network')));
}
} else if (name === 'auctions'){
loadAuctionsList();
} else if (name === 'pro'){
openProCabinet();
}
}

// ============================================================
// АВАТАР В ХЭДЕРЕ — ВЫПАДАЮЩЕЕ МЕНЮ
// ============================================================

const headerAvatarBtn = document.getElementById('headerAvatarBtn');
const headerMenu = document.getElementById('headerMenu');

if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.photo_url){
headerAvatarBtn.innerHTML = `<img src="${escapeHtml(tg.initDataUnsafe.user.photo_url)}" alt="" style="width:100%; height:100%; object-fit:cover;">`;
}

// Меню аватара открыто — всё позади затемнено и размыто, меню читается
// чётче; нажатие на фон закрывает меню (обработчик клика по документу ниже).
const headerMenuScrim = document.createElement('div');
headerMenuScrim.className = 'hdr-menu-scrim';
headerMenuScrim.setAttribute('aria-hidden', 'true');
document.body.appendChild(headerMenuScrim);
new MutationObserver(() => {
document.body.classList.toggle('hdr-menu-open', headerMenu.style.display === 'block');
}).observe(headerMenu, { attributes: true, attributeFilter: ['style'] });

headerAvatarBtn.addEventListener('click', (e) => {
e.stopPropagation();
headerMenu.style.display = (headerMenu.style.display === 'none') ? 'block' : 'none';
});

document.addEventListener('click', (e) => {
if (headerMenu.style.display === 'block' && !headerMenu.contains(e.target) && e.target !== headerAvatarBtn){
headerMenu.style.display = 'none';
}
});

headerMenu.addEventListener('click', (e) => {
const btn = e.target.closest('[data-header-action]');
if (!btn) return;
headerMenu.style.display = 'none';
const action = btn.dataset.headerAction;
if (action === 'profile' || action === 'balance'){
switchTab('profile');
} else if (action === 'history'){
switchTab('deals');
} else if (action === 'buyRequests' || action === 'wants'){
switchTab('buyRequests');
} else if (action === 'auctionsList'){
goToScreen('auctions');
} else if (action === 'sell'){
goToScreen('lots');
setTimeout(() => addSkinBtn.click(), 150);
} else if (action === 'plan'){
// «Мой тариф»: карточка в профиле, а у покупателя — сразу окно тарифов.
switchTab('profile');
setTimeout(() => {
// Карточка — на странице «DGhost PRO» меню профиля (app-pfmenu.js).
const card = document.getElementById('profileProCard');
const shown = card && card.style.display !== 'none' && typeof window.pfOpenPage === 'function' && window.pfOpenPage('pro');
if (!shown && typeof openProPlans === 'function') openProPlans();
}, 150);
} else if (action === 'support'){
openSupport();
} else if (action === 'giveaway'){
goToScreen('timer');
} else if (action === 'legal'){
openLegal('terms');
} else if (action === 'auctions'){
switchTab('auctions');
} else if (action === 'admin'){
switchTab('admin');
}
});


// ============================================================
// ИСТОРИЯ НАВИГАЦИИ — «НАЗАД» ВЕДЁТ НА ПРЕДЫДУЩИЙ ЭКРАН,
// А НЕ СРАЗУ НА ГЛАВНЫЙ
// ============================================================

// ============================================================
// ФИКСИРОВАННАЯ ИЕРАРХИЯ ЭКРАНОВ
//
// Главный экран
//   └ Магазин / Профиль / Аукцион / Admin — «Назад» отсюда
//     всегда ведёт на главный экран (не по истории переходов)
//       └ (только внутри Магазина) категории → активные лоты —
//         «Назад» отсюда ведёт на экран категорий Магазина
// ============================================================

// «welcome» — главный экран, то есть магазин.
function displayScreen(name){
switchTab(name === 'welcome' ? 'shop' : name);
}

// 3D-просмотрщик — самый тяжёлый файл мини-аппа (~210 КБ). Грузим его
// не при старте, а сразу после того, как открылась витрина (или раньше,
// если 3D понадобилось). До загрузки кнопки 3D просто не видны —
// app-3d.js сам обновит кнопку у открытого лота.
let threeDScriptLoading = null;
function ensure3DScript(){
if (typeof loadModelIndex === 'function') return Promise.resolve();
if (!threeDScriptLoading){
threeDScriptLoading = new Promise((resolve, reject) => {
const s = document.createElement('script');
s.src = window.DG_3D_SRC || 'app-3d.js';
s.onload = () => resolve();
s.onerror = () => { threeDScriptLoading = null; reject(new Error('3d script')); };
document.body.appendChild(s);
});
}
return threeDScriptLoading;
}

(function schedule3DScript(){
// Экономия трафика или медленная сеть (3G в регионах) — не тянем 210 КБ
// заранее: 3D загрузится при первом открытии лота (openBuySheet).
const c = navigator.connection;
if (c && (c.saveData || /^(slow-2g|2g|3g)$/.test(c.effectiveType || ''))) return;
// И только в «Скинах»: на HOME, в Подарках и Пополнениях 3D не нужен —
// при входе в Скины его подгрузит dgFlushSkins (app-catalog.js).
const start = () => setTimeout(() => { if (typeof skinsWanted !== 'function' || skinsWanted()) ensure3DScript().catch(() => {}); }, 300);
if (document.readyState === 'complete') start();
else window.addEventListener('load', start, { once: true });
})();

// Код админки грузим, только когда он нужен: открыли раздел или стало
// известно, что пользователь — админ/аукционист (тогда заранее, в фоне).
let adminScriptLoading = null;
function ensureAdminScript(){
// Розыгрыши в админке рисуют GIF через 3D — подгружаем заодно.
ensure3DScript().catch(() => {});
if (typeof loadAdminPanel === 'function') return Promise.resolve();
if (!adminScriptLoading){
adminScriptLoading = new Promise((resolve, reject) => {
const s = document.createElement('script');
s.src = window.DG_ADMIN_SRC || 'app-admin.js';
s.onload = () => resolve();
s.onerror = () => { adminScriptLoading = null; reject(new Error('admin script')); };
document.body.appendChild(s);
});
}
return adminScriptLoading;
}

// «3D-рендер для бизнеса» (app-render3d.js, ~35 КБ) открывают редко —
// грузим только по нажатию на кнопку в профиле.
let render3dScriptLoading = null;
function ensureRender3dScript(){
if (typeof openRender3d === 'function') return Promise.resolve();
if (!render3dScriptLoading){
render3dScriptLoading = new Promise((resolve, reject) => {
const s = document.createElement('script');
s.src = window.DG_R3D_SRC || 'app-render3d.js';
s.onload = () => resolve();
s.onerror = () => { render3dScriptLoading = null; reject(new Error('render3d script')); };
document.body.appendChild(s);
});
}
return render3dScriptLoading;
}

document.getElementById('r3dOpenBtn').addEventListener('click', () => {
ensureRender3dScript()
.then(() => { if (typeof openRender3d === 'function') openRender3d(); })
.catch(() => showAlert(errorMessage('network')));
});

function goToScreen(name){
displayScreen(name);
}

document.getElementById('tabShopBtn').addEventListener('click', () => goToScreen('shop'));
document.getElementById('tabProfileBtn').addEventListener('click', () => goToScreen('profile'));
document.getElementById('tabLotsBtn').addEventListener('click', () => goToScreen('lots'));
document.getElementById('tabDealsBtn').addEventListener('click', () => goToScreen('deals'));

// ---------- «Хочу»: вкладки «Слежу» / «Ищу» ----------
function setWantsTab(tab){
document.querySelectorAll('#wantsTabs [data-wants-tab]').forEach(b => b.classList.toggle('active', b.dataset.wantsTab === tab));
document.getElementById('wantsPaneWatch').style.display = tab === 'watch' ? '' : 'none';
document.getElementById('wantsPaneSeek').style.display = tab === 'seek' ? '' : 'none';
}
document.getElementById('wantsTabs').addEventListener('click', (e) => {
const btn = e.target.closest('[data-wants-tab]');
if (btn) setWantsTab(btn.dataset.wantsTab);
});
document.getElementById('openWantsBtn').addEventListener('click', () => goToScreen('buyRequests'));
document.getElementById('pfAdminBtn').addEventListener('click', () => switchTab('admin'));
// Из пустого поиска в каталоге: «Ищу» с уже вписанным названием.
document.addEventListener('click', (e) => {
const btn = e.target.closest('[data-seek-query]');
if (!btn) return;
goToScreen('buyRequests');
setWantsTab('seek');
const input = document.getElementById('brTitleInput');
input.value = btn.dataset.seekQuery;
setTimeout(() => input.focus(), 100);
});

// Аватар Telegram-пользователя в нижней навигации, если доступен
if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.photo_url){
document.getElementById('navAvatarIcon').innerHTML =
`<img src="${escapeHtml(tg.initDataUnsafe.user.photo_url)}" alt="">`;
}

