// ============================================================
// ПОДПИСКА PRO
//
// Бесплатно — «Поделиться» картинкой. С PRO — GIF и видео (3D-ролики
// лота) и публикация своего лота в канал маркета. Оплата — с баланса
// (/api/pro/buy). Карточка — в профиле; замки — в окне «Поделиться»
// (app-filters.js спрашивает isProActive / offerPro).
// ============================================================

let proStatus = null;

function isProActive(){
return !!(proStatus && proStatus.active);
}

function proDateText(iso){
if (!iso) return '';
const d = new Date(iso);
return d.toLocaleDateString(currentLang === 'en' ? 'en-GB' : 'ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// Тарифы (как у API-сервисов): Free / Старт / PRO / Бизнес — отличаются
// лимитами; список, цены и лимиты присылает бот (/api/pro → tiers).
const PRO_TIER_IDS = ['start', 'pro', 'business', 'garant'];

function proTiers(){
return (proStatus && Array.isArray(proStatus.tiers)) ? proStatus.tiers : [];
}

function proTier(id){
return proTiers().find(t => t.id === id) || null;
}

function proTierName(id){
const dict = I18N[currentLang] || I18N.ru;
return dict['pro_tier_' + (id || 'free')] || id;
}

// Скидка на первый месяц (бот: first_discount, first_prices) — только
// при самой первой покупке подписки; продление — по полной цене.
const PRO_FIRST_T = {
ru: { badge: '−{p}% на первый месяц', note: '🎁 Первая подписка — скидка {p}% на первый месяц. Продление — по обычной цене.', confirm: ' Первый месяц со скидкой {p}% (обычная цена — {full}).' },
uz: { badge: 'Birinchi oyga −{p}%', note: "🎁 Birinchi obuna — birinchi oyga {p}% chegirma. Uzaytirish — oddiy narxda.", confirm: " Birinchi oy {p}% chegirma bilan (oddiy narx — {full})." },
en: { badge: '−{p}% first month', note: '🎁 First subscription — {p}% off the first month. Renewals at the regular price.', confirm: ' First month {p}% off (regular price — {full}).' },
};

// Личная скидка от владельца (бот: discount_kind = 'personal') — на
// каждую покупку и продление, а не только на первый месяц.
const PRO_PERSONAL_T = {
ru: { badge: '−{p}% лично для вас', note: '🎁 Ваша личная скидка {p}% на подписку — на каждую покупку и продление.', confirm: ' С вашей личной скидкой {p}% (обычная цена — {full}).' },
uz: { badge: 'Siz uchun −{p}%', note: "🎁 Obunaga shaxsiy chegirmangiz {p}% — har bir xarid va uzaytirishda.", confirm: " Shaxsiy chegirmangiz {p}% bilan (oddiy narx — {full})." },
en: { badge: '−{p}% just for you', note: '🎁 Your personal {p}% discount on the subscription — on every purchase and renewal.', confirm: ' With your personal {p}% discount (regular price — {full}).' },
};

function proFirstText(){
const table = proStatus && proStatus.discount_kind === 'personal' ? PRO_PERSONAL_T : PRO_FIRST_T;
return table[currentLang] || table.ru;
}

// Подписка «навсегда» (подарок владельца) — срок 2100 год.
function proIsForever(iso){
return !!iso && new Date(iso).getUTCFullYear() >= 2099;
}

function proFirstPercent(){
return (proStatus && proStatus.first_discount) || 0;
}

// Цена, которую человек заплатит сейчас (со скидкой первого месяца, если есть).
function proPayPrice(t){
const fp = proStatus && proStatus.first_prices;
return (proFirstPercent() && fp && fp[t.id] != null) ? fp[t.id] : t.price;
}

function proMinPrice(){
const prices = proTiers().map(proPayPrice);
return prices.length ? Math.min.apply(null, prices) : (proStatus ? proStatus.price : 0);
}

function renderProCard(){
const card = document.getElementById('profileProCard');
if (!card) return;
const dict = I18N[currentLang] || I18N.ru;
if (!proStatus){
card.style.display = 'none';
return;
}
// «Мой тариф» — продавцам: есть подписка, объявления, оплата в процессе или
// может продавать. Покупателю тарифы — кнопкой в «Продавцу».
const plan = proStatus.plan || {};
const hasLots = Object.values(plan.markets || {}).some(m => (m.used || 0) > 0);
const seller = proStatus.admin || proStatus.active || hasLots || window.dgIsSeller
|| (proStatus.card_pay && proStatus.card_pay.open) || (plan.status && plan.status !== 'none');
card.style.display = seller ? '' : 'none';
if (!seller) return;
const badge = document.getElementById('proBadge');
const status = document.getElementById('proStatusText');
const btn = document.getElementById('proBuyBtn');
if (proStatus.admin){
// Админу покупать нечего, но окно тарифов он видит — как продавцы.
badge.textContent = dict.pro_badge_on;
status.textContent = dict.pro_status_admin;
btn.style.display = '';
btn.textContent = dict.pro_btn_view;
return;
}
btn.style.display = '';
if (proStatus.active){
badge.textContent = proTierName(proStatus.tier || 'pro');
// Подарок «навсегда» — продлевать нечего, кнопка только открывает тарифы.
const forever = proIsForever(proStatus.expires_at);
status.textContent = (proIsForever(proStatus.expires_at) ? dict.pro_status_forever : dict.pro_status_until)
.replace('{name}', proTierName(proStatus.tier || 'pro')).replace('{date}', proDateText(proStatus.expires_at));
btn.textContent = forever ? dict.pro_btn_view : dict.pro_btn_extend;
} else {
badge.textContent = '';
status.textContent = dict.pro_status_off.replace('{price}', formatCoins(proMinPrice())).replace('{days}', proStatus.days);
btn.textContent = dict.pro_btn_buy.replace('{price}', formatCoins(proMinPrice()));
}
}

// ---------- Объявления по тарифу (бот: plan — docs/SUBSCRIPTIONS.md §4) ----------
// Сколько объявлений занято в каждом разделе, что не входит в тариф и с
// какого дня лимиты действуют. Пока лимиты не включены — только показываем.
const PLAN_MARKETS = ['skins', 'gifts'];

function planDateText(iso){
return iso ? proDateText(iso) : '';
}

function renderPlanLots(){
const box = document.getElementById('proLotsBox');
if (!box) return;
const plan = proStatus && proStatus.plan;
if (!plan || !plan.markets || proStatus.admin){ box.hidden = true; return; }
const dict = I18N[currentLang] || I18N.ru;
const rows = PLAN_MARKETS.map(m => {
const u = plan.markets[m] || {};
const name = escapeHtml(dict['plan_market_' + m]);
if (!u.allowed) return `<div class="plan-row off"><span>${name}</span><b>${escapeHtml(dict.plan_locked)}</b></div>`;
if (u.limit === null || u.limit === undefined){
return `<div class="plan-row"><span>${name}</span><b>${escapeHtml(dict.plan_unlimited.replace('{used}', u.used || 0))}</b></div>`;
}
const pct = Math.min(100, Math.round((u.used || 0) / Math.max(1, u.limit) * 100));
const full = (u.used || 0) >= u.limit;
return `<div class="plan-row${full ? ' full' : ''}"><span>${name}</span><b>${escapeHtml(dict.plan_of.replace('{used}', u.used || 0).replace('{limit}', u.limit))}</b>`
+ `<i class="plan-bar"><i style="width:${pct}%"></i></i></div>`;
}).join('');
const notes = [];
// Подписка заканчивается / закончилась, но лимиты ещё действуют (льготный период).
let banner = '';
if (plan.status === 'expiring' && plan.expires_at){
banner = dict.plan_banner_expiring.replace('{name}', proTierName(plan.tier)).replace('{date}', planDateText(plan.expires_at));
} else if (plan.status === 'grace' && plan.grace_until){
banner = dict.plan_banner_grace.replace('{name}', proTierName(plan.tier)).replace('{date}', planDateText(plan.grace_until));
}
const over = PLAN_MARKETS.reduce((n, m) => {
const u = plan.markets[m] || {};
return n + (u.allowed && u.limit != null ? Math.max(0, (u.used || 0) - u.limit) : 0);
}, 0);
if (over) notes.push(dict.plan_over.replace('{n}', over));
if (plan.market_count < 2 && !plan.chosen_market && !(plan.addons && plan.addons.second_market)
&& PLAN_MARKETS.every(m => (plan.markets[m] || {}).allowed)) notes.push(dict.plan_choose_first);
if (!plan.enforced) notes.push(plan.enforce_from ? dict.plan_enforce_soon.replace('{date}', planDateText(plan.enforce_from)) : dict.plan_enforce_off);
box.innerHTML = (banner ? `<div class="plan-banner">${escapeHtml(banner)}</div>` : '')
+ `<div class="plan-title">${escapeHtml(dict.plan_lots_title)}</div>${rows}`
+ notes.map(n => `<div class="plan-note">${escapeHtml(n)}</div>`).join('');
box.hidden = false;
}

// Отказ при выставлении из-за тарифа (plan_limit_reached / plan_market_locked):
// понятный текст с цифрами и предложение открыть тарифы.
function planErrorMessage(data){
if (!data || typeof data.error !== 'string' || data.error.indexOf('plan_') !== 0) return null;
const dict = I18N[currentLang] || I18N.ru;
const market = dict['plan_market_' + (data.market || 'skins')] || '';
if (data.error === 'plan_market_locked') return dict.plan_market_msg.replace('{market}', market);
return dict.plan_limit_msg.replace('{used}', data.used != null ? data.used : '—')
.replace('{limit}', data.limit != null ? data.limit : '—').replace('{market}', market);
}

function offerPlans(data){
const msg = planErrorMessage(data);
if (!msg) return false;
const dict = I18N[currentLang] || I18N.ru;
showConfirmDialog(msg + '\n\n' + dict.plan_open_plans, () => {
if (typeof openProPlans === 'function') openProPlans();
});
// Цифры в карточке тарифа — свежие.
loadProStatus();
return true;
}

function loadProStatus(){
if (!tg || !tg.initData) return Promise.resolve(null);
return fetch(API_BASE + '/api/pro?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.ok ? r.json() : null)
.then(data => {
if (data && !data.error){
proStatus = data;
renderProCard();
renderPlanLots();
renderProPayOpen();
renderDeposit();
if (proPlansOverlay && proPlansOverlay.classList.contains('show')) renderProPlans();
}
return proStatus;
})
.catch(() => null);
}

// ---------- Окно «Тарифы»: карточки + таблица сравнения ----------
const proPlansOverlay = document.getElementById('proPlansOverlay');

function openProPlans(){
if (!proPlansOverlay) return;
document.getElementById('proPlansStatus').textContent = '';
renderProPlans();
proPlansOverlay.classList.add('show');
loadProPayments();
// Свежие цены и срок — вдруг тариф сменили с другого устройства.
loadProStatus();
}

function closeProPlans(){
if (proPlansOverlay) proPlansOverlay.classList.remove('show');
}

function renderProPlans(){
if (!proStatus) return;
const dict = I18N[currentLang] || I18N.ru;
const days = proStatus.days;
const current = proStatus.active ? (proStatus.tier || 'pro') : 'free';
// Одна строка вместо абзаца; скидка первого месяца — отдельной строкой.
document.getElementById('proPlansHint').textContent = dict.pro_plans_hint_short
+ (proFirstPercent() ? ' ' + proFirstText().note.replace('{p}', proFirstPercent()) : '');
const free = proStatus.free_plan || { lots: 3, markets: 1 };
const cols = [{ id: 'free', price: 0, share_per_hour: proStatus.free_share_per_hour || 30, market_posts: 0, own_channels: 0, own_posts: 0, own_auctions: 0, own_raffles: 0, lots: free.lots, markets: free.markets }]
.concat(PRO_TIER_IDS.map(proTier).filter(Boolean));
// Карточками — Free / Старт / PRO / Бизнес. «Гарант» (по заявке, дорогой)
// — строкой под ними, если это не тариф самого продавца; в таблице сравнения он есть.
const cards = cols.filter(t => !t.approval || t.id === current);
const garant = cols.find(t => t.approval && t.id !== current);
// Три главные строки карточки: объявления, разделы, продвижение.
const planLines = t => {
const lots = t.lots === null ? dict.plan_card_lots_inf : dict.plan_card_lots.replace('{n}', t.lots != null ? t.lots : '—');
const mk = t.markets >= 2 ? dict.plan_card_markets_both : dict.plan_card_markets_one;
const promo = t.id === 'free' ? dict.plan_card_promo_no : dict.plan_card_promo_yes;
return `<ul class="pro-plan-lines"><li>${escapeHtml(lots)}</li><li>${escapeHtml(mk)}</li><li class="${t.id === 'free' ? 'off' : ''}">${escapeHtml(promo)}</li></ul>`;
};

document.getElementById('proPlans').innerHTML = cards.map(t => {
const isCurrent = t.id === current;
const disc = t.id !== 'free' && proFirstPercent() && proPayPrice(t) < t.price;
const price = t.id === 'free' ? dict.pro_free_price : formatCoins(proPayPrice(t));
let action = '';
if (t.id !== 'free' && !proStatus.admin){
const label = isCurrent ? dict.pro_extend : (proStatus.active ? dict.pro_switch : dict.pro_pick);
action = `<button type="button" class="pf-btn pro-plan-btn" data-pro-tier="${t.id}">${escapeHtml(label)}</button>`;
// «Гарант» — сначала заявка: проверка продавца + одобрение админа.
const g = proStatus.garant || {};
if (t.approval && !isCurrent && g.status !== 'approved'){
if (g.status === 'pending'){
action = `<button type="button" class="pf-btn pro-plan-btn" disabled>${escapeHtml(dict.pro_garant_pending)}</button>`;
} else if (!g.verified_seller){
action = `<button type="button" class="pf-btn pro-plan-btn" disabled>${escapeHtml(dict.pro_garant_need_kyc)}</button>`;
} else {
action = `<button type="button" class="pf-btn pro-plan-btn" data-garant-apply="1">${escapeHtml(dict.pro_garant_apply)}</button>`;
}
}
}
const flag = isCurrent ? `<span class="pro-plan-flag current">${escapeHtml(dict.pro_current)}</span>`
: (t.popular ? `<span class="pro-plan-flag">${escapeHtml(dict.pro_popular)}</span>` : '');
return `<div class="pro-plan${t.popular ? ' popular' : ''}${isCurrent ? ' current' : ''}">
${flag}
<div class="pro-plan-name">${escapeHtml(proTierName(t.id))}</div>
<div class="pro-plan-price">${escapeHtml(price)}</div>
${disc ? `<div class="pro-plan-old"><s>${escapeHtml(formatCoins(t.price))}</s> · <span>${escapeHtml(proFirstText().badge.replace('{p}', proFirstPercent()))}</span></div>` : ''}
<div class="pro-plan-per">${t.id === 'free' ? '&nbsp;' : escapeHtml(dict.pro_per_days.replace('{days}', days))}</div>
${planLines(t)}
${action}
</div>`;
}).join('');

// «Гарант» — одной строкой: что даёт, цена и действие по статусу заявки.
const gBox = document.getElementById('proGarantLine');
if (gBox){
gBox.hidden = !garant || proStatus.admin;
if (garant && !proStatus.admin){
const g = proStatus.garant || {};
let act;
if (g.status === 'approved') act = `<button type="button" class="pf-btn" data-pro-tier="${garant.id}">${escapeHtml(dict.pro_pick)}</button>`;
else if (g.status === 'pending') act = `<span class="pro-garant-state">${escapeHtml(dict.pro_garant_pending)}</span>`;
else if (!g.verified_seller) act = `<span class="pro-garant-state">${escapeHtml(dict.pro_garant_need_kyc)}</span>`;
else act = `<button type="button" class="pf-btn" data-garant-apply="1">${escapeHtml(dict.pro_garant_apply)}</button>`;
gBox.innerHTML = `<div><b>${escapeHtml(proTierName(garant.id))}</b> · ${escapeHtml(formatCoins(garant.price))}<span>${escapeHtml(dict.plan_garant_line)}</span></div>${act}`;
}
}

const yes = '<span class="pro-yes">✓</span>';
const no = '<span class="pro-no">—</span>';
// null — без лимита (у «Гаранта» посты в канал маркета).
const num = v => (v === null ? '∞' : (v ? String(v) : no));
// Третий элемент — пояснение строки: открывается по ⓘ под самой строкой.
// Лимиты объявлений (plans.py) — первыми: главное, чем различаются тарифы.
const lots = v => (v === null ? '∞' : (v === undefined ? no : String(v)));
const markets = v => (v === undefined ? no : escapeHtml(v >= 2 ? dict.plan_markets_both : dict.plan_markets_one));
const rows = [
[dict.plan_cmp_lots, t => lots(t.lots), dict.plan_help_lots],
[dict.plan_cmp_markets, t => markets(t.markets), dict.plan_help_markets],
[dict.pro_cmp_buy, () => yes, dict.pro_help_buy],
[dict.pro_cmp_photo, () => yes, dict.pro_help_photo],
[dict.pro_cmp_3d, () => yes, dict.pro_help_3d],
[dict.pro_cmp_gif, t => (t.id === 'free' ? no : yes), dict.pro_help_gif],
[dict.pro_cmp_market, t => num(t.market_posts), dict.pro_help_market],
[dict.pro_cmp_channels, t => num(t.own_channels), dict.pro_help_channels],
[dict.pro_cmp_own_posts, t => num(t.own_posts), dict.pro_help_own_posts],
[dict.pro_cmp_auctions, t => num(t.own_auctions), dict.pro_help_auctions],
[dict.pro_cmp_raffles, t => num(t.own_raffles), dict.pro_help_raffles],
[dict.pro_cmp_share, t => String(t.share_per_hour), dict.pro_help_share],
[dict.pro_cmp_price.replace('{days}', days), t => (t.id === 'free' ? '0' : escapeHtml(formatCoins(t.price))), dict.pro_help_price],
];
document.getElementById('proCompare').innerHTML =
`<thead><tr><th></th>${cols.map(t => `<th class="${t.id === current ? 'current' : ''}">${escapeHtml(proTierName(t.id))}</th>`).join('')}</tr></thead>`
+ `<tbody>${rows.map(([label, cell, help], i) =>
`<tr${i === rows.length - 1 ? ' class="pro-cmp-total"' : ''}><td><button type="button" class="pro-cmp-label" data-pro-help="${i}" aria-expanded="false">${escapeHtml(label)} <span class="pro-cmp-i">ⓘ</span></button></td>${cols.map(t => `<td class="${t.id === current ? 'current' : ''}">${cell(t)}</td>`).join('')}</tr>`
+ `<tr class="pro-cmp-help" data-pro-help-row="${i}" hidden><td colspan="${cols.length + 1}">${escapeHtml(help || '')}</td></tr>`
).join('')}</tbody>`;
document.getElementById('proCompareHint').textContent = dict.pro_help_hint;
document.getElementById('proHowTitle').textContent = dict.pro_how_title;
document.getElementById('proHowText').textContent = dict.pro_how_text;
}

let proBuying = false;

function buyPro(tierId){
if (proBuying || !proStatus) return;
const dict = I18N[currentLang] || I18N.ru;
const tier = proTier(tierId || 'pro');
const price = formatCoins(tier ? proPayPrice(tier) : proStatus.price);
const name = proTierName(tierId || 'pro');
const days = proStatus.days;
let ask = dict.pro_confirm.replace('{name}', name).replace('{price}', price).replace('{days}', days);
// Подсказка в окне выбора способа оплаты: без «спишется с баланса».
let payHint = dict.plan_pay_hint.replace('{price}', price).replace('{days}', days);
const oldId = proStatus.tier || 'pro';
const oldTier = proTier(oldId);
if (proStatus.active && tier && oldId !== tier.id && proStatus.expires_at && oldTier){
// Тот же пересчёт, что делает бот: остаток × старая цена / новая цена.
const left = Math.max(0, new Date(proStatus.expires_at) - Date.now());
const conv = oldTier.price > 0 && tier.price > 0 ? left * oldTier.price / tier.price : left;
const until = new Date(Date.now() + conv + days * 86400000).toISOString();
ask = dict.pro_confirm_switch.replace('{name}', name).replace('{price}', price)
.replace('{old}', proTierName(oldId)).replace('{date}', proDateText(until));
payHint = ask;
}
if (tier && proFirstPercent() && proPayPrice(tier) < tier.price){
ask += proFirstText().confirm.replace('{p}', proFirstPercent()).replace('{full}', formatCoins(tier.price));
payHint += proFirstText().confirm.replace('{p}', proFirstPercent()).replace('{full}', formatCoins(tier.price));
}
// Можно платить переводом на карту — окно выбора способа (там же баланс).
if (proStatus.card_pay && proStatus.card_pay.enabled && !proStatus.admin){
openProPay(tierId || 'pro', payHint, tier ? proPayPrice(tier) : proStatus.price);
return;
}
showConfirmDialog(ask, () => payProFromBalance(tierId, price, name));
}

function payProFromBalance(tierId, price, name){
if (proBuying) return;
const dict = I18N[currentLang] || I18N.ru;
proBuying = true;
const plansStatus = document.getElementById('proPlansStatus');
fetch(API_BASE + '/api/pro/buy', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, tier: tierId || 'pro' }),
})
.then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok){
const msg = data.error === 'insufficient_funds'
? dict.pro_no_money.replace('{price}', price)
: errorMessage(data.error);
if (plansStatus) plansStatus.textContent = msg;
showAlert(msg);
return;
}
proStatus = data;
renderProCard();
renderPlanLots();
renderProPlans();
renderProChannels();
loadProChannels();
if (typeof loadMe === 'function') loadMe();
showAlert(dict.pro_ok.replace('{name}', name).replace('{date}', proDateText(data.expires_at)));
loadProSettings();
closeProPay();
loadProPayments();
})
.catch(() => showAlert(errorMessage('network')))
.finally(() => { proBuying = false; });
}

