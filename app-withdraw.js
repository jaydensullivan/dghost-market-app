// ============================================================
// ВЫВОД СРЕДСТВ
// ============================================================

const wAmount = document.getElementById('wAmount');
const wDetails = document.getElementById('wDetails');
const withdrawSubmitBtn = document.getElementById('withdrawSubmitBtn');
const withdrawStatus = document.getElementById('withdrawStatus');
const withdrawPayoutPreview = document.getElementById('withdrawPayoutPreview');

function updateWithdrawPayoutPreview(){
const amount = Number(wAmount.value);
if (!amount || amount <= 0){
withdrawPayoutPreview.textContent = '';
return;
}
// Ставка приходит с сервера (withdrawFeePercent) — по оферте она нулевая.
const fee = Number(withdrawFeePercent) || 0;
const payout = Math.round(amount * (100 - fee) / 100);
withdrawPayoutPreview.textContent = fee
? (I18N[currentLang] || I18N.ru).withdraw_payout_fee.replace('{sum}', formatCoins(payout)).replace('{fee}', fee)
: (I18N[currentLang] || I18N.ru).withdraw_payout_nofee.replace('{sum}', formatCoins(payout));
}

wAmount.addEventListener('input', updateWithdrawPayoutPreview);

// Без паспорта вывод ограничен суммой за всё время — показываем остаток
// прямо в окне вывода, а не только ошибкой после заявки.
function updateWithdrawKycNote(){
const el = document.getElementById('withdrawKycNote');
if (!el) return;
const dict = I18N[currentLang] || I18N.ru;
const show = sellerKycStatus !== 'verified' && kycWithdrawLeft !== null && kycWithdrawThreshold;
el.hidden = !show;
if (show) el.textContent = dict.withdraw_kyc_note.replace('{left}', formatCoins(kycWithdrawLeft)).replace('{sum}', formatCoins(kycWithdrawThreshold));
}

// Вывод сверх порога без паспорта: объясняем и сразу предлагаем проверку.
function withdrawKycNeeded(data){
const dict = I18N[currentLang] || I18N.ru;
const msg = dict.withdraw_kyc_needed.replace('{sum}', formatCoins(data.threshold || 0)).replace('{left}', formatCoins(data.left || 0));
if (sellerKycStatus === 'pending'){
showAlert(msg + ' ' + dict.seller_status_pending);
return msg;
}
showConfirm(msg + ' ' + dict.kyc_open_q, () => { withdrawOverlay.classList.remove('show'); openKycOverlay(); });
return msg;
}

const WITHDRAW_ERROR_MESSAGES_RU = {
no_payment_details: 'Укажи карту и Ф.И.О. владельца карты.',
payout_name_mismatch: 'Вывод возможен только на свою карту: Ф.И.О. держателя должно совпадать с Ф.И.О. из проверки продавца, а до проверки — с именем в твоём первом выводе. Впиши имя так, как на карте (можно латиницей). Если всё верно, а ошибка остаётся — напиши в поддержку.',
payout_name_required: 'Впиши после номера карты имя и фамилию владельца — так, как на карте. Вывод возможен только на свою карту.',
below_minimum: 'Сумма меньше минимальной для вывода.',
insufficient_funds: 'Недостаточно средств на балансе.',
feature_disabled: 'Вывод сейчас временно недоступен.',
totp_required: 'Неверный или устаревший код 2FA — попробуй новый код из приложения.',
totp_locked: `Слишком много неверных попыток — 2FA временно заблокирована на ${15} минут.`,
};

const WITHDRAW_ERROR_MESSAGES_UZ = {
no_payment_details: "Karta va karta egasining F.I.Sh.ni kiriting.",
payout_name_mismatch: "Pul faqat o'z kartangizga chiqariladi: karta egasining F.I.Sh. sotuvchi tekshiruvidagi F.I.Sh. bilan, tekshiruvdan oldin esa birinchi yechib olishdagi ism bilan mos bo'lishi kerak. Ismni kartadagidek yozing (lotincha ham mumkin). Hammasi to'g'ri, lekin xato qolsa — qo'llab-quvvatlash xizmatiga yozing.",
payout_name_required: "Karta raqamidan keyin egasining ismi va familiyasini kartadagidek yozing. Pul faqat o'z kartangizga chiqariladi.",
below_minimum: "Summa chiqarish uchun minimaldan kam.",
insufficient_funds: "Balansda mablag' yetarli emas.",
feature_disabled: "Pul chiqarish hozircha vaqtincha mavjud emas.",
totp_required: "2FA kodi noto'g'ri yoki eskirgan — ilovadagi yangi kodni kiriting.",
totp_locked: `Juda ko'p noto'g'ri urinish — 2FA ${15} daqiqaga vaqtincha bloklandi.`,
};

const WITHDRAW_ERROR_MESSAGES_EN = {
no_payment_details: "Enter the card and the cardholder's full name.",
payout_name_mismatch: "Withdrawals go only to your own card: the cardholder's full name must match the name from seller verification or, before verification, the name in your first withdrawal. Write the name as it is on the card (Latin letters are fine). If everything is correct and the error persists, contact support.",
payout_name_required: "After the card number, write the cardholder's first and last name as on the card. Withdrawals go only to your own card.",
below_minimum: 'The amount is below the withdrawal minimum.',
insufficient_funds: 'Not enough funds on your balance.',
feature_disabled: 'Withdrawals are temporarily unavailable.',
totp_required: 'Wrong or expired 2FA code — try a new code from the app.',
totp_locked: `Too many wrong attempts — 2FA is locked for ${15} minutes.`,
};

function withdrawTrustLimitMessage(data){
if (data.error === 'single_limit'){
return (I18N[currentLang] || I18N.ru).withdraw_single_limit.replace('{sum}', formatCoins(data.limit));
}
if (data.error === 'daily_limit'){
return (I18N[currentLang] || I18N.ru).withdraw_daily_limit.replace('{sum}', formatCoins(data.limit));
}
if (data.error === 'stars_hold'){
const until = data.unlock_at ? new Date(data.unlock_at).toLocaleDateString() : '—';
return (I18N[currentLang] || I18N.ru).withdraw_stars_hold.replace('{days}', data.hold_days || 21).replace('{sum}', formatCoins(data.withdrawable || 0)).replace('{date}', until);
}
return null;
}

withdrawSubmitBtn.addEventListener('click', () => {
if (!tg || !tg.initData){
withdrawStatus.textContent = errorMessage('unauthorized');
return;
}

const dict = I18N[currentLang] || I18N.ru;
const amount = Number(wAmount.value);

if (!amount || amount <= 0){
withdrawStatus.textContent = dict.withdraw_need_amount;
return;
}

let payload = { init_data: tg.initData, amount: amount, method: 'card' };

if (totp2faStatus.enabled_withdraw){
const totpCode = document.getElementById('wTotpCode').value.trim();
if (!totpCode){
withdrawStatus.textContent = dict.withdraw_need_totp;
return;
}
payload.totp_code = totpCode;
}

const details = wDetails.value.trim();
if (!details){
withdrawStatus.textContent = dict.withdraw_need_card;
return;
}
if (details.length < 10){
withdrawStatus.textContent = dict.withdraw_need_fio;
return;
}
payload.payment_details = details;

withdrawSubmitBtn.disabled = true;
withdrawStatus.textContent = dict.withdraw_sending;

fetch(API_BASE + '/api/withdraw', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(payload)
})
.then(async r => {
if (!r.ok){
const data = await r.json().catch(() => ({}));
if (data.error === 'seller_kyc_required' && data.reason === 'withdraw_threshold') throw new Error(withdrawKycNeeded(data));
if (data.error === 'steam_login_required' || data.error === 'phone_required') openSellerVerify();
if (data.error === 'totp_required') dgOtpState(document.getElementById('wTotpCode'), 'error');
throw new Error(withdrawTrustLimitMessage(data) || langMessage(WITHDRAW_ERROR_MESSAGES_RU, WITHDRAW_ERROR_MESSAGES_UZ, WITHDRAW_ERROR_MESSAGES_EN, data.error) || errorMessage(data.error));
}
return r.json();
})
.then(data => {
const payoutText = data.payout ? ` ${dict.withdraw_will_arrive.replace('{amount}', formatCoins(data.payout))}` : '';
withdrawStatus.textContent = dict.withdraw_submitted.replace('{id}', data.id) + payoutText;
wAmount.value = '';
wDetails.value = '';
withdrawPayoutPreview.textContent = '';
loadProfile();
})
.catch(err => {
withdrawStatus.textContent = friendlyErrorMessage(err);
})
.finally(() => {
withdrawSubmitBtn.disabled = false;
});
});

// ============================================================
// ИНВЕНТАРЬ STEAM
//
// Поиск, фильтры (тип, износ, только без трейд-бана), сортировка.
// «Выбрать» отмечает предметы (до INV_PICK_MAX), внизу — панель с
// миниатюрами и «Продолжить»: выбранные выставляются по очереди,
// каждый в компактном окне «Выставить лот». В режиме выбора приза
// (inventoryPickHandler) «Выбрать» сразу отдаёт предмет обработчику.
// ============================================================

const INV_PICK_MAX = 200;

// Порядок редкости — для сортировки «сначала редкие».
const RARITY_RANK = {
'Consumer Grade': 1, 'Base Grade': 1, 'Stock': 1,
'Industrial Grade': 2,
'Mil-Spec Grade': 3, 'High Grade': 3, 'Distinguished': 3,
'Restricted': 4, 'Remarkable': 4, 'Exceptional': 4,
'Classified': 5, 'Exotic': 5, 'Superior': 5,
'Covert': 6, 'Master': 6,
'Contraband': 7, 'Extraordinary': 7,
};

const HEART_SVG = '<svg class="gi" width="18" height="18" aria-hidden="true"><use href="#gi-heart"/></svg>';

