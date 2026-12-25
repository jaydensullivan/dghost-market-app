// ============================================================
// КОРЗИНА — покупка нескольких лотов за раз
// ============================================================

function toggleCartItem(skinId){
const idx = cart.indexOf(skinId);
if (idx === -1){
cart.push(skinId);
} else {
cart.splice(idx, 1);
}
applyFiltersAndRender();
updateCartFab();
}

// Корзина хранится и на сервере: переживает закрытие мини-аппа, а бот
// через сутки напоминает о брошенной корзине. Пока сохранённую корзину
// не восстановили — не сохраняем (пустая затёрла бы её).
let cartRestoreStarted = false;
let cartRestored = false;
let cartSaveTimer = null;

function saveCart(){
if (!cartRestored || !tg || !tg.initData) return;
clearTimeout(cartSaveTimer);
cartSaveTimer = setTimeout(() => {
fetch(API_BASE + '/api/cart', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, skin_ids: cart })
}).catch(() => {});
}, 800);
}

// Вызывается после первой загрузки каталога (renderSkins).
function restoreCart(){
if (cartRestoreStarted) return;
cartRestoreStarted = true;
if (!tg || !tg.initData){
cartRestored = true;
return;
}
let openCart = false;
try { openCart = new URLSearchParams(location.search).get('open') === 'cart'; } catch (e) {}
if (tg.initDataUnsafe && tg.initDataUnsafe.start_param === 'cart') openCart = true;
fetch(API_BASE + '/api/cart?init_data=' + encodeURIComponent(tg.initData) + '&_t=' + Date.now(), { cache: 'no-store' })
.then(r => r.ok ? r.json() : null)
.then(data => {
((data && data.skin_ids) || []).forEach(id => {
if (!cart.includes(id) && lastSkins.some(s => s.id === id)) cart.push(id);
});
})
.catch(() => {})
.finally(() => {
cartRestored = true;
updateCartFab();
applyFiltersAndRender();
if (openCart && cart.length) document.getElementById('navCartBtn').click();
});
}

// Корзина — значок в шапке со счётчиком; пустая корзина не занимает место.
function updateCartFab(){
saveCart();
const badge = document.getElementById('navCartBadge');
badge.textContent = String(cart.length);
badge.style.display = cart.length ? '' : 'none';
document.getElementById('navCartBtn').style.display = cart.length ? '' : 'none';
}

function cartItemRowHtml(skin, buyOne){
const photo = skin.photo_url
? `<img class="cart-item-photo" src="${escapeHtml(steamImg(skin.photo_url, 128, 96))}" alt="" onerror="this.style.display='none'">`
: `<div class="cart-item-photo"></div>`;
return `<div class="dg-swipe" data-cart-row="${skin.id}">
<button type="button" class="dg-swipe-del" data-cart-remove="${skin.id}" tabindex="-1" aria-hidden="true">${escapeHtml((I18N[currentLang] || I18N.ru).cart_delete)}</button>
<div class="cart-item dg-swipe-row">
${photo}
<div class="cart-item-info">
<div class="cart-item-title">${escapeHtml(skin.title)}</div>
<div class="cart-item-price">${formatCoins(skin.price)}</div>
</div>
${buyOne ? `<button type="button" class="cart-item-buy" data-cart-buy="${skin.id}">${escapeHtml((I18N[currentLang] || I18N.ru).cart_buy_one)}</button>` : ''}
<button type="button" class="cart-item-remove" data-cart-remove="${skin.id}" aria-label="${escapeHtml((I18N[currentLang] || I18N.ru).cart_delete)}: ${escapeHtml(skin.title)}">✕</button>
</div>
</div>`;
}

function setCartTotal(total){
const el = document.getElementById('cartTotalAmount');
if (typeof dgSetMoney === 'function') dgSetMoney(el, total); else el.textContent = formatCoins(total);
}

// Открытие корзины: сумма — сразу, без прокрутки от прошлого раза.
function openCartOverlay(){
delete document.getElementById('cartTotalAmount').dataset.dgMoney;
cartRemoved = null;
document.getElementById('cartUndo').hidden = true;
renderCartOverlay();
document.getElementById('cartStatus').textContent = '';
document.getElementById('cartOverlay').classList.add('show');
}