// ---------- Оплата тарифа переводом на карту с чеком (бот: plan_payments.py) ----------
// Выбор способа → реквизиты и сумма → имя плательщика и чек → «на проверке».
// Тариф включает админ; продавцу приходит сообщение в боте.
const proPayOverlay = document.getElementById('proPayOverlay');
let proPayTier = 'pro';
let proPayPhoto = null;
let proPayId = null;

function proPayEl(id){ return document.getElementById(id); }

function proPayShow(step){
proPayEl('proPayChoose').hidden = step !== 'choose';
proPayEl('proPayCard').hidden = step !== 'card';
proPayEl('proPayWait').hidden = step !== 'wait';
}

function openProPay(tierId, ask, price){
const dict = I18N[currentLang] || I18N.ru;
proPayTier = tierId;
proPayEl('proPayTitle').textContent = dict.plan_pay_title.replace('{name}', proTierName(tierId));
proPayEl('proPayHint').textContent = ask;
proPayEl('proPayBalanceBtn').textContent = dict.plan_pay_balance.replace('{price}', formatCoins(price));
proPayEl('proPayCardBtn').textContent = dict.plan_pay_card.replace('{price}', formatCoins(price));
proPayEl('proPayStatus').textContent = '';
proPayShow('choose');
proPayOverlay.classList.add('show');
}