let invPicked = [];          // выбранные предметы (объекты из lastInventoryItems)
let invTradableOnly = false;
// Цены рынка по market_hash_name (сум) — для «инвентарь стоит N»,
// суммы выбранных и сортировки «сначала дорогие». Приходят порциями.
let invPrices = {};
let invPricesLoading = false;
let invPricesSeq = 0;
const INV_TOP_PICK = 5;
const INV_CATEGORY_ORDER = ['knives','gloves','rifles','snipers','pistols','smgs','heavy','stickers','other'];

function invItemPrice(item){
return invPrices[item.market_hash_name] || 0;
}

// Цены всех предметов: бот отдаёт из кэша сразу, остальные дотягивает
// с рынка порциями (pending > 0 — спрашиваем ещё раз).
function loadInvPrices(){
if (!tg || !tg.initData) return;
const seq = ++invPricesSeq;
const names = [...new Set(lastInventoryItems.map(it => it.market_hash_name).filter(Boolean))];
if (!names.length) return;
invPricesLoading = true;
renderInvStats();
const step = (attempt) => fetch(API_BASE + '/api/steam/inventory/prices', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, names: names.filter(n => !invPrices[n]) })
})
.then(r => r.ok ? r.json() : { prices: {}, pending: 0 })
.then(data => {
if (seq !== invPricesSeq) return;
Object.assign(invPrices, data.prices || {});
if (data.pending > 0 && attempt < 6){
renderInventory();
return step(attempt + 1);
}
invPricesLoading = false;
renderInventory();
})
.catch(() => {
if (seq !== invPricesSeq) return;
invPricesLoading = false;
renderInvStats();
});
step(0);
}

function renderInvStats(){
const box = document.getElementById('invStats');
box.style.display = (lastInventoryItems.length && !inventoryPickHandler) ? '' : 'none';
const tradable = lastInventoryItems.filter(it => it.tradable !== false);
const total = tradable.reduce((sum, it) => sum + invItemPrice(it), 0);
document.getElementById('invStatValue').textContent = total
? formatCoins(total) + (invPricesLoading ? ' …' : '')
: '…';
// Цен нет совсем (бот их не отдал) — плитку стоимости прячем, а не
// показываем прочерк.
const noPrices = !total && !invPricesLoading;
document.getElementById('invStatValue').parentElement.hidden = noPrices;
box.classList.toggle('one', noPrices);
document.getElementById('invStatSellable').textContent = String(tradable.length);
}

// Категории кнопками: только те, что есть в инвентаре, с количеством.
function renderInvTypeChips(){
const dict = I18N[currentLang] || I18N.ru;
const current = document.getElementById('invTypeFilter').value;
const counts = {};
lastInventoryItems.forEach(it => { const c = categorizeSkin(it); counts[c] = (counts[c] || 0) + 1; });
const chip = (cat, n) => `<button type="button" class="category-chip inv-type-chip${cat === current ? ' active' : ''}" data-inv-type="${cat}"><span>${escapeHtml(dict[cat === 'all' ? 'cat_all' : 'cat_' + cat] || cat)}</span><b>${n}</b></button>`;
const top = (!inventoryPickHandler && Object.keys(invPrices).length)
? `<button type="button" class="category-chip inv-top-chip" id="invTopPickBtn">${escapeHtml(dict.inv_top_pick.replace('{n}', INV_TOP_PICK))}</button>`
: '';
// «Выбрать все» — все подходящие под текущий фильтр (до INV_PICK_MAX).
const sellableShown = inventoryPickHandler ? [] : invFilteredItems().map(x => x.item).filter(invSellable);
const allPicked = sellableShown.length && sellableShown.every(isInvPicked);
const all = sellableShown.length > 1
? `<button type="button" class="category-chip inv-top-chip" id="invPickAllBtn">${escapeHtml(allPicked ? dict.inv_unpick_all : dict.inv_pick_all.replace('{n}', Math.min(sellableShown.length, INV_PICK_MAX)))}</button>`
: '';
document.getElementById('invTypeChips').innerHTML = lastInventoryItems.length
? chip('all', lastInventoryItems.length) + INV_CATEGORY_ORDER.filter(c => counts[c]).map(c => chip(c, counts[c])).join('')
: '';
const actions = document.getElementById('invPickActions');
actions.innerHTML = lastInventoryItems.length ? all + top : '';
actions.hidden = !actions.innerHTML;
}

function invSellable(item){
return item.tradable !== false || !!invLockUntil(item);
}

// Выбрать все показанные (фильтр, поиск) или снять выбор с них.
function pickAllShown(){
const dict = I18N[currentLang] || I18N.ru;
const shown = invFilteredItems().map(x => x.item).filter(invSellable);
if (shown.length && shown.every(isInvPicked)){
const keys = new Set(shown.map(invKey));
invPicked = invPicked.filter(p => !keys.has(invKey(p)));
} else {
const add = shown.filter(it => !isInvPicked(it)).slice(0, Math.max(0, INV_PICK_MAX - invPicked.length));
if (!add.length){
showToast(dict.inv_limit.replace('{max}', INV_PICK_MAX));
return;
}
invPicked.push(...add);
showToast(dict.inv_top_done.replace('{n}', add.length));
}
haptic('light');
renderInventory();
}

// «5 самых дорогих»: добавляет к выбору дорогие передаваемые скины.
function pickTopExpensive(){
const dict = I18N[currentLang] || I18N.ru;
const candidates = lastInventoryItems
.filter(it => it.tradable !== false && invItemPrice(it) > 0 && !isInvPicked(it))
.sort((a, b) => invItemPrice(b) - invItemPrice(a));
const room = Math.max(0, INV_PICK_MAX - invPicked.length);
const add = candidates.slice(0, Math.min(INV_TOP_PICK, room));
if (!add.length){
showToast(candidates.length ? dict.inv_limit.replace('{max}', INV_PICK_MAX) : dict.inv_top_none);
return;
}
invPicked.push(...add);
haptic('light');
renderInventory();
showToast(dict.inv_top_done.replace('{n}', add.length));
}

function invKey(item){
return String(item.asset_id || item.title);
}

function isInvPicked(item){
return invPicked.some(p => invKey(p) === invKey(item));
}

function invSplitTitle(item){
const rawTitle = String(item.title || '').replace(/^★\s*/, '');
const parts = rawTitle.split('|');
return {
weapon: parts.length > 1 ? parts[0].trim() : '',
skin: parts.length > 1 ? parts.slice(1).join('|').trim() : rawTitle,
};
}

function invFilteredItems(){
const q = document.getElementById('invSearch').value.trim().toLowerCase();
const type = document.getElementById('invTypeFilter').value;
const wear = document.getElementById('invWearFilter').value;
const sort = document.getElementById('invSort').value;
let list = lastInventoryItems.map((item, i) => ({ item, i }));
if (q) list = list.filter(({ item }) => String(item.title || '').toLowerCase().includes(q));
if (type !== 'all') list = list.filter(({ item }) => categorizeSkin(item) === type);
if (wear !== 'all') list = list.filter(({ item }) => item.wear === wear);
if (invTradableOnly) list = list.filter(({ item }) => item.tradable !== false);
if (sort === 'rare' || sort === 'common'){
const dir = sort === 'rare' ? -1 : 1;
list.sort((a, b) => dir * ((RARITY_RANK[a.item.rarity] || 0) - (RARITY_RANK[b.item.rarity] || 0)) || a.i - b.i);
} else if (sort === 'price'){
list.sort((a, b) => invItemPrice(b.item) - invItemPrice(a.item) || a.i - b.i);
} else if (sort === 'float'){
const f = x => (x.item.float_value === null || x.item.float_value === undefined) ? 2 : Number(x.item.float_value);
list.sort((a, b) => f(a) - f(b) || a.i - b.i);
}
return list;
}

function renderInventory(){
const dict = I18N[currentLang] || I18N.ru;
if (!lastInventoryItems.length){
inventoryStatus.textContent = dict.inventory_empty;
inventoryGrid.innerHTML = '';
return;
}
const list = invFilteredItems();
inventoryStatus.textContent = list.length ? '' : dict.inv_nothing_found;
const pickMode = !!inventoryPickHandler;
inventoryGrid.innerHTML = list.map(({ item, i }) => {
const photo = item.photo_url ? `<img src="${escapeHtml(item.photo_url)}" alt="" loading="lazy">` : '';
const wearText = item.wear ? WEAR_LABELS[item.wear] || '' : '';
const isTradable = item.tradable !== false;
const lockUntil = invLockUntil(item);
const sellable = isTradable || !!lockUntil;
const rarityClass = RARITY_CLASS[item.rarity] || 'rarity-consumer';
const hasFloat = item.float_value !== null && item.float_value !== undefined;
const picked = isInvPicked(item);
const { weapon, skin } = invSplitTitle(item);
const price = invItemPrice(item);

// Полоска износа с меткой на месте точного float — как в CSFloat.
const floatBlock = hasFloat
? `<div class="inv-item-wearbar"><div class="inv-item-wearbar-mark" style="left:${(Math.min(1, Math.max(0, item.float_value)) * 100).toFixed(2)}%"></div></div>
<div class="inv-float-line">Float: <b>${formatFloat(item.float_value)}</b>${item.pattern ? ` <span>#${escapeHtml(String(item.pattern))}</span>` : ''}</div>`
: '';

const badges = [];
if (wearText) badges.push(`<span class="inv-badge">${wearText}</span>`);
if (item.stattrak) badges.push('<span class="inv-badge st">ST™</span>');
if (!isTradable) badges.push(lockUntil
? `<span class="inv-badge ban inv-badge-wait" title="${escapeHtml(tradeLockDate(lockUntil))}">${escapeHtml(invLockIn(lockUntil))}</span>`
: '<span class="inv-badge ban">🔒</span>');

const pickLabel = !sellable && !pickMode ? '🔒'
: picked ? dict.inv_picked_btn : dict.inv_pick;

return `
<div class="inv-item ${rarityClass}${sellable ? '' : ' inv-item-banned'}${picked ? ' selected' : ''}" data-idx="${i}">
<div class="inv-item-photo">
<div class="inv-badges">${badges.join('')}</div>
<button type="button" class="skin-fav inv-fav${isFavSkin(item) ? ' on' : ''}" data-inv-fav="${i}" aria-label="${escapeHtml((I18N[currentLang] || I18N.ru).watch_aria)}">${HEART_SVG}</button>
${photo}
</div>
<div class="inv-item-body">
<div class="inv-item-weapon">${weapon ? escapeHtml(weapon) : ''}</div>
<div class="inv-item-skin">${escapeHtml(skin)}</div>
${floatBlock}
${price ? `<div class="inv-item-price">≈ ${formatCoins(price)}</div>` : ''}
<div class="inv-item-actions">
<button type="button" class="inv-more" data-inv-more="${i}">${dict.inv_more}</button>
<button type="button" class="inv-pick${picked ? ' on' : ''}" data-inv-pick="${i}"${!sellable && !pickMode ? ' disabled' : ''}>${pickLabel}</button>
</div>
</div>
</div>`;
}).join('');
renderInvPicked();
renderInvStats();
renderInvTypeChips();
}