// ✕, «Удалить» и свайп: лот уходит из корзины сразу, строка схлопывается,
// список перерисовывается, когда доиграла последняя. «Вернуть» ставит лот
// на прежнее место.
let cartRemoved = null;
let cartCollapsing = 0;
function removeCartRow(id){
const at = cart.indexOf(id);
if (at === -1) return;
cart = cart.filter(x => x !== id);
applyFiltersAndRender();
updateCartFab();
cartRemoved = { id, at };
document.getElementById('cartUndo').hidden = false;
const row = document.querySelector(`#cartItemsList [data-cart-row="${id}"]`);
const done = () => { if (--cartCollapsing <= 0){ cartCollapsing = 0; renderCartOverlay(); } };
cartCollapsing++;
if (row && typeof dgCollapse === 'function') dgCollapse(row, done); else done();
}
document.getElementById('cartUndoBtn').addEventListener('click', () => {
const back = cartRemoved;
cartRemoved = null;
document.getElementById('cartUndo').hidden = true;
if (!back || cart.includes(back.id)) return;
cart.splice(Math.min(back.at, cart.length), 0, back.id);
applyFiltersAndRender();
updateCartFab();
renderCartOverlay();
if (typeof dgExpand === 'function') dgExpand(document.querySelector(`#cartItemsList [data-cart-row="${back.id}"]`));
});

function renderCartOverlay(){
const list = document.getElementById('cartItemsList');
const dict = I18N[currentLang] || I18N.ru;
const items = cart.map(id => lastSkins.find(s => s.id === id)).filter(Boolean);

const balanceEl = document.getElementById('cartBalanceHint');
if (!items.length){
list.innerHTML = shadyEmpty('peek', dict.cart_empty, dict.shady_cart_s, 'sm');
setCartTotal(0);
document.getElementById('cartCheckoutBtn').disabled = true;
balanceEl.textContent = '';
return;
}

const total = items.reduce((sum, s) => sum + s.price, 0);
const topupBtn = document.getElementById('cartTopupBtn');
topupBtn.hidden = true;
setCartTotal(total);
// Гость в браузере: баланса у него нет — кнопка ведёт ко входу
// (её перехватывает app-web.js), без «не хватает денег».
if (window.DG_WEB && !window.DG_WEB.loggedIn){
list.innerHTML = items.map(s => cartItemRowHtml(s, false)).join('');
balanceEl.classList.remove('cart-short');
balanceEl.textContent = '';
document.getElementById('cartCheckoutBtn').disabled = false;
return;
}
// Корзина платит с баланса: сразу видно, хватает ли денег.
const balance = (typeof myAvailableBalance === 'number') ? myAvailableBalance : 0;
const missing = total - balance;
balanceEl.classList.toggle('cart-short', missing > 0);
balanceEl.textContent = missing > 0
? dict.cart_short.replace('{balance}', formatCoins(balance)).replace('{missing}', formatCoins(missing))
: dict.cart_balance.replace('{balance}', formatCoins(balance));
document.getElementById('cartCheckoutBtn').disabled = missing > 0;
// Денег не хватает — не тупик: у каждого лота кнопка «Купить» (обычная
// покупка картой или П2П) и, если пополнение включено, «Пополнить баланс».
list.innerHTML = items.map(s => cartItemRowHtml(s, missing > 0)).join('');
const openTopup = document.getElementById('openTopupBtn');
topupBtn.hidden = !(missing > 0 && openTopup && openTopup.style.display !== 'none');
}

document.getElementById('cartTopupBtn').addEventListener('click', () => {
document.getElementById('cartOverlay').classList.remove('show');
document.getElementById('openTopupBtn').click();
});

document.getElementById('cartCloseBtn').addEventListener('click', () => {
document.getElementById('cartOverlay').classList.remove('show');
});