// Незавершённая оплата: продолжить (реквизиты) или показать «на проверке».
function openProPayOpen(){
const cp = proStatus && proStatus.card_pay;
const open = cp && cp.open;
if (!open) return;
const dict = I18N[currentLang] || I18N.ru;
proPayTier = open.ref;
proPayEl('proPayTitle').textContent = open.kind === 'promotion' ? dict.promo_pay_title.replace('{name}', proPaymentName(open)) : dict.plan_pay_title.replace('{name}', proTierName(open.ref));
proPayEl('proPayHint').textContent = '';
proPayEl('proPayStatus').textContent = '';
if (open.status === 'pending_review'){
proPayEl('proPayWait').textContent = dict.plan_pay_wait.replace('{name}', proPaymentName(open)).replace('{price}', formatCoins(open.amount));
proPayShow('wait');
} else {
renderProPayCard(open, cp.details, cp.expires_hours);
}
proPayOverlay.classList.add('show');
}

function closeProPay(){
if (proPayOverlay) proPayOverlay.classList.remove('show');
}

function renderProPayCard(payment, details, hours){
const dict = I18N[currentLang] || I18N.ru;
proPayId = payment.id;
proPayPhoto = null;
const amount = formatCoins(payment.amount);
proPayEl('proPayAmount').textContent = amount;
proPayEl('proPayAmount').dataset.gtCopy = String(payment.amount);
proPayEl('proPayDetails').textContent = details || '';
proPayEl('proPayDetails').dataset.gtCopy = (details || '').replace(/[^0-9]/g, '').slice(0, 16) || details || '';
proPayEl('proPayCardHint').textContent = dict.plan_pay_card_hint.replace('{h}', hours || 2);
proPayEl('proPayHint').textContent = '';
proPayEl('proPayFileLabel').textContent = dict.gt_card_attach;
proPayEl('proPayFile').value = '';
proPayShow('card');
}

function proPayError(code){
const dict = I18N[currentLang] || I18N.ru;
return ({
payment_pending: dict.plan_pay_pending_err,
card_payment_disabled: dict.plan_pay_disabled,
already_processed: dict.plan_pay_gone,
payer_name_required: dict.plan_pay_need_name,
photo_required: dict.plan_pay_need_photo,
})[code] || errorMessage(code);
}

function proPayPost(path, body){
return fetch(API_BASE + path, {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(Object.assign({ init_data: tg.initData }, body)),
}).then(r => r.json().catch(() => ({})).then(data => ({ ok: r.ok, data })));
}

function startProCardPay(){
const status = proPayEl('proPayStatus');
const btn = proPayEl('proPayCardBtn');
btn.disabled = true;
status.textContent = '';
proPayPost('/api/pro/pay_card', { tier: proPayTier })
.then(({ ok, data }) => {
if (!ok){ status.textContent = proPayError(data.error); return; }
renderProPayCard(data.payment, data.card_details, data.expires_hours);
loadProStatus();
})
.catch(() => { status.textContent = errorMessage('network'); })
.finally(() => { btn.disabled = false; });
}

function sendProPayReceipt(){
const dict = I18N[currentLang] || I18N.ru;
const status = proPayEl('proPayStatus');
const payer = proPayEl('proPayPayer').value.trim().replace(/\s+/g, ' ');
if (payer.split(' ').length < 2){ status.textContent = dict.plan_pay_need_name; return; }
if (!proPayPhoto){ status.textContent = dict.plan_pay_need_photo; return; }
const btn = proPayEl('proPaySendBtn');
btn.disabled = true;
status.textContent = dict.gt_card_sending;
proPayPost('/api/pro/payments/' + proPayId + '/receipt', { photo_base64: proPayPhoto, payer_name: payer })
.then(({ ok, data }) => {
if (!ok){ status.textContent = proPayError(data.error); return; }
status.textContent = '';
proPayEl('proPayWait').textContent = dict.plan_pay_sent;
proPayShow('wait');
if (typeof haptic === 'function') haptic('success');
loadProStatus();
loadProPayments();
})
.catch(() => { status.textContent = errorMessage('network'); })
.finally(() => { btn.disabled = false; });
}