function renderInvPicked(){
const dict = I18N[currentLang] || I18N.ru;
document.getElementById('invSellAllBtn').textContent = dict.inv_sell_all;
const box = document.getElementById('invPicked');
box.style.display = invPicked.length && !inventoryPickHandler ? '' : 'none';
document.getElementById('invPickedCount').textContent = dict.inv_of.replace('{n}', invPicked.length).replace('{max}', INV_PICK_MAX);
const pickedSum = invPicked.reduce((sum, it) => sum + invItemPrice(it), 0);
document.getElementById('invPickedSum').textContent = pickedSum ? '≈ ' + formatCoins(pickedSum) : '';
document.getElementById('invPickedThumbs').innerHTML = invPicked.map(item => `
<div class="inv-thumb">${item.photo_url ? `<img src="${escapeHtml(item.photo_url)}" alt="">` : ''}<button type="button" data-inv-unpick="${escapeHtml(invKey(item))}">✕</button></div>`).join('')
+ '<button type="button" class="inv-thumb add" id="invPickMore">+</button>';
}

// Витрина 19: на карточке инвентаря — «через 3 дн» / «через 5 ч», как на эскизе;
// точное время — в подсказке и в «Подробнее».
function invLockIn(until){
const dict = I18N[currentLang] || I18N.ru;
const ms = Math.max(0, until - Date.now());
const days = Math.ceil(ms / 86400000);
if (days > 1) return (dict.inv_lock_in_days || '{n}').replace('{n}', days);
return (dict.inv_lock_in_hours || '{n}').replace('{n}', Math.max(1, Math.ceil(ms / 3600000)));
}

// Предмет в трейд-бане, который можно выставить: Steam сказал, когда бан
// снимется, и это не дальше 8 дней (так же проверяет бот). Иначе 0.
const INV_LOCK_MAX_MS = 8 * 24 * 3600 * 1000;
function invLockUntil(item){
if (!item || item.tradable !== false || !item.tradable_after) return 0;
const t = Date.parse(item.tradable_after);
return t > Date.now() && t - Date.now() <= INV_LOCK_MAX_MS ? t : 0;
}

function toggleInvPick(item){
const dict = I18N[currentLang] || I18N.ru;
const lockUntil = invLockUntil(item);
if (item.tradable === false && !lockUntil){
showAlert(dict.inv_trade_ban);
return;
}
// В трейд-бане, но Steam сказал, когда снимется, — выставить можно, с таймером.
if (lockUntil && !isInvPicked(item)) showToast(dict.tl_inv_hint.replace('{date}', tradeLockDate(lockUntil)));
if (isInvPicked(item)){
invPicked = invPicked.filter(p => invKey(p) !== invKey(item));
} else if (invPicked.length >= INV_PICK_MAX){
showToast(dict.inv_limit.replace('{max}', INV_PICK_MAX));
return;
} else {
invPicked.push(item);
}
haptic('light');
renderInventory();
}

let lastInventoryItems = [];
// Если задан — окно инвентаря выбирает предмет для этого обработчика
// (например, приз розыгрыша в админке), а не для продажи.
let inventoryPickHandler = null;
let pendingSkinAssetId = null;
let pendingSkinInspectLink = null;

function formatWaitHours(hours){
const dict = I18N[currentLang] || I18N.ru;
if (hours >= 1) return `${Math.ceil(hours)} ${dict.unit_hours_short}`;
return `${Math.max(1, Math.ceil(hours * 60))} ${dict.unit_minutes_short}`;
}

// Окно инвентаря открывается заново — выбор и фильтры сбрасываем.
function openInventory(){
const dict = I18N[currentLang] || I18N.ru;
invPicked = [];
document.getElementById('invSearch').value = '';
document.getElementById('invTypeFilter').value = 'all';
document.getElementById('invWearFilter').value = 'all';
document.getElementById('invSort').value = inventoryPickHandler ? 'steam' : 'price';
// Витрина 18: при продаже заголовок — «Выбери скин», под ним «Инвентарь Steam».
const invTitle = document.getElementById('invHeadTitle');
invTitle.dataset.i18n = inventoryPickHandler ? 'inv_title' : 'inv_title_sell';
invTitle.textContent = inventoryPickHandler ? dict.inv_title : dict.inv_title_sell;
const invSub = document.getElementById('invHeadSub');
invSub.dataset.i18n = inventoryPickHandler ? 'inv_subtitle_pick' : 'inv_title';
invSub.textContent = inventoryPickHandler ? dict.inv_subtitle_pick : dict.inv_title;
document.getElementById('invSteps').hidden = !!inventoryPickHandler;
renderInvPicked();
inventoryOverlay.classList.add('show');
inventoryOverlay.querySelector('.inventory-sheet').scrollTop = 0;
loadInventory(false);
}