document.getElementById('cartItemsList').addEventListener('click', (e) => {
const buy = e.target.closest('[data-cart-buy]');
if (buy){
const skin = lastSkins.find(s => s.id === Number(buy.dataset.cartBuy));
if (!skin) return;
document.getElementById('cartOverlay').classList.remove('show');
openBuySheet(skin);
return;
}
const btn = e.target.closest('[data-cart-remove]');
if (!btn) return;
removeCartRow(Number(btn.dataset.cartRemove));
});
// app-touch.js подключён позже этого файла.
window.addEventListener('DOMContentLoaded', () => {
if (typeof dgSwipeList === 'function') dgSwipeList(document.getElementById('cartItemsList'), row => removeCartRow(Number(row.dataset.cartRow)));
});

document.getElementById('cartCheckoutBtn').addEventListener('click', () => {
if (!tg || !tg.initData){
showAlert(errorMessage('unauthorized'));
return;
}
if (!cart.length) return;

const btn = document.getElementById('cartCheckoutBtn');
const status = document.getElementById('cartStatus');
if (btn.disabled) return;

btn.disabled = true;
status.textContent = '...';

// Корзина покупается по ТЕКУЩИМ ценам лотов. Сначала сверяем их с теми,
// что человек видит в корзине: изменились — покупки нет, корзина
// показывает новые цены и ждёт повторного «Оформить» (без автоповтора).
const ids = cart.slice();
const seen = {};
ids.forEach(id => {
const s = lastSkins.find(x => x.id === id);
if (s) seen[id] = Number(s.price);
});

Promise.all(ids.map(id => fetch(API_BASE + '/api/skins/' + id)
.then(r => r.ok ? r.json() : null)
.then(d => (d && d.skin) || null)))
.then(freshList => {
const changed = freshList.filter(f => f && seen[f.id] !== undefined && Number(f.price) !== seen[f.id]);
if (changed.length){
changed.forEach(f => {
const s = lastSkins.find(x => x.id === f.id);
if (s) Object.assign(s, { price: f.price, original_price: f.original_price });
});
renderCartOverlay();
const err = new Error((I18N[currentLang] || I18N.ru).cart_prices_changed.replace('{n}', changed.length));
err.priceChanged = true;
throw err;
}
return fetch(API_BASE + '/api/cart/buy', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, skin_ids: ids })
});
})
.then(async r => {
if (!r.ok){
const data = await r.json().catch(() => ({}));
const dict = I18N[currentLang] || I18N.ru;
if (data.error === 'insufficient_funds' && data.missing){
myAvailableBalance = Number(data.available) || 0;
renderCartOverlay();
throw new Error(dict.cart_short.replace('{balance}', formatCoins(data.available)).replace('{missing}', formatCoins(data.missing)));
}
if (data.error === 'cart_too_big') throw new Error(dict.cart_too_big.replace('{n}', data.max));
throw new Error(errorMessage(data.error));
}
return r.json();
})
.then(data => {
const dict = I18N[currentLang] || I18N.ru;
if (typeof data.available === 'number') myAvailableBalance = data.available;
const results = data.results || [];
const failed = results.filter(r => !r.ok);
const succeeded = results.filter(r => r.ok);

cart = cart.filter(id => !succeeded.some(r => r.skin_id === id));
updateCartFab();
loadMe();
loadSkins();

if (!failed.length){
status.textContent = dict.cart_success;
if (typeof dgSuccess === 'function') dgSuccess(dict.cart_success);
setTimeout(() => {
document.getElementById('cartOverlay').classList.remove('show');
status.textContent = '';
}, 900);
} else if (succeeded.length){
status.textContent = dict.cart_partial.replace('{n}', failed.length);
renderCartOverlay();
} else {
status.textContent = errorMessage(failed[0].error);
}
})
.catch(err => {
if (err && err.priceChanged){
status.textContent = err.message;
if (typeof haptic === 'function') haptic('warning');
applyFiltersAndRender();
return;
}
status.textContent = friendlyErrorMessage(err);
if (typeof dgShake === 'function') dgShake(btn);
})
.finally(() => { btn.disabled = false; });
});