if (proPayOverlay){
proPayEl('proPayBalanceBtn').addEventListener('click', () => {
const tier = proTier(proPayTier);
payProFromBalance(proPayTier, formatCoins(tier ? proPayPrice(tier) : proStatus.price), proTierName(proPayTier));
});
proPayEl('proPayCardBtn').addEventListener('click', startProCardPay);
proPayEl('proPaySendBtn').addEventListener('click', sendProPayReceipt);
proPayEl('proPayCloseBtn').addEventListener('click', closeProPay);
proPayOverlay.addEventListener('click', (e) => { if (e.target === proPayOverlay) closeProPay(); });
proPayEl('proPayFile').addEventListener('change', (e) => {
const file = e.target.files && e.target.files[0];
if (!file) return;
const compress = typeof gtCompressImage === 'function' ? gtCompressImage : (typeof topupCompressImage === 'function' ? topupCompressImage : null);
const done = (data) => { proPayPhoto = data; proPayEl('proPayFileLabel').textContent = (I18N[currentLang] || I18N.ru).gt_card_attached; };
if (compress) compress(file).then(done).catch(() => { proPayPhoto = null; });
else { const fr = new FileReader(); fr.onload = () => done(fr.result); fr.readAsDataURL(file); }
});
proPayEl('proPayCancelPayBtn').addEventListener('click', () => {
if (!proPayId) return;
proPayPost('/api/pro/payments/' + proPayId + '/cancel', {}).finally(() => {
proPayId = null;
closeProPay();
loadProStatus();
loadProPayments();
});
});
}

// Незавершённая оплата — строка в карточке тарифа с кнопкой «Продолжить».
function renderProPayOpen(){
const box = document.getElementById('proPayOpen');
if (!box) return;
const open = proStatus && proStatus.card_pay && proStatus.card_pay.open;
if (!open){ box.hidden = true; return; }
const dict = I18N[currentLang] || I18N.ru;
const name = proPaymentName(open);
const text = open.status === 'pending_review'
? dict.plan_pay_wait.replace('{name}', name).replace('{price}', formatCoins(open.amount))
: dict.plan_pay_open_await.replace('{name}', name).replace('{price}', formatCoins(open.amount));
box.innerHTML = `<span>${escapeHtml(text)}</span>`
+ (open.status === 'awaiting_payment' ? `<button type="button" class="pf-btn" data-pro-pay-open>${escapeHtml(dict.plan_pay_continue)}</button>` : '');
box.hidden = false;
}
document.addEventListener('click', (e) => {
if (e.target.closest('[data-pro-pay-open]')) openProPayOpen();
});

// История платежей — в окне «Тарифы».
const PRO_PAY_BADGE = { paid: 'ok', rejected: 'bad', expired: 'bad', cancelled: 'bad' };
function loadProPayments(){
const box = document.getElementById('proPayHistory');
if (!box || !tg || !tg.initData) return;
fetch(API_BASE + '/api/pro/payments?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.ok ? r.json() : null)
.then(data => {
const dict = I18N[currentLang] || I18N.ru;
const items = (data && data.items) || [];
box.innerHTML = items.length ? items.map(p => `<div class="plan-pay-row">
<div><b>${escapeHtml(proPaymentName(p))}</b> · ${escapeHtml(formatCoins(p.amount))}<span>${escapeHtml(proDateText(p.created_at))} · ${escapeHtml(dict['plan_pay_m_' + p.method] || p.method)}</span></div>
<span class="gt-badge gt-badge-${PRO_PAY_BADGE[p.status] || 'wait'}">${escapeHtml(dict['plan_pay_s_' + p.status] || p.status)}</span>
</div>`).join('') : `<div class="shop-hint">${escapeHtml(dict.plan_pay_history_empty)}</div>`;
})
.catch(() => {});
}

if (proPlansOverlay){
// Карточки тарифов и строка «Гаранта» — одни и те же кнопки.
const onPlanClick = (e) => {
if (e.target.closest('[data-garant-apply]')){
applyGarant();
return;
}
const btn = e.target.closest('[data-pro-tier]');
if (btn) buyPro(btn.dataset.proTier);
};
document.getElementById('proPlans').addEventListener('click', onPlanClick);
document.getElementById('proGarantLine').addEventListener('click', onPlanClick);
document.getElementById('proPlansCloseBtn').addEventListener('click', closeProPlans);
proPlansOverlay.addEventListener('click', (e) => { if (e.target === proPlansOverlay) closeProPlans(); });
document.getElementById('proCompare').addEventListener('click', (e) => {
const btn = e.target.closest('[data-pro-help]');
if (!btn) return;
const row = document.querySelector(`[data-pro-help-row="${btn.dataset.proHelp}"]`);
if (!row) return;
row.hidden = !row.hidden;
btn.setAttribute('aria-expanded', String(!row.hidden));
});
}

// Окно подтверждения: нативное в Telegram, своё — в браузере (app-web.js).
function showConfirmDialog(message, onOk){
showConfirm(message, onOk);
}

// Предложение PRO из окна «Поделиться» (замок на GIF / видео / канале).
function offerPro(statusEl, buttonEl){
const dict = I18N[currentLang] || I18N.ru;
const price = proStatus ? formatCoins(proMinPrice()) : '';
if (statusEl) statusEl.textContent = dict.pro_locked.replace('{price}', price);
if (buttonEl) buttonEl.style.display = '';
}

document.getElementById('proBuyBtn').addEventListener('click', openProPlans);

// ------------------------------------------------------------
// PRO: СВОИ КАНАЛЫ ПРОДАВЦА
//
// В карточке PRO — список подключённых каналов и поле «@канал».
// Бот должен быть админом канала (сервер это проверяет). В окне
// «Поделиться» своего лота — кнопка «📢 В <канал>» на каждый канал.
// ------------------------------------------------------------

let proChannels = [];
let proBotUsername = 'dghostmarketbot';
let proChannelMax = 5;

function proOwnChannel(id){
return proChannels.find(c => c.id === id) || null;
}

function proChannelName(ch){
return ch.username ? '@' + ch.username : (ch.title || String(ch.chat_id));
}

function proChannelError(data){
const dict = I18N[currentLang] || I18N.ru;
const map = {
channel_bad_ref: dict.pro_ch_err_bad,
channel_not_found: dict.pro_ch_err_not_found,
channel_not_owner: dict.pro_ch_err_owner,
channel_bot_not_admin: dict.pro_ch_err_bot,
channel_limit: dict.pro_ch_err_limit,
};
const text = map[data && data.error];
if (!text) return errorMessage(data && data.error);
return text.replace('{bot}', (data && data.bot_username) || proBotUsername).replace('{n}', (data && data.max) || proChannelMax);
}

function applyProChannelsData(data){
if (!data || !Array.isArray(data.items)) return;
proChannels = data.items;
if (data.bot_username) proBotUsername = data.bot_username;
if (data.max) proChannelMax = data.max;
renderProChannels();
if (typeof renderProSettings === 'function') renderProSettings();
}

function renderProChannels(){
const box = document.getElementById('proChannels');
if (!box) return;
const dict = I18N[currentLang] || I18N.ru;
// Блок виден с активным PRO (или если каналы уже подключены).
const show = !!(proStatus && (proStatus.active || proChannels.length));
box.style.display = show ? '' : 'none';
if (!show) return;
document.getElementById('proChannelsHint').textContent = dict.pro_ch_hint.replace('{bot}', proBotUsername);
document.getElementById('proChannelInput').placeholder = dict.pro_ch_ph;
const list = document.getElementById('proChannelsList');
list.innerHTML = proChannels.length
? proChannels.map(c => `<div class="pro-channel-row"><span>${escapeHtml(c.title || '')} <b>${escapeHtml(proChannelName(c))}</b></span><button type="button" data-pro-ch-remove="${c.id}">✕</button></div>`).join('')
: `<div class="pro-channels-empty">${escapeHtml(dict.pro_ch_empty)}</div>`;
}

function loadProChannels(){
if (!tg || !tg.initData) return;
fetch(API_BASE + '/api/pro/channels?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.ok ? r.json() : null)
.then(applyProChannelsData)
.catch(() => {});
}

function postProChannels(payload){
return fetch(API_BASE + '/api/pro/channels', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(Object.assign({ init_data: tg.initData }, payload)),
}).then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok) throw data;
applyProChannelsData(data);
return data;
});
}

document.getElementById('proChannelAddBtn').addEventListener('click', () => {
const dict = I18N[currentLang] || I18N.ru;
const input = document.getElementById('proChannelInput');
const status = document.getElementById('proChannelsStatus');
const btn = document.getElementById('proChannelAddBtn');
const value = input.value.trim();
if (!value || !tg || !tg.initData) return;
btn.disabled = true;
status.textContent = '...';
postProChannels({ channel: value })
.then(() => { input.value = ''; status.textContent = dict.pro_ch_added; })
.catch(data => {
status.textContent = data && data.error === 'pro_required' ? dict.pro_locked.replace('{price}', formatCoins(proMinPrice())) : proChannelError(data);
})
.finally(() => { btn.disabled = false; });
});