function loadInventory(forceRefresh){
const dict = I18N[currentLang] || I18N.ru;
// Скелетоны вместо пустой сетки; текст оставляем только для
// ручного обновления — там полезно знать, что идёт запрос к Steam.
inventoryStatus.textContent = forceRefresh ? dict.inventory_refreshing : '';
inventoryGrid.innerHTML = skeletonCardsHtml(6, 'inv');
let url = API_BASE + '/api/steam/inventory?init_data=' + encodeURIComponent(tg.initData);
if (forceRefresh) url += '&refresh=1';
// WebView Telegram (и некоторые браузеры) могут закэшировать GET по
// этому же URL — тогда повторный клик "Обновить" покажет тот же
// самый старый ответ вместо нового сетевого запроса. Добавляем
// метку времени + явный запрет кэша, чтобы URL был каждый раз
// новым и кэш точно не сработал.
url += '&_t=' + Date.now();
fetch(url, { cache: 'no-store' })
.then(async r => {
if (!r.ok){
const data = await r.json().catch(() => ({}));
if (data.error === 'refresh_limited'){
const limitErr = new Error((I18N[currentLang] || I18N.ru).inventory_refresh_limited.replace('{wait}', formatWaitHours(data.wait_hours)));
limitErr.noRetry = true;
throw limitErr;
}
throw new Error(steamErrorMessage(data.error));
}
return r.json();
})
.then(data => {
lastInventoryItems = data.items || [];
lastInventoryHidden = Number(data.hidden_count) || 0;
// После обновления выбранные остаются выбранными, если они ещё есть.
invPicked = invPicked.filter(p => lastInventoryItems.some(it => invKey(it) === invKey(p)));
renderInventory();
renderInvHidden();
loadInvPrices();
// Steam не ответил — бот отдал прошлую копию: говорим честно, от какого она времени.
const staleAt = data.stale_since ? new Date(data.stale_since) : null;
if (staleAt && !isNaN(staleAt)){
const time = staleAt.toLocaleString(currentLang === 'uz' ? 'uz-UZ' : currentLang === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
showToast((I18N[currentLang] || I18N.ru).inv_stale.replace('{time}', time), { type: 'error' });
}
})
.catch(err => {
const msg = friendlyErrorMessage(err);
// Лимит обновлений — повтор бесполезен: возвращаем уже
// загруженный ранее инвентарь и показываем причину тостом.
if (err.noRetry){
inventoryStatus.textContent = '';
if (lastInventoryItems.length) renderInventory();
else renderErrorState(inventoryGrid, msg, null);
showToast(msg, { type: 'error' });
return;
}
inventoryStatus.textContent = '';
renderErrorState(inventoryGrid, msg, () => loadInventory(forceRefresh));
});
}

// ---------- предметы, скрытые Steam: лот по инспект-ссылке ----------
// Steam до 7 дней не показывает сторонним предметы после обмена или
// покупки (Trade Protection), но считает их в общем числе — разница и
// есть скрытые. Такой предмет выставляется по инспект-ссылке из Steam:
// сервер по ней узнаёт владельца, float, паттерн, название и картинку.

let lastInventoryHidden = 0;

function renderInvHidden(){
const box = document.getElementById('invHidden');
const dict = I18N[currentLang] || I18N.ru;
const show = lastInventoryHidden > 0 && !inventoryPickHandler;
box.style.display = show ? '' : 'none';
if (show) document.getElementById('invHiddenText').textContent = dict.inv_hidden_n.replace('{n}', lastInventoryHidden);
}

const linkSellOverlay = document.getElementById('linkSellOverlay');
const lsLink = document.getElementById('lsLink');
const lsDate = document.getElementById('lsDate');
const lsTime = document.getElementById('lsTime');
const lsPrice = document.getElementById('lsPrice');
const lsStatus = document.getElementById('linkSellStatus');
const lsConfirm = document.getElementById('linkSellConfirm');
// Что показала проверка: { link, item } — выставляем только проверенную ссылку.
let lsChecked = null;

function lsPad(n){
return String(n).padStart(2, '0');
}

// По умолчанию — через 7 дней от сейчас: ровно столько длится защита
// обмена, если предмет получен только что. Продавец сверяет с датой в Steam.
function lsDefaultWhen(){
const d = new Date(Date.now() + 7 * 86400000);
lsDate.value = d.getFullYear() + '-' + lsPad(d.getMonth() + 1) + '-' + lsPad(d.getDate());
lsTime.value = lsPad(d.getHours()) + ':' + lsPad(d.getMinutes());
}

function lsWhen(){
if (!lsDate.value) return null;
const t = new Date(lsDate.value + 'T' + (lsTime.value || '23:59'));
return isNaN(t.getTime()) ? null : t;
}

function lsLinkValid(link){
// Steam даёт два вида: steam://rungame/730/<steamid>/+csgo… (старый) и
// steam://run/730//+csgo… (новый, из «Осмотреть в игре…»).
return /^steam:\/\/(rungame|run)\/730\//.test(link) && link.includes('+csgo_econ_action_preview');
}

function lsReset(){
lsChecked = null;
document.getElementById('lsPreview').style.display = 'none';
lsConfirm.disabled = true;
}

// Выставлять лоты можно без паспорта: нужны вход через Steam и телефон
// (бот: seller_identity_problem). Паспорт спросим позже — при выводе
// сверх порога или для дорогого лота.
// Лот дороже лимита без паспорта: текст с лимитом + предложение пройти проверку.
function lotPriceKycMessage(data){
const dict = I18N[currentLang] || I18N.ru;
const msg = dict.lot_price_kyc.replace('{max}', formatCoins(data.max || unverifiedLotMax || 0));
if (sellerKycStatus !== 'pending') showConfirm(msg + ' ' + dict.kyc_open_q, openKycOverlay);
return msg;
}

function sellerReadyToList(){
if (sellerKycStatus === 'verified' || !sellerIdentityProblem) return true;
openSellerVerify();
return false;
}

function openLinkSell(){
if (!tg || !tg.initData) return;
const dict = I18N[currentLang] || I18N.ru;
if (!sellerReadyToList()) return;
if (steamLoginRequired && !steamVerified){
showConfirm(dict.steam_login_required_q, startSteamLogin);
return;
}
if (!hasSteamLink){
showAlert(dict.sell_need_trade_link);
return;
}
lsLink.value = '';
lsPrice.value = '';
updateNetPayout(lsPrice);
lsStatus.textContent = '';
lsDefaultWhen();
lsReset();
linkSellOverlay.classList.add('show');
setTimeout(() => lsLink.focus(), 50);
}

function closeLinkSell(){
linkSellOverlay.classList.remove('show');
}

document.getElementById('invHiddenAddBtn').addEventListener('click', openLinkSell);
document.getElementById('invLinkSellBtn').addEventListener('click', openLinkSell);
document.getElementById('linkSellCloseBtn').addEventListener('click', closeLinkSell);
document.getElementById('linkSellCancel').addEventListener('click', closeLinkSell);
// Ссылку поменяли — прошлая проверка больше не считается.
lsLink.addEventListener('input', () => { if (lsChecked && lsLink.value.trim() !== lsChecked.link) lsReset(); });

async function lsCheck(){
const dict = I18N[currentLang] || I18N.ru;
const link = lsLink.value.trim();
if (!lsLinkValid(link)){
lsStatus.textContent = dict.ls_need_link;
return;
}
const when = lsWhen();
if (!when || when.getTime() <= Date.now()){
lsStatus.textContent = dict.ls_need_date;
return;
}
const btn = document.getElementById('lsCheckBtn');
btn.disabled = true;
lsStatus.textContent = dict.ls_checking;
lsReset();
try {
const r = await fetch(API_BASE + '/api/steam/inspect'
+ '?init_data=' + encodeURIComponent(tg.initData)
+ '&inspect_link=' + encodeURIComponent(link)
+ '&_t=' + Date.now(), { cache: 'no-store' });
const data = await r.json().catch(() => ({}));
if (!r.ok || !data.ok){
lsStatus.textContent = errorMessage(data.error || 'inspect_unavailable');
return;
}
if (!data.title || !data.image){
lsStatus.textContent = dict.ls_unknown_item;
return;
}
lsStatus.textContent = '';
lsRenderPreview(data, when);
// Владелец в ссылке есть не всегда (новый формат Steam его не несёт):
// тогда бот сверит предмет с инвентарём, когда снимется бан.
if (data.owner_ok !== false){
lsChecked = { link, item: data };
lsConfirm.disabled = false;
}
const market = await sellAllMarketPrice({ title: data.title, wear: data.wear }, !!data.stattrak);
const box = document.getElementById('lsMarketPricePreview');
if (market && lsChecked && lsChecked.link === link){
box.innerHTML = `<div class="mp-row"><span>${dict.mp_preview_ref}</span><span>${escapeHtml(formatCoins(market))}</span></div>`;
box.style.display = '';
if (!lsPrice.value) lsPrice.value = String(qsRoundPrice(market * (1 - SELL_ALL_DISCOUNT / 100)));
updateNetPayout(lsPrice);
} else {
box.style.display = 'none';
}
} catch (e){
lsStatus.textContent = errorMessage('inspect_unavailable');
} finally {
btn.disabled = false;
}
}

function lsRenderPreview(data, when){
const dict = I18N[currentLang] || I18N.ru;
const photo = document.getElementById('lsPhoto');
photo.style.backgroundImage = RARITY_BG[data.rarity] ? `url('${RARITY_BG[data.rarity]}')` : 'none';
photo.innerHTML = `<img src="${escapeHtml(data.image)}" alt="">`;
const name = document.getElementById('lsName');
name.textContent = (data.stattrak ? 'ST™ ' : '') + (data.souvenir ? 'Souvenir ' : '') + data.title;
name.className = 'qs-name' + (data.stattrak ? ' stattrak' : '');
document.getElementById('lsSub').textContent = [data.wear ? WEAR_LABELS[data.wear] || '' : '', data.weapon_type].filter(Boolean).join(' · ');
const hasFloat = data.float_value !== null && data.float_value !== undefined;
document.getElementById('lsWearBar').style.display = hasFloat ? '' : 'none';
const floatRow = document.getElementById('lsFloatRow');
floatRow.style.display = hasFloat ? 'flex' : 'none';
if (hasFloat){
document.getElementById('lsWearMark').style.left = (Math.min(1, Math.max(0, data.float_value)) * 100).toFixed(2) + '%';
floatRow.innerHTML = `<span>${formatFloat(data.float_value)}</span>${data.pattern ? `<span>#${escapeHtml(String(data.pattern))}</span>` : ''}`;
}
const owner = document.getElementById('lsOwner');
owner.className = 'ls-owner ' + (data.owner_ok ? 'ok' : data.owner_ok === false ? 'bad' : '');
owner.textContent = data.owner_ok ? dict.ls_owner_ok.replace('{date}', tradeLockDate(when.getTime()))
: data.owner_ok === false ? dict.ls_owner_bad : dict.ls_owner_unknown.replace('{date}', tradeLockDate(when.getTime()));
document.getElementById('lsMarketPricePreview').style.display = 'none';
document.getElementById('lsPreview').style.display = '';
}

document.getElementById('lsCheckBtn').addEventListener('click', lsCheck);

function submitLinkSell(){
const dict = I18N[currentLang] || I18N.ru;
const link = lsLink.value.trim();
if (!lsChecked || lsChecked.link !== link){
lsStatus.textContent = dict.ls_need_check;
return;
}
const when = lsWhen();
if (!when || when.getTime() <= Date.now()){
lsStatus.textContent = dict.ls_need_date;
return;
}
const price = Number(lsPrice.value);
if (!price || price <= 0){
lsStatus.textContent = dict.skin_fill_title_price;
return;
}
if (!sellerOfferAccepted){
openSellerOffer(submitLinkSell);
return;
}
lsConfirm.disabled = true;
lsStatus.textContent = dict.addskin_publishing;
fetch(API_BASE + '/api/skins_by_link', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, inspect_link: link, tradable_after: when.toISOString(), price: price, description: '' })
})
.then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok){
if (data.error === 'seller_offer_required') sellerOfferAccepted = false;
if (typeof offerPlans === 'function' && offerPlans(data)) throw new Error(planErrorMessage(data));
if (data.error === 'lot_price_kyc_required') throw new Error(lotPriceKycMessage(data));
if (data.error === 'steam_login_required' || data.error === 'phone_required') openSellerVerify();
if (data.error === 'price_too_high'){
throw new Error(dict.price_too_high.replace('{max}', formatCoins(data.max_allowed)).replace('{market}', formatCoins(data.market_price_uzs)));
}
throw new Error(errorMessage(data.error));
}
return data;
})
.then(() => {
haptic('success');
showToast(dict.ls_done);
closeLinkSell();
lastInventoryHidden = Math.max(0, lastInventoryHidden - 1);
renderInvHidden();
loadSkins();
})
.catch(err => {
lsStatus.textContent = friendlyErrorMessage(err);
lsConfirm.disabled = false;
});
}

document.getElementById('linkSellConfirm').addEventListener('click', submitLinkSell);

openInventoryBtn.addEventListener('click', () => {
if (!tg || !tg.initData) return;
inventoryPickHandler = null;
openInventory();
});

inventoryRefreshBtn.addEventListener('click', () => {
if (!tg || !tg.initData) return;
loadInventory(true);
});

inventoryCancel.addEventListener('click', () => {
inventoryPickHandler = null;
inventoryOverlay.classList.remove('show');
});

['invSearch', 'invTypeFilter', 'invWearFilter', 'invSort'].forEach(id => {
document.getElementById(id).addEventListener(id === 'invSearch' ? 'input' : 'change', () => {
if (lastInventoryItems.length) renderInventory();
});
});