document.getElementById('proChannelsList').addEventListener('click', (e) => {
const btn = e.target.closest('[data-pro-ch-remove]');
if (!btn) return;
btn.disabled = true;
postProChannels({ remove: Number(btn.dataset.proChRemove) })
.catch(data => { document.getElementById('proChannelsStatus').textContent = proChannelError(data); });
});

// Окно «Поделиться» своего лота: кнопка на каждый свой канал.
function renderShareOwnChannels(show, pro){
const box = document.getElementById('shareOwnChannels');
if (!box) return;
const dict = I18N[currentLang] || I18N.ru;
if (!show || !proChannels.length){
box.innerHTML = '';
return;
}
box.innerHTML = proChannels.map(c =>
`<button type="button" class="save${pro ? '' : ' pro-locked'}" data-share-own-ch="${c.id}">${escapeHtml(dict.pro_ch_btn.replace('{name}', proChannelName(c)))}</button>`
).join('');
}

document.getElementById('shareOwnChannels').addEventListener('click', (e) => {
const btn = e.target.closest('[data-share-own-ch]');
if (!btn || shareBusy || !shareSkin) return;
const dict = I18N[currentLang] || I18N.ru;
if (!isProActive()){
offerPro(shareStatus, document.getElementById('shareProBtn'));
return;
}
const ch = proOwnChannel(Number(btn.dataset.shareOwnCh));
if (!ch) return;
shareTarget = 'own:' + ch.id;
document.getElementById('shareSendBtn').style.display = 'none';
shareStatus.textContent = dict.pro_ch_pick.replace('{name}', proChannelName(ch));
// Формат по умолчанию из «Моей подписки» — сразу готовим и отправляем
// (видео «в руках» — только если оно есть у этого лота).
const fmt = proDefaultPostFormat();
const btnFor = { photo: 'sharePhotoBtn', gif: 'shareGifBtn', hands: 'shareHandsBtn' }[fmt];
if (btnFor && document.getElementById(btnFor).style.display !== 'none') shareMedia(fmt);
});

// ---------- «Моя подписка»: лимиты, формат, логотип, подпись, автопубликация ----------
// Бот: GET/POST /api/pro/settings, POST /api/pro/logo. Что доступно —
// features (format — любой тариф, branding — с PRO, autopost — с «Бизнеса»).
let proSettings = null;

function psDict(){
return I18N[currentLang] || I18N.ru;
}

function psLimitText(used, limit){
return limit === null || limit === undefined ? used + ' / ∞' : used + ' / ' + limit;
}

function psLeftText(left){
return left === null || left === undefined ? '∞' : String(left);
}

function loadProSettings(){
if (!tg || !tg.initData) return Promise.resolve();
return fetch(API_BASE + '/api/pro/settings?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.ok ? r.json() : null)
.then(data => { if (data) proSettings = data; renderProSettings(); })
.catch(() => {});
}

function postProSettings(path, payload){
const dict = psDict();
const status = document.getElementById('psStatus');
status.textContent = dict.ps_saving;
return fetch(API_BASE + path, {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(Object.assign({ init_data: tg.initData }, payload)),
}).then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok){
status.textContent = data.error === 'tier_required'
? dict.ps_tier_needed.replace('{tier}', proTierName(data.tier))
: data.error === 'bad_image' ? dict.ps_logo_bad : errorMessage(data.error);
return null;
}
proSettings = data;
status.textContent = dict.ps_saved;
renderProSettings();
return data;
}).catch(() => { status.textContent = dict.err_generic || ''; });
}

function psLock(sectionId, lockId, allowed, tier){
const section = document.getElementById(sectionId);
const lock = document.getElementById(lockId);
section.classList.toggle('locked', !allowed);
lock.hidden = allowed;
lock.textContent = allowed ? '' : psDict().ps_tier_needed.replace('{tier}', proTierName(tier));
}

// ---------- «Гарант» с депозитом: депозит и карта продавца ----------
// Бот присылает garant.deposit в /api/pro: сумма, покрытие, лимит на
// сделку, карта маской. Блок виден, когда тариф «Гарант» одобрен и
// подключён (или депозит уже есть).

function depositInfo(){
const g = (proStatus && proStatus.garant) || {};
return g.deposit || null;
}

function renderDeposit(){
const box = document.getElementById('proDeposit');
if (!box) return;
const d = depositInfo();
const show = !!(d && (d.garant || d.amount > 0));
box.hidden = !show;
if (!show) return;
const dict = I18N[currentLang] || I18N.ru;
const rows = [
[dict.pro_dep_amount, d.amount ? formatCoins(d.amount) : dict.pro_dep_none],
[dict.pro_dep_cover, formatCoins(d.free_cover || 0) + (d.open_exposure ? ' · ' + dict.pro_dep_open.replace('{sum}', formatCoins(d.open_exposure)) : '')],
[dict.pro_dep_per_deal, formatCoins(d.per_deal_max || 0)],
[dict.pro_dep_card, d.card_masked ? `${d.card_masked} · ${d.card_holder || ''}` : '—'],
];
const state = d.active ? `<div class="ps-note" style="color:#7CF2A5;">${escapeHtml(dict.pro_dep_active)}</div>`
: `<div class="ps-note" style="color:#f87171;">${escapeHtml(d.amount && d.amount < d.min ? dict.pro_dep_below_min.replace('{min}', formatCoins(d.min)) : dict.pro_dep_off.replace('{min}', formatCoins(d.min)))}</div>`;
document.getElementById('proDepositInfo').innerHTML = rows.map(([k, v]) => `<div class="raffle-proof-row"><span>${escapeHtml(k)}</span><b>${escapeHtml(String(v))}</b></div>`).join('') + state;
const amountEl = document.getElementById('depAmount');
if (!amountEl.value) amountEl.value = d.amount || d.min || '';
document.getElementById('depWithdrawBtn').hidden = !(d.amount > 0);
}

function depositSave(){
const dict = I18N[currentLang] || I18N.ru;
const status = document.getElementById('depStatus');
const btn = document.getElementById('depSaveBtn');
const body = {
init_data: tg.initData,
amount: Number(document.getElementById('depAmount').value) || 0,
card: document.getElementById('depCard').value.replace(/\D/g, ''),
card_holder: document.getElementById('depHolder').value.trim(),
};
btn.disabled = true;
status.textContent = dict.loading;
fetch(API_BASE + '/api/garant/deposit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
.then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok){
if (data.error === 'deposit_below_min') throw new Error(dict.pro_dep_below_min.replace('{min}', formatCoins(data.min || 0)));
if (data.error === 'insufficient_balance') throw new Error(dict.pro_dep_need_balance.replace('{need}', formatCoins(data.need || 0)).replace('{have}', formatCoins(data.available || 0)));
if (data.error === 'deposit_below_exposure') throw new Error(dict.pro_dep_below_exposure.replace('{sum}', formatCoins(data.open_exposure || 0)));
throw new Error(errorMessage(data.error));
}
return data;
})
.then(data => {
if (proStatus) proStatus.garant = Object.assign({}, proStatus.garant, { deposit: data });
status.textContent = dict.pro_dep_saved;
haptic('success');
renderDeposit();
if (typeof loadProfile === 'function') loadProfile();
})
.catch(err => { status.textContent = friendlyErrorMessage(err); })
.finally(() => { btn.disabled = false; });
}

function depositWithdraw(){
const dict = I18N[currentLang] || I18N.ru;
const status = document.getElementById('depStatus');
showConfirm(dict.pro_dep_withdraw_q, () => {
fetch(API_BASE + '/api/garant/deposit/withdraw', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ init_data: tg.initData }) })
.then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok){
if (data.error === 'deposit_in_use') throw new Error(dict.pro_dep_in_use.replace('{sum}', formatCoins(data.open_exposure || 0)));
throw new Error(errorMessage(data.error));
}
return data;
})
.then(data => {
if (proStatus) proStatus.garant = Object.assign({}, proStatus.garant, { deposit: data });
document.getElementById('depAmount').value = '';
status.textContent = dict.pro_dep_withdrawn;
renderDeposit();
if (typeof loadProfile === 'function') loadProfile();
})
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});
}

document.getElementById('depSaveBtn').addEventListener('click', depositSave);
document.getElementById('depWithdrawBtn').addEventListener('click', depositWithdraw);
document.getElementById('depCard').addEventListener('input', (e) => {
e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
});

function renderProSettings(){
const box = document.getElementById('proSettings');
if (!box) return;
const show = !!(proSettings && proStatus && (proStatus.active || proStatus.admin));
box.hidden = !show;
if (!show) return;
const dict = psDict();
const s = proSettings;
const u = s.usage || {};
const mp = u.market_posts || {}, op = u.own_posts || {};
document.getElementById('psUsage').textContent = dict.ps_usage
.replace('{market}', psLimitText(mp.used || 0, mp.limit))
.replace('{own}', psLimitText(op.used || 0, op.limit))
.replace('{auctions}', psLeftText((u.auctions || {}).left))
.replace('{raffles}', psLeftText((u.raffles || {}).left));
document.querySelectorAll('#psFormat [data-ps-format]').forEach(b => b.classList.toggle('active', b.dataset.psFormat === s.post_format));

const f = s.features || {};
psLock('psLogoBox', 'psLogoLock', !!f.branding, 'pro');
psLock('psFooterBox', 'psFooterLock', !!f.branding, 'pro');
psLock('psAutoBox', 'psAutoLock', !!f.autopost, 'business');

const logo = s.logo || {};
const img = document.getElementById('psLogoImg');
const src = logo.pending || logo.approved;
img.hidden = !src;
if (src) img.src = src;
document.getElementById('psLogoStatus').textContent = logo.pending ? dict.ps_logo_pending
: logo.approved ? dict.ps_logo_ok : logo.rejected ? dict.ps_logo_rejected : dict.ps_logo_none;
document.getElementById('psLogoRemoveBtn').style.display = src ? '' : 'none';

const footer = document.getElementById('psFooter');
if (document.activeElement !== footer) footer.value = s.footer || '';
footer.placeholder = dict.ps_footer_ph;

document.getElementById('psAutopost').checked = !!s.autopost;
const picked = new Set(s.autopost_channels || []);
const list = document.getElementById('psAutoChannels');
list.innerHTML = proChannels.length
? proChannels.map(c => `<label class="ps-ch-row"><span>${escapeHtml(c.title || proChannelName(c))}</span><input type="checkbox" data-ps-ch="${c.id}"${picked.has(c.id) ? ' checked' : ''}></label>`).join('')
: `<div class="pro-channels-empty">${escapeHtml(dict.ps_auto_no_channels)}</div>`;
}

document.getElementById('psFormat').addEventListener('click', (e) => {
const btn = e.target.closest('[data-ps-format]');
if (!btn || !proSettings) return;
const fmt = proSettings.post_format === btn.dataset.psFormat ? null : btn.dataset.psFormat;
postProSettings('/api/pro/settings', { post_format: fmt });
});

document.getElementById('psFooterSave').addEventListener('click', () => {
postProSettings('/api/pro/settings', { footer: document.getElementById('psFooter').value });
});

document.getElementById('psAutopost').addEventListener('change', (e) => {
postProSettings('/api/pro/settings', { autopost: e.target.checked });
});

document.getElementById('psAutoChannels').addEventListener('change', () => {
const ids = [...document.querySelectorAll('#psAutoChannels [data-ps-ch]:checked')].map(i => Number(i.dataset.psCh));
postProSettings('/api/pro/settings', { autopost_channels: ids });
});

document.getElementById('psLogoUploadBtn').addEventListener('click', () => document.getElementById('psLogoInput').click());

document.getElementById('psLogoRemoveBtn').addEventListener('click', () => {
postProSettings('/api/pro/logo', { remove: true });
});

// Логотип ужимаем в браузере до 400 px (с прозрачностью) — меньше трафика.
document.getElementById('psLogoInput').addEventListener('change', (e) => {
const file = e.target.files && e.target.files[0];
e.target.value = '';
if (!file) return;
const url = URL.createObjectURL(file);
const img = new Image();
img.onload = () => {
const k = Math.min(1, 400 / Math.max(img.width, img.height));
const canvas = document.createElement('canvas');
canvas.width = Math.max(1, Math.round(img.width * k));
canvas.height = Math.max(1, Math.round(img.height * k));
canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
URL.revokeObjectURL(url);
postProSettings('/api/pro/logo', { image_base64: canvas.toDataURL('image/png') });
};
img.onerror = () => {
URL.revokeObjectURL(url);
document.getElementById('psStatus').textContent = psDict().ps_logo_bad;
};
img.src = url;
});

// Формат по умолчанию для «Поделиться» → свой канал.
function proDefaultPostFormat(){
return proSettings && proSettings.features && proSettings.features.format ? proSettings.post_format : null;
}

// Смена языка — перерисовать карточку (тексты в ней собираются из шаблонов).
const proBaseApplyTranslations = applyTranslations;
applyTranslations = function(){
proBaseApplyTranslations.apply(this, arguments);
renderProCard();
renderPlanLots();
renderProPayOpen();
renderProChannels();
renderProSettings();
};

// Настройки автопостинга видны только с активным тарифом или админу
// (renderProSettings) — остальным не делаем лишний запрос при запуске.
// Каналы грузим всем: после окончания тарифа они видны с замком.
loadProStatus().then(() => {
renderProChannels();
loadProChannels();
if (isProActive() || (proStatus && proStatus.admin)) loadProSettings();
});

// ------------------------------------------------------------
// ТАРИФ «ГАРАНТ»: АУКЦИОНЫ И РОЗЫГРЫШИ В СВОЁМ КАНАЛЕ
//
// Заявка на тариф (кнопка в окне тарифов), окно запуска события из
// «Поделиться» своего лота и список своих событий в карточке PRO.
// ------------------------------------------------------------

function garantInfo(){
return (proStatus && proStatus.garant) || {};
}

function isGarantActive(){
// Аукционы и розыгрыши в своём канале — в Pro, Business и «Гаранте»: бот
// присылает garant.active, если в тарифе есть лимит на события.
return !!(proStatus && (proStatus.admin || (proStatus.garant && proStatus.garant.active)));
}

function applyGarant(){
const dict = I18N[currentLang] || I18N.ru;
const status = document.getElementById('proPlansStatus');
fetch(API_BASE + '/api/pro/garant_request', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData }),
})
.then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok) throw data;
if (proStatus){
proStatus.garant = Object.assign({}, proStatus.garant, { status: data.status });
}
renderProPlans();
status.textContent = dict.pro_garant_applied;
})
.catch(data => { status.textContent = errorMessage(data && data.error); });
}

// Окно «Поделиться» своего лота: «🔨 Аукцион в канал», «🎁 Розыгрыш в канал».
function renderShareEvents(show){
const box = document.getElementById('shareEventBtns');
if (!box) return;
const dict = I18N[currentLang] || I18N.ru;
if (!show || !proStatus){
box.innerHTML = '';
return;
}
const locked = isGarantActive() ? '' : ' pro-locked';
box.innerHTML = `<button type="button" class="save${locked}" data-share-event="auction">${escapeHtml(dict.ev_auction_btn)}</button>`
+ `<button type="button" class="save${locked}" data-share-event="raffle">${escapeHtml(dict.ev_raffle_btn)}</button>`;
}

const proEventOverlay = document.getElementById('proEventOverlay');
let proEventKind = 'auction';
let proEventSkin = null;

function proDurationLabel(minutes){
const dict = I18N[currentLang] || I18N.ru;
const h = minutes / 60;
return h >= 24 && h % 24 === 0 ? dict.ev_days.replace('{n}', h / 24) : dict.ev_hours.replace('{n}', h);
}

function openProEvent(kind, skin){
const dict = I18N[currentLang] || I18N.ru;
const g = garantInfo();
proEventKind = kind;
proEventSkin = skin;
document.getElementById('proEventTitle').textContent = kind === 'auction' ? dict.ev_title_auction : dict.ev_title_raffle;
document.getElementById('proEventLot').textContent = (skin.stattrak ? 'StatTrak™ ' : '') + skin.title + (skin.wear ? ' · ' + skin.wear : '');
document.getElementById('proEventChannel').innerHTML = proChannels.map(c =>
`<option value="${c.id}">${escapeHtml(proChannelName(c))}</option>`).join('');
const options = kind === 'auction'
? (g.auction_minutes || [60, 180, 360, 720, 1440, 2880])
: (g.raffle_hours || [6, 12, 24, 48, 72, 168]).map(h => h * 60);
document.getElementById('proEventDuration').innerHTML = options.map(m =>
`<option value="${m}">${escapeHtml(proDurationLabel(m))}</option>`).join('');
document.getElementById('proEventDuration').value = String(kind === 'auction' ? 1440 : 1440);
document.getElementById('proEventAuctionFields').hidden = kind !== 'auction';
const start = Math.max(1000, Math.round((skin.price || 0) * 0.7 / 1000) * 1000);
document.getElementById('proEventStart').value = start;
document.getElementById('proEventStep').value = Math.max(1000, Math.round(start * 0.05 / 1000) * 1000);
document.getElementById('proEventHint').textContent = kind === 'auction' ? dict.ev_auction_hint : dict.ev_raffle_hint;
const left = kind === 'auction' ? g.auctions_left : g.raffles_left;
// null — без лимита («Гарант»).
document.getElementById('proEventLeft').textContent = proStatus.admin ? '' : dict.ev_left.replace('{n}', left === null ? '∞' : (left || 0));
document.getElementById('proEventSubmit').textContent = kind === 'auction' ? dict.ev_submit_auction : dict.ev_submit_raffle;
document.getElementById('proEventSubmit').disabled = !proChannels.length;
document.getElementById('proEventStatus').textContent = proChannels.length ? '' : dict.ev_no_channels;
proEventOverlay.classList.add('show');
}

function closeProEvent(){
proEventOverlay.classList.remove('show');
}

document.getElementById('shareEventBtns').addEventListener('click', (e) => {
const btn = e.target.closest('[data-share-event]');
if (!btn || !shareSkin) return;
const dict = I18N[currentLang] || I18N.ru;
if (!isGarantActive()){
shareStatus.textContent = dict.pro_garant_locked;
document.getElementById('shareProBtn').style.display = '';
return;
}
openProEvent(btn.dataset.shareEvent, shareSkin);
});