function onInvChipsClick(e){
if (e.target.closest('#invTopPickBtn')){
pickTopExpensive();
return;
}
if (e.target.closest('#invPickAllBtn')){
pickAllShown();
return;
}
const chip = e.target.closest('[data-inv-type]');
if (!chip) return;
document.getElementById('invTypeFilter').value = chip.dataset.invType;
renderInventory();
}
document.getElementById('invTypeChips').addEventListener('click', onInvChipsClick);
document.getElementById('invPickActions').addEventListener('click', onInvChipsClick);

document.getElementById('invTradableBtn').addEventListener('click', (e) => {
invTradableOnly = !invTradableOnly;
e.currentTarget.classList.toggle('active', invTradableOnly);
showToast((I18N[currentLang] || I18N.ru)[invTradableOnly ? 'inv_tradable_on' : 'inv_tradable_off']);
if (lastInventoryItems.length) renderInventory();
});

// Выбор предмета: в режиме приза — сразу обработчику, иначе — отметка.
function pickInventoryItem(item){
if (inventoryPickHandler){
const handler = inventoryPickHandler;
inventoryPickHandler = null;
inventoryOverlay.classList.remove('show');
handler(item);
return;
}
toggleInvPick(item);
}

inventoryGrid.addEventListener('click', (e) => {
const card = e.target.closest('.inv-item');
if (!card) return;
const item = lastInventoryItems[Number(card.dataset.idx)];
if (!item) return;
if (e.target.closest('[data-inv-fav]')){
openWatchSheet(item);
return;
}
if (e.target.closest('[data-inv-more]')){
openInvDetail(item);
return;
}
// «Выбрать» и нажатие на саму карточку — одно и то же.
pickInventoryItem(item);
});

document.getElementById('invPickedThumbs').addEventListener('click', (e) => {
const un = e.target.closest('[data-inv-unpick]');
if (un){
invPicked = invPicked.filter(p => invKey(p) !== un.dataset.invUnpick);
renderInventory();
return;
}
if (e.target.closest('#invPickMore')) inventoryGrid.closest('.inventory-sheet').scrollTo({ top: 0, behavior: 'smooth' });
});

// ---------- подробнее о предмете ----------

let invDetailItem = null;

function openInvDetail(item){
const dict = I18N[currentLang] || I18N.ru;
invDetailItem = item;
const { weapon, skin } = invSplitTitle(item);
document.getElementById('invDetailWeapon').textContent = weapon;
document.getElementById('invDetailTitle').textContent = (item.stattrak ? 'StatTrak™ ' : '') + skin;
const hasFloat = item.float_value !== null && item.float_value !== undefined;
const rows = [
[dict.inv_detail_wear, item.wear ? `${WEAR_LABELS[item.wear] || item.wear}` : '—'],
['Float', hasFloat ? formatFloat(item.float_value) : '—'],
[dict.inv_detail_pattern, item.pattern ? '#' + item.pattern : '—'],
[dict.inv_detail_rarity, item.rarity || '—'],
[dict.inv_detail_trade, item.tradable === false
? (invLockUntil(item) ? dict.inv_detail_banned + ' · ' + tradeLockDate(invLockUntil(item)) : dict.inv_detail_banned)
: dict.inv_detail_ok],
];
const rarityClass = RARITY_CLASS[item.rarity] || 'rarity-consumer';
document.getElementById('invDetailBody').innerHTML = `
<div class="inv-item ${rarityClass} inv-detail-photo"><div class="inv-item-photo">${item.photo_url ? `<img src="${escapeHtml(item.photo_url)}" alt="">` : ''}</div></div>
${hasFloat ? `<div class="inv-item-wearbar" style="margin-top:10px;"><div class="inv-item-wearbar-mark" style="left:${(Math.min(1, Math.max(0, item.float_value)) * 100).toFixed(2)}%"></div></div>` : ''}
${rows.map(([k, v]) => `<div class="raffle-proof-row"><span>${k}</span><b>${escapeHtml(String(v))}</b></div>`).join('')}
${stickersHtml(item.stickers, 'full')}`;
const pickBtn = document.getElementById('invDetailPick');
pickBtn.textContent = isInvPicked(item) ? dict.inv_picked_btn : dict.inv_pick;
pickBtn.disabled = item.tradable === false && !invLockUntil(item) && !inventoryPickHandler;
const btn3d = document.getElementById('invDetail3d');
btn3d.style.display = 'none';
ensure3DScript().then(() => loadModelIndex()).then(map => {
const entry = map[modelIndexKey((item.stattrak ? 'StatTrak™ ' : '') + item.title)] || map[modelIndexKey(item.title)];
if (!entry || invDetailItem !== item) return;
btn3d.style.display = '';
btn3d.onclick = () => open3DViewer(entry.model, item.title, entry.skin, Number(item.float_value) || 0, entry.weapon || null, 'none', item.pattern, item.stickers, item.photo_url);
}).catch(() => {});
document.getElementById('invDetailOverlay').classList.add('show');
}

document.getElementById('invDetailClose').addEventListener('click', () => {
document.getElementById('invDetailOverlay').classList.remove('show');
});

document.getElementById('invDetailPick').addEventListener('click', () => {
document.getElementById('invDetailOverlay').classList.remove('show');
if (invDetailItem) pickInventoryItem(invDetailItem);
});

// ---------- выставление выбранных по очереди ----------

let sellQueue = [];
let sellQueueTotal = 0;

document.getElementById('invBackBtn').addEventListener('click', () => document.getElementById('inventoryCancel').click());

document.getElementById('invContinueBtn').addEventListener('click', () => {
if (!invPicked.length) return;
sellQueue = invPicked.slice();
sellQueueTotal = sellQueue.length;
invPicked = [];
inventoryOverlay.classList.remove('show');
sellNextFromQueue();
});

function sellNextFromQueue(){
const item = sellQueue.shift();
if (!item){
sellQueueTotal = 0;
return;
}
prepareSellItem(item);
openQuickSell(item);
const dict = I18N[currentLang] || I18N.ru;
const queueEl = document.getElementById('qsQueue');
const multi = sellQueueTotal > 1;
queueEl.style.display = multi ? '' : 'none';
queueEl.textContent = dict.qs_queue.replace('{n}', sellQueueTotal - sellQueue.length).replace('{total}', sellQueueTotal);
document.getElementById('quickSellSkip').style.display = sellQueue.length ? '' : 'none';
}

// ---------- Массовое выставление: выбранные разом, в фоне на боте ----------
// Продавец выбирает правило цены (по рынку, −3/−5/−10% или свой %), бот
// сам проверяет каждый скин в Steam, инспектирует и выставляет
// (/api/listings/bulk). Прогресс спрашиваем по id задачи — его храним в
// localStorage, поэтому приложение можно закрыть. Скины без цены рынка
// приходят списком — продавец ставит цену и отправляет их ещё раз.

// Подсказка цены в окне «по ссылке»: рынок −3%.
const SELL_ALL_DISCOUNT = 3;

async function sellAllMarketPrice(item, stattrak){
const params = new URLSearchParams({ title: item.title });
if (item.wear) params.set('wear', item.wear);
if (stattrak) params.set('stattrak', '1');
try {
const r = await fetch(API_BASE + '/api/market_price_preview?' + params.toString());
const data = await r.json();
return data && data.available && data.market_price_uzs > 0 ? data.market_price_uzs : 0;
} catch (e){
return 0;
}
}

const BULK_JOB_KEY = 'dg_bulk_job';
const BULK_POLL_MS = 2500;
let sellAllRunning = false;
let bulkPct = -3;
let bulkItems = [];
let bulkJobId = null;
let bulkPollTimer = null;
let bulkNeedsPrice = [];

const bulkOverlay = document.getElementById('bulkOverlay');

function bulkDict(){
return I18N[currentLang] || I18N.ru;
}

function bulkSaveJob(id){
bulkJobId = id;
try {
if (id) localStorage.setItem(BULK_JOB_KEY, id);
else localStorage.removeItem(BULK_JOB_KEY);
} catch (e) {}
}

function bulkShow(step){
['bulkSetup', 'bulkProgress', 'bulkResult'].forEach(id => { document.getElementById(id).hidden = id !== step; });
document.getElementById('bulkStatus').textContent = '';
}

function bulkCurrentPct(){
if (bulkPct !== 'custom') return bulkPct;
const v = Number(document.getElementById('bulkCustomPct').value);
return Number.isFinite(v) && document.getElementById('bulkCustomPct').value !== '' ? Math.round(v) : null;
}

function bulkRenderSum(){
const dict = bulkDict();
const pct = bulkCurrentPct();
const priced = bulkItems.filter(it => invItemPrice(it) > 0);
const sum = pct === null ? 0 : priced.reduce((acc, it) => acc + qsRoundPrice(invItemPrice(it) * (100 + pct) / 100), 0);
document.getElementById('bulkSum').textContent = sum
? dict.bulk_sum.replace('{sum}', formatCoins(sum)).replace('{n}', priced.length)
: '';
}

function openBulkSetup(items){
const dict = bulkDict();
bulkItems = items;
document.getElementById('bulkCount').textContent = dict.bulk_count.replace('{n}', items.length);
bulkShow('bulkSetup');
bulkRenderSum();
bulkOverlay.classList.add('show');
}

document.getElementById('invSellAllBtn').addEventListener('click', () => {
if (!invPicked.length || sellAllRunning) return;
if (!sellerReadyToList()) return;
// Пачка уже идёт — показываем её прогресс, а не вторую.
if (bulkJobId){
bulkOverlay.classList.add('show');
bulkShow('bulkProgress');
bulkPoll();
return;
}
openBulkSetup(invPicked.filter(it => it.tradable !== false || invLockUntil(it)));
});

document.getElementById('bulkRules').addEventListener('click', (e) => {
const chip = e.target.closest('[data-bulk-pct]');
if (!chip) return;
document.querySelectorAll('#bulkRules .qs-chip').forEach(c => c.classList.toggle('on', c === chip));
const custom = chip.dataset.bulkPct === 'custom';
bulkPct = custom ? 'custom' : Number(chip.dataset.bulkPct);
document.getElementById('bulkCustomField').hidden = !custom;
if (custom) setTimeout(() => document.getElementById('bulkCustomPct').focus(), 50);
haptic('light');
bulkRenderSum();
});