document.getElementById('proEventCloseBtn').addEventListener('click', closeProEvent);
proEventOverlay.addEventListener('click', (e) => { if (e.target === proEventOverlay) closeProEvent(); });

function proEventError(data){
const dict = I18N[currentLang] || I18N.ru;
if (data && data.error === 'event_limit') return dict.ev_limit.replace('{n}', data.limit || 0);
if (data && /^channel_/.test(data.error || '')) return proChannelError(data);
return errorMessage(data && data.error);
}

document.getElementById('proEventSubmit').addEventListener('click', () => {
if (!proEventSkin || !tg || !tg.initData) return;
const dict = I18N[currentLang] || I18N.ru;
const btn = document.getElementById('proEventSubmit');
const status = document.getElementById('proEventStatus');
const channelId = Number(document.getElementById('proEventChannel').value);
const minutes = Number(document.getElementById('proEventDuration').value);
const payload = { init_data: tg.initData, skin_id: proEventSkin.id, channel_id: channelId };
let url = '/api/pro/raffle';
if (proEventKind === 'auction'){
url = '/api/pro/auction';
payload.start_price = Number(document.getElementById('proEventStart').value);
payload.step = Number(document.getElementById('proEventStep').value);
payload.minutes = minutes;
} else {
payload.hours = Math.round(minutes / 60);
}
btn.disabled = true;
status.textContent = '...';
fetch(API_BASE + url, {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(payload),
})
.then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok) throw data;
if (proStatus && data.garant) proStatus.garant = data.garant;
const ch = proOwnChannel(channelId);
const msg = (proEventKind === 'auction' ? dict.ev_done_auction : dict.ev_done_raffle).replace('{name}', ch ? proChannelName(ch) : '');
closeProEvent();
if (typeof shareOverlay !== 'undefined') shareOverlay.classList.remove('show');
showAlert(msg);
loadProEvents();
if (typeof loadSkins === 'function') loadSkins();
})
.catch(data => { status.textContent = proEventError(data); })
.finally(() => { btn.disabled = false; });
});

// Карточка PRO: свои аукционы и розыгрыши.
let proEvents = [];

function renderProEvents(){
const box = document.getElementById('proEvents');
if (!box) return;
const dict = I18N[currentLang] || I18N.ru;
const g = garantInfo();
box.hidden = !(isGarantActive() || proEvents.length);
if (box.hidden) return;
document.getElementById('proEventsLeft').textContent = proStatus && proStatus.admin ? ''
: dict.ev_left_both.replace('{a}', g.auctions_left === null ? '∞' : (g.auctions_left || 0)).replace('{r}', g.raffles_left === null ? '∞' : (g.raffles_left || 0));
const list = document.getElementById('proEventsList');
if (!proEvents.length){
list.innerHTML = `<div class="pro-channels-empty">${escapeHtml(dict.ev_empty)}</div>`;
return;
}
list.innerHTML = proEvents.map(ev => {
let info = '';
let cancel = '';
if (ev.kind === 'auction'){
info = dict.ev_status_bids.replace('{n}', ev.bids).replace('{price}', formatCoins(ev.price)) + ' · ' + dict.ev_until.replace('{date}', proDateTimeText(ev.ends_at));
if (!ev.bids) cancel = `<button type="button" data-pro-ev-cancel="auction:${ev.id}">${escapeHtml(dict.ev_cancel)}</button>`;
} else if (ev.status === 'active'){
info = dict.ev_status_entries.replace('{n}', ev.entries) + ' · ' + dict.ev_until.replace('{date}', proDateTimeText(ev.ends_at));
if (!ev.entries) cancel = `<button type="button" data-pro-ev-cancel="raffle:${ev.id}">${escapeHtml(dict.ev_cancel)}</button>`;
} else if (ev.status === 'drawn'){
info = dict.ev_raffle_won.replace('{name}', ev.winner || '');
} else if (ev.status === 'empty'){
info = dict.ev_raffle_empty;
} else {
info = dict.ev_raffle_cancelled;
}
const icon = ev.kind === 'auction' ? '🔨' : '🎁';
return `<div class="pro-channel-row"><span>${icon} ${escapeHtml(ev.title || '')}<br><small>${escapeHtml(info)}</small></span>${cancel}</div>`;
}).join('');
}

function proDateTimeText(iso){
if (!iso) return '';
const d = new Date(iso);
return d.toLocaleString(currentLang === 'en' ? 'en-GB' : 'ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function loadProEvents(){
if (!tg || !tg.initData) return;
fetch(API_BASE + '/api/pro/events?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.ok ? r.json() : null)
.then(data => {
if (!data) return;
proEvents = Array.isArray(data.items) ? data.items : [];
if (proStatus && data.garant) proStatus.garant = data.garant;
renderProEvents();
})
.catch(() => {});
}

document.getElementById('proEventsList').addEventListener('click', (e) => {
const btn = e.target.closest('[data-pro-ev-cancel]');
if (!btn) return;
const dict = I18N[currentLang] || I18N.ru;
const [kind, id] = btn.dataset.proEvCancel.split(':');
showConfirmDialog(dict.ev_cancel_confirm, () => {
btn.disabled = true;
fetch(API_BASE + '/api/pro/events/cancel', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, kind, id: Number(id) }),
})
.then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok) throw data;
loadProEvents();
if (typeof loadSkins === 'function') loadSkins();
})
.catch(data => {
document.getElementById('proEventsStatus').textContent = errorMessage(data && data.error);
btn.disabled = false;
});
});
});

const proEventsBaseApply = applyTranslations;
applyTranslations = function(){
proEventsBaseApply.apply(this, arguments);
renderProEvents();
};

loadProStatus().then(loadProEvents);

// ------------------------------------------------------------
// КАБИНЕТ PRO: каналы, настройки, аукционы и депозит — отдельный экран
// с вкладками (раньше всё это растягивало профиль). Видимость каждого
// блока по-прежнему решают его render-функции выше (hidden / display);
// кабинет только показывает доступные вкладки и одну из них за раз.
// ------------------------------------------------------------

const PRO_CAB_SECTIONS = ['proChannels', 'proSettings', 'proEvents', 'proDeposit'];
// Вкладку, выбранную человеком, помним; пока он не выбирал — первая доступная
// (блоки появляются по мере загрузки данных).
let proCabChosen = null;

function proSectionAvailable(id){
const el = document.getElementById(id);
return !!el && !el.hidden && el.style.display !== 'none';
}