document.getElementById('bulkCustomPct').addEventListener('input', bulkRenderSum);

function bulkItemPayload(item, price){
const pick = (v) => (v !== undefined && v !== '') ? v : null;
const body = {
asset_id: item.asset_id,
title: item.title,
photo_url: item.photo_url,
wear: item.wear || null,
rarity: item.rarity || null,
weapon_type: item.weapon_type || null,
float_value: pick(item.float_value),
pattern: pick(item.pattern),
stattrak: !!item.stattrak,
inspect_link: item.inspect_link || null,
};
if (price) body.price = price;
return body;
}

async function bulkStart(items, pct){
const dict = bulkDict();
const status = document.getElementById('bulkStatus');
if (pct === null || pct < -50 || pct > 50){
status.textContent = dict.bulk_err_pct;
return;
}
sellAllRunning = true;
let r = null, data = {};
try {
r = await fetch(API_BASE + '/api/listings/bulk', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, pct: pct, items: items })
});
data = await r.json().catch(() => ({}));
} catch (e) {
r = null;
} finally {
sellAllRunning = false;
}
if (!r){
status.textContent = dict.load_failed || 'Error';
return;
}
if (r.ok){
bulkSaveJob(data.job_id);
bulkShow('bulkProgress');
bulkRenderProgress(data);
bulkPoll();
return;
}
const err = data.error;
if (err === 'bulk_running' && data.job_id){
bulkSaveJob(data.job_id);
bulkShow('bulkProgress');
bulkPoll();
return;
}
if (err === 'seller_offer_required'){
sellerOfferAccepted = false;
openSellerOffer(() => bulkStart(items, pct));
return;
}
if (typeof offerPlans === 'function' && offerPlans(data)){
status.textContent = planErrorMessage(data);
return;
}
if (err === 'steam_login_required' || err === 'phone_required'){
bulkOverlay.classList.remove('show');
openSellerVerify();
return;
}
if (err === 'trade_link_required'){
status.textContent = dict.sell_need_trade_link;
return;
}
if (err === 'bulk_too_many'){
status.textContent = dict.bulk_err_too_many.replace('{max}', data.max);
return;
}
if (err === 'bulk_day_limit'){
status.textContent = dict.bulk_err_day_limit.replace('{max}', data.max);
return;
}
if (err === 'bad_pct'){
status.textContent = dict.bulk_err_pct;
return;
}
status.textContent = errorMessage(err);
}

document.getElementById('bulkStart').addEventListener('click', () => {
if (!tg || !tg.initData || sellAllRunning) return;
bulkStart(bulkItems.map(it => bulkItemPayload(it)), bulkCurrentPct());
});

function bulkRenderProgress(job){
const dict = bulkDict();
const total = job.total || 0;
const done = job.done || 0;
document.getElementById('bulkBarFill').style.width = (total ? Math.round(done / total * 100) : 0) + '%';
document.getElementById('bulkProgressText').textContent = dict.bulk_progress
.replace('{n}', done).replace('{total}', total).replace('{ok}', (job.listed || []).length);
}

function bulkReasonText(code){
const dict = bulkDict();
return dict['bulk_reason_' + code] || dict.bulk_reason_other;
}

function bulkRenderResult(job){
const dict = bulkDict();
const listed = (job.listed || []).length;
const head = job.status === 'cancelled' ? dict.bulk_stopped : dict.bulk_result;
document.getElementById('bulkResultHead').textContent = head.replace('{ok}', listed).replace('{total}', job.total || 0);
const skipped = job.skipped || [];
document.getElementById('bulkSkipped').innerHTML = skipped.length
? `<div class="bulk-label">${escapeHtml(dict.bulk_skipped_title.replace('{n}', skipped.length))}</div>`
+ skipped.map(it => `<div class="bulk-row"><span>${escapeHtml(it.title || '')}</span><em>${escapeHtml(bulkReasonText(it.reason))}</em></div>`).join('')
: '';
bulkNeedsPrice = job.needs_price || [];
document.getElementById('bulkNeedsPrice').hidden = !bulkNeedsPrice.length;
document.getElementById('bulkNpList').innerHTML = bulkNeedsPrice.map((it, i) => `
<div class="bulk-np-row">
${it.photo_url ? `<img src="${escapeHtml(it.photo_url)}" alt="">` : '<span></span>'}
<span class="bulk-np-name">${escapeHtml(it.title || '')}</span>
<input type="number" min="1" inputmode="numeric" placeholder="${escapeHtml(dict.label_price_sum || '')}" data-bulk-np="${i}">
</div>`).join('');
bulkShow('bulkResult');
}

async function bulkPoll(){
clearTimeout(bulkPollTimer);
if (!bulkJobId || !tg || !tg.initData) return;
let r = null, job = null;
try {
r = await fetch(API_BASE + '/api/listings/bulk/' + encodeURIComponent(bulkJobId)
+ '?init_data=' + encodeURIComponent(tg.initData) + '&_t=' + Date.now(), { cache: 'no-store' });
job = await r.json().catch(() => null);
} catch (e) {
r = null;
}
if (!r){
bulkPollTimer = setTimeout(bulkPoll, BULK_POLL_MS * 2);
return;
}
if (r.status === 404){
bulkSaveJob(null);
if (bulkOverlay.classList.contains('show')) bulkShow('bulkSetup');
showAlert(bulkDict().bulk_lost);
loadSkins();
return;
}
if (!job || !job.ok){
bulkPollTimer = setTimeout(bulkPoll, BULK_POLL_MS * 2);
return;
}
if (job.status === 'running'){
bulkRenderProgress(job);
bulkPollTimer = setTimeout(bulkPoll, BULK_POLL_MS);
return;
}
// Готово: итог показываем один раз, выставленные убираем из выбора.
bulkSaveJob(null);
const listedAssets = new Set((job.listed || []).map(x => String(x.asset_id || '')));
invPicked = invPicked.filter(p => !listedAssets.has(String(p.asset_id)));
loadSkins();
if (lastInventoryItems.length) renderInventory();
if (!bulkOverlay.classList.contains('show')){
showToast(bulkDict().bulk_done_toast.replace('{ok}', (job.listed || []).length));
bulkOverlay.classList.add('show');
}
bulkRenderResult(job);
}

document.getElementById('bulkStop').addEventListener('click', () => {
if (!bulkJobId) return;
fetch(API_BASE + '/api/listings/bulk/' + encodeURIComponent(bulkJobId) + '/cancel', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData })
}).then(() => bulkPoll()).catch(() => {});
});

document.getElementById('bulkNpStart').addEventListener('click', () => {
const dict = bulkDict();
const items = [];
document.querySelectorAll('#bulkNpList [data-bulk-np]').forEach(input => {
const price = Math.round(Number(input.value));
if (price > 0) items.push(bulkItemPayload(bulkNeedsPrice[Number(input.dataset.bulkNp)], price));
});
if (!items.length){
document.getElementById('bulkStatus').textContent = dict.bulk_np_none;
return;
}
bulkStart(items, 0);
});

function closeBulk(){
bulkOverlay.classList.remove('show');
}
document.getElementById('bulkCloseBtn').addEventListener('click', closeBulk);
document.getElementById('bulkCancel').addEventListener('click', closeBulk);
document.getElementById('bulkDone').addEventListener('click', () => {
closeBulk();
if (!invPicked.length) inventoryOverlay.classList.remove('show');
});

// Пачка шла, когда приложение закрыли, — досматриваем её при входе.
try { bulkJobId = localStorage.getItem(BULK_JOB_KEY) || null; } catch (e) {}
if (bulkJobId) setTimeout(bulkPoll, 1500);

// Вызывается из publishSkin после успешной публикации из окна «Выставить лот».
function onQuickSellPublished(){
if (sellQueue.length) setTimeout(sellNextFromQueue, 700);
else sellQueueTotal = 0;
}

document.getElementById('quickSellSkip').addEventListener('click', () => {
closeQuickSell();
sellNextFromQueue();
});

// Заполняет форму лота данными предмета и подтягивает float/паттерн.
function prepareSellItem(item){
sTitle.value = item.title || '';
sWeaponType.value = item.weapon_type || '';
sWear.value = item.wear || '';
sRarity.value = item.rarity || '';
sStattrak.checked = !!item.stattrak;

// Раньше эти поля только ЗАПОЛНЯЛИСЬ, когда у предмета была
// нужная информация, но никогда не очищались для предмета,
// у которого её нет — оставалось значение от предыдущего
// выбранного скина. Теперь всегда явно ставим (или очищаем).
sPhoto.value = item.photo_url || '';
sFloat.value = (item.float_value !== null && item.float_value !== undefined)
? item.float_value
: '';

// Паттерн (paint seed) — теперь своё обязательное поле, а не
// текст внутри описания.
sPattern.value = (item.pattern !== null && item.pattern !== undefined) ? item.pattern : '';

// asset_id/inspect_link не показываются в форме — сохраняем
// в переменные, чтобы отправить вместе с лотом при "Выставить".
// Продавец потом сможет открыть точный экземпляр предмета в Steam
// (чтобы не перепутать с похожим скином при ручной отправке).
pendingSkinAssetId = item.asset_id || null;
pendingSkinInspectLink = item.inspect_link || null;

sDescription.value = '';

// Float и паттерн приходят только из Game Coordinator, а инспект
// там идёт по одному предмету за раз (секунда-две каждый) — гнать
// через него весь инвентарь при открытии нельзя, это минуты
// ожидания. Поэтому инспектируем ровно выбранный предмет, уже
// после того, как форма заполнена всем остальным: продавец сразу
// видит карточку, а float с паттерном подставляются через
// мгновение. Если инспект-бот недоступен — просто оставляем поля
// пустыми, продавец заполнит руками (не блокируем выставление).
if (item.inspect_link){
const inspectDict = I18N[currentLang] || I18N.ru;
addSkinStatus.textContent = inspectDict.loading;

fetch(API_BASE + '/api/steam/inspect'
+ '?init_data=' + encodeURIComponent(tg.initData)
+ '&inspect_link=' + encodeURIComponent(item.inspect_link)
+ '&_t=' + Date.now(), { cache: 'no-store' })
.then(r => r.ok ? r.json() : null)
.then(data => {
addSkinStatus.textContent = '';

if (!data || !data.ok) return;

// Не затираем то, что продавец успел вписать руками, пока
// шёл запрос — подставляем только в пустые поля.
if (sFloat.value === '' && data.float_value !== null && data.float_value !== undefined){
sFloat.value = data.float_value;
}

if (sPattern.value === '' && data.pattern !== null && data.pattern !== undefined){
sPattern.value = data.pattern;
}

if (!sRarity.value && data.rarity){
sRarity.value = data.rarity;
}

if (data.stattrak) sStattrak.checked = true;
if (data.has_stickers) sHasStickers.checked = true;
})
.catch(() => {
addSkinStatus.textContent = '';
});
}

scheduleSellMarketPreview();
}

// ---------------- Компактное окно "Выставить лот" ----------------

const quickSellOverlay = document.getElementById('quickSellOverlay');
const qsPhoto = document.getElementById('qsPhoto');
const qsName = document.getElementById('qsName');
const qsSub = document.getElementById('qsSub');
const qsWearBar = document.getElementById('qsWearBar');
const qsWearMark = document.getElementById('qsWearMark');
const qsFloatRow = document.getElementById('qsFloatRow');
const qsPrice = document.getElementById('qsPrice');
const qsStatus = document.getElementById('quickSellStatus');

let quickSellItem = null;

function openQuickSell(item){
quickSellItem = item;
const rarityBg = RARITY_BG[item.rarity]
? `url('${RARITY_BG[item.rarity]}')`
: 'none';
qsPhoto.style.backgroundImage = rarityBg;
qsPhoto.innerHTML = item.photo_url ? `<img src="${escapeHtml(item.photo_url)}" alt="">` : '';

qsName.textContent = (item.stattrak ? 'ST™ ' : '') + (item.title || '');
qsName.className = 'qs-name' + (item.stattrak ? ' stattrak' : '');

const wearText = item.wear ? WEAR_LABELS[item.wear] || '' : '';
const subParts = [wearText, item.weapon_type].filter(Boolean);
qsSub.textContent = subParts.join(' · ');

const hasFloat = item.float_value !== null && item.float_value !== undefined;
if (hasFloat){
qsWearBar.style.display = '';
qsWearMark.style.left = (Math.min(1, Math.max(0, item.float_value)) * 100).toFixed(2) + '%';
qsFloatRow.style.display = 'flex';
qsFloatRow.innerHTML = `<span>${formatFloat(item.float_value)}</span>${item.pattern ? `<span>#${escapeHtml(String(item.pattern))}</span>` : ''}`;
} else {
qsWearBar.style.display = 'none';
qsFloatRow.style.display = 'none';
}

qsPrice.value = '';
updateNetPayout(qsPrice);
qsStatus.textContent = '';
qsAutoPriced = false;
// Ориентир по рынку виден сразу («загрузка…»), а не появляется из ниоткуда.
const qsMarketBox = document.getElementById('qsMarketPricePreview');
const qsDict = I18N[currentLang] || I18N.ru;
qsMarketBox.innerHTML = `<div class="mp-row"><span>${qsDict.mp_preview_ref}</span><span class="mp-row-status">${qsDict.mp_row_loading}</span></div>`;
qsMarketBox.style.display = '';
renderQuickSellPriceChips(0);

quickSellOverlay.classList.add('show');
}

function closeQuickSell(){
quickSellOverlay.classList.remove('show');
}

// Закрыли окно — остальные выбранные скины не выставляем.
function stopQuickSell(){
sellQueue = [];
sellQueueTotal = 0;
closeQuickSell();
}

document.getElementById('quickSellCloseBtn').addEventListener('click', stopQuickSell);
document.getElementById('quickSellCancel').addEventListener('click', stopQuickSell);

// Подсказки цены: «−3% · −5% · по рынку» от ориентира рынка. Как только
// ориентир пришёл, а цены ещё нет — сразу ставим «рынок −3%»: так лот
// заметно дешевле рынка и уходит быстрее, а продавцу остаётся нажать
// «Выставить» (или поправить цену).
const QS_PRICE_STEPS = [3, 5, 0];
let qsAutoPriced = false;

function qsRoundPrice(value){
const step = value >= 1000000 ? 10000 : value >= 100000 ? 1000 : 100;
return Math.max(step, Math.floor(value / step) * step);
}

function setQuickSellPrice(price){
qsPrice.value = String(price);
updateNetPayout(qsPrice);
sPrice.value = qsPrice.value;
scheduleSellMarketPreview();
}

function renderQuickSellPriceChips(market){
const box = document.getElementById('qsPriceChips');
if (!box) return;
const dict = I18N[currentLang] || I18N.ru;
if (!market || !quickSellOverlay.classList.contains('show')){
box.innerHTML = '';
box.hidden = true;
return;
}
const current = Number(qsPrice.value) || 0;
box.innerHTML = QS_PRICE_STEPS.map(p => {
const price = qsRoundPrice(market * (1 - p / 100));
const label = p ? `−${p}%` : dict.qs_chip_market;
return `<button type="button" class="qs-chip${current === price ? ' on' : ''}" data-qs-price="${price}"><b>${escapeHtml(label)}</b><span>${escapeHtml(formatCoins(price))}</span></button>`;
}).join('');
box.hidden = false;
if (!qsPrice.value && !qsAutoPriced){
qsAutoPriced = true;
setQuickSellPrice(qsRoundPrice(market * (1 - QS_PRICE_STEPS[0] / 100)));
qsStatus.textContent = dict.qs_prefilled;
}
}

document.getElementById('qsPriceChips').addEventListener('click', (e) => {
const chip = e.target.closest('[data-qs-price]');
if (!chip) return;
haptic('light');
qsStatus.textContent = '';
setQuickSellPrice(Number(chip.dataset.qsPrice));
});

// Цена вводится в компактном окне, но публикует её та же самая
// функция publishSkin, что читает sPrice — держим их синхронно.
qsPrice.addEventListener('input', () => {
qsAutoPriced = true;
qsStatus.textContent = '';
sPrice.value = qsPrice.value;
scheduleSellMarketPreview();
});

document.getElementById('quickSellConfirm').addEventListener('click', () => {
sPrice.value = qsPrice.value;
publishSkin(document.getElementById('quickSellConfirm'), qsStatus, quickSellOverlay);
});

// Тот же скин — сразу гаранту со скидкой 5–15% (app-instant.js).
document.getElementById('quickSellInstant').addEventListener('click', () => {
const item = quickSellItem;
stopQuickSell();
openInstantSell(item);
});

// Escape-люк для редких случаев, когда авто-подставленные данные
// нужно поправить руками (например, инспект-бот ошибся с редкостью
// у нестандартного предмета) — открывает ту же большую форму, что
// была тут раньше, уже с теми же данными внутри.
document.getElementById('quickSellAdvanced').addEventListener('click', () => {
sellQueue = [];
sellQueueTotal = 0;
closeQuickSell();
addSkinOverlay.classList.add('show');
});

addSkinBtn.addEventListener('click', () => {
if (!tg || !tg.initData){
showAlert(errorMessage('unauthorized'));
return;
}
if (!sellerReadyToList()) return;
if (steamLoginRequired && !steamVerified){
const dict = I18N[currentLang] || I18N.ru;
showConfirm(dict.steam_login_required_q, startSteamLogin);
return;
}
if (!hasSteamLink){
showAlert((I18N[currentLang] || I18N.ru).sell_need_trade_link);
return;
}
addSkinStatus.textContent = '';
pendingSkinAssetId = null;
pendingSkinInspectLink = null;
document.getElementById('sMarketPricePreview').style.display = 'none';
// Явно прячем форму и чистим её поля на случай, если где-то
// осталось прошлое состояние (например, WebView не перезагрузился
// полностью между открытиями мини-аппа) — иначе может мелькнуть
// старая форма с прошлыми тестовыми значениями поверх инвентаря.
addSkinOverlay.classList.remove('show');
sTitle.value = '';
sWeaponType.value = '';
sRarity.value = '';
sWear.value = '';
sFloat.value = '';
sPattern.value = '';
sStattrak.checked = false;
sHasStickers.checked = false;
sDescription.value = '';
sPrice.value = '';
sPhoto.value = '';
inventoryPickHandler = null;
openInventory();
});

const ONBOARDING_SEEN_KEY = 'dghost_onboarding_seen';
let onboardingSlideIndex = 0;
const ONBOARDING_SLIDES_COUNT = 4;

function startAppAfterOnboarding(){
if (deepLinkGiveaway){
switchTab('timer');
} else {
switchTab('shop');
}
}

function showOnboardingSlide(i){
for (let s = 0; s < ONBOARDING_SLIDES_COUNT; s++){
document.getElementById('onboardingSlide' + s).style.display = (s === i) ? '' : 'none';
}
document.querySelectorAll('.onboarding-dot').forEach((dot, idx) => {
dot.classList.toggle('active', idx === i);
});
const d = I18N[currentLang] || I18N.ru;
// Первый экран — приветствие: «Начать» ведёт по шагам, ссылка ниже — сразу в маркет.
document.getElementById('onboardingNextBtn').textContent = i === 0 ? d.onb_btn_start
: (i === ONBOARDING_SLIDES_COUNT - 1 ? d.onb_btn_done : d.onb_btn_next);
document.getElementById('onboardingSkipBtn').textContent = i === 0 ? d.onb_btn_market : d.onb_btn_skip;
document.getElementById('onboardingOverlay').dataset.slide = String(i);
document.getElementById('onbLangCode').textContent = String(currentLang || 'ru').toUpperCase();
}