function updateProCabinet(){
const available = PRO_CAB_SECTIONS.filter(proSectionAvailable);
const card = document.getElementById('profileProCard');
// В профиле — компактная карточка: с кабинетом список возможностей не нужен.
document.getElementById('proCabinetBtn').hidden = !available.length;
if (card) card.classList.toggle('has-cab', available.length > 0);
const proCabTab = available.includes(proCabChosen) ? proCabChosen : (available[0] || PRO_CAB_SECTIONS[0]);
document.querySelectorAll('#proCabTabs [data-pro-tab]').forEach(b => {
const on = b.dataset.proTab === proCabTab;
b.hidden = !available.includes(b.dataset.proTab);
b.classList.toggle('active', on);
b.setAttribute('aria-selected', String(on));
if (on && !b.hidden && b.scrollIntoView && document.getElementById('screenPro').style.display !== 'none') b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
// Одна вкладка — переключатель не нужен.
document.getElementById('proCabTabs').hidden = available.length < 2;
renderProCabShortcuts(available);
PRO_CAB_SECTIONS.forEach(id => {
const el = document.getElementById(id);
if (el) el.classList.toggle('pro-cab-on', id === proCabTab);
});
// Шапка кабинета повторяет статус из карточки профиля.
document.getElementById('proCabTier').textContent = (I18N[currentLang] || I18N.ru).pro_title;
document.getElementById('proCabBadge').textContent = document.getElementById('proBadge').textContent;
document.getElementById('proCabStatus').textContent = document.getElementById('proStatusText').textContent;
}

// Плитки разделов кабинета на странице «DGhost PRO» профиля (Витрина 17):
// нажатие открывает кабинет сразу на этой вкладке.
const PRO_CAB_TILE = {
proChannels: ['gi-megaphone', 'pro_cab_tab_channels'],
proSettings: ['gi-gear', 'pro_cab_tab_settings'],
proEvents: ['gi-gavel', 'pro_cab_tab_events'],
proDeposit: ['gi-shield', 'pro_cab_tab_deposit'],
};
let proCabTilesLast = [];

function renderProCabShortcuts(available){
const box = document.getElementById('proCabShortcuts');
if (!box) return;
if (available) proCabTilesLast = available;
const dict = I18N[currentLang] || I18N.ru;
box.hidden = !proCabTilesLast.length;
box.innerHTML = proCabTilesLast.map(id => {
const [icon, key] = PRO_CAB_TILE[id] || ['gi-grid', ''];
const label = String(dict[key] || '').replace(/^[^\p{L}\p{N}]+/u, '');
return '<button type="button" class="pro-cab-tile" data-pro-go="' + id + '"><svg class="gi" width="24" height="24" aria-hidden="true"><use href="#' + icon + '"/></svg><span>' + escapeHtml(label) + '</span></button>';
}).join('');
}

document.getElementById('proCabShortcuts').addEventListener('click', (e) => {
const tile = e.target.closest('[data-pro-go]');
if (!tile) return;
haptic('light');
proCabChosen = tile.dataset.proGo;
goToScreen('pro');
});

const proCabTilesBaseApply = applyTranslations;
applyTranslations = function(){
proCabTilesBaseApply.apply(this, arguments);
renderProCabShortcuts();
};

function openProCabinet(){
updateProCabinet();
// Свежие данные — вдруг что-то меняли с другого устройства.
loadProStatus().then(() => { loadProChannels(); loadProSettings(); loadProEvents(); });
}

document.getElementById('proCabinetBtn').addEventListener('click', () => goToScreen('pro'));
document.getElementById('proBackBtn').addEventListener('click', () => goToScreen('profile'));
document.getElementById('proCabPlansBtn').addEventListener('click', openProPlans);
document.getElementById('proCabTabs').addEventListener('click', (e) => {
const btn = e.target.closest('[data-pro-tab]');
if (!btn) return;
haptic('light');
proCabChosen = btn.dataset.proTab;
updateProCabinet();
});

// Блоки прячут/показывают свои render-функции — следим за этим и
// обновляем вкладки и кнопку кабинета.
(function watchProSections(){
const obs = new MutationObserver(updateProCabinet);
PRO_CAB_SECTIONS.forEach(id => {
const el = document.getElementById(id);
if (el) obs.observe(el, { attributes: true, attributeFilter: ['hidden', 'style'] });
});
['proBadge', 'proStatusText'].forEach(id => {
const el = document.getElementById(id);
if (el) obs.observe(el, { childList: true, characterData: true, subtree: true });
});
updateProCabinet();
})();

// ------------------------------------------------------------
// ПРОДВИЖЕНИЕ ОБЪЯВЛЕНИЙ (бот: promotions.py, docs/SUBSCRIPTIONS.md §5)
//
// Кнопка «📣 Продвинуть» у своих объявлений («Мои лоты», «Мои подарки»):
// выбор вида (Featured / Highlight / Top), оплата с баланса или переводом
// на карту — тем же окном с реквизитами и чеком, что у тарифа.
// ------------------------------------------------------------

const PROMO_KINDS = ['featured', 'highlight', 'top'];
const promoOverlay = document.getElementById('promoOverlay');
let promoInfo = null;
let promoTarget = null;   // { market, id }
let promoKind = 'featured';
let promoBusy = false;

function promoWhen(iso){
if (!iso) return '';
return new Date(iso).toLocaleString(currentLang === 'en' ? 'en-GB' : 'ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function promoName(kind){
const dict = I18N[currentLang] || I18N.ru;
return dict['promo_name_' + kind] || kind;
}

// Название платежа в истории и в «незавершённой оплате»: тариф или продвижение.
function proPaymentName(p){
if (p && p.kind === 'promotion'){
const kind = String(p.ref || '').split(':')[0];
return (I18N[currentLang] || I18N.ru).promo_payment_name.replace('{name}', promoName(kind));
}
return proTierName(p && p.ref);
}

function renderPromoSheet(){
if (!promoInfo || !promoTarget) return;
const dict = I18N[currentLang] || I18N.ru;
const kinds = promoInfo.kinds || {};
const dur = k => {
const h = (kinds[k] || {}).hours || 0;
return h % 24 === 0 && h >= 48 ? dict.promo_days.replace('{n}', h / 24) : dict.promo_hours.replace('{n}', h);
};
document.getElementById('promoKinds').innerHTML = PROMO_KINDS.map(k => {
const info = kinds[k] || {};
const disc = info.base_price && info.price < info.base_price;
return `<button type="button" class="promo-kind${k === promoKind ? ' on' : ''}" data-promo-kind="${k}">
<b>${escapeHtml(promoName(k))}</b><span class="promo-kind-price">${escapeHtml(formatCoins(info.price || 0))}${disc ? ` <s>${escapeHtml(formatCoins(info.base_price))}</s>` : ''}</span>
<span class="promo-kind-desc">${escapeHtml((dict['promo_desc_' + k] || '').replace('{n}', promoInfo.top_slots || 4))} · ${escapeHtml(dur(k))}</span>
</button>`;
}).join('');
const mine = (promoInfo.mine || []).filter(m => m.market === promoTarget.market && m.item_id === promoTarget.id);
document.getElementById('promoNow').innerHTML = mine.map(m => `<div>${escapeHtml((m.status === 'active' ? dict.promo_running : dict.promo_waiting)
.replace('{name}', promoName(m.kind)).replace('{date}', promoWhen(m.status === 'active' ? m.ends_at : m.starts_at)))}</div>`).join('');
const price = formatCoins(((kinds[promoKind] || {}).price) || 0);
document.getElementById('promoPayBalanceBtn').textContent = dict.promo_pay_balance.replace('{price}', price);
const cardBtn = document.getElementById('promoPayCardBtn');
cardBtn.textContent = dict.promo_pay_card.replace('{price}', price);
cardBtn.hidden = !(proStatus && proStatus.card_pay && proStatus.card_pay.enabled);
// Без тарифа продвижение недоступно — подсказка и кнопка к тарифам.
const free = proStatus && proStatus.plan && proStatus.plan.tier === 'free' && !proStatus.admin;
document.getElementById('promoPay').hidden = !!free;
document.getElementById('promoStatus').textContent = free ? dict.promo_need_plan : '';
}

function openPromo(market, id){
if (!tg || !tg.initData || !promoOverlay) return;
promoTarget = { market: market, id: Number(id) };
promoKind = 'featured';
document.getElementById('promoStatus').textContent = '';
document.getElementById('promoKinds').innerHTML = '';
document.getElementById('promoNow').innerHTML = '';
promoOverlay.classList.add('show');
fetch(API_BASE + '/api/promotions?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.ok ? r.json() : null)
.then(data => { if (data){ promoInfo = data; renderPromoSheet(); } })
.catch(() => { document.getElementById('promoStatus').textContent = errorMessage('network'); });
}

function closePromo(){
if (promoOverlay) promoOverlay.classList.remove('show');
}

function promoError(data){
const dict = I18N[currentLang] || I18N.ru;
if (data.error === 'insufficient_funds') return dict.promo_no_money.replace('{price}', formatCoins(data.price || 0));
if (data.error === 'promo_plan_required') return dict.promo_need_plan;
if (data.error === 'not_found') return dict.promo_gone;
return typeof proPayError === 'function' ? proPayError(data.error) : errorMessage(data.error);
}

function buyPromo(pay){
if (promoBusy || !promoTarget) return;
const dict = I18N[currentLang] || I18N.ru;
const status = document.getElementById('promoStatus');
promoBusy = true;
status.textContent = '';
fetch(API_BASE + '/api/promotions/buy', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, market: promoTarget.market, item_id: promoTarget.id, kind: promoKind, pay: pay }),
})
.then(r => r.json().catch(() => ({})).then(data => ({ ok: r.ok, data })))
.then(({ ok, data }) => {
if (!ok){ status.textContent = promoError(data); return; }
if (pay === 'card'){
// Тот же шаг перевода, что у тарифа: сумма, реквизиты, чек.
closePromo();
proPayEl('proPayTitle').textContent = dict.promo_pay_title.replace('{name}', promoName(promoKind));
renderProPayCard(data.payment, data.card_details, data.expires_hours);
proPayOverlay.classList.add('show');
loadProStatus();
return;
}
const queued = data.starts_at && new Date(data.starts_at) - Date.now() > 60000;
showAlert(queued
? dict.promo_queued.replace('{name}', promoName(promoKind)).replace('{date}', promoWhen(data.starts_at))
: dict.promo_ok.replace('{name}', promoName(promoKind)).replace('{date}', promoWhen(data.ends_at)));
if (typeof haptic === 'function') haptic('success');
closePromo();
if (typeof loadMe === 'function') loadMe();
if (promoTarget.market === 'gifts'){ if (typeof loadGifts === 'function') loadGifts(); }
else if (typeof loadSkins === 'function') loadSkins();
})
.catch(() => { status.textContent = errorMessage('network'); })
.finally(() => { promoBusy = false; });
}

if (promoOverlay){
document.getElementById('promoKinds').addEventListener('click', (e) => {
const b = e.target.closest('[data-promo-kind]');
if (!b) return;
promoKind = b.dataset.promoKind;
renderPromoSheet();
});
document.getElementById('promoPayBalanceBtn').addEventListener('click', () => buyPromo('balance'));
document.getElementById('promoPayCardBtn').addEventListener('click', () => buyPromo('card'));
document.getElementById('promoCloseBtn').addEventListener('click', closePromo);
promoOverlay.addEventListener('click', (e) => { if (e.target === promoOverlay) closePromo(); });
}

// Кнопка «Продвинуть» — раньше обработчиков карточки (иначе откроется лот).
document.addEventListener('click', (e) => {
const b = e.target.closest('[data-promo-open]');
if (!b) return;
e.preventDefault();
e.stopPropagation();
const [market, id] = b.dataset.promoOpen.split(':');
openPromo(market, id);
}, true);