// Смена языка (setLanguage) перерисовывает подписи кнопок через data-i18n —
// вернуть подписи текущего шага.
function renderOnboardingLang(){
if (document.getElementById('onboardingOverlay').classList.contains('show')) showOnboardingSlide(onboardingSlideIndex);
else document.getElementById('onbLangCode').textContent = String(currentLang || 'ru').toUpperCase();
}

// RU → UZ → EN: язык выбирают прямо на приветствии.
document.getElementById('onbLangBtn').addEventListener('click', () => {
const order = ['ru', 'uz', 'en'];
setLanguage(order[(order.indexOf(currentLang) + 1) % order.length]);
});

function finishOnboarding(){
try { localStorage.setItem(ONBOARDING_SEEN_KEY, '1'); } catch (e) {}
// Приветствие уже рассказало про маркет скинов — его 3 слайда
// (app-spaces.js, dg_intro_skins) следом не показываем. Подарки и донат
// знакомят при первом входе в раздел, как раньше.
try { localStorage.setItem('dg_intro_skins', '1'); } catch (e) {}
document.getElementById('onboardingOverlay').classList.remove('show');
document.body.style.overflow = '';
startAppAfterOnboarding();
}

document.getElementById('onboardingNextBtn').addEventListener('click', () => {
if (onboardingSlideIndex < ONBOARDING_SLIDES_COUNT - 1){
onboardingSlideIndex++;
showOnboardingSlide(onboardingSlideIndex);
} else {
finishOnboarding();
}
});

document.getElementById('onboardingSkipBtn').addEventListener('click', finishOnboarding);

let onboardingAlreadySeen = false;
try { onboardingAlreadySeen = localStorage.getItem(ONBOARDING_SEEN_KEY) === '1'; } catch (e) {}

const hasAnyDeepLink = !!deepLinkSkinId || !!deepLinkAuctionId || deepLinkGiveaway || !!deepLinkSellerId;

// Обучение не закрывает маркет при первом входе: сразу товары, а над
// ними подсказка «Впервые здесь?» — по нажатию те же 4 шага.
function openOnboarding(){
onboardingSlideIndex = 0;
showOnboardingSlide(0);
document.getElementById('onboardingOverlay').style.height = window.innerHeight + 'px';
document.getElementById('onboardingOverlay').classList.add('show');
document.body.style.overflow = 'hidden';
}

function hideNewbieTip(){
document.getElementById('newbieTip').style.display = 'none';
try { localStorage.setItem(ONBOARDING_SEEN_KEY, '1'); } catch (e) {}
}

document.getElementById('newbieTip').addEventListener('click', (e) => {
if (e.target.closest('#newbieTipClose')){ hideNewbieTip(); return; }
hideNewbieTip();
openOnboarding();
});

// Первый вход без ссылки на конкретный лот — сразу приветствие (Витрина 11).
// Если localStorage недоступен (закрыли бы и увидели снова при каждом входе) —
// как раньше: подсказка «Впервые здесь?» над товарами.
let onboardingStorageOk = false;
try { localStorage.setItem('dg_ls_probe', '1'); localStorage.removeItem('dg_ls_probe'); onboardingStorageOk = true; } catch (e) {}
if (!onboardingAlreadySeen && !hasAnyDeepLink){
if (onboardingStorageOk) openOnboarding();
else document.getElementById('newbieTip').style.display = '';
}
startAppAfterOnboarding();

document.getElementById('auctionsBackBtn').addEventListener('click', () => goToScreen('welcome'));
document.getElementById('adminBackBtn').addEventListener('click', () => goToScreen('welcome'));
document.getElementById('dealsBackBtn').addEventListener('click', () => goToScreen('welcome'));
document.getElementById('buyRequestsBackBtn').addEventListener('click', () => goToScreen('welcome'));

addSkinCancel.addEventListener('click', () => {
addSkinOverlay.classList.remove('show');
});

// Общая публикация лота — раньше жила только внутри обработчика
// клика на большую форму. Вынесена в функцию, чтобы её же вызывало
// компактное окно быстрой продажи: оба пути шлют один и тот же
// набор полей на /api/skins, разница только в том, откуда куда
// пишутся статус и куда убирается оверлей по завершении.
function publishSkin(triggerBtn, statusEl, overlayEl){
if (!tg || !tg.initData){
statusEl.textContent = errorMessage('unauthorized');
return;
}

if (!pendingSkinAssetId){
statusEl.textContent = (I18N[currentLang] || I18N.ru).addskin_need_pick;
return;
}

// Перед первым лотом — оферта продавца. После принятия продолжаем
// ту же публикацию, пользователю не нужно жать кнопку ещё раз.
if (!sellerOfferAccepted){
openSellerOffer(() => publishSkin(triggerBtn, statusEl, overlayEl));
return;
}

const title = sTitle.value.trim();
const price = Number(sPrice.value);
const photo = sPhoto.value.trim();
const wear = sWear.value;
const floatStr = sFloat.value;
const pattern = sPattern.value.trim();

if (!title || !price || price <= 0){
statusEl.textContent = (I18N[currentLang] || I18N.ru).skin_fill_title_price;
return;
}

if (!photo){
statusEl.textContent = (I18N[currentLang] || I18N.ru).skin_fill_required;
return;
}

triggerBtn.disabled = true;
statusEl.textContent = (I18N[currentLang] || I18N.ru).addskin_publishing;

fetch(API_BASE + '/api/skins', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
init_data: tg.initData,
title: title,
description: sDescription.value.trim(),
price: price,
photo_url: photo,
weapon_type: sWeaponType.value.trim(),
wear: wear || null,
rarity: sRarity.value,
float_value: floatStr === '' ? null : Number(floatStr),
pattern: pattern || null,
stattrak: sStattrak.checked,
has_stickers: sHasStickers.checked,
asset_id: pendingSkinAssetId,
inspect_link: pendingSkinInspectLink,
})
})
.then(async r => {
if (!r.ok){
const data = await r.json().catch(() => ({}));
if (data.error === 'seller_offer_required'){
sellerOfferAccepted = false;
openSellerOffer(() => publishSkin(triggerBtn, statusEl, overlayEl));
}
if (typeof offerPlans === 'function' && offerPlans(data)) throw new Error(planErrorMessage(data));
if (data.error === 'price_too_high'){
throw new Error((I18N[currentLang] || I18N.ru).price_too_high.replace('{max}', formatCoins(data.max_allowed)).replace('{market}', formatCoins(data.market_price_uzs)));
}
throw new Error(errorMessage(data.error));
}
return r.json();
})
.then(() => {
statusEl.textContent = (I18N[currentLang] || I18N.ru).addskin_published_ok;
sTitle.value = '';
sDescription.value = '';
sPrice.value = '';
sPhoto.value = '';
sWeaponType.value = '';
sWear.value = '';
sRarity.value = '';
sFloat.value = '';
sPattern.value = '';
sStattrak.checked = false;
sHasStickers.checked = false;
pendingSkinAssetId = null;
pendingSkinInspectLink = null;
document.getElementById('sMarketPricePreview').style.display = 'none';
const qsBox = document.getElementById('qsMarketPricePreview');
if (qsBox) qsBox.style.display = 'none';
loadSkins();
setTimeout(() => {
overlayEl.classList.remove('show');
statusEl.textContent = '';
if (overlayEl === quickSellOverlay) onQuickSellPublished();
}, 600);
})
.catch(err => {
statusEl.textContent = friendlyErrorMessage(err);
})
.finally(() => {
triggerBtn.disabled = false;
});
}

addSkinSave.addEventListener('click', () => {
publishSkin(addSkinSave, addSkinStatus, addSkinOverlay);
});


// Витрина 16 · шаг «Цена»: расчёт таблицей — цена, комиссия маркета, «ты
// получишь» и когда. Считает так же, как updateNetPayout.
function renderQsBreakdown(price){
const box = document.getElementById('qsBreakdown');
if (!box) return;
if (!(price > 0)){ box.hidden = true; box.innerHTML = ''; return; }
const d = I18N[currentLang] || I18N.ru;
const fee = Number(saleFeePercent) || 0;
const net = Math.floor(price * (100 - fee) / 100);
box.innerHTML = `<div class="qs-bd-row"><span>${escapeHtml(d.qs_bd_price)}</span><b>${escapeHtml(formatCoins(price))}</b></div>
<div class="qs-bd-row"><span>${escapeHtml(d.qs_bd_fee.replace('{fee}', fee))}</span><b>${price - net > 0 ? '− ' : ''}${escapeHtml(formatCoins(price - net))}</b></div>
<div class="qs-bd-row qs-bd-net"><span>${escapeHtml(d.qs_bd_net)}</span><b>${escapeHtml(formatCoins(net))}</b></div>
<div class="qs-bd-when">${escapeHtml(d.qs_bd_when)}</div>`;
box.hidden = false;
}

// Под ценой лота — сколько продавец получит на руки и когда: раньше
// была только строка про процент комиссии, считать приходилось самому.
function updateNetPayout(input){
const box = document.querySelector('.net-payout[data-net-for="' + input.id + '"]');
if (!box) return;
const price = Math.floor(Number(input.value) || 0);
if (input.id === 'qsPrice') renderQsBreakdown(price);
if (price <= 0){ box.textContent = ''; return; }
const fee = Number(saleFeePercent) || 0;
const net = Math.floor(price * (100 - fee) / 100);
box.textContent = (I18N[currentLang] || I18N.ru).net_payout
.replace('{net}', formatCoins(net))
.replace('{fee}', fee);
}

document.addEventListener('input', (e) => {
if (e.target && e.target.matches && e.target.matches('#sPrice, #lsPrice, #qsPrice')) updateNetPayout(e.target);
});
